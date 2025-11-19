'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Shield, AlertTriangle, CheckCircle, Search, RefreshCw, ArrowLeft, Lock, Globe, Calendar, Server, XCircle, Info, Network, Clock, ArrowRight, X } from 'lucide-react';

export default function Home() {
  const [domain, setDomain] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [showRedirects, setShowRedirects] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [username, setUsername] = useState('');

  useEffect(() => {
    const getCookie = (name: string) => {
      const value = `; ${document.cookie}`;
      const parts = value.split(`; ${name}=`);
      if (parts.length === 2) return parts.pop()?.split(';').shift();
      return null;
    };
    const token = getCookie('token');
    const userCookie = getCookie('username');
    if (token) {
      setIsLoggedIn(true);
      if (userCookie) setUsername(decodeURIComponent(userCookie));
      else { try { setUsername(JSON.parse(atob(token.split('.')[1])).username); } catch(e){} }
    }
  }, []);

  const handleLogout = () => {
    document.cookie = 'token=; Max-Age=0; path=/';
    document.cookie = 'username=; Max-Age=0; path=/';
    window.location.reload();
  };

  const handleScan = async (force = false) => {
    if (!domain) return;
    setLoading(true);
    setErrorMsg('');
    setResult(null);
    setShowRedirects(false);
    try {
        const res = await fetch('/api/scan', {
            method: 'POST',
            body: JSON.stringify({ domain, forceRefresh: force })
        });
        if (!res.ok) throw new Error('Erro ao conectar com o servidor.');
        const data = await res.json();
        setResult(data);
    } catch(e: any) { 
        console.error(e);
        setErrorMsg('O servidor demorou para responder. Tente novamente.');
    } finally { setLoading(false); }
  };

  const resetSearch = () => {
    setResult(null);
    setDomain('');
    setErrorMsg('');
    setShowRedirects(false);
  };

  const getRedirectInfo = () => {
    const chain = result?.result?.details?.meta?.redirectChain;
    if (chain && chain.length > 0) {
        const finalUrl = chain[chain.length - 1].url;
        let finalHost = '';
        try { finalHost = new URL(finalUrl).hostname; } catch(e) { finalHost = finalUrl; }
        
        return { 
            has: chain.length > 1, 
            hops: chain.length - 1, 
            finalHost, 
            chain 
        };
    }
    return { has: false, chain: [], finalHost: '' };
  };

  const redInfo = getRedirectInfo();

  return (
    <div className="min-h-screen bg-slate-900 text-white p-8 font-sans">
      
      {/* MODAL DE REDIRECIONAMENTOS */}
      {showRedirects && redInfo.has && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-slate-800 rounded-xl border border-slate-700 w-full max-w-2xl shadow-2xl overflow-hidden">
                <div className="p-5 border-b border-slate-700 flex justify-between items-center bg-slate-900/50">
                    <h3 className="font-bold text-lg flex items-center gap-2 text-white">
                        <Network size={20} className="text-yellow-400"/> Rastreamento de Redirecionamentos
                    </h3>
                    <button onClick={() => setShowRedirects(false)} className="p-2 hover:bg-slate-700 rounded-full text-gray-400 hover:text-white transition">
                        <X size={20}/>
                    </button>
                </div>
                <div className="p-6 bg-slate-900/30">
                    <div className="space-y-0 relative pl-2">
                        <div className="absolute left-[19px] top-2 bottom-6 w-0.5 bg-slate-700"></div>
                        {redInfo.chain.map((step: any, i: number) => (
                            <div key={i} className="relative flex items-start gap-3 pb-4 last:pb-0">
                                <div className={`mt-1 w-3 h-3 rounded-full shrink-0 z-10 border-2 border-slate-800 ${
                                    i === 0 ? 'bg-cyan-500' : 
                                    i === redInfo.chain.length - 1 ? 'bg-green-500' : 'bg-yellow-500'
                                }`}></div>
                                <div className="flex-1 bg-slate-800 p-3 rounded border border-slate-700 text-sm overflow-hidden">
                                    <div className="flex justify-between items-center mb-1">
                                        <span className="font-bold text-xs uppercase tracking-wider text-gray-400">
                                            {i === 0 ? 'Origem' : i === redInfo.chain.length - 1 ? 'Destino Final' : `Salto #${i}`}
                                        </span>
                                        <span className={`text-xs font-mono px-2 py-0.5 rounded ${
                                            step.status >= 300 && step.status < 400 ? 'bg-yellow-900/30 text-yellow-400' : 'bg-green-900/30 text-green-400'
                                        }`}>HTTP {step.status}</span>
                                    </div>
                                    <a href={step.url} target="_blank" rel="noopener noreferrer" className="text-cyan-400 hover:underline truncate block" title={step.url}>{step.url}</a>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
      )}

      <header className="flex justify-between items-center mb-12">
        <h1 className="text-2xl font-bold text-cyan-400 flex items-center gap-2"><Shield /> DomainGuard</h1>
        <div className="flex items-center gap-4">
          {isLoggedIn ? (
            <>
              <span className="text-gray-300 hidden sm:inline">Olá, <span className="text-cyan-400 font-bold capitalize">{username}</span></span>
              <Link href="/dashboard" className="bg-cyan-600 px-4 py-2 rounded hover:bg-cyan-500 font-medium transition">Dashboard</Link>
              <button onClick={handleLogout} className="text-red-400 hover:text-red-300 font-medium transition">Logout</button>
            </>
          ) : (
            <>
              <Link href="/login" className="text-gray-300 hover:text-white transition">Login</Link>
              <Link href="/register" className="bg-cyan-600 px-4 py-2 rounded hover:bg-cyan-500 transition">Register</Link>
            </>
          )}
        </div>
      </header>

      <main className="max-w-5xl mx-auto">
        {errorMsg && <div className="mb-8 p-4 bg-red-500/20 border border-red-500 text-red-200 rounded-lg flex items-center gap-3 animate-fade-in"><AlertTriangle /> <span>{errorMsg}</span></div>}

        {!result ? (
          <div className="text-center mt-20 animate-fade-in">
            <h2 className="text-4xl font-bold mb-4">Verifique a segurança de qualquer site</h2>
            <p className="text-gray-400 mb-8">Analise DNS, SSL, Whois, Redirecionamentos e Phishing.</p>
            <div className="flex gap-2 mb-8 max-w-2xl mx-auto">
              <div className="relative flex-1"><Globe className="absolute left-4 top-4 text-gray-500" /><input type="text" value={domain} onChange={(e) => setDomain(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleScan(false)} placeholder="Ex: google.com, loja-oferta.net" className="w-full p-4 pl-12 rounded-l-lg bg-slate-800 border border-slate-700 text-white focus:border-cyan-500 outline-none transition" /></div>
              <button onClick={() => handleScan(false)} disabled={loading} className="bg-cyan-500 text-slate-900 font-bold px-8 rounded-r-lg hover:bg-cyan-400 transition disabled:opacity-50 flex items-center gap-2">{loading ? <RefreshCw className="animate-spin"/> : <Search />} {loading ? 'Analisando...' : 'Enviar'}</button>
            </div>
            <div className="flex justify-center gap-8 text-sm text-gray-500 mt-12">
              <div className="flex items-center gap-2"><Lock size={16}/> SSL Check</div>
              <div className="flex items-center gap-2"><Network size={16}/> Redirect Trace</div>
              <div className="flex items-center gap-2"><AlertTriangle size={16}/> Phishing AI</div>
            </div>
          </div>
        ) : (
          <div className="animate-slide-up">
            <div className="flex justify-between items-center mb-6">
                <button onClick={resetSearch} className="flex items-center gap-2 text-gray-400 hover:text-white transition"><ArrowLeft size={20} /> Nova Pesquisa</button>
                {result.cached && (<div className="flex items-center gap-4 bg-yellow-900/30 border border-yellow-700/50 px-4 py-2 rounded-lg text-sm text-yellow-200"><span>Cache de: {new Date(result.result.scannedAt).toLocaleString()}</span><button onClick={() => handleScan(true)} className="underline hover:text-white flex items-center gap-1"><RefreshCw size={14} className={loading ? 'animate-spin' : ''}/> Atualizar</button></div>)}
            </div>

            <div className="bg-slate-800 rounded-xl border border-slate-700 p-8 mb-6 shadow-lg relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-500/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none"></div>
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative z-10">
                    <div>
                        <h2 className="text-4xl font-bold mb-2 tracking-tight">{result.result.domain}</h2>
                        <p className="text-gray-400 flex items-center gap-2"><Shield size={16} className={result.result.riskScore > 50 ? "text-red-500" : "text-green-500"}/> Análise de segurança completa.</p>
                    </div>
                    <div className={`flex items-center gap-4 px-6 py-4 rounded-xl border backdrop-blur-md ${result.result.riskScore > 70 ? 'bg-red-500/10 border-red-500 text-red-400' : result.result.riskScore > 30 ? 'bg-yellow-500/10 border-yellow-500 text-yellow-400' : 'bg-green-500/10 border-green-500 text-green-400'}`}>
                        <div className="text-right"><div className="text-xs uppercase font-bold tracking-wider opacity-80">Risco</div><div className="text-3xl font-black">{result.result.riskScore}%</div></div>
                        {result.result.riskScore > 70 ? <AlertTriangle size={40}/> : <CheckCircle size={40}/>}
                    </div>
                </div>

                {result.result.details?.meta && (
                    <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mt-8 border-t border-slate-700 pt-6">
                        <div className="bg-slate-900/50 p-3 rounded border border-slate-700/50">
                            <div className="flex items-center gap-2 text-gray-400 mb-1 text-xs font-bold uppercase"><Calendar size={14}/> Registrado</div>
                            <div className="font-medium text-white">{result.result.details.meta.created || 'N/A'}</div>
                        </div>
                        <div className="bg-slate-900/50 p-3 rounded border border-slate-700/50">
                            <div className="flex items-center gap-2 text-gray-400 mb-1 text-xs font-bold uppercase"><Clock size={14}/> Expira</div>
                            <div className="font-medium text-white">{result.result.details.meta.expires || 'N/A'}</div>
                        </div>
                        <div className="bg-slate-900/50 p-3 rounded border border-slate-700/50">
                            <div className="flex items-center gap-2 text-gray-400 mb-1 text-xs font-bold uppercase"><Globe size={14}/> Registrador</div>
                            <div className="font-medium text-white truncate" title={result.result.details.meta.registrar}>{result.result.details.meta.registrar || 'N/A'}</div>
                        </div>
                        <div className="bg-slate-900/50 p-3 rounded border border-slate-700/50">
                            <div className="flex items-center gap-2 text-gray-400 mb-1 text-xs font-bold uppercase"><Lock size={14}/> SSL</div>
                            <div className="font-medium text-white truncate" title={result.result.details.meta.sslIssuer}>{result.result.details.meta.sslIssuer || 'Inválido'}</div>
                        </div>

                        {/* CARD INTERATIVO: ROTA */}
                        <div 
                            onClick={() => redInfo.has && setShowRedirects(true)}
                            className={`p-3 rounded border transition relative group ${
                                redInfo.has 
                                ? 'bg-yellow-900/10 border-yellow-500/50 cursor-pointer hover:bg-yellow-900/20 hover:shadow-lg hover:shadow-yellow-900/10' 
                                : 'bg-slate-900/50 border-slate-700/50 cursor-default'
                            }`}
                        >
                            <div className={`flex items-center gap-2 mb-1 text-xs font-bold uppercase ${redInfo.has ? 'text-yellow-400' : 'text-gray-400'}`}>
                                <Network size={14}/> Rota
                            </div>
                            <div className="font-medium text-white truncate flex items-center justify-between">
                                {redInfo.has ? (
                                    <>
                                      <span title={`Destino: ${redInfo.finalHost}`}>{redInfo.hops} saltos &rarr;</span>
                                      <Info size={14} className="text-yellow-400 opacity-50 group-hover:opacity-100"/>
                                    </>
                                ) : (
                                    // MUDANÇA AQUI: Mostra "Direto -> [Host Final]"
                                    <span title={`Destino: ${redInfo.finalHost}`} className="flex items-center gap-1">
                                        Direto <ArrowRight size={10} className="opacity-50"/> {redInfo.finalHost}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {result.result.details?.meta?.nameServers?.length > 0 && (
                    <div className="mt-4 pt-4 border-t border-slate-700/50 flex flex-wrap items-center gap-3">
                        <div className="text-xs font-bold text-cyan-400 uppercase flex items-center gap-1"><Network size={14}/> DNS:</div>
                        {result.result.details.meta.nameServers.map((ns: string, i: number) => (
                            <span key={i} className="text-xs bg-cyan-900/20 text-cyan-200 border border-cyan-900/50 px-2 py-1 rounded font-mono">{ns.toLowerCase()}</span>
                        ))}
                    </div>
                )}
            </div>

            {/* (Resto mantido) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 h-full">
                    <h3 className="text-xl font-bold mb-6 flex items-center gap-2 text-red-400"><AlertTriangle/> Ameaças Detectadas</h3>
                    <div className="space-y-3">
                        {!result.result.details.flags || result.result.details.flags.length === 0 ? (
                            <div className="text-green-400 flex flex-col items-center justify-center py-8 gap-3 bg-green-900/5 rounded-lg border border-green-900/20 border-dashed"><CheckCircle size={40} className="opacity-50"/> <span>Nenhuma ameaça crítica encontrada.</span></div>
                        ) : (
                            result.result.details.flags.map((flag: any, i: number) => (
                                <div key={i} className={`p-4 rounded-lg border flex items-start gap-3 shadow-sm ${flag.type === 'CRITICAL' || flag.type === 'DANGER' ? 'bg-red-900/20 border-red-500/30 text-red-200' : flag.type === 'WARNING' ? 'bg-yellow-900/20 border-yellow-500/30 text-yellow-200' : 'bg-slate-700/50 border-slate-600 text-gray-300'}`}>
                                    <AlertTriangle size={18} className="mt-0.5 shrink-0"/><div><span className="text-xs font-bold px-2 py-0.5 rounded bg-black/20 border border-white/5 mb-1 inline-block">{flag.type}</span><p className="text-sm leading-relaxed">{flag.msg}</p></div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
                <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 h-full">
                    <h3 className="text-xl font-bold mb-6 flex items-center gap-2 text-cyan-400"><Shield/> Auditoria Técnica</h3>
                    <div className="space-y-3">
                         {result.result.details.checks ? (
                            result.result.details.checks.map((check: any, i: number) => (
                                <div key={i} className="flex justify-between items-center p-3 bg-slate-900/50 rounded border border-slate-700/50 hover:border-slate-600 transition">
                                    <span className="text-gray-300 font-medium text-sm">{check.name}</span>
                                    <div className="flex items-center gap-3"><span className="text-xs text-gray-500 uppercase hidden sm:block max-w-[150px] truncate text-right">{check.value}</span>{check.status === 'pass' && <CheckCircle size={18} className="text-green-500 shrink-0"/>}{check.status === 'fail' && <XCircle size={18} className="text-red-500 shrink-0"/>}{check.status === 'info' && <Info size={18} className="text-blue-400 shrink-0"/>}{check.status === 'error' && <AlertTriangle size={18} className="text-gray-500 shrink-0"/>}</div>
                                </div>
                            ))
                         ) : (<p className="text-gray-500 text-center py-4">Detalhes indisponíveis.</p>)}
                    </div>
                </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}