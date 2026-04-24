# 🚀 Guia Rápido: Primeiros Passos para Novo Desenvolvedor

Se você foi convidado para trabalhar no **AuraMind EcoMind**, este é seu guia para começar!

## ⚡ Rápido (5 minutos)

```bash
# 1. Clone o repositório
git clone https://github.com/destruidorluck/AuraMind_EcoMind.git
cd AuraMind_EcoMind

# 2. Instale dependências
cd web && pnpm install && cd ..
cd server && pip install -r requirements.txt && cd ..

# 3. Configure seu ambiente local

# Frontend
cd web
cp .env.example .env.local
# Edite .env.local com SUAS chaves (peça para Lucas)

# Backend
cd ../server
cp .env.example .env.local
# Edite .env.local com SUAS chaves (peça para Lucas)

# 4. Rode localmente
# Terminal 1:
cd server
python server.py

# Terminal 2:
cd web
pnpm dev
```

## 🔑 Como Pedir as Chaves

Peça para **Lucas** (owner) te passar:

### Frontend (web/.env.local)
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_RECAPTCHA_SITE_KEY`

### Backend (server/.env.local)
- `GEMINI_API_KEY` OU `OPENAI_API_KEY`
- `ELEVENLABS_API_KEY` (opcional)
- `SPOTIFY_CLIENT_ID` e `SPOTIFY_CLIENT_SECRET` (opcional)

## 📖 Documentação Completa

- **[ENVIRONMENT_SETUP.md](./ENVIRONMENT_SETUP.md)** - Guia detalhado de configuração
- **[DEVELOPER_ENVIRONMENT_EXAMPLE.md](./DEVELOPER_ENVIRONMENT_EXAMPLE.md)** - Exemplos práticos

## 🔐 Entendendo o Sistema de Envs

```
✅ Você pode commitar:
  - .env.example (template com valores de exemplo)
  - Código-fonte

❌ Você NÃO pode commitar:
  - .env.local (suas chaves pessoais)
  - .env (arquivo temporário)

🔒 Lucas tem variáveis extras:
  - .env.owner (privadas, não no Git)
  - Variáveis de Vercel (deployment)
```

## 🎯 Workflow Típico

```bash
# 1. Criar branch para sua feature
git checkout -b feature/minha-feature

# 2. Fazer suas mudanças
# (Seus .env.local ficam intactos)

# 3. Commit (sem .env.local - Git ignora automaticamente!)
git add .
git commit -m "feat: descreva sua feature"

# 4. Push
git push origin feature/minha-feature

# 5. Abrir Pull Request no GitHub
# Aguarde Lucas revisar ✅
```

## ❓ Dúvidas Frequentes

**P: Posso ver os `.env` de Lucas?**
R: Não, estão no `.gitignore`. Lucas compartilha apenas os valores que você precisa.

**P: Meu `.env.local` vai para o Git?**
R: Não! Git ignora automaticamente.

**P: E se adicionar uma nova variável de env?**
R: 
1. Adicione no seu `.env.local`
2. Adicione no `.env.example` (template)
3. Faça commit do `.env.example`
4. Lucas aprova no PR

**P: Posso usar diferentes chaves que o Lucas?**
R: Sim! Cada um tem seu `.env.local` independente.

## 🆘 Problemas Comuns

### Erro: "Cannot find module"
```bash
# Reinstale dependências
cd web && pnpm install && cd ..
cd server && pip install -r requirements.txt
```

### Erro: "API Key is missing"
```bash
# Verifique seu .env.local
cat web/.env.local
cat server/.env.local

# Certifique-se que todas as chaves estão preenchidas
# Não deixe campos em branco com "your-xxx"
```

### Git mostra `.env.local` como mudança
```bash
# Isso não deve acontecer! Verifique:
git status

# Se ver .env.local, ele não está no .gitignore
# Fale com Lucas para verificar o .gitignore
```

## 📞 Próximos Passos

1. ✅ Clone e instale dependências
2. ✅ Configure `.env.local` com as chaves de Lucas
3. ✅ Teste rodando `pnpm dev` e `python server.py`
4. ✅ Leia a documentação completa (links acima)
5. ✅ Começe a trabalhar em sua primeira feature!

---

**Bem-vindo ao time! 🎉**

Para mais detalhes, leia os arquivos de documentação na pasta `docs/`
