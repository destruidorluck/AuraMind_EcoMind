import { useState } from "react";
import { MessageSquare, Calendar, FileText, BarChart3, Mail, Users, Globe, Headphones } from "lucide-react";
import { useDarkMode } from "../context/DarkModeContext";
import slackLogo from "../../imports/integrations/slack.svg";
import googleWorkspaceLogo from "../../imports/integrations/google-workspace.svg";
import microsoft365Logo from "../../imports/integrations/microsoft-365.svg";
import trelloLogo from "../../imports/integrations/trello.svg";
import notionLogo from "../../imports/integrations/notion.svg";
import zoomLogo from "../../imports/integrations/zoom.svg";

export function Features() {
  const { isDarkMode } = useDarkMode();
  const [selectedFeatureIndex, setSelectedFeatureIndex] = useState(0);

  const features = [
    {
      icon: MessageSquare,
      title: "Chat Inteligente",
      description: "Conversas naturais com compreensão contextual avançada. Nossa IA entende o que você precisa e responde de forma precisa e personalizada.",
      details: [
        "Respostas contextuais com histórico ativo.",
        "Múltiplos estilos de linguagem para cada perfil de usuário.",
        "Acesso rápido a resumos e sugestões inteligentes."
      ],
      color: "from-blue-500 to-blue-600",
    },
    {
      icon: Calendar,
      title: "Gestão de Agenda",
      description: "Organize compromissos, reuniões e lembretes automaticamente. Sincronize com seu calendário e nunca mais perca um evento importante.",
      details: [
        "Criação de eventos com base em conversa natural.",
        "Lembretes automáticos e sugestões de horário.",
        "Sincronização com Google Calendar e Outlook."
      ],
      color: "from-purple-500 to-purple-600",
    },
    {
      icon: FileText,
      title: "Processamento de Documentos",
      description: "Analise, resuma e extraia informações de documentos em segundos. Suporte para PDF, Word, Excel e muito mais.",
      details: [
        "Extração automática de dados estruturados.",
        "Resumos inteligentes por seção ou documento completo.",
        "Pesquisa rápida dentro de arquivos enviados."
      ],
      color: "from-blue-600 to-purple-600",
    },
    {
      icon: BarChart3,
      title: "Análise de Dados",
      description: "Gere relatórios e insights inteligentes a partir dos seus dados. Visualizações automáticas e análises preditivas.",
      details: [
        "Identificação de tendências e padrões com IA.",
        "Relatórios prontos para apresentação.",
        "Sugestões de ações baseadas em seus resultados."
      ],
      color: "from-purple-600 to-blue-600",
    },
    {
      icon: Mail,
      title: "Gestão de E-mails",
      description: "Filtragem inteligente, respostas automáticas e priorização de mensagens importantes. Mantenha sua caixa de entrada organizada.",
      details: [
        "Classificação automática de mensagens importantes.",
        "Respostas sugeridas com linguagem profissional.",
        "Sincronização com provedores de e-mail populares."
      ],
      color: "from-blue-500 to-purple-500",
    },
    {
      icon: Users,
      title: "Colaboração em Equipe",
      description: "Compartilhe a assistente com sua equipe. Integração com ferramentas de trabalho colaborativo e gestão de projetos.",
      details: [
        "Perfis de usuário centralizados para todo o time.",
        "Comunicação interna assistida por IA.",
        "Controle de permissões e acesso personalizado."
      ],
      color: "from-purple-500 to-blue-500",
    },
    {
      icon: Globe,
      title: "Múltiplos Idiomas",
      description: "Suporte para mais de 50 idiomas com tradução automática em tempo real. Comunique-se globalmente sem barreiras.",
      details: [
        "Tradução instantânea de mensagens e documentos.",
        "Conversação fluida em vários idiomas.",
        "Adaptação de tom para públicos diversos."
      ],
      color: "from-blue-600 to-blue-500",
    },
    {
      icon: Headphones,
      title: "Suporte Prioritário",
      description: "Equipe dedicada para ajudar você 24/7. Resolva problemas rapidamente e tire todas as suas dúvidas.",
      details: [
        "Atendimento rápido com contexto do usuário.",
        "Soluções práticas e escalonamento inteligente.",
        "Histórico de suporte centralizado para todas as interações."
      ],
      color: "from-purple-600 to-purple-500",
    },
  ];

  const integrations = [
    { name: "Slack", logo: slackLogo },
    { name: "Google Workspace", logo: googleWorkspaceLogo },
    { name: "Microsoft 365", logo: microsoft365Logo },
    { name: "Trello", logo: trelloLogo },
    { name: "Notion", logo: notionLogo },
    { name: "Zoom", logo: zoomLogo },
  ];

  return (
    <div className={`py-20 ${isDarkMode ? 'bg-gray-900' : 'bg-[radial-gradient(circle_at_12%_15%,rgba(59,130,246,0.14),transparent_35%),radial-gradient(circle_at_88%_8%,rgba(168,85,247,0.12),transparent_30%),linear-gradient(180deg,#f8fbff_0%,#eef4ff_45%,#f8fbff_100%)]'}`}>
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-16">
          <h1 className={`text-4xl md:text-5xl font-bold mb-4 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
            Recursos Poderosos
          </h1>
          <p className={`text-xl max-w-3xl mx-auto ${isDarkMode ? 'text-gray-400' : 'text-slate-600'}`}>
            Descubra todas as funcionalidades que tornam a Aura-Mind a melhor escolha para otimizar seu trabalho e vida pessoal
          </p>
        </div>

        {/* Features Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-8 mb-10">
          {features.map((feature, index) => (
            <div
              key={index}
              onMouseEnter={() => setSelectedFeatureIndex(index)}
              className={`p-8 rounded-3xl border transition-transform duration-300 ease-out ${
                isDarkMode
                  ? 'bg-gray-800 border-gray-700 hover:scale-[1.01] hover:border-blue-500'
                  : 'bg-white/95 border-blue-100 hover:scale-[1.01] hover:border-blue-300'
              }`}
            >
              <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${feature.color} flex items-center justify-center mb-6 shadow-lg`}>
                <feature.icon className="w-7 h-7 text-white" />
              </div>
              <h3 className={`text-2xl font-semibold mb-3 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{feature.title}</h3>
              <p className={`leading-relaxed ${isDarkMode ? 'text-gray-300' : 'text-slate-600'}`}>{feature.description}</p>
            </div>
          ))}
        </div>

        <div className={`rounded-3xl p-8 mb-20 border ${
          isDarkMode
            ? 'bg-gray-900 border-gray-700 shadow-[0_20px_60px_rgba(0,0,0,0.25)]'
            : 'bg-white border-blue-100 shadow-[0_18px_40px_rgba(37,99,235,0.12)]'
        }`}>
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div>
              <p className={`text-sm uppercase tracking-[0.2em] font-semibold mb-3 ${isDarkMode ? 'text-blue-300' : 'text-blue-600'}`}>
                Detalhes do Recurso
              </p>
              <h2 className={`text-3xl font-bold ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                {features[selectedFeatureIndex].title}
              </h2>
              <p className={`mt-3 max-w-2xl ${isDarkMode ? 'text-gray-400' : 'text-slate-600'}`}>
                {features[selectedFeatureIndex].description}
              </p>
            </div>
            <div className={`px-4 py-3 rounded-3xl border ${isDarkMode ? 'border-gray-800 bg-gray-950/60' : 'border-blue-100 bg-blue-50/80'} w-full lg:w-auto`}>
              <p className={`text-sm font-semibold mb-3 ${isDarkMode ? 'text-blue-300' : 'text-blue-700'}`}>
                O que este recurso faz
              </p>
              <ul className={`space-y-3 ${isDarkMode ? 'text-gray-300' : 'text-slate-700'}`}>
                {features[selectedFeatureIndex].details.map((detail, detailIndex) => (
                  <li key={detailIndex} className="flex gap-3 items-start">
                    <span className={`mt-1 w-2 h-2 rounded-full ${isDarkMode ? 'bg-blue-400' : 'bg-blue-600'}`} />
                    <span>{detail}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Integration Section */}
        <div className={`rounded-3xl p-12 text-center border ${
          isDarkMode
            ? 'bg-gradient-to-br from-gray-800 to-gray-900 border-gray-700'
            : 'bg-gradient-to-br from-white/80 to-blue-50/80 border-blue-100 shadow-[0_20px_60px_rgba(37,99,235,0.14)] backdrop-blur-sm'
        }`}>
          <h2 className={`text-3xl font-bold mb-4 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
            Integrações Poderosas
          </h2>
          <p className={`text-lg mb-8 max-w-2xl mx-auto ${isDarkMode ? 'text-gray-300' : 'text-slate-600'}`}>
            Conecte-se com suas ferramentas favoritas e centralize tudo em um só lugar
          </p>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-5 max-w-4xl mx-auto">
            {integrations.map((tool) => (
              <div
                key={tool.name}
                className={`rounded-2xl border p-5 ${
                  isDarkMode
                    ? 'bg-gray-700/70 border-gray-600'
                    : 'bg-white border-blue-100'
                }`}
              >
                <div className="w-14 h-14 mx-auto mb-3 rounded-xl bg-white flex items-center justify-center p-2 shadow-sm">
                  <img src={tool.logo} alt={`Logo ${tool.name}`} className="w-full h-full object-contain" />
                </div>
                <p className={`text-sm md:text-base font-semibold ${
                  isDarkMode ? 'text-gray-100' : 'text-gray-800'
                }`}>
                  {tool.name}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
