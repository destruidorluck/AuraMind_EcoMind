# Guia Rapido

Guia de entrada para quem acabou de clonar o projeto.

## Setup em poucos minutos

```bash
git clone <repo>
cd front_Aura_Mind
pnpm install
```

## Backend Python

O backend principal usa `server/.env`, nao `server/.env.local`.

```bash
cd server
Copy-Item .env.example .env
python -m pip install -r requirements.txt
python server.py
```

Confirme depois:

```text
http://localhost:3002/api/health
```

## Frontend web

Em outro terminal:

```bash
cd web
Copy-Item .env.example .env.local
pnpm dev
```

Abra:

```text
http://localhost:3000
```

## Quais chaves voce precisa

### Frontend (`web/.env.local`)

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_RECAPTCHA_SITE_KEY`
- `NEXT_PUBLIC_AURAMIND_PROXY_TARGET=http://localhost:3002`

### Backend (`server/.env`)

- `GEMINI_API_KEY` ou `OPENAI_API_KEY`
- `RECAPTCHA_SECRET_KEY` se quiser validacao de seguranca
- `LLAMA_API_KEY` se for usar o provider Llama
- `SPOTIFY_CLIENT_ID` e `SPOTIFY_CLIENT_SECRET` se for usar musica

## O que pode ser commitado

Pode:

- `web/.env.example`
- `server/.env.example`
- codigo-fonte
- documentacao

Nao pode:

- `web/.env.local`
- `server/.env`
- qualquer arquivo com segredo real

## `install_output.txt`

`server/install_output.txt` e um log de instalacao do `pip install -r requirements.txt`. Ele ajuda a lembrar quais pacotes estavam presentes em um ambiente especifico, mas nao participa da execucao do projeto. Se quiser, pode apagar o arquivo depois.

## Checklist rapido

- `pnpm install` executado
- `server/.env` criado
- `web/.env.local` criado
- backend respondendo em `3002`
- frontend respondendo em `3000`

## Se algo falhar

### Chat sem resposta

- veja `http://localhost:3002/api/health`
- confira se `gemini` ou `openai` aparecem como `true`
- confira `web/.env.local`

### Erro de import no Pylance

O VS Code pode estar apontando para um Python sem as dependencias do backend. Troque o interpretador ou reinstale os pacotes nesse interpretador.

### `.env` aparentemente correto, mas chave nao carrega

Salve o arquivo como UTF-8 sem BOM. Um BOM no inicio pode quebrar a primeira variavel do arquivo.
