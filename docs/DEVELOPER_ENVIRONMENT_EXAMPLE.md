# 👥 Exemplo Prático: Configuração para Múltiplos Desenvolvedores

Este arquivo mostra um exemplo prático de como você e seu parceiro configurariam o projeto de forma independente.

## Cenário

- **Lucas** (Você) - Owner, conectado com Vercel
- **Seu Parceiro** - Desenvolvedor colaborador

---

## 📁 Estrutura de Commits

Após fazer `git clone`, ambos terão:

```
front_Aura_Mind/
├── web/
│   ├── .env.example          ✅ Rastreado no Git
│   ├── .env.local            ❌ Seu arquivo local (Git ignora)
│   └── src/
├── server/
│   ├── .env.example          ✅ Rastreado no Git
│   ├── .env.local            ❌ Seu arquivo local (Git ignora)
│   └── app/
└── docs/
    └── ENVIRONMENT_SETUP.md  ✅ Este guia
```

---

## 🔑 Configuração: Lucas (Owner)

### `web/.env.local` (seu computador)
```bash
# Suas credenciais Supabase (produção)
VITE_SUPABASE_URL=https://rsdxtvhhtarkesuvvesj.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_ImJcUIWHG-9uy2_UpkfuVQ_PvoVfMLF
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

# Seu reCAPTCHA
VITE_RECAPTCHA_SITE_KEY=6LcK_2gqAAAAAI-p3...

# Proxy local para backend
VITE_AURAMIND_PROXY_TARGET=http://localhost:3002
```

### `server/.env.local` (seu computador)
```bash
PORT=3002
AI_PROVIDER=gemini

# Sua chave Gemini (produção)
GEMINI_API_KEY=AIzaSyC7-v7xN...

# Suas outras chaves
ELEVENLABS_API_KEY=sk_abc123...
SPOTIFY_CLIENT_ID=abc123xyz...
SPOTIFY_CLIENT_SECRET=def456uvw...
```

### Git Status
```bash
$ git status
# Nothing to commit - seus .env.local estão ignorados ✅
```

---

## 🔑 Configuração: Seu Parceiro

### `web/.env.local` (computador dele)
```bash
# Credenciais Supabase DELE (pode ser projeto de teste/desenvolvimento)
VITE_SUPABASE_URL=https://different-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_DifferentKey123...
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

# Seu reCAPTCHA (pode ser chave diferente para testes)
VITE_RECAPTCHA_SITE_KEY=6LcDifferent_KeyXYZ...

# Proxy local (mesmo setup)
VITE_AURAMIND_PROXY_TARGET=http://localhost:3002
```

### `server/.env.local` (computador dele)
```bash
PORT=3002
AI_PROVIDER=gemini

# Sua própria chave Gemini
GEMINI_API_KEY=AIzaSyC7-different-key-xyz...

# Suas chaves
ELEVENLABS_API_KEY=sk_different_key_789...
SPOTIFY_CLIENT_ID=different_spotify_id...
SPOTIFY_CLIENT_SECRET=different_spotify_secret...
```

### Git Status (seu parceiro)
```bash
$ git status
# Nothing to commit - seus .env.local estão ignorados ✅
```

---

## 🔄 Workflow: Trabalhando com Branches

### Seu Parceiro cria uma feature branch

```bash
# Seu parceiro (na máquina dele)
git checkout -b feature/novo-componente

# Edita arquivos normalmente
# Sua .env.local continua a mesma (não é tocada)
# Se adicionar uma nova variável de ambiente, atualiza o .env.example
```

### Seu Parceiro faz commit (SEM envs)

```bash
# Seu parceiro
git add src/newComponent.tsx .env.example  # .env.local NÃO é adicionado
git commit -m "feat: add new component

- Adiciona variável NOVA_ENV ao .env.example
- Implementa componente X
"
```

### Você faz Pull da mudança

```bash
# Você (seu computador)
git pull origin feature/novo-componente

# Seu .env.local continua intacto
# Mas se houver novo .env.example, você vê a diferença
git diff .env.example

# Você atualiza o arquivo .env.local com a nova variável se necessário
```

---

## 🚀 Exemplo: Adicionando uma Nova Feature com Variável de Env

### Passo 1: Seu Parceiro adiciona a feature

**Arquivo: `server/newFeature.ts`**
```typescript
const myNewFeatureKey = process.env.MY_NEW_FEATURE_KEY;
```

**Arquivo: `server/.env.example`**
```bash
# ... existing vars ...

# New Feature
MY_NEW_FEATURE_KEY=your-new-feature-key
```

```bash
# Seu parceiro
git add server/newFeature.ts server/.env.example
git commit -m "feat: add new feature with env config"
git push origin feature/nova-feature
```

### Passo 2: Você revisa e mergia

```bash
# Você
git pull origin feature/nova-feature

# Atualiza seu .env.local
# web/.env.local (adiciona a nova linha)
MY_NEW_FEATURE_KEY=minha-chave-pessoal-da-feature
```

### Passo 3: Seu Parceiro puxa o merge

```bash
# Seu parceiro
git checkout main
git pull origin main

# Seu .env.local continua com suas chaves!
# Agora tem a nova feature com suas chaves pessoais ✅
```

---

## 🔒 Variáveis Privadas Apenas para Owner (Você)

Se você tem variáveis que **NUNCA** devem ir para o `.env.example` (muito sensíveis):

### Opção: `server/.env.owner` (não commitado)

**Arquivo: `.gitignore`**
```bash
.env
.env.local
.env.owner           # Adicionar esta linha
.DS_Store
```

**Arquivo: `server/.env.owner`** (seu computador, NUNCA no Git)
```bash
# Variáveis PRIVADAS apenas para você
VERCEL_DEPLOY_WEBHOOK=https://vercel.com/deploy/abc123...
GITHUB_TOKEN_DEPLOY=ghp_xxxxxxxxxxxxxxxxxxxx...
ANALYTICS_MASTER_KEY=analytics_secret_key_123...
```

**Arquivo: `server/server.ts`** (carrega ambos)
```typescript
import dotenv from 'dotenv';

// Carrega arquivo padrão
dotenv.config({ path: '.env.local' });

// Carrega arquivo privado (opcional)
try {
  dotenv.config({ path: '.env.owner' });
} catch (e) {
  console.log('Note: .env.owner não encontrado - isso é ok para desenvolvedores');
}

const ownerWebhook = process.env.VERCEL_DEPLOY_WEBHOOK; // Só você tem isso
```

Seu parceiro **nunca vê nem usa** essas variáveis! 🔒

---

## ✅ Checklist Final

- [ ] **Lucas (You)**
  - [ ] `.env.local` configurado localmente
  - [ ] Nenhum `.env` foi commitado
  - [ ] Pode fazer deploy na Vercel com suas chaves

- [ ] **Seu Parceiro**
  - [ ] `.env.local` configurado com suas chaves
  - [ ] Pode clonar, puxar updates, fazer branches
  - [ ] Mudanças no `.env.example` são puxadas automaticamente
  - [ ] Seu `.env.local` nunca aparece no `git status`

---

## 🆘 Troubleshooting

### Problema: `.env.local` aparece em `git status`

```bash
# Sua .env.local não deve estar tracked
git rm --cached web/.env.local server/.env.local

# Confirmar que está no .gitignore
cat .gitignore | grep env
```

### Problema: Parceiro commitou `.env` acidentalmente

```bash
# Verificar histórico
git log --all --full-history -- "*.env" | grep -v ".env.example"

# Se necessário, remover do histórico (⚠️ use com cuidado)
git filter-branch --tree-filter 'rm -f .env' HEAD
```

### Problema: Variáveis novas não funcionam

```bash
# Verifique se .env.example foi atualizado
git diff .env.example

# Copie as novas variáveis
cp .env.example temp.txt
# Adicione os valores ao seu .env.local manualmente
```

---

**Pronto!** Agora você e seu parceiro podem trabalhar com envs totalmente independentes! 🎉
