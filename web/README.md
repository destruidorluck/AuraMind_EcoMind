# AuraMind Web

Frontend principal do projeto em Next.js 16.

## Stack

- Next.js App Router
- React
- TypeScript
- Tailwind CSS
- Supabase

## Como rodar

Da raiz do repositorio:

```bash
pnpm install
pnpm dev
```

Ou direto na pasta `web`:

```bash
pnpm install
pnpm dev
```

O frontend sobe em `http://localhost:3000`.

## Arquivos de configuracao

Crie `web/.env.local` com base em `web/.env.example`.

Campos principais:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_RECAPTCHA_SITE_KEY`
- `NEXT_PUBLIC_AURAMIND_PROXY_TARGET=http://localhost:3002`

## Integracao com o backend

O frontend conversa com o backend Python em `http://localhost:3002`.

Opcoes locais:

- usar `NEXT_PUBLIC_AURAMIND_PROXY_TARGET=http://localhost:3002` para reescrever `/api/*`
- deixar o fallback do cliente apontar direto para `localhost:3002`

O endpoint de saude esperado e:

```text
http://localhost:3002/api/health
```

## Paginas principais

- `/`
- `/chat`
- `/login`
- `/registro`
- `/conta`
- `/planos`

## Observacoes uteis

- o favicon do site esta em `web/public/favicon.png`
- captura de microfone em navegadores costuma exigir contexto seguro ou `localhost`
- o chat depende do backend Python estar ativo
