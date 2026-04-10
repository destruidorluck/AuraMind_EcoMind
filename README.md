<img width="100%" src="https://capsule-render.vercel.app/api?type=waving&height=150&color=0:4b0082,100:00ffff&section=header"/>

<div align="center">

# ✨ AuraMind Core
### *Eco Mind: A Luz do Seu Pensamento*

Plataforma integrada de Inteligência Artificial e automação residencial, unificando hardware, software e experiência do usuário em um único ecossistema.

<p align="center">
  <a href="#-tecnologias-e-ferramentas">Tecnologias</a> •
  <a href="#-arquitetura-e-infraestrutura">Arquitetura</a> •
  <a href="#-tutorial-de-inicialização">Como Iniciar</a> •
  <a href="#-design-e-prototipagem">Design</a>
</p>

</div>

---

## 🛠️ Tecnologias e Ferramentas

### **Software & Interface**
<div align="left">
  <a href="https://skillicons.dev">
    <img src="https://skillicons.dev/icons?i=react,vite,ts,tailwind,html,css,js" alt="Frontend Tech" />
  </a>
</div>

### **Inteligência & Backend**
<div align="left">
  <a href="https://skillicons.dev">
    <img src="https://skillicons.dev/icons?i=python,flask,nodejs,supabase,gcp" alt="Backend Tech" />
  </a>
 <img src="https://img.shields.io/badge/Google_Gemini_AI-4285F4?style=for-the-badge&logo=googlegemini&logoColor=white" alt="Gemini AI" />
</div>

### **Hardware & IoT (Em breve)**
<div align="left">
  <a href="https://skillicons.dev">
    <img src="https://skillicons.dev/icons?i=cpp,arduino" alt="IoT Tech" />
  </a>
  <img src="https://img.shields.io/badge/ESP32-E7352C?style=for-the-badge&logo=espressif&logoColor=white" alt="ESP32" />
</div>

---

## 🏗️ Arquitetura e Infraestrutura

O AuraMind é construído sobre uma base moderna e escalável:
- **Banco de Dados:** [Supabase](https://supabase.com/) para autenticação e persistência de dados em tempo real.
- **Design:** Prototipado integralmente no **Figma**, focado em UX/UI intuitiva.
- **Desenvolvimento:** Otimizado para **VS Code** com suporte total a **TypeScript**.

---

## 🚀 Tutorial de Inicialização

Siga os passos abaixo para rodar o projeto localmente.

### 1️⃣ Preparação do Ambiente
Abra o seu terminal na pasta raiz do projeto:
```bash
cd c:\Users\LUCAS\Documents\Fatec\Aura\front_Aura_Mind
2️⃣ Subindo o Backend (Cérebro da IA)
Navegue até a pasta específica do servidor Python:

Bash
# Entre na pasta do backend
cd AuraMind_Backend/aura-backend

# Instale as dependências
pip install -r requirements.txt

# Inicie o servidor
python server.py
Certifique-se de ter o arquivo .env com sua GEMINI_API_KEY nesta pasta.

3️⃣ Subindo o Frontend (Interface Web)
Abra um novo terminal na pasta raiz (front_Aura_Mind):

Bash
# Instale as dependências do React
npm install

# Inicie o modo de desenvolvimento
npm run dev
4️⃣ Acesse a Plataforma
Com ambos os terminais ativos:
👉 Frontend: http://localhost:5173

👉 Status do Backend: http://localhost:3002/api/health

🎨 Design e Prototipagem
O AuraMind utiliza uma identidade visual futurista (roxo profundo e ciano neon).

[x] Interface Web: Totalmente responsiva com Tailwind CSS.

[x] Dashboards: Prontos para visualização de dados IoT.

[x] Acessibilidade: Foco em redução de carga cognitiva.

✅ Checklist de Funcionamento
[x] Arquivo .env configurado.

[x] Autenticação via Supabase ativa.

[x] Backend Python operando na porta 3002.

[x] Frontend React operando na porta 5173.