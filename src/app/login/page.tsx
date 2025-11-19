'use client';
import { useState } from 'react';
import Link from 'next/link';

export default function Login() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      // Envia como identifier para bater com a API
      body: JSON.stringify({ identifier, password }),
    });

    if (res.ok) {
      // Força um reload para os cookies serem lidos corretamente na Home
      globalThis.location.href = '/';
    } else {
      setError('Login falhou. Verifique seus dados.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white">
      <form onSubmit={handleSubmit} className="bg-slate-800 p-8 rounded border border-slate-700 w-96">
        <h2 className="text-2xl mb-4 font-bold text-cyan-400">Login</h2>

        {error && <p className="mb-4 text-red-400 text-sm">{error}</p>}

        <label className="text-sm text-gray-400 mb-1 block">Email ou Usuário</label>
        <input
          className="w-full mb-4 p-2 rounded bg-slate-700 border border-slate-600"
          type="text" // Mudou de 'email' para 'text'
          placeholder="ex: joao123 ou joao@email.com"
          value={identifier}
          onChange={e => setIdentifier(e.target.value)}
        />

        <label className="text-sm text-gray-400 mb-1 block">Senha</label>
        <input
          className="w-full mb-6 p-2 rounded bg-slate-700 border border-slate-600"
          type="password"
          placeholder="Senha"
          value={password}
          onChange={e => setPassword(e.target.value)}
        />

        <button className="w-full bg-cyan-600 py-2 rounded font-bold hover:bg-cyan-500">Entrar</button>
        <p className="mt-4 text-sm text-center text-gray-400">
          Não tem conta? <Link href="/register" className="text-cyan-400">Criar conta</Link>
        </p>
      </form>
    </div>
  );
}