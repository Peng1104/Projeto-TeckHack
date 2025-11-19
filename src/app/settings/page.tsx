'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { User, Trash2, ArrowLeft, Home, Save } from 'lucide-react';

export default function Settings() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [history, setHistory] = useState<any[]>([]);
  
  const [msg, setMsg] = useState('');

  // Carregar dados iniciais (precisaria de uma rota GET /profile, mas vamos usar cookies/dashboard data simplificado)
  useEffect(() => {
    // Busca histórico para listar na opção de deletar
    fetch('/api/user/dashboard').then(r => r.json()).then(d => {
        if(d.scans) setHistory(d.scans);
    });
  }, []);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/user/settings', {
      method: 'PUT',
      body: JSON.stringify({ username, email, password, newPassword })
    });
    if (res.ok) setMsg('Perfil atualizado com sucesso!');
    else {
        const data = await res.json();
        setMsg(data.error || 'Erro ao atualizar.');
    }
  };

  const handleDeleteHistory = async (scanId?: number) => {
    if(!confirm(scanId ? "Apagar este item?" : "Tem certeza que deseja apagar TODO o histórico?")) return;

    const res = await fetch('/api/user/settings', {
      method: 'DELETE',
      body: JSON.stringify({ scanId })
    });
    
    if (res.ok) {
        setMsg('Histórico apagado.');
        if(scanId) setHistory(history.filter(h => h.id !== scanId));
        else setHistory([]);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-white p-8">
      <div className="max-w-4xl mx-auto">
        
        {/* Header Navegação */}
        <div className="flex justify-between items-center mb-8">
          <div className="space-x-4">
             <Link href="/dashboard" className="inline-flex items-center gap-2 text-cyan-400 hover:underline">
                <ArrowLeft size={18}/> Voltar ao Dashboard
             </Link>
          </div>
          <Link href="/" className="bg-slate-800 p-2 rounded hover:bg-slate-700 transition">
            <Home size={20}/>
          </Link>
        </div>

        <h1 className="text-3xl font-bold mb-8">Configurações da Conta</h1>

        {msg && <div className="bg-cyan-900/30 text-cyan-200 p-4 rounded mb-6 border border-cyan-800">{msg}</div>}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          
          {/* Formulário de Perfil */}
          <div className="bg-slate-800 p-6 rounded-lg border border-slate-700">
            <h2 className="text-xl font-bold mb-6 flex items-center gap-2 text-cyan-400">
              <User size={20}/> Dados do Perfil
            </h2>
            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div>
                <label className="block text-sm text-gray-400 mb-1">Novo Nome de Usuário</label>
                <input type="text" value={username} onChange={e=>setUsername(e.target.value)} className="w-full bg-slate-900 p-2 rounded border border-slate-600" />
              </div>
              <div>
                <label className="block text-sm text-gray-400 mb-1">Novo Email</label>
                <input type="email" value={email} onChange={e=>setEmail(e.target.value)} className="w-full bg-slate-900 p-2 rounded border border-slate-600" />
              </div>
              <hr className="border-slate-700 my-4"/>
              <div>
                <label className="block text-sm text-gray-400 mb-1">Nova Senha (Opcional)</label>
                <input type="password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} className="w-full bg-slate-900 p-2 rounded border border-slate-600" placeholder="Deixe em branco para manter" />
              </div>
              <div>
                <label className="block text-sm text-red-400 mb-1">Senha Atual (Obrigatório para confirmar)</label>
                <input type="password" required value={password} onChange={e=>setPassword(e.target.value)} className="w-full bg-slate-900 p-2 rounded border border-slate-600" placeholder="Confirme sua senha atual" />
              </div>
              <button type="submit" className="w-full bg-cyan-600 hover:bg-cyan-500 py-2 rounded font-bold flex justify-center gap-2 mt-4">
                <Save size={18}/> Salvar Alterações
              </button>
            </form>
          </div>

          {/* Gerenciamento de Histórico */}
          <div className="bg-slate-800 p-6 rounded-lg border border-slate-700">
            <h2 className="text-xl font-bold mb-6 flex items-center gap-2 text-red-400">
              <Trash2 size={20}/> Zona de Perigo
            </h2>
            
            <div className="mb-6">
              <p className="text-gray-400 text-sm mb-2">Limpar todo o seu histórico de análises permanentemente.</p>
              <button onClick={() => handleDeleteHistory()} className="bg-red-600/20 text-red-400 border border-red-600/50 px-4 py-2 rounded hover:bg-red-600 hover:text-white transition w-full">
                Apagar Histórico Completo
              </button>
            </div>

            <h3 className="font-bold text-gray-300 mb-3 border-t border-slate-700 pt-4">Apagar Específico</h3>
            <div className="max-h-64 overflow-y-auto space-y-2 pr-2">
                {history.map(h => (
                    <div key={h.id} className="flex justify-between items-center bg-slate-900 p-2 rounded border border-slate-700 text-sm">
                        <span className="truncate w-40">{h.domain}</span>
                        <button onClick={() => handleDeleteHistory(h.id)} className="text-red-400 hover:text-white px-2">
                            <Trash2 size={14}/>
                        </button>
                    </div>
                ))}
                {history.length === 0 && <p className="text-gray-500 italic text-sm">Nada para apagar.</p>}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}