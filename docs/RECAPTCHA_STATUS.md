# reCAPTCHA - Status Atual

## Resumo

O projeto ja possui:

- widget de reCAPTCHA v2 no frontend de login
- chave publica no frontend via `NEXT_PUBLIC_RECAPTCHA_SITE_KEY`
- chave privada no backend via `RECAPTCHA_SECRET_KEY`
- validacao compartilhada no backend Python

## Onde esta implementado

### Frontend

- `web/src/app/services/recaptcha.ts`
- `web/src/app/components/Login.tsx`

### Backend Python

- `server/server.py`
- helper: `verify_recaptcha_or_response(action, token)`

## Rotas do backend que usam a validacao

- `POST /api/chat`
- `POST /api/transcribe`
- `POST /api/tts`

Os payloads aceitam:

- `recaptcha_token`
- `recaptchaToken`

## Estado atual do fluxo

Hoje a validacao backend existe e pode verificar um token real com o Google, mas o frontend do chat e da voz ainda nao envia esse token por padrao. Por isso:

- quando o token existe, o backend valida
- quando o token nao existe, o backend registra a ausencia e segue o fluxo local

Isso foi mantido para nao quebrar o desenvolvimento local enquanto a integracao completa do token ainda nao foi ligada nas rotas de chat/voz.

## Variaveis de ambiente

### Frontend

Arquivo: `web/.env.local`

```bash
NEXT_PUBLIC_RECAPTCHA_SITE_KEY=your-public-site-key
```

### Backend

Arquivo: `server/.env`

```bash
RECAPTCHA_SECRET_KEY=your-private-secret-key
RECAPTCHA_MIN_SCORE=0.5
```

## O que ainda falta para fechar o ciclo

1. enviar o token tambem nas requisicoes de chat/voz
2. decidir quais rotas devem bloquear quando o token estiver ausente
3. endurecer a regra em producao, se desejado

## Teste rapido

### Login

1. abra `http://localhost:3000/login`
2. confirme que o widget aparece
3. verifique no console/rede se o token foi emitido no submit

### Backend

1. suba `server/server.py`
2. confira `http://localhost:3002/api/health`
3. envie um payload com `recaptcha_token` para `/api/chat` se quiser testar a verificacao real
