import axios from 'axios';

// 1. Top 1000 Sites (Legítimos) - Fonte: MISP / Cisco Umbrella
const URL_FAMOUS_DOMAINS = 'https://raw.githubusercontent.com/MISP/misp-warninglists/main/lists/cisco_top1000/list.json';

// 2. DNS Dinâmico (Infraestrutura suspeita) - Fonte: MISP
const URL_DYNDNS = 'https://raw.githubusercontent.com/MISP/misp-warninglists/main/lists/dynamic-dns/list.json';

// 3. Phishing Ativo - Fonte: Phishing.Database (Mitchell Krogza) - Texto Puro
const URL_PHISHING = 'https://raw.githubusercontent.com/mitchellkrogza/Phishing.Database/master/phishing-domains-ACTIVE.txt';

// Cache em memória
let cachedFamousDomains: string[] = [];
let cachedDynDns: string[] = [];
let cachedPhishing: string[] = [];

// --- LISTAS DE FALLBACK (Sempre serão incluídas na análise) ---
const FALLBACK_FAMOUS = [
  'google.com', 'facebook.com', 'amazon.com', 'apple.com', 'microsoft.com', 'netflix.com', 
  'instagram.com', 'twitter.com', 'linkedin.com', 'paypal.com', 'whatsapp.com', 'youtube.com',
  'tiktok.com', 'pinterest.com', 'reddit.com', 'globo.com', 'uol.com.br', 'itau.com.br', 
  'bradesco.com.br', 'nubank.com.br', 'caixa.gov.br', 'gov.br', 'mercadolivre.com.br',
  'santander.com.br', 'bb.com.br', 'correios.com.br', 'cloudflare.com', 'bing.com'
];

const FALLBACK_DYNDNS = ['no-ip', 'dyndns', 'duckdns', 'zapto', 'servehttp', 'ddns', 'hopto', 'glitch.me', 'herokuapp.com', 'ngrok.io'];

const FALLBACK_PHISHING = [
  'test-phishing.com', 
  'account-verify-apple.com', 
  'secure-login-paypal.net',
  'testsafebrowsing.appspot.com' // URL de teste do Google
];

export async function loadSecurityLists() {
  if (cachedFamousDomains.length > 0 && cachedDynDns.length > 0 && cachedPhishing.length > 0) {
    return { famous: cachedFamousDomains, dyndns: cachedDynDns, phishing: cachedPhishing };
  }

  console.log("🔄 Baixando e mesclando listas de segurança...");

  // Função Genérica para Baixar + Processar + Mesclar
  const fetchAndMerge = async (url: string, type: 'json' | 'text', fallback: string[], name: string) => {
    let downloaded: string[] = [];

    try {
      const res = await axios.get(url, { timeout: 10000 }); // Timeout de 10s

      if (type === 'json') {
        // Lógica para JSON (MISP)
        if (res.data && Array.isArray(res.data.list)) {
          downloaded = res.data.list.map((i: string) => i.startsWith('.') ? i.substring(1) : i);
        }
      } else {
        // Lógica para Texto Puro (Phishing Database)
        // Divide por linha, limpa espaços e remove comentários (#)
        downloaded = res.data
            .split('\n')
            .map((d: string) => d.trim())
            .filter((d: string) => d.length > 0 && !d.startsWith('#'));
      }
      console.log(`⬇️ [${name}] Download concluído: ${downloaded.length} itens.`);
    
    } catch (error) {
      console.warn(`⚠️ [${name}] Falha no download. Usando apenas lista local.`);
      // Em caso de erro, 'downloaded' continua vazio [], então o merge usará apenas o fallback
    }

    const combined = [...downloaded, ...fallback];

    const uniqueSet = new Set(combined.map(d => d.toLowerCase()));
    const finalArray = Array.from(uniqueSet);

    console.log(`✅ [${name}] Lista Final Pronta: ${finalArray.length} itens únicos.`);
    return finalArray;
  };

  // Executa as 3 requisições em paralelo para ser rápido
  const [famous, dyndns, phishing] = await Promise.all([
    fetchAndMerge(URL_FAMOUS_DOMAINS, 'json', FALLBACK_FAMOUS, "Famous Domains"),
    fetchAndMerge(URL_DYNDNS, 'json', FALLBACK_DYNDNS, "Dynamic DNS"),
    fetchAndMerge(URL_PHISHING, 'text', FALLBACK_PHISHING, "Phishing DB")
  ]);

  // Atualiza o cache
  cachedFamousDomains = famous;
  cachedDynDns = dyndns;
  cachedPhishing = phishing;

  return { famous, dyndns, phishing };
}