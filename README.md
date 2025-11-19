# 🛡️ DomainGuard

Uma ferramenta moderna de análise de segurança de domínios, construída com **Next.js 15**, **Prisma** e **SQLite**.

O DomainGuard realiza varreduras em tempo real para identificar:
- 🎣 Phishing e Engenharia Social
- 🔒 Validade e Emissor de Certificados SSL
- 📝 Dados de Registro WHOIS/RDAP (Idade do domínio, Registrador)
- 🔄 Rastreamento de Redirecionamentos (Redirect Chain)
- 👁️ Typosquatting (Imitação de marcas famosas)
- 🌐 Reputação de DNS e Infraestrutura

---

## 🚀 Pré-requisitos

Antes de começar, certifique-se de ter instalado em sua máquina:
- **Node.js** (Versão 18 ou superior)
- **NPM** ou **Yarn**

---

## 🛠️ Instalação e Configuração

Siga os passos abaixo para rodar o projeto do zero.

### 1. Clonar o repositório
```bash
git clone [https://github.com/seu-usuario/domain-guard.git](https://github.com/seu-usuario/domain-guard.git)
cd domain-guard
```

### 2. Instalar Dependências
Instale todas as bibliotecas necessárias (Next.js, Prisma, Axios, Cheerio, etc).
```bash
npm install
```

### 3. Configurar Variáveis de Ambiente
Crie um arquivo chamado `.env` na raiz do projeto (onde está o `package.json`).
Adicione o seguinte conteúdo:

```env
# Conexão com o Banco de Dados SQLite (Local)
DATABASE_URL="file:./dev.db"

# Chave Secreta para assinar os Tokens JWT (Use uma string aleatória segura)
JWT_SECRET="sua-chave-super-secreta-e-segura-aqui"
```

### 4. Configurar o Banco de Dados (Prisma)
O projeto usa SQLite local, então não é necessário instalar softwares de banco de dados externos.
Rode o comando abaixo para criar as tabelas automaticamente:

```bash
npx prisma db push
```
*Você deve ver a mensagem: `Your database is now in sync with your Prisma schema.`*

---

## ▶️ Como Rodar

### Modo de Desenvolvimento
Para iniciar o servidor localmente com hot-reload:

```bash
npm run dev
```

Acesse em seu navegador: [http://localhost:3000](http://localhost:3000)

---

## 🗄️ Gerenciando o Banco de Dados

Se precisar visualizar, editar ou deletar usuários/scans manualmente, o Prisma oferece uma interface visual incrível.

Em um novo terminal, rode:
```bash
npx prisma studio
```
Isso abrirá um painel administrativo em `http://localhost:5555`.

---

## 🧪 Como Testar as Funcionalidades

1.  **Crie uma Conta:** Vá em `/register` e crie um usuário.
2.  **Faça Login:** O sistema te redirecionará para a Home.
3.  **Teste um Domínio Real:** Digite `google.com` ou `uol.com.br`.
    - Veja a idade do domínio, SSL e DNS.
4.  **Teste um Redirecionamento:** Digite `httpbin.org/redirect/3`.
    - Clique no card "Rota" para ver a cascata de saltos.
5.  **Teste Phishing (Simulado):** Tente digitar um domínio que imite uma marca, como `g0ogle.com` (com zero).
    - O sistema deve alertar "Risco Crítico" por Typosquatting.

---

## 🏗️ Estrutura do Projeto

- `src/app/page.tsx`: Página Principal (Busca e Resultados).
- `src/app/dashboard/page.tsx`: Painel do Usuário (Histórico e Gráficos).
- `src/app/api/scan/route.ts`: **Cérebro da Aplicação**. Contém toda a lógica de análise (RDAP, SSL, DNS, Crawler).
- `src/lib/securityLists.ts`: Gerenciador de downloads das listas de ameaças (MISP, Phishing Database).
- `prisma/schema.prisma`: Definição das tabelas do banco de dados.

---

## ⚠️ Aviso Legal

Esta ferramenta é destinada apenas para fins **educacionais e defensivos**. O uso para análise de alvos sem autorização pode violar leis locais. Utilize com responsabilidade.