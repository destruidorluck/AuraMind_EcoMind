<img width="100%" src="https://capsule-render.vercel.app/api?type=waving&height=170&color=0:050816,40:111a3a,72:4b0082,100:00ffff&section=header&text=AuraMind&fontColor=ffffff&fontSize=42&fontAlignY=35&desc=Eco%20Mind%20%E2%80%A2%20A%20Luz%20do%20Seu%20Pensamento&descAlignY=58"/>

<div align="center">

# AuraMind

### IA conversacional, automacao residencial e experiencia multimodal em um unico ecossistema

<p>
  <a href="./README.md">Inicio</a> |
  <a href="./QUICKSTART.md">Quickstart</a> |
  <a href="./server/README.md">Backend</a> |
  <a href="./web/README.md">Frontend</a> |
  <a href="./docs/README.md">Docs</a>
</p>

<p>
  <img src="https://img.shields.io/badge/Next.js-Web-0B1020?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js Web" />
  <img src="https://img.shields.io/badge/Flask-Backend-111827?style=for-the-badge&logo=flask&logoColor=00FFFF" alt="Flask Backend" />
  <img src="https://img.shields.io/badge/Gemini-Primary%20AI-4B0082?style=for-the-badge&logo=googlegemini&logoColor=white" alt="Gemini" />
  <img src="https://img.shields.io/badge/Supabase-Auth%20%26%20Data-062B2B?style=for-the-badge&logo=supabase&logoColor=3ECF8E" alt="Supabase" />
  <img src="https://img.shields.io/badge/Ports-3000%20%7C%203002-001B2E?style=for-the-badge&logo=vercel&logoColor=00D9FF" alt="Ports" />
</p>

</div>

> AuraMind combina voz, texto, automacao e feedback contextual para reduzir friccao cognitiva e deixar a rotina mais fluida.

O backend tambem usa fontes gratuitas/sem chave para respostas do dia a dia: Wikipedia/Wikimedia, GDELT/Google News RSS, Open-Meteo, BrasilAPI, Nager.Date, Frankfurter, TVMaze, Jikan, Steam Store e DailyMed. Esses dados entram antes do LLM quando a intencao e clara, como noticias, clima, series, animes, jogos, calculos e orientacoes seguras sobre medicamentos.

## Visao Geral

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>Experiencia</h3>
      <ul>
        <li>chat multimodal com foco em voz e texto</li>
        <li>interface web em Next.js com identidade visual premium</li>
        <li>acessibilidade e baixa carga cognitiva como principio de produto</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Stack Principal</h3>
      <ul>
        <li><code>web/</code>: frontend Next.js</li>
        <li><code>server/server.py</code>: backend Flask principal</li>
        <li><code>server/server.ts</code>: backend alternativo</li>
        <li><code>docs/</code>: guias operacionais e tecnicos</li>
      </ul>
    </td>
  </tr>
</table>

## Arquitetura Rapida

```text
front_Aura_Mind/
|- web/                  # frontend Next.js
|- server/               # backend Python e alternativa Node/TS
|- docs/                 # guias tecnicos e operacionais
|- package.json          # scripts do monorepo
|- requirements.txt      # proxy para server/requirements.txt
`- render.yaml           # deploy do backend Python no Render
```

## Como Rodar

### 1. Frontend

```bash
pnpm install
cd web
Copy-Item .env.example .env.local
pnpm dev
```

Frontend:

```text
http://localhost:3000
```

### 2. Backend Python

```bash
cd server
Copy-Item .env.example .env
python -m pip install -r requirements.txt
python server.py
```

Backend:

```text
http://localhost:3002
```

### 3. Validacao Rapida

- site: `http://localhost:3000`
- health: `http://localhost:3002/api/health`
- chat: `http://localhost:3000/chat`

## Ambiente

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>Frontend</h3>
      <p><code>web/.env.local</code></p>
      <ul>
        <li><code>NEXT_PUBLIC_SUPABASE_URL</code></li>
        <li><code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code></li>
        <li><code>NEXT_PUBLIC_RECAPTCHA_SITE_KEY</code></li>
        <li><code>NEXT_PUBLIC_AURAMIND_PROXY_TARGET</code></li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Backend</h3>
      <p><code>server/.env</code></p>
      <ul>
        <li><code>GEMINI_API_KEY</code></li>
        <li><code>OPENAI_API_KEY</code></li>
        <li><code>LLAMA_API_KEY</code></li>
        <li><code>RECAPTCHA_SECRET_KEY</code></li>
        <li><code>PORT</code> e <code>AI_PROVIDER</code></li>
      </ul>
    </td>
  </tr>
</table>

`NEXT_PUBLIC_AURAMIND_PROXY_TARGET=http://localhost:3002` e o setup recomendado para desenvolvimento local.

## Scripts Uteis

```bash
pnpm dev            # frontend web
pnpm build          # build do frontend web
npm run server:py   # backend Python
npm run server:ts   # backend Node/TypeScript
```

## Troubleshooting

### `gemini: false` no health

- confira `server/.env`
- valide `GEMINI_API_KEY`
- salve o arquivo em UTF-8 sem BOM

### `llama_api_client` ausente no VS Code

O Pylance pode estar olhando para outro interpretador Python. Instale `server/requirements.txt` no Python ativo do editor ou aponte o VS Code para o interpretador correto.

### Frontend abre, mas o chat nao responde

- valide `http://localhost:3002/api/health`
- confira `web/.env.local`
- revise `NEXT_PUBLIC_AURAMIND_PROXY_TARGET`

## Mapa de Leitura

- [QUICKSTART.md](./QUICKSTART.md)
- [server/README.md](./server/README.md)
- [web/README.md](./web/README.md)
- [docs/README.md](./docs/README.md)

<img width="100%" src="https://capsule-render.vercel.app/api?type=waving&height=130&color=0:00ffff,35:4b0082,70:111a3a,100:050816&section=footer"/>
