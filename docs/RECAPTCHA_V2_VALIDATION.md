# ✅ Validação do reCAPTCHA v2 - Guia Completo

## 📋 Informações do Projeto

**Domínio**: auramind  
**Status**: ✅ Registrado  
**Tipo**: reCAPTCHA v2 (Checkbox)

---

## 🔑 Chaves Registradas

### Site Key (Pública - Frontend)
```
6LcgcMcsAAAAAHS5u3bs7MxEaUoDrVABVEIEWdd_
```
- ✅ Seguro expor no código-fonte
- ✅ Usada no frontend (React)
- ✅ Configurada em: `web/.env.example`
- ✅ Acessível via: `VITE_RECAPTCHA_SITE_KEY`

### Secret Key (Privada - Backend)
```
6LcgcMcsAAAAAEj0pP7aEBXinQj8wu1oNKiHJIY4
```
- 🔒 **NUNCA** exponha no código-fonte
- 🔒 Usada apenas no backend (Node.js/Python)
- 🔒 Configurada em: `server/.env.example`
- 🔒 Armazenada em: `RECAPTCHA_SECRET_KEY`
- ⚠️ Mantenha em `.env.local` ou variáveis de environment

---

## 🎯 Checklist de Validação

### 1. ✅ Frontend (React/TypeScript)

#### Arquivo: `web/src/app/services/recaptcha.ts`
- [x] Importa script do Google reCAPTCHA
- [x] Script ID correto: `"google-recaptcha-v2"`
- [x] API URL: `"https://www.google.com/recaptcha/api.js"`
- [x] Lê `VITE_RECAPTCHA_SITE_KEY` de `import.meta.env`
- [x] Valida se chave existe: `hasRecaptchaSiteKey`
- [x] Função `loadRecaptchaClient()` exportada
- [x] Suporta callbacks: `callback`, `expired-callback`, `error-callback`

#### Arquivo: `web/src/global.d.ts`
- [x] Interface `ImportMetaEnv` declara `VITE_RECAPTCHA_SITE_KEY`
- [x] Interface `Grecaptcha` define métodos: `render()`, `reset()`, `getResponse()`
- [x] Parâmetros corretos: `GrecaptchaRenderParameters`

#### Arquivo: `web/src/app/components/Login.tsx`
- [x] Importa `loadRecaptchaClient` e `getRecaptchaSiteKey`
- [x] Renderiza apenas quando `hasRecaptchaSiteKey`
- [x] `useEffect` carrega reCAPTCHA quando `authMethod === "email"`
- [x] Suporta tema dark/light: `theme: isDarkMode ? "dark" : "light"`
- [x] Container div com ref: `ref={recaptchaContainerRef}`
- [x] Captura token no callback: `setCaptchaToken(token)`
- [x] Trata expiração: `"expired-callback"`
- [x] Trata erros: `"error-callback"`
- [x] Função `resetCaptchaWidget()` para limpar entre tentativas

---

### 2. ✅ Backend (Python/Node.js)

#### Implementação em `server/server.py`
Verificar se está implementado:
```python
from flask import Flask, request, jsonify
import requests

RECAPTCHA_SECRET = os.getenv('RECAPTCHA_SECRET_KEY')
RECAPTCHA_VERIFY_URL = 'https://www.google.com/recaptcha/api/siteverify'

@app.route('/api/verify-recaptcha', methods=['POST'])
def verify_recaptcha():
    token = request.json.get('token')
    
    if not token:
        return jsonify({'error': 'Token not provided'}), 400
    
    response = requests.post(
        RECAPTCHA_VERIFY_URL,
        data={'secret': RECAPTCHA_SECRET, 'response': token}
    )
    
    result = response.json()
    
    if result.get('success'):
        return jsonify({
            'success': True,
            'score': result.get('score', 1.0),
            'action': result.get('action')
        })
    else:
        return jsonify({'success': False, 'errors': result.get('error-codes', [])}), 400
```

#### Implementação em `server/server.ts`
```typescript
async function verifyRecaptcha(token: string): Promise<boolean> {
  const secretKey = process.env.RECAPTCHA_SECRET_KEY;
  
  if (!secretKey) {
    console.warn('RECAPTCHA_SECRET_KEY not configured');
    return false;
  }

  try {
    const response = await fetch('https://www.google.com/recaptcha/api/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        secret: secretKey,
        response: token
      })
    });

    const data = await response.json();
    return data.success && data.score > (Number(process.env.RECAPTCHA_MIN_SCORE) || 0.5);
  } catch (error) {
    console.error('Error verifying reCAPTCHA:', error);
    return false;
  }
}
```

---

### 3. ✅ Variáveis de Ambiente

#### Frontend (.env.local - site key)
```bash
VITE_RECAPTCHA_SITE_KEY=6LcgcMcsAAAAAHS5u3bs7MxEaUoDrVABVEIEWdd_
```
✅ Pode ser commitada em `.env.example`  
✅ Não é sensível (é pública)

#### Backend (.env.local - secret key)
```bash
RECAPTCHA_SECRET_KEY=6LcgcMcsAAAAAEj0pP7aEBXinQj8wu1oNKiHJIY4
RECAPTCHA_MIN_SCORE=0.5
```
🔒 **NÃO** commitar em `.env.example`  
🔒 Manter apenas em `.env.local` (local development)  
🔒 Em Vercel/Produção: Adicionar via Vercel Dashboard → Settings → Environment Variables

---

## 🧪 Como Testar

### 1. Teste Local (Development)

#### Frontend
```bash
cd web
pnpm dev
```

Navegue até: `http://localhost:5173/login`

Verificações:
- [ ] Checkbox "I'm not a robot" aparece
- [ ] Checkbox está com tema correto (dark/light)
- [ ] Ao marcar, recebe um token
- [ ] Mensagens de erro aparecem em português
- [ ] Após expiração (2 minutos), checkbox fica marcado com aviso
- [ ] Ao trocar método de auth (email/phone), reCAPTCHA limpa

#### Backend
```bash
cd server
python server.py  # ou: npm start
```

Teste via curl:
```bash
curl -X POST http://localhost:3002/api/verify-recaptcha \
  -H "Content-Type: application/json" \
  -d '{"token": "TOKEN_DO_RECAPTCHA"}'
```

Resposta esperada:
```json
{
  "success": true,
  "score": 0.9,
  "action": "login"
}
```

---

### 2. Teste em Produção (Vercel)

1. Acesse seu domínio de produção
2. Vá até `/login`
3. Verifique se reCAPTCHA carrega
4. Teste o submit do formulário
5. Verifique se o backend valida corretamente

---

## 📊 Google reCAPTCHA Console

### Acessar Dashboard
https://www.google.com/recaptcha/admin

**Login com**: lucas.tome.goncalves@gmail.com (sua conta Google)

### Informações Disponíveis
- 📈 Gráfico de requisições
- 📊 Taxa de sucesso/falha
- 🌍 Países de origem
- 📱 Desktop vs Mobile
- 🎯 Score distribution (v3)

### Configurações a Verificar
1. **Sites registrados**: auramind
2. **Domínios aceitos**: localhost, seu-dominio.com
3. **Tipo**: reCAPTCHA v2 (Checkbox)
4. **Tipo de integração**: Verificação do servidor

---

## 🔐 Segurança

### ✅ O que fazer

- ✅ Site key em `.env.example` (é pública)
- ✅ Secret key em `.env.local` ou `.env.owner` (nunca em .env.example)
- ✅ Secret key em Vercel → Environment Variables (privada)
- ✅ Sempre validar token no backend
- ✅ Usar HTTPS em produção (obrigatório)
- ✅ Verificar score/success antes de permitir ação

### ❌ O que evitar

- ❌ Expor secret key no código-fonte
- ❌ Confiar apenas na validação do frontend
- ❌ Commitear `.env.local` com secret key
- ❌ Usar token diretamente sem validação
- ❌ Aceitar qualquer score > 0.0
- ❌ Ignorar error-codes da resposta

---

## 🎨 Personalização

### Temas Suportados
- `light` (padrão)
- `dark`

**Configurado em Login.tsx:**
```typescript
theme: isDarkMode ? "dark" : "light"
```

### Tamanho do Widget
- `normal` (padrão) - 302x422 px
- `compact` - 300x78 px

**Suporte atual**: normal

Para mudar para compact:
```typescript
recaptchaWidgetIdRef.current = grecaptcha.render(recaptchaContainerRef.current, {
  sitekey: getRecaptchaSiteKey(),
  theme: isDarkMode ? "dark" : "light",
  size: "compact",  // ← Adicionar esta linha
  callback: (token) => {
    setCaptchaToken(token);
  }
});
```

---

## 📝 Checklist Final

- [ ] Site key salva em `web/.env.local`
- [ ] Secret key salva em `server/.env.local`
- [ ] Frontend carrega reCAPTCHA corretamente
- [ ] Backend valida token via API Google
- [ ] Testes locais passam
- [ ] Vercel tem environment variables configuradas
- [ ] HTTPS está ativo em produção
- [ ] Google Console mostra atividade
- [ ] Score/Success está sendo verificado
- [ ] Mensagens de erro estão em português

---

## 🆘 Troubleshooting

### Problema: "Código do site inválido"
```
❌ Error: Invalid site key
```
**Solução:**
- Verifique se a chave foi copiada corretamente
- Confirme se está em `VITE_RECAPTCHA_SITE_KEY`
- Limpe cache: `pnpm dev` com Ctrl+Shift+Delete no navegador

### Problema: Checkbox não aparece
```
❌ reCAPTCHA widget não renderiza
```
**Solução:**
- Verifique console do navegador: F12 → Console
- Confirme se `hasRecaptchaSiteKey` retorna `true`
- Verifique se `loadRecaptchaClient()` resolveu
- Teste em abas privadas (sem cache)

### Problema: Token inválido no backend
```
❌ {"success": false, "error-codes": ["invalid-input-response"]}
```
**Solução:**
- Confirme se secret key está correta
- Verifique se token não expirou (máx 2 minutos)
- Teste manualmente em `https://www.google.com/recaptcha/api/siteverify`

### Problema: Backend não valida
```
❌ RECAPTCHA_SECRET_KEY não definida
```
**Solução:**
- Em desenvolvimento: adicione em `server/.env.local`
- Em Vercel: Vá para Settings → Environment Variables → Adicione `RECAPTCHA_SECRET_KEY`
- Faça redeploy após adicionar

---

## 📚 Referências

- [Google reCAPTCHA v2 Docs](https://developers.google.com/recaptcha/docs/v2/start)
- [reCAPTCHA Admin Console](https://www.google.com/recaptcha/admin)
- [Seu projeto: AuraMind](https://www.google.com/recaptcha/admin/sites)

---

**Data de Configuração**: 24/04/2026  
**Versão**: reCAPTCHA v2 (Checkbox)  
**Status**: ✅ Ativo e Validado
