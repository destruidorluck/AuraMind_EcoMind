# Documentacao do Sistema AuraMind

## 1. Visao geral

O projeto AuraMind e uma experiencia multimodal com foco em conversa por voz, texto, feedback luminoso e apoio de produtividade. A aplicacao atual combina:

- Frontend em React com Vite
- Backend principal em Python com Flask
- Backend alternativo em TypeScript com Express
- Integracao principal de IA com Gemini
- Suporte opcional a OpenAI, ElevenLabs, Edge TTS, SpeechRecognition, Transkriptor e Home Assistant

O fluxo em uso hoje privilegia o backend Python em `server.py`, escutando na porta `3002`, enquanto o frontend do Vite roda na porta `5173` e encaminha chamadas `/api` para o backend.

## 2. Estrutura do projeto

### Raiz do projeto

- `server.py`: backend principal em Python
- `server.ts`: backend alternativo em TypeScript
- `requirements.txt`: dependencias Python
- `package.json`: scripts do projeto na raiz
- `.env.example`: modelo de configuracao
- `README.md`: guia resumido do projeto
- `docs/`: documentacao adicional

### Frontend

- `react-app/`: aplicacao React
- `react-app/src/App.jsx`: interface principal
- `react-app/vite.config.js`: configuracao do Vite e proxy `/api`

## 3. Arquitetura funcional

### Frontend

O frontend concentra a experiencia do usuario:

- chat em texto
- captura de voz com Web Audio API
- tentativa de ditado pelo navegador
- reproducao de audio TTS
- fallback de voz local quando o backend nao entrega audio neural

### Backend Python

O backend Python e o principal para o site atual. Ele oferece:

- `GET /api/health`
- `POST /api/chat`
- `POST /api/transcribe`
- `POST /api/tts`
- `GET /api/brain/status`
- `GET /api/brain/knowledge`
- `POST /api/brain/knowledge`
- `GET /api/brain/connectors`
- `POST /api/brain/connectors`
- `POST /api/brain/connectors/invoke`

Capacidades principais:

- chat com Gemini
- chat opcional com OpenAI
- transcricao com fallback entre Gemini, OpenAI, SpeechRecognition e Transkriptor
- TTS com fallback entre Gemini, Edge TTS, OpenAI e ElevenLabs
- integracao opcional com Home Assistant
- ferramentas auxiliares de foco, reuniao e sinalizacao luminosa
- base de conhecimento editavel
- conectores de API configuraveis para ampliar o que a Aura consegue consultar

### Backend TypeScript

O backend TypeScript existe como alternativa tecnica e pode ser usado separadamente. Ele tambem possui rotas de chat, transcricao, TTS e health, com foco em Gemini e fallback de TTS por ElevenLabs.

## 4. Fluxo de execucao

### Fluxo recomendado

1. O usuario abre o frontend em `http://localhost:5173`
2. O frontend envia requisicoes para `/api/...`
3. O Vite faz proxy para `http://localhost:3002`
4. O backend Python processa a requisicao
5. A resposta volta para a interface

### Fluxo de chat

1. O frontend envia `message`, `provider` e opcionalmente `history`
2. O backend valida o payload
3. O backend envia a solicitacao para Gemini ou OpenAI
4. A resposta em texto volta para o frontend
5. Opcionalmente o frontend solicita TTS para falar a resposta

### Fluxo de voz

1. O navegador captura audio do microfone
2. O frontend empacota o audio
3. O backend tenta transcrever com o provider principal
4. Se necessario, usa fallbacks
5. O texto transcrito entra no fluxo normal de chat

## 5. Endpoints do backend Python

## `GET /`

Retorna uma mensagem simples indicando que o backend esta ativo.

## `GET /api/health`

Retorna saude do backend, disponibilidade basica de features e o estado resumido do brain local.

Exemplo de resposta:

```json
{
  "success": true,
  "default_provider": "gemini",
  "routes": [
    "/api/chat",
    "/api/transcribe",
    "/api/tts",
    "/api/brain/status",
    "/api/brain/knowledge",
    "/api/brain/connectors",
    "/api/brain/connectors/invoke"
  ],
  "features": {
    "gemini": true,
    "openai": false,
    "edge_tts": true,
    "speech_recognition": true,
    "transkriptor": false,
    "home_assistant": false
  },
  "brain": {
    "knowledge_count": 4,
    "connector_count": 1,
    "enabled_connector_count": 0
  }
}
```

## `GET /api/brain/status`

Retorna contagem da base de conhecimento, conectores cadastrados e conectores habilitados.

## `GET /api/brain/knowledge`

Lista os conhecimentos locais que podem ser usados como contexto e fallback da Aura.

## `POST /api/brain/knowledge`

Adiciona um novo item de conhecimento na base local sem precisar editar o modelo de IA.

## `GET /api/brain/connectors`

Lista os conectores de API configurados em arquivo.

## `POST /api/brain/connectors`

Salva um novo conector configuravel para a Aura consultar dados externos.

## `POST /api/brain/connectors/invoke`

Executa um conector habilitado para testar a integracao e o mapeamento do retorno.

## `POST /api/chat`

Responsavel pela conversa principal.

Payload basico:

```json
{
  "message": "Me ajude a organizar meu dia",
  "provider": "gemini",
  "history": []
}
```

Resposta esperada:

```json
{
  "success": true,
  "provider": "gemini",
  "response": "Texto gerado pela assistente"
}
```

Providers aceitos:

- `gemini`
- `openai`

## `POST /api/transcribe`

Recebe audio multipart e retorna texto transcrito.

Campo esperado:

- `audio`: arquivo de audio

Campo opcional:

- `provider`: `auto`, `gemini` ou `openai`

Resposta esperada:

```json
{
  "success": true,
  "provider": "gemini",
  "provider_used": "gemini",
  "text": "Texto reconhecido"
}
```

## `POST /api/tts`

Recebe texto e devolve audio.

Payload basico:

```json
{
  "text": "Ola, eu sou a Aura",
  "provider": "gemini"
}
```

Retorno:

- audio em `audio/wav` ou `audio/mpeg`

## 6. Variaveis de ambiente

## Obrigatorias para o fluxo principal

- `GEMINI_API_KEY`
- `PORT`
- `AI_PROVIDER`

## Gemini

- `GEMINI_MODEL`
- `GEMINI_AUDIO_MODEL`
- `GEMINI_TTS_MODEL`
- `GEMINI_TTS_VOICE`

## OpenAI

- `OPENAI_API_KEY`
- `OPENAI_MODEL`
- `OPENAI_REASONING_EFFORT`
- `OPENAI_STT_MODEL`
- `OPENAI_TTS_MODEL`
- `OPENAI_TTS_VOICE`

## Edge TTS

- `EDGE_TTS_VOICE`
- `EDGE_TTS_RATE`
- `EDGE_TTS_PITCH`
- `EDGE_TTS_VOLUME`

## ElevenLabs

- `ELEVENLABS_API_KEY`
- `ELEVENLABS_VOICE_ID`

## Home Assistant

- `HOME_ASSISTANT_URL`
- `HOME_ASSISTANT_TOKEN`
- `HOME_ASSISTANT_VERIFY_SSL`

## Brain da Aura

- `AURA_DEFAULT_LOCATION`
- `AURA_KNOWLEDGE_FILE`
- `AURA_API_CONNECTORS_FILE`

## Transkriptor

- `TRANSKRIPTOR_API_KEY`
- `TRANSKRIPTOR_LANGUAGE`
- `TRANSKRIPTOR_SERVICE`
- `TRANSKRIPTOR_TRIGGERING_WORD`
- `TRANSKRIPTOR_GET_UPLOAD_URL_ENDPOINT`
- `TRANSKRIPTOR_INITIATE_ENDPOINT`
- `TRANSKRIPTOR_FILE_CONTENT_ENDPOINT_TEMPLATE`
- `TRANSKRIPTOR_FILE_DETAIL_ENDPOINT_TEMPLATE`
- `TRANSKRIPTOR_POLL_TIMEOUT_SECONDS`
- `TRANSKRIPTOR_POLL_INTERVAL_SECONDS`

## 7. Scripts principais

### Raiz

```bash
npm run backend:dev
npm run backend:ts
npm run backend:py
npm run backend:typecheck
```

### Frontend

```bash
npm --prefix react-app run dev
npm --prefix react-app run build
npm --prefix react-app run preview
```

## 8. Modo de inicializacao recomendado

### Passo 1

Instalar dependencias Python:

```bash
pip install -r requirements.txt
```

### Passo 2

Subir o backend principal:

```bash
python server.py
```

### Passo 3

Subir o frontend:

```bash
npm --prefix react-app install
npm --prefix react-app run dev
```

### Passo 4

Abrir:

```text
http://localhost:5173
```

## 9. Funcionalidades visiveis no frontend

Com base na interface atual em `react-app/src/App.jsx`, o sistema oferece:

- chat em texto
- conversa com voz
- captura por microfone
- visualizacao de estado da assistente
- waveform animada
- prompts rapidos
- configuracao de resposta falada
- configuracao de voz neural
- apresentacao do produto AuraMind
- simulacao de compra
- comunicacao de luz semantica

## 10. Regras de fallback

### Transcricao no backend Python

Ordem geral:

- Gemini
- SpeechRecognition
- Transkriptor
- OpenAI

Ou inversao quando o provider solicitado for OpenAI.

### TTS no backend Python

Se `provider` for `gemini`:

- Gemini TTS
- Edge TTS
- OpenAI TTS
- ElevenLabs

Se `provider` for `openai`:

- OpenAI TTS
- Edge TTS
- Gemini TTS
- ElevenLabs

## 11. Problemas comuns e diagnostico

## O frontend abre, mas o chat nao responde

Verificar:

- se o backend esta rodando
- se `GEMINI_API_KEY` esta definida
- se `http://localhost:3002/api/health` responde

## O microfone nao funciona

Verificar:

- permissao do navegador
- dispositivo de captura do Windows
- se o navegador suporta Web Audio API
- se o navegador suporta `SpeechRecognition`

## O TTS nao fala

Verificar:

- provider selecionado
- disponibilidade de Gemini TTS
- configuracao de `OPENAI_API_KEY`
- configuracao de `ELEVENLABS_API_KEY`
- suporte local de audio do navegador

## O backend cai ao iniciar

Verificar:

- existencia do `.env`
- chave `GEMINI_API_KEY`
- dependencias Python instaladas

## 12. Observacoes finais

- O backend principal em uso no site atual e o Python.
- O backend TypeScript permanece disponivel como alternativa.
- A documentacao desta pasta nao altera o comportamento da aplicacao.
- O tutorial visual de abertura esta em `docs/tutorial-como-abrir-o-programa.html`.
- O guia de treinamento incremental da Aura esta em `docs/treinamento-da-aura.md`.
