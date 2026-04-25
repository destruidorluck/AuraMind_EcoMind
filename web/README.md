<img width="100%" src="https://capsule-render.vercel.app/api?type=waving&height=150&color=0:050816,42:0f1e46,72:4b0082,100:00ffff&section=header&text=AuraMind%20Web&fontColor=ffffff&fontSize=34&fontAlignY=38&desc=Next.js%20frontend%20for%20chat,%20voice%20and%20account%20flows&descAlignY=60"/>

<div align="center">

## Frontend principal em Next.js 16

<p>
  <img src="https://img.shields.io/badge/Next.js-App%20Router-0B1020?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js" />
  <img src="https://img.shields.io/badge/TypeScript-Interface-13213D?style=for-the-badge&logo=typescript&logoColor=00D9FF" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind-UI-062B2B?style=for-the-badge&logo=tailwindcss&logoColor=38BDF8" alt="Tailwind" />
  <img src="https://img.shields.io/badge/Supabase-Auth%20%26%20Data-0F172A?style=for-the-badge&logo=supabase&logoColor=3ECF8E" alt="Supabase" />
  <img src="https://img.shields.io/badge/Port-3000-001B2E?style=for-the-badge&logo=vercel&logoColor=00FFFF" alt="Port 3000" />
</p>

</div>

## Stack

- Next.js App Router
- React
- TypeScript
- Tailwind CSS
- Supabase

## Como Rodar

### Pela raiz do monorepo

```bash
pnpm install
pnpm dev
```

### Direto em `web/`

```bash
pnpm install
pnpm dev
```

Frontend:

```text
http://localhost:3000
```

## Configuracao

Crie `web/.env.local` com base em `web/.env.example`.

Campos principais:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_RECAPTCHA_SITE_KEY`
- `NEXT_PUBLIC_AURAMIND_PROXY_TARGET=http://localhost:3002`

## Integracao com o Backend

O frontend conversa com o backend Python em `http://localhost:3002`.

### Opcoes locais

- usar `NEXT_PUBLIC_AURAMIND_PROXY_TARGET=http://localhost:3002` para reescrever `/api/*`
- deixar o fallback do cliente apontar direto para `localhost:3002`

Health esperado:

```text
http://localhost:3002/api/health
```

## Paginas Principais

<table>
  <tr>
    <td width="50%" valign="top">
      <ul>
        <li><code>/</code></li>
        <li><code>/chat</code></li>
        <li><code>/login</code></li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <ul>
        <li><code>/registro</code></li>
        <li><code>/conta</code></li>
        <li><code>/planos</code></li>
      </ul>
    </td>
  </tr>
</table>

## Observacoes Uteis

- o favicon do site esta em `web/public/favicon.png`
- captura de microfone costuma exigir contexto seguro ou `localhost`
- o chat depende do backend Python estar ativo

## Leitura Complementar

- [../README.md](../README.md)
- [../QUICKSTART.md](../QUICKSTART.md)
- [../server/README.md](../server/README.md)
- [../docs/README.md](../docs/README.md)

<img width="100%" src="https://capsule-render.vercel.app/api?type=waving&height=120&color=0:00ffff,35:4b0082,70:0f1e46,100:050816&section=footer"/>
