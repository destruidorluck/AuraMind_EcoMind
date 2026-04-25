# Guia de Ambiente

Este projeto usa dois arquivos locais principais de ambiente:

- `web/.env.local` para o frontend Next.js
- `server/.env` para o backend Python

Os templates versionados ficam em:

- `web/.env.example`
- `server/.env.example`

## O que entra no Git

Pode ser versionado:

- `.env.example`
- codigo
- docs

Nao pode ser versionado:

- `web/.env.local`
- `server/.env`
- arquivos com segredos reais

## Setup passo a passo

### 1. Clone e instale o frontend

```bash
git clone <repo>
cd front_Aura_Mind
pnpm install
```

### 2. Configure o frontend

```bash
cd web
Copy-Item .env.example .env.local
```

Campos mais importantes:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_RECAPTCHA_SITE_KEY`
- `NEXT_PUBLIC_AURAMIND_PROXY_TARGET=http://localhost:3002`

### 3. Configure o backend

```bash
cd ../server
Copy-Item .env.example .env
python -m pip install -r requirements.txt
```

Campos mais importantes:

- `GEMINI_API_KEY` ou `OPENAI_API_KEY`
- `RECAPTCHA_SECRET_KEY`
- `PORT=3002`
- `AI_PROVIDER=gemini`

### 4. Rode localmente

Terminal 1:

```bash
cd server
python server.py
```

Terminal 2:

```bash
cd web
pnpm dev
```

## Checklist

- `web/.env.local` criado
- `server/.env` criado
- backend respondendo em `http://localhost:3002/api/health`
- frontend respondendo em `http://localhost:3000`

## Boas praticas

- use placeholders em `.env.example`
- mantenha segredos apenas nos arquivos locais
- se uma nova env for necessaria, documente no `.env.example` correspondente
- salve `.env` e `.json` em UTF-8 sem BOM para evitar falhas silenciosas no Python

## Problemas comuns

### Backend nao encontra a primeira chave do `.env`

Isso pode acontecer se o arquivo tiver BOM UTF-8. Regrave como UTF-8 sem BOM.

### Pylance acusa pacote Python ausente

O VS Code pode estar usando um Python diferente do que voce usa para rodar o backend. Alinhe o interpretador do editor com o ambiente onde `requirements.txt` foi instalado.

### Frontend sobe, mas o chat nao responde

Confira:

- `NEXT_PUBLIC_AURAMIND_PROXY_TARGET`
- `http://localhost:3002/api/health`
- se algum provider de IA aparece como `true` no health
