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
        <li><code>POST /api/ai/chat</code></li>
        <li><code>POST /api/transcribe</code></li>
        <li><code>POST /api/tts</code></li>
        <li><code>POST /api/smart-home/lights/control</code></li>
        <li><code>POST /api/home/light</code></li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Brain & Music</h3>
      <ul>
        <li><code>GET /api/brain/status</code></li>
        <li><code>GET /api/brain/memory</code></li>
        <li><code>POST /api/brain/memory</code></li>
        <li><code>DELETE /api/brain/memory/&lt;id&gt;</code></li>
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
- `groq`
- `openai`
- `llama`

O chat usa `AI_PROVIDER` como preferencia inicial e `AURA_PROVIDER_ORDER` como ordem de fallback. A ordem recomendada e `gemini,groq,openai,llama,local`: se uma API falhar por cota, timeout, erro 5xx, resposta vazia ou recusa diante de contexto verificado, a Aura tenta o proximo provider configurado. O fallback `local` cobre comandos, memoria, clima, noticias ja consultadas e respostas basicas do produto.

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
- `GROQ_API_KEY`
- `LLAMA_API_KEY`
- `RECAPTCHA_SECRET_KEY`
- `PORT`
- `AI_PROVIDER`
- `AURA_PROVIDER_ORDER`
- `AURA_PUBLIC_BASE_URL`
- `AURA_DEFAULT_LOCATION`
- `AURA_NEWS_DEFAULT_QUERY`
- `AURA_NEWS_CACHE_TTL_SECONDS`
- `AURA_NEWS_STALE_TTL_SECONDS`
- `GDELT_MIN_INTERVAL_SECONDS`
- `AURA_KNOWLEDGE_FILE`
- `AURA_API_CONNECTORS_FILE`
- `AURA_MEMORY_FILE`

### Campos adicionais

- `LLAMA_API_BASE_URL`
- `LLAMA_MODEL`
- `LLAMA_TEMPERATURE`
- `LLAMA_MAX_OUTPUT_TOKENS`
- `GROQ_MODEL`
- `GROQ_TEMPERATURE`
- `GROQ_MAX_COMPLETION_TOKENS`
- `EDGE_TTS_*`
- `ELEVENLABS_*`
- `TRANSKRIPTOR_*`
- `WHISPER_*`
- `HOME_ASSISTANT_*`
- `SPOTIFY_*`
- `YOUTUBE_API_KEY`
- `YOUTUBE_RELATED_SEARCH_ENABLED`
- `YOUTUBE_AUDIO_STREAM_CACHE_TTL_SECONDS`
- `YOUTUBE_AUDIO_FAILURE_CACHE_TTL_SECONDS`

### Brain local

- `server/data/aura_memory.json` guarda preferencias, fatos explicitos e feedbacks curtos.
- `server/data/aura_api_connectors.json` usa `intent` para separar fontes de referencia, noticias, localizacao, feriados, qualidade do ar, cambio, entretenimento, jogos e apoio seguro a medicamentos.

### Dados externos

- Clima em tempo real usa Open-Meteo. Quando ha dado confiavel, a resposta sai direto da fonte externa antes do LLM.
- Se o usuario citar uma cidade, bairro ou estado no pedido de clima, a Aura usa geocoding desse local. A localizacao aproximada do navegador so entra quando nao ha local explicito.
- Noticias usam `gdelt_news_search`, sem chave de API, com cache em memoria e intervalo minimo entre chamadas. Pedidos como "noticias de hoje", "noticias de Sao Paulo" e "noticias sobre inteligencia artificial" retornam uma lista limpa para leitura por voz, no formato `titulo - fonte`. Os links continuam no payload `articles` para interfaces que quiserem abrir a materia.
- Quando o GDELT limita chamadas, a Aura tenta `google_news_rss_search` como fallback publico antes de retornar indisponibilidade.
- `AURA_NEWS_CACHE_TTL_SECONDS` controla o cache fresco; `AURA_NEWS_STALE_TTL_SECONDS` permite reaproveitar uma resposta antiga quando o GDELT limita chamadas; `GDELT_MIN_INTERVAL_SECONDS` evita rajadas que causam 429.
- Wikipedia/Wikimedia Search e Summary sao a fonte enciclopedica principal. A Aura busca a pagina primeiro e so depois tenta o resumo, entao perguntas como "me fala sobre Nikola Tesla pela Wikipedia" nao dependem de titulo exato.
- Wikidata, BrasilAPI, Nager.Date, Open-Meteo Air Quality e Frankfurter ficam disponiveis para fatos estruturados, CEP, DDD, feriados, qualidade do ar e cambio basico sem exigir chave.
- TVMaze responde perguntas sobre series e episodios; Jikan consulta animes, mangas e personagens; Steam Store consulta jogos, precos e lancamentos publicos.
- DailyMed fica cadastrado como fonte de bula/nomes de medicamentos, mas a Aura nao calcula dose personalizada. Para remedios liquidos, ela pede concentracao/bula e recomenda confirmar com profissional de saude.

### Musica e YouTube

- O player usa YouTube como fallback de reproducao quando Spotify nao puder entregar uma faixa reproduzivel.
- Toda resposta musical inclui `music.audio_url`, apontando para `/api/music/audio/<video_id>` no backend. Quando o app usa o backend por ngrok, esse campo vem com a URL publica recebida pela requisicao.
- O backend respeita `X-Forwarded-Host` e `X-Forwarded-Proto`, garantindo URL HTTPS atras do ngrok. Se o proxy nao enviar esses headers, defina `AURA_PUBLIC_BASE_URL=https://seu-subdominio.ngrok-free.app`.
- O endpoint de audio usa `yt-dlp` para resolver um stream temporario e redirecionar o app. O stream fica em cache por `YOUTUBE_AUDIO_STREAM_CACHE_TTL_SECONDS`.
- Falhas de resolucao ficam bloqueadas por `YOUTUBE_AUDIO_FAILURE_CACHE_TTL_SECONDS`, evitando repetir a mesma consulta ao YouTube em sequencia.
- `YOUTUBE_RELATED_SEARCH_ENABLED=false` evita chamadas repetidas ao endpoint de videos relacionados, que pode retornar 400 dependendo do video/chave.
- A proxima faixa usa busca textual pela faixa/consulta atual quando relacionados estiverem desativados ou falharem.

### Home Assistant, Google Home e lampadas

- O caminho atual e Flutter -> backend Flask -> Home Assistant -> entidade `light.*`.
- A Positivo Smart Lampada RGB Wi-Fi PLW102 deve estar pareada e exposta no Home Assistant como `light.alguma_entidade`.
- Configure `HOME_ASSISTANT_URL`, `HOME_ASSISTANT_TOKEN` e, opcionalmente, `HOME_ASSISTANT_LIGHT_ENTITY`.
- Sem URL/token, `/api/smart-home/lights/control` e `/api/home/light` respondem em `mode: simulated`.
- A integracao oficial Google Smart Home nao recebe comandos diretos do app; ela exige credenciais reais, action do Google e fluxo de account linking, entao fica documentada como caminho B futuro.

### Voz de noticias

- O chat mostra ate cinco manchetes no formato `titulo - fonte`.
- O endpoint `/api/tts` reconhece esse formato e narra somente os tres principais destaques, com transicoes naturais e sem ler numeros ou URLs.
- `Aura` e `Aura Mind` sao removidos como vocativo no inicio ou no fim do pedido de noticias.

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
