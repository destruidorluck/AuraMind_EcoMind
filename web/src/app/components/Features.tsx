import { useState } from "react";
import {
  BarChart3,
  Calendar,
  FileText,
  Globe,
  Headphones,
  Mail,
  MessageSquare,
  Users,
} from "lucide-react";
import { useDarkMode } from "../context/DarkModeContext";
import { useLanguage } from "../context/LanguageContext";
import { resolveAssetUrl } from "@/lib/assets";
import googleWorkspaceLogo from "../../imports/integrations/google-workspace.svg";
import microsoft365Logo from "../../imports/integrations/microsoft-365.svg";
import notionLogo from "../../imports/integrations/notion.svg";
import slackLogo from "../../imports/integrations/slack.svg";
import trelloLogo from "../../imports/integrations/trello.svg";
import zoomLogo from "../../imports/integrations/zoom.svg";

const t = <T,>(locale: string, pt: T, en: T, es: T): T => {
  const normalized = String(locale || "").toLowerCase();
  if (normalized.startsWith("en")) return en;
  if (normalized.startsWith("es")) return es;
  return pt;
};

type FeatureItem = {
  icon: typeof MessageSquare;
  title: string;
  description: string;
  details: string[];
  color: string;
};

export function Features() {
  const { isDarkMode } = useDarkMode();
  const { locale } = useLanguage();
  const [hoveredFeatureIndex, setHoveredFeatureIndex] = useState<number | null>(null);

  const features: FeatureItem[] = t(
    locale,
    [
      {
        icon: MessageSquare,
        title: "Chat Inteligente",
        description: "Conversas naturais com contexto, historico e resposta objetiva.",
        details: [
          "Memoria de contexto por sessao.",
          "Respostas com tom adaptado ao usuario.",
          "Sugestoes de proximo passo para produtividade.",
        ],
        color: "from-blue-500 to-cyan-500",
      },
      {
        icon: Calendar,
        title: "Gestao de Agenda",
        description: "Compromissos e lembretes organizados com menos friccao.",
        details: [
          "Eventos por linguagem natural.",
          "Lembretes inteligentes com prioridade.",
          "Integracao com Google Calendar e Outlook.",
        ],
        color: "from-indigo-500 to-blue-600",
      },
      {
        icon: FileText,
        title: "Leitura de Documentos",
        description: "Resumo rapido de documentos e extração de pontos importantes.",
        details: [
          "Resumo por secao ou por documento inteiro.",
          "Busca contextual em arquivos carregados.",
          "Saida pronta para estudo e trabalho.",
        ],
        color: "from-violet-500 to-fuchsia-500",
      },
      {
        icon: BarChart3,
        title: "Analise de Dados",
        description: "Insights de negocio e desempenho em linguagem simples.",
        details: [
          "Deteccao de padroes e tendencias.",
          "Indicadores claros para decisao.",
          "Relatorios com recomendacoes acionaveis.",
        ],
        color: "from-blue-600 to-indigo-600",
      },
      {
        icon: Mail,
        title: "Gestao de E-mails",
        description: "Prioriza o que importa e acelera respostas.",
        details: [
          "Triagem automatica por prioridade.",
          "Rascunhos com tom profissional.",
          "Sincronizacao com provedores populares.",
        ],
        color: "from-sky-500 to-blue-600",
      },
      {
        icon: Users,
        title: "Colaboracao em Equipe",
        description: "Fluxo compartilhado para times de estudo e trabalho.",
        details: [
          "Permissoes por perfil.",
          "Contexto compartilhado em tarefas.",
          "Melhor comunicacao interna com IA.",
        ],
        color: "from-fuchsia-500 to-violet-500",
      },
      {
        icon: Globe,
        title: "Multiplos Idiomas",
        description: "Experiencia consistente em portugues, ingles e espanhol.",
        details: [
          "Troca de idioma em tempo real.",
          "IA responde no idioma selecionado.",
          "Transcricao e voz com locale ativo.",
        ],
        color: "from-cyan-500 to-blue-500",
      },
      {
        icon: Headphones,
        title: "Suporte Prioritario",
        description: "Atendimento rapido para operacao continua.",
        details: [
          "Canal dedicado para casos criticos.",
          "Contexto tecnico para acelerar solucao.",
          "Historico centralizado para acompanhamento.",
        ],
        color: "from-indigo-500 to-violet-500",
      },
    ],
    [
      {
        icon: MessageSquare,
        title: "Smart Chat",
        description: "Natural conversations with context, history and direct answers.",
        details: [
          "Session-level context memory.",
          "Tone adapted to each user profile.",
          "Productivity-focused next-step suggestions.",
        ],
        color: "from-blue-500 to-cyan-500",
      },
      {
        icon: Calendar,
        title: "Schedule Management",
        description: "Appointments and reminders with less friction.",
        details: [
          "Events created from natural language.",
          "Priority-aware reminder strategy.",
          "Google Calendar and Outlook integration.",
        ],
        color: "from-indigo-500 to-blue-600",
      },
      {
        icon: FileText,
        title: "Document Reading",
        description: "Fast document summaries and key point extraction.",
        details: [
          "Section-based or full document summary.",
          "Context search across uploaded files.",
          "Output ready for study or work.",
        ],
        color: "from-violet-500 to-fuchsia-500",
      },
      {
        icon: BarChart3,
        title: "Data Analysis",
        description: "Business and performance insights in plain language.",
        details: [
          "Pattern and trend detection.",
          "Clear indicators for decisions.",
          "Actionable recommendations in reports.",
        ],
        color: "from-blue-600 to-indigo-600",
      },
      {
        icon: Mail,
        title: "Email Management",
        description: "Prioritizes what matters and speeds up replies.",
        details: [
          "Priority-based inbox triage.",
          "Professional draft suggestions.",
          "Popular provider synchronization.",
        ],
        color: "from-sky-500 to-blue-600",
      },
      {
        icon: Users,
        title: "Team Collaboration",
        description: "Shared workflows for study and work teams.",
        details: [
          "Role-based permissions.",
          "Shared task context.",
          "Better internal communication with AI.",
        ],
        color: "from-fuchsia-500 to-violet-500",
      },
      {
        icon: Globe,
        title: "Multiple Languages",
        description: "Consistent experience in Portuguese, English and Spanish.",
        details: [
          "Real-time language switching.",
          "AI answers in the selected language.",
          "Transcription and voice use active locale.",
        ],
        color: "from-cyan-500 to-blue-500",
      },
      {
        icon: Headphones,
        title: "Priority Support",
        description: "Fast support for continuous operations.",
        details: [
          "Dedicated channel for critical cases.",
          "Technical context to speed resolution.",
          "Centralized tracking history.",
        ],
        color: "from-indigo-500 to-violet-500",
      },
    ],
    [
      {
        icon: MessageSquare,
        title: "Chat Inteligente",
        description: "Conversaciones naturales con contexto, historial y respuesta directa.",
        details: [
          "Memoria de contexto por sesion.",
          "Tono adaptado a cada perfil de usuario.",
          "Sugerencias del siguiente paso para productividad.",
        ],
        color: "from-blue-500 to-cyan-500",
      },
      {
        icon: Calendar,
        title: "Gestion de Agenda",
        description: "Compromisos y recordatorios con menos friccion.",
        details: [
          "Eventos por lenguaje natural.",
          "Recordatorios con prioridad.",
          "Integracion con Google Calendar y Outlook.",
        ],
        color: "from-indigo-500 to-blue-600",
      },
      {
        icon: FileText,
        title: "Lectura de Documentos",
        description: "Resumen rapido de documentos y extraccion de puntos clave.",
        details: [
          "Resumen por seccion o documento completo.",
          "Busqueda contextual en archivos cargados.",
          "Salida lista para estudio y trabajo.",
        ],
        color: "from-violet-500 to-fuchsia-500",
      },
      {
        icon: BarChart3,
        title: "Analisis de Datos",
        description: "Insights de negocio y rendimiento en lenguaje claro.",
        details: [
          "Deteccion de patrones y tendencias.",
          "Indicadores claros para decisiones.",
          "Reportes con recomendaciones accionables.",
        ],
        color: "from-blue-600 to-indigo-600",
      },
      {
        icon: Mail,
        title: "Gestion de Correos",
        description: "Prioriza lo importante y acelera respuestas.",
        details: [
          "Clasificacion automatica por prioridad.",
          "Borradores con tono profesional.",
          "Sincronizacion con proveedores populares.",
        ],
        color: "from-sky-500 to-blue-600",
      },
      {
        icon: Users,
        title: "Colaboracion en Equipo",
        description: "Flujos compartidos para equipos de estudio y trabajo.",
        details: [
          "Permisos por perfil.",
          "Contexto compartido en tareas.",
          "Mejor comunicacion interna con IA.",
        ],
        color: "from-fuchsia-500 to-violet-500",
      },
      {
        icon: Globe,
        title: "Multiples Idiomas",
        description: "Experiencia consistente en portugues, ingles y espanol.",
        details: [
          "Cambio de idioma en tiempo real.",
          "IA responde en el idioma activo.",
          "Transcripcion y voz con locale seleccionado.",
        ],
        color: "from-cyan-500 to-blue-500",
      },
      {
        icon: Headphones,
        title: "Soporte Prioritario",
        description: "Atencion rapida para operacion continua.",
        details: [
          "Canal dedicado para casos criticos.",
          "Contexto tecnico para resolver mas rapido.",
          "Historial centralizado de seguimiento.",
        ],
        color: "from-indigo-500 to-violet-500",
      },
    ],
  );

  const integrations = [
    { name: "Slack", logo: slackLogo },
    { name: "Google Workspace", logo: googleWorkspaceLogo },
    { name: "Microsoft 365", logo: microsoft365Logo },
    { name: "Trello", logo: trelloLogo },
    { name: "Notion", logo: notionLogo },
    { name: "Zoom", logo: zoomLogo },
  ];

  return (
    <div
      className={`py-20 ${
        isDarkMode
          ? "bg-gray-900"
          : "bg-[radial-gradient(circle_at_12%_15%,rgba(59,130,246,0.14),transparent_35%),radial-gradient(circle_at_88%_8%,rgba(99,102,241,0.12),transparent_30%),linear-gradient(180deg,#f8fbff_0%,#eef4ff_45%,#f8fbff_100%)]"
      }`}
    >
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="mb-16 text-center">
          <h1 className={`mb-4 text-4xl font-bold md:text-5xl ${isDarkMode ? "text-white" : "text-gray-900"}`}>
            {t(locale, "Recursos Poderosos", "Powerful Features", "Recursos Potentes")}
          </h1>
          <p className={`mx-auto max-w-3xl text-xl ${isDarkMode ? "text-gray-300" : "text-slate-600"}`}>
            {t(
              locale,
              "Uma plataforma para reduzir ruido, acelerar decisoes e manter voce no estado de foco.",
              "A platform built to reduce noise, speed up decisions and keep you in a focused flow.",
              "Una plataforma para reducir ruido, acelerar decisiones y mantenerte en foco.",
            )}
          </p>
          <p className={`mx-auto mt-3 max-w-2xl text-sm ${isDarkMode ? "text-gray-500" : "text-slate-500"}`}>
            {t(
              locale,
              "Passe o mouse nos cards para ver detalhes práticos de cada recurso.",
              "Hover each card to see practical details for each feature.",
              "Pasa el cursor por cada tarjeta para ver detalles practicos de cada recurso.",
            )}
          </p>
        </div>

        <div className="group mb-10 grid grid-cols-1 gap-8 md:grid-cols-2">
          {features.map((feature, index) => {
            const isHovered = hoveredFeatureIndex === index;
            const anyHovered = hoveredFeatureIndex !== null;

            return (
              <article
                key={feature.title}
                onMouseEnter={() => setHoveredFeatureIndex(index)}
                onMouseLeave={() => setHoveredFeatureIndex(null)}
                className={`relative select-none rounded-3xl border transition-[transform,box-shadow,opacity,border-color,background-color] duration-500 ease-out p-8 ${
                  isHovered
                    ? `z-10 scale-[1.02] shadow-2xl ${
                        isDarkMode ? "border-blue-500 bg-gray-700" : "border-blue-500 bg-white"
                      }`
                    : `${anyHovered ? "scale-[0.98] opacity-60" : "scale-100 opacity-100"} ${
                        isDarkMode ? "border-gray-700 bg-gray-800 shadow-sm" : "border-blue-100 bg-white/95 shadow-sm"
                      }`
                }`}
              >
                <div className={`mb-5 inline-flex rounded-2xl bg-gradient-to-br p-3 text-white shadow-lg ${feature.color}`}>
                  <feature.icon className="h-7 w-7" />
                </div>
                <h2 className={`mb-3 text-2xl font-semibold ${isDarkMode ? "text-white" : "text-gray-900"}`}>{feature.title}</h2>
                <p className={`leading-relaxed ${isDarkMode ? "text-gray-300" : "text-slate-600"}`}>{feature.description}</p>

                <div className={`grid transition-[grid-template-rows,opacity,margin] duration-500 ease-out ${isHovered ? "mt-6 grid-rows-[1fr] opacity-100" : "mt-0 grid-rows-[0fr] opacity-0"}`}>
                  <div className="overflow-hidden">
                    <div className={`rounded-3xl border px-5 py-5 ${isDarkMode ? "border-gray-700 bg-gray-900/80" : "border-blue-100 bg-blue-50/80"}`}>
                      <p className={`mb-3 text-sm font-semibold ${isDarkMode ? "text-blue-300" : "text-blue-700"}`}>
                        {t(locale, "Mais sobre este recurso", "More about this feature", "Mas sobre este recurso")}
                      </p>
                      <ul className={`space-y-3 ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>
                        {feature.details.map((detail) => (
                          <li key={detail} className="flex items-start gap-3">
                            <span className={`mt-[6px] h-2 min-w-[8px] rounded-full ${isDarkMode ? "bg-blue-400" : "bg-blue-600"}`} />
                            <span className="text-sm leading-relaxed">{detail}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <section
          className={`rounded-3xl border p-12 text-center ${
            isDarkMode
              ? "border-gray-700 bg-gradient-to-br from-gray-800 to-gray-900"
              : "border-blue-100 bg-gradient-to-br from-white/80 to-blue-50/80 shadow-[0_20px_60px_rgba(37,99,235,0.14)] backdrop-blur-sm"
          }`}
        >
          <h2 className={`mb-4 text-3xl font-bold ${isDarkMode ? "text-white" : "text-gray-900"}`}>
            {t(locale, "Integracoes Poderosas", "Powerful Integrations", "Integraciones Potentes")}
          </h2>
          <p className={`mx-auto mb-8 max-w-2xl text-lg ${isDarkMode ? "text-gray-300" : "text-slate-600"}`}>
            {t(
              locale,
              "Conecte suas ferramentas favoritas em um unico fluxo.",
              "Connect your favorite tools into one workflow.",
              "Conecta tus herramientas favoritas en un solo flujo.",
            )}
          </p>

          <div className="mx-auto grid max-w-4xl grid-cols-2 gap-5 md:grid-cols-3">
            {integrations.map((tool) => (
              <article
                key={tool.name}
                className={`rounded-2xl border p-5 ${
                  isDarkMode ? "border-gray-600 bg-gray-700/70" : "border-blue-100 bg-white transition-shadow hover:shadow-md"
                }`}
              >
                <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-xl bg-white p-2 shadow-sm">
                  <img src={resolveAssetUrl(tool.logo)} alt={`${tool.name} logo`} width={56} height={56} loading="lazy" className="h-full w-full object-contain" />
                </div>
                <p className={`text-sm font-semibold md:text-base ${isDarkMode ? "text-gray-100" : "text-gray-800"}`}>{tool.name}</p>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
