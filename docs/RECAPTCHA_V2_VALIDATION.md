# Validacao do reCAPTCHA v2

Checklist rapido para verificar se a integracao esta funcionando no estado atual do projeto.

## Configuracao esperada

### Frontend

Arquivo: `web/.env.local`

```bash
NEXT_PUBLIC_RECAPTCHA_SITE_KEY=your-public-site-key
```

### Backend

Arquivo: `server/.env`

```bash
RECAPTCHA_SECRET_KEY=your-secret-key
RECAPTCHA_MIN_SCORE=0.5
```

## Frontend

Verifique:

- `web/src/app/services/recaptcha.ts` le `NEXT_PUBLIC_RECAPTCHA_SITE_KEY`
- `web/src/app/components/Login.tsx` renderiza o widget
- o widget aparece em `http://localhost:3000/login`

## Backend

Verifique:

- `server/server.py` possui `verify_recaptcha_or_response(...)`
- as rotas `/api/chat`, `/api/transcribe` e `/api/tts` chamam esse helper
- `http://localhost:3002/api/health` responde

## Testes manuais

### Login

1. abra `http://localhost:3000/login`
2. confirme que o widget carrega
3. complete o desafio
4. confira se o submit produz um token

### Chat com token

Se quiser validar o backend manualmente, envie um JSON com `recaptcha_token` para `/api/chat`.

Exemplo de forma:

```json
{
  "message": "ola",
  "provider": "gemini",
  "history": [],
  "recaptcha_token": "TOKEN_DO_FRONTEND"
}
```

## Estado atual

- frontend de login: implementado
- backend Python: implementado
- envio de token no chat/voz: ainda parcial

## Sinais de problema

### Widget nao aparece

- confira `NEXT_PUBLIC_RECAPTCHA_SITE_KEY`
- confira erros no console do navegador

### Backend nao valida

- confira `RECAPTCHA_SECRET_KEY`
- confira se o token esta sendo enviado
- confira conectividade do backend com a API do Google
