# 🔐 Guia de Configuração de Ambiente para Desenvolvedores

## Visão Geral

Este projeto usa um sistema de configuração de ambiente que protege informações sensíveis enquanto permite que cada desenvolvedor tenha suas próprias variáveis de ambiente.

## Arquivos de Configuração

### 📋 `.env.example`
- **Objetivo**: Documentar TODAS as variáveis de ambiente necessárias
- **Rastreado no Git**: ✅ SIM
- **Contém valores sensíveis?**: Parcialmente (chaves públicas e de teste)
- **Quando usar**: Use como referência para saber quais variáveis são necessárias

### 🔒 `.env.local`
- **Objetivo**: Suas variáveis de ambiente pessoais
- **Rastreado no Git**: ❌ NÃO (está no `.gitignore`)
- **Contém valores sensíveis?**: ✅ SIM - Seu ambiente pessoal
- **Quando usar**: Para suas próprias chaves de API e configurações locais

## Configuração Passo a Passo

### 1️⃣ Clone o Repositório
```bash
git clone https://github.com/destruidorluck/AuraMind_EcoMind.git
cd AuraMind_EcoMind
```

### 2️⃣ Instale as Dependências

**Frontend (Web):**
```bash
cd web
pnpm install
```

**Backend (Server):**
```bash
cd ../server
python -m venv venv
# Windows:
.\venv\Scripts\activate
# Linux/Mac:
source venv/bin/activate

pip install -r requirements.txt
```

### 3️⃣ Configure Seu Ambiente Local

#### Para o Frontend (`web/.env.local`)
```bash
cd web
cp .env.example .env.local
# Edite .env.local com suas próprias chaves
```

**Variáveis necessárias:**
- `VITE_SUPABASE_URL` - Sua URL do Supabase
- `VITE_SUPABASE_PUBLISHABLE_KEY` - Chave pública do Supabase
- `VITE_SUPABASE_ANON_KEY` - Chave anônima do Supabase
- `VITE_RECAPTCHA_SITE_KEY` - Sua chave pública do reCAPTCHA

#### Para o Backend (`server/.env.local`)
```bash
cd server
cp .env.example .env.local
# Edite .env.local com suas próprias chaves
```

**Variáveis críticas:**
- `GEMINI_API_KEY` ou `OPENAI_API_KEY` - Escolha seu provedor de IA
- `ELEVENLABS_API_KEY` - Para síntese de voz
- `SPOTIFY_CLIENT_ID` e `SPOTIFY_CLIENT_SECRET` - Se usar integração com Spotify

### 4️⃣ Executar Localmente

```bash
# Terminal 1: Backend
cd server
python server.py  # ou: npm run start

# Terminal 2: Frontend
cd web
pnpm dev
```

## 🔑 Estratégia de Variáveis de Ambiente Pessoais

### Desenvolvedor A (Lucas - Seu Ambiente)
```bash
# web/.env.local - Suas chaves Supabase e reCAPTCHA
# server/.env.local - Sua chave Gemini/OpenAI
# Conecta com Vercel através das variáveis de deployment
```

### Desenvolvedor B (Seu Parceiro - Ambiente Dele)
```bash
# web/.env.local - As chaves dele (diferentes ou iguais)
# server/.env.local - As chaves dele
# Git ignora automaticamente esses arquivos
# Cada um trabalha com seus próprios valores
```

## ✅ Checklist para Novo Desenvolvedor

- [ ] Clonou o repositório
- [ ] Instalou as dependências (`pnpm install`, `pip install -r requirements.txt`)
- [ ] Criou `web/.env.local` a partir de `web/.env.example`
- [ ] Criou `server/.env.local` a partir de `server/.env.example`
- [ ] Preencheu todas as variáveis necessárias com seus valores
- [ ] Testou a conexão com backend e frontend localmente
- [ ] Confirmou que seus `.env.local` não aparecem no `git status`

## 🚫 O que NUNCA fazer

```bash
# ❌ NÃO adicione arquivos .env ao git
git add .env
git add .env.local

# ❌ NÃO coloque chaves sensíveis no .env.example diretamente
# Use placeholders como: your-api-key, your-secret-key

# ❌ NÃO compartilhe suas chaves privadas no chat/Slack/Discord
```

## 📝 Variáveis de Ambiente Produção (Vercel/Deployment)

Para produção, as variáveis são configuradas no:
- **Vercel Dashboard** → Project Settings → Environment Variables
- **Não use arquivo `.env` em produção**

### Owner (Destruidorluck) - Variáveis de Produção
As variáveis de produção são visíveis apenas para o owner do repositório conectado com Vercel:

1. Acesse: `https://vercel.com/teams/seu-time/projects/aura-mind`
2. Settings → Environment Variables
3. Configure as chaves de produção lá
4. Apenas você tem acesso direto editar essas variáveis

## 🔄 Workflow de Branches com Envs Locais

```bash
# Seu parceiro cria uma branch
git checkout -b feature/nova-funcionalidade

# Suas variáveis locais (.env.local) continuam as mesmas
# Ele pode usar as dele sem afetar as suas

# Faz commit (sem .env.local - está no .gitignore)
git add .
git commit -m "feat: implementa nova funcionalidade"

# Faz push da branch
git push origin feature/nova-funcionalidade

# No GitHub, abre um Pull Request
# As variáveis de ambiente nunca saem do seu `.env.local`
```

## ❓ FAQ

**P: Meu parceiro não consegue executar o projeto?**
R: Verifique se os `.env.local` estão preenchidos com valores válidos.

**P: As variáveis de um desenvolvedor afetam as do outro?**
R: Não! Cada `.env.local` é local à máquina de cada um (ignorado pelo Git).

**P: Como saber se alguém commitou um `.env` acidentalmente?**
```bash
git log --full-history -- "*.env" | grep -v ".env.example"
```

**P: Posso compartilhar um `.env.local` entre desenvolvedores?**
R: Não é recomendado. Melhor copiar `*.env.example`, pois cada dev pode ter diferentes permissões/quotas.

**P: E se precisar de variáveis específicas só para o owner?**
R: Use variáveis de Vercel Environment Variables (não no Git). Ou documente no `.env.example` com um prefixo `OWNER_*` e apenas você preenche.

## 🔧 Configuração de Variáveis Apenas para Owner

Se você quer manter algumas variáveis **visíveis no `.env.example` apenas para você**:

### Opção 1: Variáveis de Deployment (Recomendado)
```bash
# Em .env.example, document como OWNER ONLY:
# OWNER_VERCEL_TOKEN=your-vercel-token  # Owner only - não preencher em dev
```

### Opção 2: Arquivo Separado (Alternativa)
Criar um `server/.env.owner` (não commitado):
```bash
# server/.env.owner
VERCEL_DEPLOY_WEBHOOK=sua-url-secreta
ANALYTICS_PRIVATE_KEY=sua-chave-privada
```

E adicionar ao `.gitignore`:
```bash
# .gitignore
.env.owner
```

---

**Dúvidas?** Consulte o README.md ou entre em contato!
