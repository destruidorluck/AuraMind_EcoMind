# AuraMind Server

Projeto consolidado em:

- Backend TypeScript/Express em `server.ts`
- Backend Python/Flask em `server.py`

Observacao:
- O frontend ativo do projeto agora fica em `../web/src`.
- A documentacao consolidada do backend tambem esta disponivel em `../docs/server`.

## Como rodar

### Backend Python

Instale as dependencias:

```bash
pip install -r requirements.txt
```

Se quiser transcricao local sem depender de cota do Gemini/OpenAI, instale tambem o `ffmpeg` no sistema e use o provider `whisper_local`.

Depois suba o servidor:

```bash
python server.py
```

Ou pelo script do projeto:

```bash
npm run backend:py
```

O backend Python sobe por padrao em `http://localhost:3002`.

## Endpoints principais

- `GET /api/health`
- `POST /api/chat`
- `POST /api/transcribe`
- `POST /api/tts`
- `GET /api/music/status`
- `GET /api/music/spotify/login`
- `GET /api/music/spotify/callback`
- `GET /api/brain/status`
- `GET /api/brain/knowledge`
- `POST /api/brain/knowledge`
- `GET /api/brain/connectors`
- `POST /api/brain/connectors`
- `POST /api/brain/connectors/invoke`

## Variaveis de ambiente

Crie um `.env` nesta pasta com base em `.env.example`.

Campos principais:

- `GEMINI_API_KEY`
- `RECAPTCHA_SECRET_KEY`
- `OPENAI_API_KEY`
- `LLAMA_API_BASE_URL`
- `LLAMA_MODEL`
- `AI_PROVIDER`
- `PORT`
- `AURA_DEFAULT_LOCATION`
- `AURA_KNOWLEDGE_FILE`
- `AURA_API_CONNECTORS_FILE`
- `SPOTIFY_CLIENT_ID`
- `SPOTIFY_CLIENT_SECRET`
- `SPOTIFY_REDIRECT_URI`
- `YOUTUBE_API_KEY`

Campos opcionais:

- `RECAPTCHA_MIN_SCORE`
- `LLAMA_API_KEY`
- `LLAMA_TEMPERATURE`
- `LLAMA_MAX_OUTPUT_TOKENS`
- `EDGE_TTS_*`
- `ELEVENLABS_*`
- `TRANSKRIPTOR_*`
- `WHISPER_*`
- `HOME_ASSISTANT_*`
- `SPOTIFY_SCOPES`
- `SPOTIFY_MARKET`
- `SPOTIFY_POST_AUTH_REDIRECT`

## Musica via Spotify + YouTube

- O backend detecta comandos como `toca Starboy` no proprio `/api/chat`.
- A faixa e resolvida com metadados do Spotify e a reproducao usa um `videoId` do YouTube.
- O login OAuth do Spotify fica em `GET /api/music/spotify/login`.
- Cadastre no painel do Spotify a mesma URI definida em `SPOTIFY_REDIRECT_URI`.

Para usar Llama, por padrao o backend ja pode apontar para a API oficial em `https://api.llama.com/v1`, bastando preencher `LLAMA_API_KEY`.

## Treinamento da Aura

Para alimentar a Aura com informacoes novas e conectores de API, veja:

- `../docs/server/treinamento-da-aura.md`
- `data/aura_knowledge.json`
- `data/aura_api_connectors.json`
