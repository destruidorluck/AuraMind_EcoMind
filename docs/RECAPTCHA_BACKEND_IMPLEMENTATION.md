# reCAPTCHA no Backend Python

Este documento descreve a implementacao real do reCAPTCHA no backend Python atual.

## Arquivo de referencia

- `server/server.py`

## Variaveis usadas

```bash
RECAPTCHA_SECRET_KEY=your-secret-key
RECAPTCHA_MIN_SCORE=0.5
```

## Helper principal

O backend usa a funcao:

```python
verify_recaptcha_or_response(action: str, token: Any) -> ResponseReturnValue | None
```

Ela faz:

1. ler o token enviado pelo cliente
2. enviar o token para `https://www.google.com/recaptcha/api/siteverify`
3. validar `success`
4. validar `action`, quando presente
5. validar `score`, quando presente
6. devolver `None` quando a requisicao pode continuar
7. devolver um `jsonify(...), status_code` quando a validacao falha

## Rotas protegidas hoje

### Chat

```text
POST /api/chat
```

Campos aceitos:

- `recaptcha_token`
- `recaptchaToken`

### Transcricao

```text
POST /api/transcribe
```

Campos aceitos no `multipart/form-data`:

- `recaptcha_token`
- `recaptchaToken`

### TTS

```text
POST /api/tts
```

Campos aceitos:

- `recaptcha_token`
- `recaptchaToken`

## Comportamento atual sem token

O helper hoje permite continuar quando o token esta ausente. Isso foi mantido porque a integracao completa do token ainda nao esta ligada nas interacoes de chat e voz do frontend.

Na pratica:

- com token valido: a verificacao acontece
- com token invalido: a rota falha
- sem token: o backend segue o fluxo e registra a ausencia

## Por que nao existe `/api/verify-recaptcha`

O backend atual centraliza a verificacao dentro das rotas que realmente importam, em vez de expor um endpoint separado so para o token. Isso reduz o numero de caminhos publicos e simplifica o uso.

## Como endurecer depois

Quando o frontend passar a mandar o token em todas as rotas relevantes, o endurecimento fica simples:

1. trocar o ramo "token ausente" para erro `400`
2. decidir score minimo por tipo de acao
3. logar tentativas reprovadas

## Observacoes uteis

- o backend Python usa `server/.env`
- em desenvolvimento, um `RECAPTCHA_SECRET_KEY` ausente desabilita a verificacao
- em producao, o ideal e manter a chave apenas nas variaveis do ambiente do deploy
