import { Target, Heart, Eye, Zap, ShieldCheck } from "lucide-react";
import aparelhoMetalico from "../../imports/aparelho-metalico.png";
import { useDarkMode } from "../context/DarkModeContext";

export function About() {
  const { isDarkMode } = useDarkMode();

  return (
    <div className={`py-20 transition-colors duration-300 ${isDarkMode ? 'bg-gray-900' : 'bg-[linear-gradient(180deg,#f8fbff_0%,#eef4ff_45%,#f8fbff_100%)]'}`}>
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-16">
          <h1 className={`text-4xl md:text-5xl font-bold mb-4 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
            Sobre Nós
          </h1>
          <p className={`text-xl max-w-2xl mx-auto ${isDarkMode ? 'text-gray-400' : 'text-slate-600'}`}>
            Conheça a história e os propósitos por trás da Aura Mind e da nossa interface luminosa inteligente.
          </p>
        </div>

        {/* Missão e Visão */}
        <div className="grid md:grid-cols-2 gap-8 mb-16">
          <div className={`rounded-3xl p-10 text-center shadow-lg transition-transform hover:-translate-y-1 ${isDarkMode ? 'bg-gradient-to-br from-blue-800 to-blue-900' : 'bg-gradient-to-br from-blue-500 to-indigo-600'} text-white`}>
            <h2 className="text-3xl font-bold mb-4">Nossa Missão</h2>
            <p className="text-lg leading-relaxed text-blue-100">
              Empoderar a criatividade e a produtividade humana por meio de uma inteligência artificial integrada, capaz de unificar dispositivos e oferecer assistência cognitiva natural através de voz e luz.
            </p>
          </div>
          <div className={`rounded-3xl p-10 text-center shadow-lg transition-transform hover:-translate-y-1 ${isDarkMode ? 'bg-gradient-to-br from-purple-800 to-purple-900' : 'bg-gradient-to-br from-violet-500 to-purple-600'} text-white`}>
            <h2 className="text-3xl font-bold mb-4">Nossa Visão</h2>
            <p className="text-lg leading-relaxed text-purple-100">
              Consolidar-se como principal interface de interação humano-computador, transformando a tecnologia em colaboradora ativa e inteligente nos ambientes pessoais e profissionais.
            </p>
          </div>
        </div>

        {/* Valores */}
        <div className="mb-20">
          <h2 className={`text-3xl font-bold mb-12 text-center ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
            Nossos Valores
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              {
                icon: ShieldCheck,
                title: "Ética e Transparência",
                description: "Tratamento de dados seguro e controle total sobre suas informações.",
                color: "from-blue-500 to-blue-600",
              },
              {
                icon: Heart,
                title: "Inteligência Empática",
                description: "IA que compreende suas necessidades e se adapta ao seu estado cognitivo.",
                color: "from-purple-500 to-purple-600",
              },
              {
                icon: Eye,
                title: "Design Sensorial",
                description: "Interface luminosa que comunica de forma fluida sem interromper seu foco.",
                color: "from-pink-500 to-rose-500",
              },
              {
                icon: Zap,
                title: "Fluidez Tecnológica",
                description: "Integração perfeita e invisível ao seu ecossistema de dispositivos diários.",
                color: "from-indigo-500 to-purple-500",
              },
            ].map((value, index) => (
              <div key={index} className={`rounded-2xl p-8 text-center transition-all hover:-translate-y-1 ${isDarkMode ? 'bg-gray-800 border border-gray-700 hover:bg-gray-750' : 'bg-white border border-blue-100 hover:shadow-md'}`}>
                <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${value.color} flex items-center justify-center mx-auto mb-6 shadow-lg`}>
                  <value.icon className="w-8 h-8 text-white" />
                </div>
                <h3 className={`text-xl font-semibold mb-3 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{value.title}</h3>
                <p className={isDarkMode ? 'text-gray-400' : 'text-slate-600'}>{value.description}</p>
              </div>
            ))}
          </div>
        </div>

        {/* História e Visão de Produto */}
        <div className="grid lg:grid-cols-2 gap-12 items-center mb-20">
          <div className="order-2 lg:order-1">
            <h2 className={`text-3xl font-bold mb-6 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
              Nossa História e o Eco Mind
            </h2>
            <div className={`space-y-5 text-lg leading-relaxed ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}>
              <p>
                A Aura Mind nasceu no início de 2026, no contexto acadêmico da Fatec Zona Sul, durante a disciplina de Experiência do Usuário (UX). O projeto foi idealizado motivado por uma dor latente na era digital: a <strong className={isDarkMode ? 'text-purple-400' : 'text-purple-600'}>fadiga digital e a sobrecarga constante de notificações</strong> em múltiplos dispositivos.
              </p>
              <p>
                Observamos que estudantes e profissionais de tecnologia sofriam interrupções constantes que prejudicavam o "estado de foco" e a produtividade. A necessidade de consultar a tela a cada alerta gerava ansiedade e perda de concentração.
              </p>
              <p>
                <strong>A Visão do Produto:</strong> A ideia central foi criar um assistente virtual multimodal que não dependesse exclusivamente de telas. Assim surgiu o <strong className={isDarkMode ? 'text-blue-400' : 'text-blue-600'}>Eco Mind</strong>, um dispositivo de iluminação inteligente que utiliza a luz ambiental como interface primária:
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li><strong>Comunicação Visual Ambiental:</strong> A luz muda de tom e intensidade de forma sutil para informar eventos (alertas, processamento) sem interromper a atividade principal do usuário.</li>
                <li><strong>Modo de Foco:</strong> Durante períodos de alta concentração, o sistema mantém uma iluminação âmbar estável, sinalizando e auxiliando no conforto cognitivo.</li>
              </ul>
              <p>
                Hoje, o projeto Aura Mind representa o equilíbrio entre a automação inteligente e o design emocional, servindo como uma ponte para a próxima onda digital onde a tecnologia atua como uma parceira silenciosa e eficiente.
              </p>
            </div>
          </div>
          
          <div className={`order-1 lg:order-2 rounded-[3rem] p-8 lg:p-12 flex items-center justify-center relative overflow-hidden ${isDarkMode ? 'bg-gradient-to-br from-gray-800 to-gray-900 border border-gray-700' : 'bg-gradient-to-br from-white to-blue-50 border border-blue-100 shadow-[0_20px_60px_rgba(30,64,175,0.12)]'}`}>
            {/* Elementos decorativos de fundo */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-purple-500/10 blur-[80px] rounded-full"></div>
            <div className="absolute bottom-0 left-0 w-64 h-64 bg-blue-500/10 blur-[80px] rounded-full"></div>
            
            <div className="text-center relative z-10 w-full">
              <div className="text-3xl md:text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-500 to-purple-500 mb-8">
                Design e Inovação
              </div>
              <div className="flex items-center justify-center">
                <img
                  src={aparelhoMetalico}
                  alt="Aparelho Eco Mind"
                  className="w-full max-w-[400px] h-auto object-contain drop-shadow-[0_20px_50px_rgba(0,0,0,0.15)] hover:scale-105 transition-transform duration-500"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Team Section */}
        <div className={`rounded-3xl p-12 text-center ${isDarkMode ? 'bg-gray-800 border border-gray-700' : 'bg-white border border-blue-100 shadow-sm'}`}>
          <h2 className={`text-3xl font-bold mb-4 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
            Nossa Equipe
          </h2>
          <p className={`text-lg mb-10 max-w-2xl mx-auto ${isDarkMode ? 'text-gray-400' : 'text-slate-600'}`}>
            Um time diverso de especialistas apaixonados por tecnologia, design e inovação, trabalhando juntos para redefinir a interação humano-computador.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            {["Leonardo de Carvalho", "Lucas Tomé Gonçalves", "Wanderson Baptista Cruz"].map((member) => (
              <div key={member} className={`rounded-2xl p-8 border ${isDarkMode ? 'bg-gray-750 border-gray-600 hover:bg-gray-700' : 'bg-white border-blue-100 hover:shadow-lg'} transition-all duration-300`}>
                <div className="w-20 h-20 bg-gradient-to-br from-blue-500 to-purple-500 rounded-full mx-auto mb-4 shadow-md flex items-center justify-center text-white text-3xl font-bold">
                  {member.charAt(0)}
                </div>
                <p className={`font-semibold text-lg ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{member}</p>
                <p className={`text-sm mt-1 ${isDarkMode ? 'text-purple-400' : 'text-violet-600'}`}>UX/UI & Dev</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
