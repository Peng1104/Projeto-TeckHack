import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import jwt from 'jsonwebtoken';
import { cookies } from 'next/headers';
import dns from 'dns/promises';
import axios from 'axios';
import * as cheerio from 'cheerio';
import levenshtein from 'fast-levenshtein';
import { loadSecurityLists } from '@/lib/securityLists';
import https from 'https';

const SECRET_KEY = process.env.JWT_SECRET || 'chave-padrao-dev';
const IGNORED_BRANDS = ['akamai', 'akadns', 'amazonaws', 'azure', 'cloudfront', 'googleusercontent', 'edgekey', 'cdn', 'doubleclick', 'googlesyndication', 'dnsv1', 'trafficmanager'];

// --- HELPER: TRACE REDIRECTS ---
const traceRedirectChain = async (startUrl: string) => {
    const chain = [{ url: startUrl, status: 0, server: 'N/A' }];
    let currentUrl = startUrl;
    let hops = 0;
    const maxHops = 12; // Aumentado para pegar cadeias longas

    try {
        while (hops < maxHops) {
            const res = await axios.get(currentUrl, {
                maxRedirects: 0,
                validateStatus: (status) => status < 600,
                timeout: 6000,
                headers: { 
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                    'Upgrade-Insecure-Requests': '1' 
                }
            });

            chain[hops].status = res.status;
            chain[hops].server = res.headers['server'] || 'Oculto';

            if (res.status >= 300 && res.status < 400 && res.headers.location) {
                // Resolve URL relativa
                const nextUrl = new URL(res.headers.location, currentUrl).href;
                
                // Evita loops
                if (nextUrl === currentUrl || chain.some(c => c.url === nextUrl)) break;

                chain.push({ url: nextUrl, status: 0, server: 'N/A' });
                currentUrl = nextUrl;
                hops++;
            } else {
                break;
            }
        }
    } catch (e: any) {
        if(chain[hops]) chain[hops].status = e.response?.status || 0;
    }
    return chain;
};

// --- HELPER: RDAP ---
const fetchRDAP = async (domain: string) => {
    const tld = domain.split('.').pop();
    let rdapUrl = '';
    switch (tld) {
        case 'br': rdapUrl = `https://rdap.registro.br/domain/${domain}`; break;
        case 'com': rdapUrl = `https://rdap.verisign.com/com/v1/domain/${domain}`; break;
        case 'net': rdapUrl = `https://rdap.verisign.com/net/v1/domain/${domain}`; break;
        case 'org': rdapUrl = `https://rdap.publicinterestregistry.net/rdap/domain/${domain}`; break;
        case 'io': rdapUrl = `https://rdap.nic.io/domain/${domain}`; break;
        case 'gov': rdapUrl = `https://rdap.cloud.gov/api/v1/domain/${domain}`; break;
        case 'me': rdapUrl = `https://rdap.nic.me/domain/${domain}`; break;
        case 'info': rdapUrl = `https://rdap.afilias.net/rdap/domain/${domain}`; break;
        default: return null;
    }

    try {
        const res = await axios.get(rdapUrl, { timeout: 6000, validateStatus: () => true });
        if (res.status === 200) {
            const json = res.data;
            let created = null, expires = null, updated = null;
            if (json.events) {
                json.events.forEach((e: any) => {
                    if (e.eventAction === 'registration') created = e.eventDate;
                    if (e.eventAction === 'expiration') expires = e.eventDate;
                    if (e.eventAction === 'last changed' || e.eventAction === 'last update') updated = e.eventDate;
                });
            }
            let registrar = 'Desconhecido', org = 'N/A';
            if (json.entities) {
                json.entities.forEach((ent: any) => {
                    if (ent.roles && ent.roles.includes('registrar')) {
                        const fn = ent.vcardArray?.[1]?.find((x: any) => x[0] === 'fn');
                        if (fn) registrar = fn[3];
                    }
                    if (ent.roles && ent.roles.includes('registrant')) {
                         const fn = ent.vcardArray?.[1]?.find((x: any) => x[0] === 'fn');
                         if (fn) org = fn[3];
                    }
                });
            }
            let nameServers: string[] = [];
            if (json.nameservers) nameServers = json.nameservers.map((ns: any) => ns.ldhName).slice(0, 2);
            const formatDate = (d: string) => d ? new Date(d).toLocaleDateString('pt-BR') : 'N/A';
            return {
                created: created ? new Date(created).toISOString() : null,
                createdDisplay: formatDate(created),
                expiresDisplay: formatDate(expires),
                updatedDisplay: formatDate(updated),
                registrar, org, dnssec: json.secureDNS?.delegationSigned ? 'Signed' : 'Unsigned',
                nameServers
            };
        }
    } catch (e) { console.error("RDAP Error:", e); }
    return null;
};

// --- HELPER: SSL ---
const getSSLDetails = (hostname: string): Promise<any> => {
  return new Promise((resolve) => {
    const options = { host: hostname, port: 443, method: 'HEAD', agent: new https.Agent({ rejectUnauthorized: false }), timeout: 5000 };
    const req = https.request(options, (res) => {
      const cert = (res.socket as any).getPeerCertificate(true);
      if (cert && Object.keys(cert).length > 0) {
        const validTo = new Date(cert.valid_to);
        const validFrom = new Date(cert.valid_from);
        const now = new Date();
        resolve({
            valid: now >= validFrom && now <= validTo,
            issuer: cert.issuer.O || cert.issuer.CN || 'Desconhecido',
            validFrom: cert.valid_from,
            validTo: cert.valid_to,
            daysRemaining: Math.floor((validTo.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
        });
      } else { resolve({ valid: false }); }
    });
    req.on('error', () => resolve({ valid: false }));
    req.on('timeout', () => { req.destroy(); resolve({ valid: false }); });
    req.end();
  });
};

export async function POST(req: Request) {
  try {
    let FAMOUS_DOMAINS: string[] = [], DYNAMIC_DNS: string[] = [], PHISHING_DB: string[] = [];
    try {
        const lists = await loadSecurityLists();
        FAMOUS_DOMAINS = lists.famous.filter((d: string) => !IGNORED_BRANDS.some(brand => d.includes(brand)));
        DYNAMIC_DNS = lists.dyndns;
        PHISHING_DB = lists.phishing;
    } catch(e) {}

    const body = await req.json();
    let { domain: rawInput, forceRefresh } = body;

    if (!rawInput) return NextResponse.json({ error: 'Domínio inválido' }, { status: 400 });
    if (!/^https?:\/\//i.test(rawInput)) rawInput = 'http://' + rawInput;

    let hostname = '';
    let fullUrl = '';
    try {
        const parsed = new URL(rawInput);
        hostname = parsed.hostname.toLowerCase();
        fullUrl = parsed.href;
    } catch (e) { return NextResponse.json({ error: 'URL inválida' }, { status: 400 }); }

    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    let userId: number | null = null;
    if (token) { try { userId = (jwt.verify(token, SECRET_KEY) as any).id; } catch (e) {} }

    if (!forceRefresh && userId) {
      const cached = await prisma.scanResult.findFirst({
        where: { domain: hostname, userId: userId },
        orderBy: { scannedAt: 'desc' }
      });
      if (cached) return NextResponse.json({ cached: true, result: { ...cached, details: JSON.parse(cached.details) } });
    }

    // === ANÁLISE ===
    let riskScore = 0;
    const flags: any[] = [];
    const checks: any[] = [];
    let meta: any = { created: 'N/A', sslIssuer: 'N/A', sslExpires: 'N/A', registrar: 'N/A', org: 'N/A', dnssec: 'Unsigned', nameServers: [], redirectChain: [] };

    // 1. RDAP & IDADE
    const rdapInfo = await fetchRDAP(hostname);
    if (rdapInfo && rdapInfo.created) {
        meta.created = rdapInfo.createdDisplay;
        meta.expires = rdapInfo.expiresDisplay;
        meta.updated = rdapInfo.updatedDisplay;
        meta.registrar = rdapInfo.registrar;
        meta.org = rdapInfo.org;
        meta.dnssec = rdapInfo.dnssec;
        meta.nameServers = rdapInfo.nameServers;

        const createdDate = new Date(rdapInfo.created);
        const ageDays = (Date.now() - createdDate.getTime()) / (1000 * 60 * 60 * 24);
        
        let ageText = "";
        const years = Math.floor(ageDays / 365);
        const months = Math.floor((ageDays % 365) / 30);
        if (years > 0) ageText = `${years} ano${years > 1 ? 's' : ''} e ${months} m${months > 1 ? 'eses' : 'ês'}`;
        else if (months > 0) ageText = `${months} m${months > 1 ? 'eses' : 'ês'}`;
        else ageText = `${Math.floor(ageDays)} dias`;

        if (ageDays < 14) {
            riskScore += 40;
            flags.push({ type: 'WARNING', msg: `Domínio recém-criado (${ageText}).` });
            checks.push({ name: "Idade do Domínio", status: "fail", value: `${ageText} (Risco Alto)` });
        } else {
            checks.push({ name: "Idade do Domínio", status: "pass", value: ageText });
        }
        
        if (meta.org.toLowerCase().includes('privacy') || meta.org === 'N/A') checks.push({ name: "Dados do Proprietário", status: "info", value: "Privado" });
        else checks.push({ name: "Dados do Proprietário", status: "pass", value: "Público" });
    } else {
        checks.push({ name: "Registro WHOIS", status: "info", value: "Não disponível" });
    }

    // 2. PHISHING DB
    if (PHISHING_DB.length > 0 && PHISHING_DB.some(p => hostname === p || hostname.endsWith('.' + p))) {
        riskScore = 100;
        flags.push({ type: 'CRITICAL', msg: 'Listado em base de Phishing.' });
        checks.push({ name: "Base de Ameaças", status: "fail", value: "Malicioso" });
    } else {
        checks.push({ name: "Base de Ameaças", status: "pass", value: "Limpo" });
    }

    // 3. SSL
    const sslInfo = await getSSLDetails(hostname);
    if (sslInfo.valid) {
        meta.sslIssuer = sslInfo.issuer;
        meta.sslExpires = new Date(sslInfo.validTo).toLocaleDateString('pt-BR');
        checks.push({ name: "Certificado SSL", status: "pass", value: `Válido` });
    } else {
        riskScore += 40;
        checks.push({ name: "Certificado SSL", status: "fail", value: "Inválido" });
        flags.push({ type: 'DANGER', msg: 'Sem SSL seguro.' });
    }

    // 4. DNS
    try { await dns.resolve(hostname); checks.push({ name: "Resolução DNS", status: "pass", value: "Online" }); } 
    catch (e) { checks.push({ name: "Resolução DNS", status: "fail", value: "Offline" }); }

    if (DYNAMIC_DNS.length > 0 && DYNAMIC_DNS.some(d => hostname.endsWith(d))) {
        riskScore += 30;
        flags.push({ type: 'WARNING', msg: 'DNS Dinâmico.' });
    }

    // 5. CASCATA INTELIGENTE (CORREÇÃO AQUI)
    const chain = await traceRedirectChain(fullUrl);
    const optimizedChain = chain.reduce((acc: any[], curr: any) => {
        if (acc.length === 0) return [curr];
        const last = acc[acc.length - 1];
        
        try {
            const lastUrl = new URL(last.url);
            const currUrl = new URL(curr.url);

            // Normalização de Host
            const lastHost = lastUrl.hostname.replace(/^www\./, '');
            const currHost = currUrl.hostname.replace(/^www\./, '');
            
            // Normalização de Path (Remove barra final para comparar)
            const lastPath = lastUrl.pathname.replace(/\/$/, '');
            const currPath = currUrl.pathname.replace(/\/$/, '');

            // SÓ ACHATA se for:
            // 1. Mesmo Host (ex: google.com == www.google.com)
            // 2. MESMO Path (ex: /login == /login)
            // Isso permite que "httpbin.org/redir/3" -> "httpbin.org/redir/2" SEJAM vistos como saltos diferentes
            if (lastHost === currHost && lastPath === currPath) {
                 acc[acc.length - 1] = curr; // Substitui (Upgrade de protocolo apenas)
            } else {
                 acc.push(curr); // Mantém (Navegação ou Redirecionamento real)
            }
        } catch(e) {
            acc.push(curr);
        }
        return acc;
    }, []);

    meta.redirectChain = optimizedChain;
    
    const finalLink = optimizedChain[optimizedChain.length - 1].url;
    let finalHostVisual = '';
    try { finalHostVisual = new URL(finalLink).hostname; } catch(e){ finalHostVisual = finalLink; }

    if (optimizedChain.length > 1) {
        checks.push({ name: "Redirecionamento", status: "info", value: `-> ${finalHostVisual}` });
        
        // Se for muitos saltos (>3), alerta
        if (optimizedChain.length > 3) {
             flags.push({ type: 'SUSPICIOUS', msg: `Cadeia de redirecionamento longa (${optimizedChain.length - 1} saltos).` });
        }

        if (!finalHostVisual.includes(hostname.split('.')[0])) {
             flags.push({ type: 'INFO', msg: `Redireciona para site externo: ${finalHostVisual}` });
        }
    } else {
        checks.push({ name: "Redirecionamento", status: "pass", value: `Direto -> ${finalHostVisual}` });
    }

    try {
        const response = await axios.get(finalLink, { timeout: 5000, validateStatus: () => true, maxRedirects: 5 });
        const $ = cheerio.load(response.data);
        const hasLogin = $('input[type="password"]').length > 0;
        checks.push({ name: "Análise de Conteúdo", status: "pass", value: hasLogin ? "Login Detectado" : "Informativo" });
    } catch (e) {
        checks.push({ name: "Análise de Conteúdo", status: "info", value: "Não lido" });
    }

    // 6. TYPOSQUATTING
    const mainPart = hostname.split('.')[0];
    if (mainPart.length >= 4 && FAMOUS_DOMAINS.length > 0) {
        let typoFound = false;
        for (const famous of FAMOUS_DOMAINS) {
          const famousMain = famous.split('.')[0];
          if (!hostname.includes(famous) && famousMain.length > 3) {
            const dist = levenshtein.get(mainPart, famousMain);
            if (dist > 0 && dist <= 2 && Math.abs(mainPart.length - famousMain.length) <= 2) {
                riskScore += 100;
                flags.push({ type: 'CRITICAL', msg: `ALERTA MÁXIMO: Imita a marca oficial ${famous}` });
                checks.push({ name: "Verificação de Marca", status: "fail", value: "FALSIFICAÇÃO DETECTADA" });
                typoFound = true;
                break;
            }
          }
        }
        if (!typoFound) checks.push({ name: "Verificação de Marca", status: "pass", value: "Ok" });
    } else { checks.push({ name: "Verificação de Marca", status: "info", value: "Ignorado" }); }

    if (riskScore > 100) riskScore = 100;
    const finalDetails = { flags, checks, meta };

    if (userId) {
      await prisma.scanResult.create({
        data: { domain: hostname, riskScore, details: JSON.stringify(finalDetails), userId }
      });
    }

    return NextResponse.json({ 
        result: { domain: hostname, riskScore, scannedAt: new Date(), details: finalDetails }, 
        cached: false 
    });

  } catch (error) {
    console.error("SERVER ERROR:", error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}