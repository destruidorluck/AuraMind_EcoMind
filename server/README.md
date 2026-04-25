<img width="100%" src="https://capsule-render.vercel.app/api?type=waving&height=150&color=0:050816,45:13213d,72:4b0082,100:00ffff&section=header&text=AuraMind%20Server&fontColor=ffffff&fontSize=34&fontAlignY=38&desc=Python%20Flask%20backend%20with%20AI,%20voice%20and%20automation&descAlignY=60"/>

<div align="center">

## Backend principal do projeto

<p>
  <img src="https://img.shields.io/badge/Python-3.x-111827?style=for-the-badge&logo=python&logoColor=00FFFF" alt="Python" />
  <img src="https://img.shields.io/badge/Flask-API-0F172A?style=for-the-badge&logo=flask&logoColor=white" alt="Flask" />
  <img src="https://img.shields.io/badge/Gemini-Primary-4B0082?style=for-the-badge&logo=googlegemini&logoColor=white" alt="Gemini" />
  <img src="https://img.shields.io/badge/Render-Deploy-062B2B?style=for-the-badge&logo=render&logoColor=46E3B7" alt="Render" />
  <img src="https://img.shields.io/badge/Port-3002-001B2E?style=for-the-badge&logo=socketdotio&logoColor=00D9FF" alt="Port 3002" />
</p>

</div>

## O que esta aqui

- `server.py`: backend principal usado pelo frontend atual
- `server.ts`: backend alternativo
- `data/`: base local de conhecimento e conectores
- `requirements.txt`: dependencias Python
- `.env.example`: template de configuracao
- `install_output.txt`: log auxiliar de instalacao

## Como Rodar

### Backend Python

`server.py` le configuracao de `server/.env`.

```bash
Copy-Item .env.example .env
python -m pip install -r requirements.txt
python server.py
```

Ou, a partir da raiz:

```bash
npm run server:py
```

### Backend TypeScript

```bash
npm install
npm run backend:ts
```

## Endpoints Principais

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>Core</h3>
      <ul>
        <li><code>GET /api/health</code></li>
        <li><code>POST /api/chat</code></li>
        <li><code>POST /api/transcribe</code></li>
        <li><code>POST /api/tts</code></li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Brain & Music</h3>
      <ul>
        <li><code>GET /api/brain/status</code></li>
        <li><code>POST /api/brain/connectors/invoke</code></li>
        <li><code>GET /api/music/status</code></li>
        <li><code>POST /api/music/next</code></li>
      </ul>
    </td>
  </tr>
</table>

## Providers Suportados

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

## Ambiente

### Campos principais

- `GEMINI_API_KEY`
- `OPENAI_API_KEY`
- `LLAMA_API_KEY`
- `RECAPTCHA_SECRET_KEY`
- `PORT`
- `AI_PROVIDER`
- `AURA_DEFAULT_LOCATION`
- `AURA_KNOWLEDGE_FILE`
- `AURA_API_CONNECTORS_FILE`

### Campos adicionais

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

`install_output.txt` e uma captura do console de `pip install -r requirements.txt`. Ele serve para:

- auditar dependencias instaladas
- comparar ambientes Python
- lembrar em qual interpretador um pacote apareceu

Ele nao e importado pelo backend e pode ser removido sem quebrar nada.

## Troubleshooting

### `llama_api_client` nao encontrado no editor

O backend carrega o SDK do Llama de forma tolerante, mas o editor depende do interpretador configurado. Se o Pylance reclamar, alinhe o Python do VS Code com o ambiente correto.

### `gemini: false` em `/api/health`

- valide `server/.env`
- confira `GEMINI_API_KEY`
- salve o arquivo sem BOM UTF-8

### Falha ao ler `aura_knowledge.json`

Salve `server/data/aura_knowledge.json` em UTF-8 sem BOM.

### Frontend abriu, mas o chat falha

- abra `http://localhost:3002/api/health`
- confira se o provider desejado aparece como `true`
- confirme que o frontend esta apontando para `3002`

## Deploy

Este repositorio suporta deploy do backend Python com:

- [render.yaml](../render.yaml)
- `rootDir: server`
- `buildCommand: pip install -r requirements.txt`
- `startCommand: gunicorn server:app --bind 0.0.0.0:$PORT`

O `requirements.txt` na raiz existe apenas para redirecionar builds baseados na raiz para `server/requirements.txt`.

<img width="100%" src="https://capsule-render.vercel.app/api?type=waving&height=120&color=0:00ffff,35:4b0082,70:13213d,100:050816&section=footer"/>
