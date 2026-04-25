# AuraMind

Monorepo do AuraMind com:

- frontend web em `web/` usando Next.js
- backend principal em `server/server.py` usando Flask
- backend alternativo em `server/server.ts`
- documentacao em `docs/`

## Estrutura rapida

```text
front_Aura_Mind/
|- web/                  # frontend Next.js
|- server/               # backend Python e alternativa Node/TS
|- docs/                 # guias tecnicos e operacionais
|- package.json          # scripts do monorepo
|- requirements.txt      # proxy para server/requirements.txt
`- render.yaml           # deploy do backend Python no Render
```

## Como rodar localmente

### 1. Instale as dependencias do frontend

```bash
pnpm install
```

### 2. Configure o backend Python

Na pasta `server`, o arquivo usado pelo backend Python e `server/.env`.

```bash
cd server
Copy-Item .env.example .env
python -m pip install -r requirements.txt
python server.py
```

O backend sobe em `http://localhost:3002`.

### 3. Configure o frontend

Em outro terminal:

```bash
cd web
Copy-Item .env.example .env.local
pnpm dev
```

O frontend sobe em `http://localhost:3000`.

### 4. Validacao rapida

- site: `http://localhost:3000`
- health do backend: `http://localhost:3002/api/health`
- chat: `http://localhost:3000/chat`

## Variaveis de ambiente

### Frontend (`web/.env.local`)

Principais campos:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_RECAPTCHA_SITE_KEY`
- `NEXT_PUBLIC_AURAMIND_PROXY_TARGET`

`NEXT_PUBLIC_AURAMIND_PROXY_TARGET=http://localhost:3002` e o setup recomendado para desenvolvimento.

### Backend (`server/.env`)

Principais campos:

- `GEMINI_API_KEY`
- `OPENAI_API_KEY`
- `LLAMA_API_KEY`
- `RECAPTCHA_SECRET_KEY`
- `PORT`
- `AI_PROVIDER`

## Scripts uteis

Na raiz do repositorio:

```bash
pnpm dev            # frontend web
pnpm build          # build do frontend web
npm run server:py   # backend Python
npm run server:ts   # backend Node/TypeScript
```

## `install_output.txt`

O arquivo `server/install_output.txt` e apenas um registro de uma execucao de:

```bash
pip install -r requirements.txt
```

Ele serve para diagnostico rapido de ambiente, conferindo quais pacotes foram instalados e em qual interpretador Python. Ele:

- nao e lido pelo projeto em runtime
- nao e necessario para subir o backend
- pode ser apagado e recriado sem impacto funcional

## Problemas comuns

### O backend sobe, mas o health mostra `gemini: false`

Verifique:

- se `server/.env` existe
- se `GEMINI_API_KEY` esta preenchida
- se o arquivo foi salvo em UTF-8 sem BOM

### O VS Code mostra `Import "llama_api_client" could not be resolved`

Isso normalmente significa que o interpretador selecionado no editor nao e o mesmo usado para rodar o backend. Instale `server/requirements.txt` no Python ativo do VS Code ou aponte o editor para o interpretador que ja possui os pacotes.

### O frontend abre, mas o chat nao responde

Verifique:

- `http://localhost:3002/api/health`
- `NEXT_PUBLIC_AURAMIND_PROXY_TARGET` no `web/.env.local`
- se o backend Python esta rodando com o `server/.env` correto

## Documentacao

- [QUICKSTART.md](./QUICKSTART.md)
- [server/README.md](./server/README.md)
- [web/README.md](./web/README.md)
- [docs/README.md](./docs/README.md)
