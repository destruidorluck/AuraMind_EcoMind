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

## APIs gratuitas usadas pela Aura

Sem chave:

- GDELT para noticias recentes, com cache e intervalo minimo entre chamadas
- Google News RSS como fallback quando o GDELT limitar chamadas
- Wikipedia/Wikimedia e Wikidata para conhecimento geral
- Open-Meteo para clima, geocoding e qualidade do ar
- BrasilAPI para CEP, DDD e feriados nacionais
- Nager.Date para feriados globais
- Frankfurter para cambio basico
- TVMaze para series e episodios
- Jikan para animes, mangas e personagens
- Steam Store para jogos, precos e lancamentos publicos
- DailyMed como apoio de bula/nomes de medicamentos, sem calcular dose personalizada

Configuracoes uteis no backend:

- `AURA_NEWS_DEFAULT_QUERY=Brasil`
- `AURA_NEWS_CACHE_TTL_SECONDS=300`
- `AURA_NEWS_STALE_TTL_SECONDS=3600`
- `GDELT_MIN_INTERVAL_SECONDS=5.2`
- `AURA_PUBLIC_BASE_URL=https://seu-ngrok.ngrok-free.app`
- `YOUTUBE_RELATED_SEARCH_ENABLED=false`
- `YOUTUBE_AUDIO_STREAM_CACHE_TTL_SECONDS=900`
- `YOUTUBE_AUDIO_FAILURE_CACHE_TTL_SECONDS=120`

Para o app mobile tocar musica via ngrok, chame o backend pelo dominio do ngrok. As respostas musicais trazem `music.audio_url`, por exemplo `https://seu-ngrok.ngrok-free.app/api/music/audio/<video_id>`. O backend usa `yt-dlp` para resolver o stream temporario de audio.

Execute o Flutter apontando para o tunel atual, sem gravar o dominio no codigo:

```powershell
C:\src\flutter\bin\flutter.bat run `
  --dart-define=ORACLE_API_BASE_URL=https://seu-dominio.ngrok-free.dev
```

No chat, noticias mostram ate cinco manchetes. O `/api/tts` converte essa lista em uma narracao natural com os tres principais destaques.

Exemplos para testar no chat:

- "aura me fala as noticias de hoje"
- "me fale as noticias de Sao Paulo"
- "como esta o clima hoje em Sao Paulo Jardim Iracema SP"
- "me fala sobre Nikola Tesla pela Wikipedia"
- "me fale sobre Nikola Tesla"
- "me indica um filme de comedia romantica"
- "me fale sobre anime Naruto"
- "me fale sobre o jogo Hades"
- "quanto e 15% de 200"
- "tenho dipirona liquida, quanto devo tomar?"
- "proxima" depois de iniciar uma musica

Observacao de saude: a Aura pode ajudar a interpretar uma bula, mas nao deve inventar dose de medicamento. Para remedio liquido, mande a concentracao exata do frasco e confirme a posologia com um farmaceutico ou medico.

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
