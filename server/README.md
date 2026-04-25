# AuraMind Server

Backend principal do projeto em Python/Flask, com alternativa em TypeScript/Express.

## O que esta aqui

- `server.py`: backend principal usado pelo frontend atual
- `server.ts`: backend alternativo
- `data/`: base local de conhecimento e conectores
- `requirements.txt`: dependencias Python
- `.env.example`: template de configuracao
- `install_output.txt`: log auxiliar de uma instalacao de dependencias

## Como rodar o backend Python

O `server.py` le configuracao de `server/.env`.

```bash
Copy-Item .env.example .env
python -m pip install -r requirements.txt
python server.py
```

Ou, a partir da raiz do monorepo:

```bash
npm run server:py
```

O backend sobe em `http://localhost:3002`.

## Como rodar o backend TypeScript

```bash
npm install
npm run backend:ts
```

## Endpoints principais

- `GET /api/health`
- `POST /api/chat`
- `POST /api/transcribe`
- `POST /api/tts`
- `GET /api/music/status`
- `POST /api/music/next`
- `GET /api/music/spotify/login`
- `GET /api/music/spotify/callback`
- `GET /api/brain/status`
- `GET /api/brain/knowledge`
- `POST /api/brain/knowledge`
- `GET /api/brain/connectors`
- `POST /api/brain/connectors`
- `POST /api/brain/connectors/invoke`

## Providers suportados

### Chat

- `gemini`
- `openai`
- `llama`

### Transcricao

- `auto`
- `gemini`
- `openai`
- `whisper_local`

### TTS

- `gemini`
- `openai`

## Variaveis de ambiente

Campos principais:

- `GEMINI_API_KEY`
- `OPENAI_API_KEY`
- `LLAMA_API_KEY`
- `RECAPTCHA_SECRET_KEY`
- `PORT`
- `AI_PROVIDER`
- `AURA_DEFAULT_LOCATION`
- `AURA_KNOWLEDGE_FILE`
- `AURA_API_CONNECTORS_FILE`

Campos adicionais:

- `LLAMA_API_BASE_URL`
- `LLAMA_MODEL`
- `LLAMA_TEMPERATURE`
- `LLAMA_MAX_OUTPUT_TOKENS`
- `EDGE_TTS_*`
- `ELEVENLABS_*`
- `TRANSKRIPTOR_*`
- `WHISPER_*`
- `HOME_ASSISTANT_*`
- `SPOTIFY_*`
- `YOUTUBE_API_KEY`

## `install_output.txt`

`install_output.txt` e apenas uma captura do console de uma execucao de `pip install -r requirements.txt`. Ele serve para:

- auditoria rapida de dependencias instaladas
- comparar ambientes Python
- confirmar se um pacote ja existia no sistema

Ele nao e importado pelo backend e pode ser removido sem quebrar nada.

## Troubleshooting

### `llama_api_client` nao encontrado no editor

O backend carrega o SDK do Llama de forma tolerante, mas o seu editor ainda depende do interpretador configurado. Se o Pylance reclamar, instale `requirements.txt` no Python selecionado no VS Code.

### `api/health` mostra `gemini: false`

Verifique:

- se `server/.env` existe
- se `GEMINI_API_KEY` esta preenchida
- se o arquivo esta em UTF-8 sem BOM

### Falha ao ler `aura_knowledge.json`

Se aparecer erro de BOM ao subir o backend, salve `server/data/aura_knowledge.json` em UTF-8 sem BOM.

### Frontend abriu, mas o chat falha

Verifique:

- `http://localhost:3002/api/health`
- se o provider desejado aparece como `true`
- se o frontend esta apontando para a `3002`

## Deploy no Render

Este repositorio suporta deploy do backend Python com:

- [render.yaml](../render.yaml)
- `rootDir: server`
- `buildCommand: pip install -r requirements.txt`
- `startCommand: gunicorn server:app --bind 0.0.0.0:$PORT`

O `requirements.txt` na raiz do monorepo existe apenas para redirecionar builds baseados na raiz para `server/requirements.txt`.
