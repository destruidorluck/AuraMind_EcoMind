# 🔐 Implementação Backend do reCAPTCHA v2

## 📋 Visão Geral

Este arquivo documenta como implementar a validação do reCAPTCHA v2 no backend (Python/Node.js).

---

## 🐍 Implementação em Python (server.py)

### 1. Importações Necessárias

```python
import os
import requests
from flask import Flask, request, jsonify
from functools import wraps
from typing import Dict, Any
```

### 2. Configuração

```python
# Chaves de reCAPTCHA do .env
RECAPTCHA_SECRET_KEY = os.getenv('RECAPTCHA_SECRET_KEY')
RECAPTCHA_VERIFY_URL = 'https://www.google.com/recaptcha/api/siteverify'
RECAPTCHA_MIN_SCORE = float(os.getenv('RECAPTCHA_MIN_SCORE', '0.5'))

# Validação na inicialização
if not RECAPTCHA_SECRET_KEY:
    print("⚠️  RECAPTCHA_SECRET_KEY não configurado. Verificação desabilitada.")
```

### 3. Função de Verificação

```python
def verify_recaptcha_token(token: str) -> Dict[str, Any]:
    """
    Verifica o token do reCAPTCHA com o Google.
    
    Args:
        token: Token do frontend
        
    Returns:
        {
            'success': bool,
            'score': float (0.0-1.0),
            'action': str,
            'challenge_ts': str,
            'hostname': str,
            'error_codes': list (se houver erro)
        }
    """
    if not RECAPTCHA_SECRET_KEY:
        return {'success': False, 'error': 'reCAPTCHA não configurado'}
    
    if not token:
        return {'success': False, 'error': 'Token não fornecido'}
    
    try:
        response = requests.post(
            RECAPTCHA_VERIFY_URL,
            data={
                'secret': RECAPTCHA_SECRET_KEY,
                'response': token
            },
            timeout=10
        )
        response.raise_for_status()
        
        result = response.json()
        
        # Log da resposta (sem dados sensíveis)
        print(f"reCAPTCHA Response: success={result.get('success')}, score={result.get('score')}")
        
        return result
        
    except requests.RequestException as e:
        print(f"Erro ao verificar reCAPTCHA: {e}")
        return {'success': False, 'error': 'Falha na verificação', 'details': str(e)}
```

### 4. Decorator para Proteção de Rotas

```python
def require_recaptcha(min_score: float = None):
    """
    Decorator que protege uma rota exigindo validação de reCAPTCHA.
    
    Uso:
        @app.route('/api/login', methods=['POST'])
        @require_recaptcha(min_score=0.7)
        def login():
            # Código da rota
            pass
    """
    def decorator(f):
        @wraps(f)
        def decorated_function(*args, **kwargs):
            score = min_score or RECAPTCHA_MIN_SCORE
            
            # Obter token da requisição
            data = request.get_json() or {}
            token = data.get('recaptcha_token')
            
            if not token:
                return jsonify({
                    'error': 'reCAPTCHA token necessário',
                    'code': 'missing_token'
                }), 400
            
            # Verificar token
            result = verify_recaptcha_token(token)
            
            if not result.get('success'):
                return jsonify({
                    'error': 'Falha na verificação de reCAPTCHA',
                    'code': 'verification_failed',
                    'errors': result.get('error_codes', [])
                }), 403
            
            # Verificar score
            if result.get('score', 0) < score:
                return jsonify({
                    'error': 'Score de reCAPTCHA muito baixo',
                    'code': 'low_score',
                    'score': result.get('score')
                }), 403
            
            # Continuar com a rota
            return f(*args, **kwargs)
        
        return decorated_function
    return decorator
```

### 5. Endpoints de Validação

```python
@app.route('/api/verify-recaptcha', methods=['POST'])
def verify_recaptcha():
    """
    Endpoint público para verificar reCAPTCHA.
    Útil para validação customizada no frontend.
    """
    data = request.get_json() or {}
    token = data.get('token')
    
    if not token:
        return jsonify({'error': 'Token não fornecido'}), 400
    
    result = verify_recaptcha_token(token)
    
    return jsonify({
        'success': result.get('success'),
        'score': result.get('score'),
        'action': result.get('action'),
        'challenge_ts': result.get('challenge_ts'),
        'hostname': result.get('hostname'),
        'errors': result.get('error-codes', []) if not result.get('success') else []
    })

@app.route('/api/register', methods=['POST'])
@require_recaptcha(min_score=0.7)
def register():
    """
    Exemplo: Rota protegida por reCAPTCHA.
    Exige score mínimo de 0.7.
    """
    data = request.get_json() or {}
    email = data.get('email')
    password = data.get('password')
    
    if not email or not password:
        return jsonify({'error': 'Email e senha necessários'}), 400
    
    # Seu código de registro aqui
    # ...
    
    return jsonify({'success': True, 'message': 'Registro bem-sucedido'})

@app.route('/api/login', methods=['POST'])
@require_recaptcha(min_score=0.5)
def login():
    """
    Exemplo: Rota de login protegida por reCAPTCHA.
    Exige score mínimo de 0.5.
    """
    data = request.get_json() or {}
    email = data.get('email')
    password = data.get('password')
    
    # Seu código de login aqui
    # ...
    
    return jsonify({'success': True, 'token': 'seu_token_jwt'})
```

### 6. Tratamento de Erros

```python
# Códigos de erro comuns da API Google reCAPTCHA
RECAPTCHA_ERROR_CODES = {
    'missing-input-secret': 'Secret key ausente',
    'invalid-input-secret': 'Secret key inválida',
    'missing-input-response': 'Token ausente',
    'invalid-input-response': 'Token inválido ou expirado',
    'bad-request': 'Requisição malformada',
    'timeout-or-duplicate': 'Timeout ou requisição duplicada'
}

def get_recaptcha_error_message(error_code: str) -> str:
    """Converte código de erro para mensagem legível."""
    return RECAPTCHA_ERROR_CODES.get(error_code, 'Erro desconhecido')
```

---

## 🟢 Implementação em Node.js (server.ts)

### 1. Importações Necessárias

```typescript
import fetch from 'node-fetch'; // ou axios
import { Request, Response, NextFunction } from 'express';

interface RecaptchaResponse {
  success: boolean;
  score?: number;
  action?: string;
  challenge_ts?: string;
  hostname?: string;
  'error-codes'?: string[];
}
```

### 2. Configuração

```typescript
const RECAPTCHA_SECRET_KEY = process.env.RECAPTCHA_SECRET_KEY;
const RECAPTCHA_VERIFY_URL = 'https://www.google.com/recaptcha/api/siteverify';
const RECAPTCHA_MIN_SCORE = Number(process.env.RECAPTCHA_MIN_SCORE || 0.5);

if (!RECAPTCHA_SECRET_KEY) {
  console.warn('⚠️  RECAPTCHA_SECRET_KEY not configured. Verification disabled.');
}
```

### 3. Função de Verificação

```typescript
async function verifyRecaptchaToken(token: string): Promise<RecaptchaResponse> {
  if (!RECAPTCHA_SECRET_KEY) {
    return { success: false, 'error-codes': ['secret-key-missing'] };
  }

  if (!token) {
    return { success: false, 'error-codes': ['missing-input-response'] };
  }

  try {
    const response = await fetch(RECAPTCHA_VERIFY_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        secret: RECAPTCHA_SECRET_KEY,
        response: token,
      }).toString(),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const result = (await response.json()) as RecaptchaResponse;

    // Log (sem dados sensíveis)
    console.log(
      `reCAPTCHA: success=${result.success}, score=${result.score}`
    );

    return result;
  } catch (error) {
    console.error('Error verifying reCAPTCHA:', error);
    return {
      success: false,
      'error-codes': ['verification-error'],
    };
  }
}
```

### 4. Middleware de Verificação

```typescript
interface RequestWithRecaptcha extends Request {
  recaptchaScore?: number;
}

function requireRecaptcha(minScore: number = RECAPTCHA_MIN_SCORE) {
  return async (
    req: RequestWithRecaptcha,
    res: Response,
    next: NextFunction
  ) => {
    const token = req.body?.recaptcha_token;

    if (!token) {
      return res.status(400).json({
        error: 'reCAPTCHA token required',
        code: 'missing_token',
      });
    }

    const result = await verifyRecaptchaToken(token);

    if (!result.success) {
      return res.status(403).json({
        error: 'reCAPTCHA verification failed',
        code: 'verification_failed',
        errors: result['error-codes'],
      });
    }

    if ((result.score || 0) < minScore) {
      return res.status(403).json({
        error: 'reCAPTCHA score too low',
        code: 'low_score',
        score: result.score,
        minRequired: minScore,
      });
    }

    // Armazenar score para usar na rota
    req.recaptchaScore = result.score;

    next();
  };
}

export { requireRecaptcha, verifyRecaptchaToken };
```

### 5. Endpoints de Validação

```typescript
import express from 'express';

const app = express();
app.use(express.json());

// Endpoint público para verificar reCAPTCHA
app.post('/api/verify-recaptcha', async (req: Request, res: Response) => {
  const token = req.body?.token;

  if (!token) {
    return res.status(400).json({ error: 'Token not provided' });
  }

  const result = await verifyRecaptchaToken(token);

  return res.json({
    success: result.success,
    score: result.score,
    action: result.action,
    challenge_ts: result.challenge_ts,
    hostname: result.hostname,
    errors: result['error-codes'] || [],
  });
});

// Exemplo: Rota protegida por reCAPTCHA
app.post(
  '/api/register',
  requireRecaptcha(0.7),
  async (req: RequestWithRecaptcha, res: Response) => {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }

    console.log(`Registration attempt: ${email}, reCAPTCHA score: ${req.recaptchaScore}`);

    // Seu código de registro aqui
    // ...

    return res.json({ success: true, message: 'Registration successful' });
  }
);

// Exemplo: Rota de login protegida
app.post(
  '/api/login',
  requireRecaptcha(0.5),
  async (req: RequestWithRecaptcha, res: Response) => {
    const { email, password } = req.body;

    // Seu código de login aqui
    // ...

    return res.json({ success: true, token: 'seu_token_jwt' });
  }
);
```

---

## 📊 Integração com Login do Frontend

### Frontend envia o token

```typescript
// web/src/app/components/Login.tsx (já implementado)
const handleSubmit = async (event: React.FormEvent) => {
  event.preventDefault();

  if (!captchaToken) {
    setFeedback({
      type: 'error',
      message: 'Por favor, complete a verificação reCAPTCHA',
    });
    return;
  }

  const payload = {
    email: formData.email,
    password: formData.password,
    recaptcha_token: captchaToken, // ← Enviar token aqui
  };

  try {
    const response = await loginWithEmail(payload);
    // ...
  } catch (error) {
    // ...
  }
};
```

### Backend valida o token

```python
# server.py
@app.route('/api/login', methods=['POST'])
@require_recaptcha(min_score=0.5)
def login():
    data = request.get_json() or {}
    email = data.get('email')
    password = data.get('password')
    
    # Token já foi validado pelo decorator @require_recaptcha
    # Você pode usar os dados normalmente
    
    # Seu código de autenticação aqui
    user = authenticate_user(email, password)
    
    if user:
        token = generate_jwt(user)
        return jsonify({'success': True, 'token': token})
    else:
        return jsonify({'error': 'Invalid credentials'}), 401
```

---

## 🧪 Testando

### 1. Teste Local com curl

```bash
# Gerar um token é necessário interagir com o frontend
# Mas você pode testar a verificação com um token inválido:

curl -X POST http://localhost:3002/api/verify-recaptcha \
  -H "Content-Type: application/json" \
  -d '{
    "token": "invalid_token"
  }'

# Resposta esperada:
# {
#   "success": false,
#   "errors": ["invalid-input-response"]
# }
```

### 2. Teste de Integração

```bash
# Obter um token do frontend (via Selenium, Playwright, etc)
# Enviar para o backend:

curl -X POST http://localhost:3002/api/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "password123",
    "recaptcha_token": "TOKEN_VALID_DO_FRONTEND"
  }'

# Resposta esperada:
# {
#   "success": true,
#   "token": "seu_jwt_token"
# }
```

### 3. Teste de Erro (Secret Key Errada)

```bash
# Comente a secret key no .env.local
# Tente fazer login
# Resposta: 403 "reCAPTCHA score too low" ou "verification_failed"
```

---

## 📋 Checklist de Implementação

### Python (server.py)
- [ ] Importar `requests` no topo
- [ ] Ler `RECAPTCHA_SECRET_KEY` do `.env`
- [ ] Implementar `verify_recaptcha_token(token)`
- [ ] Criar decorator `@require_recaptcha`
- [ ] Implementar endpoint `/api/verify-recaptcha` (opcional)
- [ ] Aplicar `@require_recaptcha` em rotas sensíveis
- [ ] Testar com token inválido
- [ ] Verificar logs no console
- [ ] Testar em produção (Vercel)

### Node.js (server.ts)
- [ ] Importar `node-fetch` ou `axios`
- [ ] Ler `RECAPTCHA_SECRET_KEY` do `.env`
- [ ] Implementar `verifyRecaptchaToken(token)`
- [ ] Criar middleware `requireRecaptcha`
- [ ] Implementar endpoint `/api/verify-recaptcha` (opcional)
- [ ] Aplicar middleware em rotas Express
- [ ] Testar com token inválido
- [ ] Verificar logs no console
- [ ] Testar em produção (Vercel)

---

## 🔒 Boas Práticas

✅ **Fazer:**
- Validar SEMPRE no backend
- Usar score mínimo apropriado (0.5-0.7 para login, 0.7+ para ações críticas)
- Logar tentativas suspeitas
- Cachear score por IP (evitar rate limiting)
- Combinar com outras validações (rate limit, IP geolocation)

❌ **Não fazer:**
- Confiar apenas na validação do frontend
- Expor secret key no código-fonte
- Aceitar score < 0.0 ou > 1.0
- Ignorar `error-codes` da resposta
- Usar em produção sem HTTPS

---

## 📞 Suporte

- [Google reCAPTCHA Docs](https://developers.google.com/recaptcha/docs/v2/server)
- [API Siteverify](https://developers.google.com/recaptcha/docs/verify)
- Seu console: https://www.google.com/recaptcha/admin

---

**Data de Criação**: 24/04/2026  
**Status**: ✅ Pronto para Implementação
