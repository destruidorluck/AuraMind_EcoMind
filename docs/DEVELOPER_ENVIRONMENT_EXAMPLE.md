# Exemplo de Ambiente para Multiplos Desenvolvedores

Este arquivo mostra um exemplo simples de como duas pessoas podem trabalhar no projeto sem compartilhar segredos.

## Estrutura local

```text
front_Aura_Mind/
|- web/
|  |- .env.example
|  `- .env.local         # local, fora do Git
|- server/
|  |- .env.example
|  `- .env               # local, fora do Git
`- docs/
```

## Exemplo: desenvolvedor A

### `web/.env.local`

```bash
NEXT_PUBLIC_SUPABASE_URL=https://meu-projeto.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxx
NEXT_PUBLIC_RECAPTCHA_SITE_KEY=site_key_xxx
NEXT_PUBLIC_AURAMIND_PROXY_TARGET=http://localhost:3002
```

### `server/.env`

```bash
PORT=3002
AI_PROVIDER=gemini
GEMINI_API_KEY=minha-chave-gemini
RECAPTCHA_SECRET_KEY=minha-secret-key
```

## Exemplo: desenvolvedor B

### `web/.env.local`

```bash
NEXT_PUBLIC_SUPABASE_URL=https://outro-projeto.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_yyy
NEXT_PUBLIC_RECAPTCHA_SITE_KEY=site_key_yyy
NEXT_PUBLIC_AURAMIND_PROXY_TARGET=http://localhost:3002
```

### `server/.env`

```bash
PORT=3002
AI_PROVIDER=gemini
GEMINI_API_KEY=outra-chave-gemini
RECAPTCHA_SECRET_KEY=outra-secret-key
```

## Fluxo de branch

1. cada pessoa mantem seus arquivos locais fora do Git
2. novas envs entram no `.env.example`, nunca no arquivo local do colega
3. depois do pull, cada desenvolvedor atualiza apenas o proprio ambiente

## Exemplo de adicao de nova env

Se uma feature nova precisar de `MY_NEW_FEATURE_KEY`:

1. adicione a variavel no codigo
2. documente no `.env.example` certo
3. faca commit do `.env.example`
4. cada pessoa preenche o proprio arquivo local

## Git status esperado

Os arquivos locais nao devem aparecer em `git status`:

- `web/.env.local`
- `server/.env`

Se aparecerem, confira o `.gitignore`.

## Dicas

- o backend Python usa `server/.env`
- o frontend Next usa `web/.env.local`
- se o editor reclamar de pacotes Python, alinhe o interpretador do VS Code com o ambiente onde `pip install -r requirements.txt` foi executado
