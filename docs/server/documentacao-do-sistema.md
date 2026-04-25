# Documentacao do Sistema AuraMind

## 1. Visao geral

O AuraMind atual combina:

- frontend web em `web/` com Next.js
- backend principal em `server/server.py` com Flask
- backend alternativo em `server/server.ts`
- integracao principal de IA com Gemini
- opcoes adicionais para OpenAI, Llama, Edge TTS, ElevenLabs, Whisper local, Transkriptor e Home Assistant

O fluxo principal em desenvolvimento local e:

1. frontend em `http://localhost:3000`
2. backend Python em `http://localhost:3002`
3. chamadas de chat, voz e TTS para `/api/...`

## 2. Estrutura do projeto

### Raiz

- `package.json`: scripts do monorepo
- `requirements.txt`: redireciona para `server/requirements.txt`
- `render.yaml`: deploy do backend Python
- `README.md`: guia principal
- `docs/`: documentacao complementar

### Frontend

- `web/app/`: rotas do Next App Router
- `web/src/app/components/`: componentes principais
- `web/src/app/services/auramindApi.ts`: cliente de API do frontend
- `web/public/favicon.png`: favicon do site

### Backend

- `server/server.py`: backend principal
- `server/server.ts`: backend alternativo
- `server/data/aura_knowledge.json`: base local de conhecimento
- `server/data/aura_api_connectors.json`: conectores de API
- `server/install_output.txt`: log de uma instalacao de dependencias

## 3. Endpoints principais do backend Python

### Health

- `GET /`
- `GET /api/health`

`/api/health` retorna:

- status geral
- provider padrao
- features habilitadas
- resumo do brain local

### Chat

- `POST /api/chat`

Providers aceitos:

- `gemini`
- `openai`
- `llama`

### Transcricao

- `POST /api/transcribe`

Providers aceitos:

- `auto`
- `gemini`
- `openai`
- `whisper_local`

### TTS

- `POST /api/tts`

Providers aceitos:

- `gemini`
- `openai`

### Brain

- `GET /api/brain/status`
- `GET /api/brain/knowledge`
- `POST /api/brain/knowledge`
- `GET /api/brain/connectors`
- `POST /api/brain/connectors`
- `POST /api/brain/connectors/invoke`

### Musica

- `GET /api/music/status`
- `POST /api/music/next`
- `GET /api/music/spotify/login`
- `GET /api/music/spotify/callback`

## 4. Fluxos principais

### Chat

1. o frontend envia `message`, `provider` e `history`
2. o backend escolhe o provider
3. Gemini e o fluxo principal
4. em falhas especificas, pode haver fallback para Llama, OpenAI ou resposta local

### Voz

1. o navegador captura audio
2. o frontend envia para `/api/transcribe`
3. o backend tenta transcrever com o provider pedido
4. o texto volta para o fluxo normal do chat

### TTS

1. o frontend envia texto para `/api/tts`
2. o backend tenta o provider escolhido
3. se necessario, aplica fallbacks internos

## 5. Variaveis de ambiente

### Obrigatorias para uso real de IA

- `GEMINI_API_KEY` ou `OPENAI_API_KEY`
- `PORT`
- `AI_PROVIDER`

### Opcionais importantes

- `LLAMA_API_KEY`
- `RECAPTCHA_SECRET_KEY`
- `SPOTIFY_CLIENT_ID`
- `SPOTIFY_CLIENT_SECRET`
- `YOUTUBE_API_KEY`
- `ELEVENLABS_API_KEY`
- `TRANSKRIPTOR_API_KEY`

## 6. Como iniciar

### Backend Python

```bash
cd server
Copy-Item .env.example .env
python -m pip install -r requirements.txt
python server.py
```

### Frontend

```bash
cd web
Copy-Item .env.example .env.local
pnpm dev
```

### Enderecos

- frontend: `http://localhost:3000`
- backend: `http://localhost:3002`
- health: `http://localhost:3002/api/health`

## 7. Troubleshooting

### O backend esta no ar, mas `gemini` aparece como `false`

Possiveis causas:

- `server/.env` ausente
- `GEMINI_API_KEY` vazia
- arquivo salvo com BOM UTF-8

### `llama_api_client` aparece como ausente no editor

O pacote pode estar instalado em um Python diferente do selecionado no VS Code. Isso afeta o Pylance, mesmo quando o backend roda por outro interpretador.

### `aura_knowledge.json` falha ao carregar

Salve o JSON em UTF-8 sem BOM.

### O frontend abre, mas o chat nao responde

Confira:

- `http://localhost:3002/api/health`
- `web/.env.local`
- `NEXT_PUBLIC_AURAMIND_PROXY_TARGET`
- se algum provider de IA esta ativo no health

## 8. Observacoes uteis

- `server/install_output.txt` e apenas um log auxiliar de instalacao
- o frontend atual e `web`, nao `react-app`
- o fluxo principal local usa `3000` e `3002`
