'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function Register() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, email, password }),
    });

    const data = await res.json();

    if (res.ok) {
      router.push('/');
    } else {
      setError(data.error || 'Erro ao criar conta');
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white">
      <form onSubmit={handleSubmit} className="bg-slate-800 p-8 rounded border border-slate-700 w-96">
        <h2 className="text-2xl mb-4 font-bold text-cyan-400">Criar Conta</h2>
        
        {error && <p className="mb-4 text-red-400 text-sm bg-red-900/20 p-2 rounded">{error}</p>}

        {/* Campo de Username */}
        <input 
          className="w-full mb-4 p-2 rounded bg-slate-700 border border-slate-600"
          type="text" 
          placeholder="Nome de Usuário" 
          value={username} 
          onChange={e => setUsername(e.target.value)} 
          required
        />

        <input 
          className="w-full mb-4 p-2 rounded bg-slate-700 border border-slate-600"
          type="email" 
          placeholder="Email" 
          value={email} 
          onChange={e => setEmail(e.target.value)} 
          required
        />

        <input 
          className="w-full mb-6 p-2 rounded bg-slate-700 border border-slate-600"
          type="password" 
          placeholder="Senha" 
          value={password} 
          onChange={e => setPassword(e.target.value)} 
          required
        />

        <button className="w-full bg-cyan-600 py-2 rounded font-bold hover:bg-cyan-500 transition">
            Registrar
        </button>
        
        <p className="mt-4 text-sm text-center text-gray-400">
          Já tem conta? <Link href="/login" className="text-cyan-400 hover:underline">Fazer login</Link>
        </p>
      </form>
    </div>
  );
}