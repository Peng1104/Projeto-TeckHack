'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Shield, LogOut, Settings, Home, ExternalLink, AlertTriangle, X, CheckCircle, Calendar, Lock, Globe, Server, Info, XCircle, Network, ArrowRight, Download } from 'lucide-react';

export default function Dashboard() {
  const [scans, setScans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedScan, setSelectedScan] = useState<any>(null);
  const router = useRouter();

  useEffect(() => {
    fetch('/api/user/dashboard')
      .then(res => { if (res.status === 401) router.push('/login'); return res.json(); })
      .then(data => { setScans(data.scans || []); setLoading(false); });
  }, []);

  const handleLogout = () => {
    document.cookie = 'token=; Max-Age=0; path=/';
    document.cookie = 'username=; Max-Age=0; path=/';
    router.push('/login');
  };

  const getScanDetails = (scan: any) => {
      if (!scan || !scan.details) return {};
      try { return typeof scan.details === 'string' ? JSON.parse(scan.details) : scan.details; } catch (e) { return {}; }
  };

  // --- EXPORTAÇÃO EXCEL/CSV ---
  const handleExportCSV = () => {
    if (scans.length === 0) return;

    const SEP = ';'; // Separador para Excel PT-BR
    const headers = [
        "Dominio", 
        "Data da Analise", 
        "Score de Risco", 
        "Status",
        "Criado Em", 
        "Expira Em", 
        "Registrador", 
        "Organizacao", 
        "Pais",
        "DNS Name Servers",
        "DNSSEC",
        "SSL Emissor", 
        "SSL Validade",
        "Rota de Redirecionamento Completa",
        "Lista de Ameaças (Flags)",
        "Auditoria Tecnica (Checks)"
    ];
    
    const rows = scans.map(scan => {
        const d = getScanDetails(scan);
        const meta = d.meta || {};
        
        let redirectPath = "Direto";
        if (meta.redirectChain && meta.redirectChain.length > 0) {
            redirectPath = meta.redirectChain.map((step: any) => step.url).join(" -> ");
        }

        const dnsServers = meta.nameServers ? meta.nameServers.join(" | ") : "N/A";
        const flags = d.flags ? d.flags.map((f: any) => `[${f.type}] ${f.msg}`).join(" | ") : "Nenhuma";
        const checks = d.checks ? d.checks.map((c: any) => `${c.name}: ${c.value} (${c.status})`).join(" | ") : "N/A";

        return [
            scan.domain,
            new Date(scan.scannedAt).toLocaleString(),
            `${scan.riskScore}%`.replace('.', ','),
            scan.riskScore > 50 ? "PERIGOSO" : "SEGURO",
            meta.created || "N/A",
            meta.expires || "N/A",
            meta.registrar || "N/A",
            meta.org || "N/A",
            meta.country || "N/A",
            dnsServers,
            meta.dnssec || "N/A",
            meta.sslIssuer || "N/A",
            meta.sslExpires || "N/A",
            redirectPath,
            flags,
            checks
        ].map(field => {
            const stringField = String(field || '').replace(/(\r\n|\n|\r)/gm, " ");
            return `"${stringField.replace(/"/g, '""')}"`; 
        }).join(SEP);
    });

    const csvContent = '\uFEFF' + [headers.join(SEP), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `relatorio_domain_guard_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Helpers para exibir redirecionamento na tabela
  const getRedirectSummary = (scan: any) => {
      const details = getScanDetails(scan);
      const chain = details.meta?.redirectChain;
      if (chain && chain.length > 1) {
          const hops = chain.length - 1;
          const finalUrl = chain[chain.length - 1].url;
          let finalHostname = '';
          try { finalHostname = new URL(finalUrl).hostname; } catch(e) { finalHostname = finalUrl; }
          return { hasRedirect: true, hops, finalHostname };
      }
      return { hasRedirect: false };
  };

  const safeCount = scans.filter(s => s.riskScore < 50).length;
  const riskCount = scans.filter(s => s.riskScore >= 50).length;
  const chartData = [
    { name: 'Seguros', value: safeCount, color: '#22c55e' },
    { name: 'Suspeitos', value: riskCount, color: '#ef4444' },
  ];

  return (
    <div className="min-h-screen bg-slate-900 text-white flex font-sans">
      
      {/* --- MODAL DETALHADO --- */}
      {selectedScan && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-slate-800 rounded-xl border border-slate-700 w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl">
            
            <div className="p-6 border-b border-slate-700 flex justify-between items-start bg-slate-900/50 sticky top-0 z-10 backdrop-blur">
              <div>
                <h2 className="text-2xl font-bold text-white mb-1">{selectedScan.domain}</h2>
                <p className="text-sm text-gray-400">Analisado em: {new Date(selectedScan.scannedAt).toLocaleString()}</p>
              </div>
              <button onClick={() => setSelectedScan(null)} className="text-gray-400 hover:text-white p-2 bg-slate-800 rounded-full hover:bg-slate-700 transition">
                <X size={24} />
              </button>
            </div>

            <div className="p-6 space-y-6">
              
              {/* Placar */}
              <div className="flex items-center gap-6 bg-slate-900 p-5 rounded-lg border border-slate-700">
                 <div className={`text-5xl font-black ${selectedScan.riskScore > 50 ? 'text-red-500' : 'text-green-500'}`}>
                    {selectedScan.riskScore}%
                 </div>
                 <div>
                    <h3 className="font-bold text-xl">Nível de Risco Global</h3>
                    <p className="text-sm text-gray-400 mt-1">
                        {selectedScan.riskScore > 70 ? 'Crítico. Evite acessar este site.' : 
                         selectedScan.riskScore > 30 ? 'Atenção. Verifique os alertas.' : 'Site aparentemente seguro.'}
                    </p>
                 </div>
              </div>

              {/* Metadados Rápidos */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                 <div className="bg-slate-700/30 p-4 rounded border border-slate-600">
                    <div className="flex items-center gap-2 text-cyan-400 mb-2 text-xs font-bold uppercase"><Calendar size={14}/> Criado em</div>
                    <div className="text-white font-medium">{getScanDetails(selectedScan).meta?.created || 'N/A'}</div>
                 </div>
                 <div className="bg-slate-700/30 p-4 rounded border border-slate-600">
                    <div className="flex items-center gap-2 text-cyan-400 mb-2 text-xs font-bold uppercase"><Lock size={14}/> Emissor SSL</div>
                    <div className="text-white font-medium truncate" title={getScanDetails(selectedScan).meta?.sslIssuer}>
                        {getScanDetails(selectedScan).meta?.sslIssuer || 'N/A'}
                    </div>
                 </div>
                 <div className="bg-slate-700/30 p-4 rounded border border-slate-600">
                    <div className="flex items-center gap-2 text-cyan-400 mb-2 text-xs font-bold uppercase"><Globe size={14}/> Validade SSL</div>
                    <div className="text-white font-medium">{getScanDetails(selectedScan).meta?.sslExpires || 'N/A'}</div>
                 </div>
              </div>

              {/* --- CASCATA DE REDIRECIONAMENTOS VISUAL --- */}
              {getScanDetails(selectedScan).meta?.redirectChain && getScanDetails(selectedScan).meta.redirectChain.length > 1 && (
                 <div className="bg-slate-900/50 p-5 rounded-lg border border-slate-700">
                    <h3 className="font-bold text-lg mb-4 flex items-center gap-2 text-white">
                        <Network size={18} className="text-yellow-400"/> Rastreamento de Redirecionamentos
                    </h3>
                    <div className="space-y-0 relative pl-2">
                        <div className="absolute left-[19px] top-2 bottom-6 w-0.5 bg-slate-700"></div>
                        {getScanDetails(selectedScan).meta.redirectChain.map((step: any, i: number) => (
                            <div key={i} className="relative flex items-start gap-3 pb-4 last:pb-0">
                                <div className={`mt-1 w-3 h-3 rounded-full shrink-0 z-10 border-2 border-slate-800 ${
                                    i === 0 ? 'bg-cyan-500' : 
                                    i === getScanDetails(selectedScan).meta.redirectChain.length - 1 ? 'bg-green-500' : 'bg-yellow-500'
                                }`}></div>
                                <div className="flex-1 bg-slate-800 p-3 rounded border border-slate-700 text-sm overflow-hidden">
                                    <div className="flex justify-between items-center mb-1">
                                        <span className="font-bold text-xs uppercase tracking-wider text-gray-400">
                                            {i === 0 ? 'Origem' : i === getScanDetails(selectedScan).meta.redirectChain.length - 1 ? 'Destino Final' : `Salto #${i}`}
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
              )}

              {/* --- DETALHES DO REGISTRO (WHOIS) --- */}
              {getScanDetails(selectedScan).meta?.registrar && (
                <div className="bg-slate-900/50 p-5 rounded-lg border border-slate-700">
                    <h3 className="font-bold text-lg mb-4 flex items-center gap-2 text-white">
                        <Server size={18} className="text-cyan-400"/> Detalhes do Registro
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-y-6 gap-x-12 text-sm">
                        <div className="space-y-3">
                            <p className="text-gray-500 uppercase text-[10px] font-bold tracking-wider border-b border-slate-700 pb-1 mb-2">Registrador</p>
                            <div className="flex justify-between"><span className="text-gray-400">Nome:</span><span className="text-white font-medium">{getScanDetails(selectedScan).meta.registrar}</span></div>
                            <div className="flex justify-between"><span className="text-gray-400">Abuso Email:</span><span className="text-cyan-400 truncate max-w-[150px]">{getScanDetails(selectedScan).meta.abuseEmail || '-'}</span></div>
                        </div>
                        <div className="space-y-3">
                            <p className="text-gray-500 uppercase text-[10px] font-bold tracking-wider border-b border-slate-700 pb-1 mb-2">Infraestrutura</p>
                            <div className="flex flex-col gap-1"><span className="text-gray-400 mb-1">Name Servers:</span>{getScanDetails(selectedScan).meta.nameServers?.map((ns:string,i:number)=><span key={i} className="text-cyan-400 font-mono text-xs">{ns}</span>) || <span className="text-gray-500">-</span>}</div>
                        </div>
                    </div>
                </div>
              )}

              {/* --- AUDITORIA E FLAGS --- */}
              <div>
                <h3 className="font-bold text-lg mb-3 flex items-center gap-2"><Shield size={18}/> Auditoria</h3>
                <div className="space-y-2">
                    {getScanDetails(selectedScan).checks ? (
                        getScanDetails(selectedScan).checks.map((check: any, i: number) => (
                            <div key={i} className="flex justify-between items-center p-3 bg-slate-900/50 rounded border border-slate-700">
                                <span className="text-gray-300 font-medium">{check.name}</span>
                                <div className="flex items-center gap-2">
                                    <span className="text-sm text-gray-500 mr-2">{check.value}</span>
                                    {check.status === 'pass' && <CheckCircle size={18} className="text-green-500"/>}
                                    {check.status === 'fail' && <XCircle size={18} className="text-red-500"/>}
                                    {check.status === 'info' && <Info size={18} className="text-blue-400"/>}
                                </div>
                            </div>
                        ))
                    ) : (<p className="text-gray-500 italic text-sm py-2">Dados indisponíveis.</p>)}
                </div>
              </div>

              {getScanDetails(selectedScan).flags && getScanDetails(selectedScan).flags.length > 0 && (
                  <div className="mt-4 p-4 bg-red-900/10 border border-red-900/30 rounded">
                    <h4 className="text-red-400 font-bold mb-2 text-sm flex items-center gap-2"><AlertTriangle size={14}/> Alertas:</h4>
                    {getScanDetails(selectedScan).flags.map((f:any, i:number) => <div key={i} className="text-red-200 text-sm">• {f.msg}</div>)}
                  </div>
              )}

            </div>
          </div>
        </div>
      )}

      <aside className="w-64 bg-slate-800 border-r border-slate-700 flex flex-col p-6 fixed h-full z-10">
        <h1 className="text-2xl font-bold text-cyan-400 mb-10 flex items-center gap-2"><Shield /> DomainGuard</h1>
        <nav className="flex-1 space-y-4">
          <Link href="/" className="flex items-center gap-3 text-gray-400 hover:text-white p-2 rounded hover:bg-slate-700 transition"><Home size={20} /> Início</Link>
          <div className="flex items-center gap-3 text-cyan-400 bg-slate-700/50 p-2 rounded cursor-default"><ExternalLink size={20} /> Dashboard</div>
          <Link href="/settings" className="flex items-center gap-3 text-gray-400 hover:text-white p-2 rounded hover:bg-slate-700 transition"><Settings size={20} /> Configurações</Link>
        </nav>
        <button onClick={handleLogout} className="flex items-center gap-3 text-red-400 hover:text-red-300 p-2 mt-auto transition"><LogOut size={20} /> Sair</button>
      </aside>

      <main className="ml-64 flex-1 p-8">
        <h2 className="text-3xl font-bold mb-8">Painel de Controle</h2>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          <div className="bg-slate-800 p-6 rounded-lg border border-slate-700">
            <h3 className="text-lg font-bold mb-4 text-gray-300">Estatísticas</h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={chartData} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                    {chartData.map((entry, index) => (<Cell key={`cell-${index}`} fill={entry.color} />))}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155' }} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="bg-slate-800 p-6 rounded-lg border border-slate-700 lg:col-span-2">
             <h3 className="text-lg font-bold mb-4 text-gray-300 flex items-center gap-2"><AlertTriangle className="text-yellow-500"/> Entenda os Riscos</h3>
             <div className="space-y-4 text-gray-400 text-sm">
              <p><strong className="text-white">Score &gt; 70%:</strong> Domínio com características críticas de phishing.</p>
              <p><strong className="text-white">Typosquatting:</strong> Tentativa de imitar marcas famosas visualmente.</p>
              <p><strong className="text-white">SSL Inexistente:</strong> Sites de login sem cadeado (HTTPS) são interceptáveis.</p>
            </div>
          </div>
        </div>

        <div className="bg-slate-800 rounded-lg border border-slate-700 overflow-hidden">
          <div className="p-6 border-b border-slate-700 flex justify-between items-center">
            <h3 className="text-xl font-bold">Histórico de Verificações</h3>
            
            {/* BOTÃO DE EXPORTAÇÃO */}
            <button onClick={handleExportCSV} className="bg-cyan-600 hover:bg-cyan-500 text-white px-4 py-2 rounded text-sm flex items-center gap-2 transition shadow-lg shadow-cyan-900/20 font-bold">
                <Download size={16}/> Exportar Relatório (CSV)
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-gray-400">
              <thead className="bg-slate-900 text-gray-200 uppercase text-xs">
                <tr>
                  <th className="px-6 py-3">Data</th>
                  <th className="px-6 py-3">Domínio Pesquisado</th>
                  <th className="px-6 py-3">Rota / Destino</th>
                  <th className="px-6 py-3">Risco</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (<tr><td colSpan={4} className="text-center py-8">Carregando...</td></tr>) : 
                 scans.length === 0 ? (<tr><td colSpan={4} className="text-center py-8">Nenhum histórico.</td></tr>) : (
                  scans.map((scan) => {
                      const redirectInfo = getRedirectSummary(scan);
                      return (
                      <tr key={scan.id} onClick={() => setSelectedScan(scan)} className="border-b border-slate-700 hover:bg-slate-700/50 transition cursor-pointer group">
                        <td className="px-6 py-4">{new Date(scan.scannedAt).toLocaleDateString()}</td>
                        <td className="px-6 py-4 font-medium text-white group-hover:text-cyan-400 transition">{scan.domain}</td>
                        <td className="px-6 py-4 text-sm">
                            {redirectInfo.hasRedirect ? (
                                <div className="flex flex-col">
                                    <span className="text-yellow-400 font-bold flex items-center gap-1 text-xs"><Network size={12}/> {redirectInfo.hops} saltos</span>
                                    <span className="text-gray-500 text-xs flex items-center gap-1 truncate max-w-[150px]"><ArrowRight size={10}/> {redirectInfo.finalHostname}</span>
                                </div>
                            ) : (<span className="text-gray-600 text-xs">Direto</span>)}
                        </td>
                        <td className="px-6 py-4">
                          <span className={`px-2 py-1 rounded text-xs font-bold ${scan.riskScore > 50 ? 'bg-red-500/20 text-red-400' : 'bg-green-500/20 text-green-400'}`}>{scan.riskScore}%</span>
                        </td>
                      </tr>
                    )})
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}