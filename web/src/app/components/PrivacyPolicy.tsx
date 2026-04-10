import { Link } from "react-router";
import { Database, Lock, Users, Bell, UserCheck, Cookie } from "lucide-react";
import { useDarkMode } from "../context/DarkModeContext";

const policyBlocks = [
  {
    title: "1. Dados coletados",
    description:
      "Coletamos dados fornecidos por você no cadastro, informações de uso da plataforma e dados técnicos necessários para segurança, autenticação e desempenho.",
    points: [
      "Dados de conta: nome, e-mail, método de login e avatar.",
      "Dados de uso: sessões, preferências e interações com recursos.",
      "Dados técnicos: endereço IP, navegador, dispositivo e registros de erro.",
    ],
  },
  {
    title: "2. Finalidade do tratamento",
    description:
      "Os dados são tratados para operar o serviço, melhorar a experiência, permitir a personalização e garantir suporte técnico.",
    points: [
      "Autenticar usuários e proteger contas contra acessos indevidos.",
      "Oferecer funcionalidades de conta, assinatura e atendimento.",
      "Gerar análises internas para melhoria de produto e estabilidade.",
    ],
  },
  {
    title: "3. Compartilhamento de informações",
    description:
      "Não comercializamos dados pessoais. O compartilhamento ocorre apenas quando necessário para a operação, obrigação legal ou com consentimento do usuário.",
    points: [
      "Prestadores de serviço de infraestrutura, autenticação e pagamento.",
      "Autoridades competentes, quando exigido por lei ou ordem judicial.",
      "Parceiros de integração, somente quando você autoriza a conexão.",
    ],
  },
  {
    title: "4. Retenção e segurança",
    description:
      "Mantemos dados pelo período necessário para cumprir finalidades legítimas e obrigações legais, com medidas de segurança técnicas e organizacionais.",
    points: [
      "Criptografia em trânsito e controles de acesso por perfil.",
      "Monitoramento e trilhas de auditoria para eventos críticos.",
      "Revisões periódicas de segurança e resposta a incidentes.",
    ],
  },
  {
    title: "5. Direitos do titular",
    description:
      "Você pode solicitar confirmação de tratamento, acesso, correção, portabilidade, anonimização, bloqueio ou exclusão de dados quando aplicável.",
    points: [
      "Solicitar cópia dos dados associados à sua conta.",
      "Atualizar informações incorretas diretamente no perfil.",
      "Solicitar a exclusão da conta e o encerramento do tratamento, quando permitido por lei.",
    ],
  },
  {
    title: "6. Cookies e tecnologias semelhantes",
    description:
      "Utilizamos cookies para manter a sessão ativa, salvar preferências e medir o desempenho da plataforma.",
    points: [
      "Cookies essenciais: funcionamento básico e autenticação.",
      "Cookies funcionais: personalização de interface e preferência de tema.",
      "Cookies analíticos: métricas agregadas para melhoria contínua.",
    ],
  },
];

const cards = [
  { icon: Database, title: "Minimização de dados", text: "Coleta apenas do que é necessário para operar o serviço." },
  { icon: Lock, title: "Proteção por padrão", text: "Controles de segurança aplicados desde o design da plataforma." },
  { icon: Users, title: "Sem venda de dados", text: "Dados pessoais não são vendidos para terceiros." },
  { icon: UserCheck, title: "Controle do usuário", text: "Você pode acessar, corrigir e solicitar a exclusão dos dados." },
];

export function PrivacyPolicy() {
  const { isDarkMode } = useDarkMode();

  return (
    <div
      className={`py-20 transition-colors duration-300 ${
        isDarkMode
          ? "bg-gray-900"
          : "bg-[radial-gradient(circle_at_10%_20%,rgba(37,99,235,0.14),transparent_32%),radial-gradient(circle_at_92%_8%,rgba(14,165,233,0.12),transparent_30%),linear-gradient(180deg,#f8fbff_0%,#eef4ff_55%,#f8fbff_100%)]"
      }`}
    >
      <div className="mx-auto max-w-6xl px-6 lg:px-8">
        <div
          className={`mb-10 rounded-3xl border p-8 md:p-10 ${
            isDarkMode
              ? "border-gray-700 bg-gradient-to-br from-gray-800 to-gray-900"
              : "border-blue-100 bg-white/90 shadow-[0_20px_55px_rgba(37,99,235,0.14)] backdrop-blur-sm"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-lg">
                <Lock className="h-7 w-7" />
              </div>
              <div>
                <h1 className={`text-3xl font-bold md:text-4xl ${isDarkMode ? "text-white" : "text-gray-900"}`}>
                  Política de Privacidade
                </h1>
                <p className={`text-sm ${isDarkMode ? "text-gray-400" : "text-slate-600"}`}>
                  Última atualização: 07 de abril de 2026
                </p>
              </div>
            </div>

            <Link
              to="/termos"
              className={`rounded-xl border px-4 py-2 text-sm font-medium transition-colors ${
                isDarkMode
                  ? "border-gray-600 text-gray-200 hover:bg-gray-700"
                  : "border-blue-100 text-slate-700 hover:bg-blue-50"
              }`}
            >
              Ler Termos de Uso
            </Link>
          </div>
        </div>

        <div className="mb-10 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
          {cards.map((card) => (
            <div
              key={card.title}
              className={`rounded-2xl border p-6 ${
                isDarkMode
                  ? "border-gray-700 bg-gray-800"
                  : "border-blue-100 bg-white/90 shadow-[0_10px_30px_rgba(37,99,235,0.1)]"
              }`}
            >
              <div className="mb-4 inline-flex rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 p-2 text-white">
                <card.icon className="h-5 w-5" />
              </div>
              <h2 className={`mb-2 text-lg font-semibold ${isDarkMode ? "text-white" : "text-gray-900"}`}>{card.title}</h2>
              <p className={`text-sm leading-relaxed ${isDarkMode ? "text-gray-400" : "text-slate-600"}`}>{card.text}</p>
            </div>
          ))}
        </div>

        <div
          className={`rounded-3xl border p-8 md:p-10 ${
            isDarkMode
              ? "border-gray-700 bg-gray-800"
              : "border-blue-100 bg-white shadow-[0_16px_45px_rgba(37,99,235,0.12)]"
          }`}
        >
          <div className="space-y-8">
            {policyBlocks.map((section) => (
              <section key={section.title}>
                <h3 className={`mb-3 text-2xl font-semibold ${isDarkMode ? "text-white" : "text-gray-900"}`}>{section.title}</h3>
                <p className={`mb-4 text-base leading-relaxed ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>
                  {section.description}
                </p>
                <ul className={`space-y-2 text-sm leading-relaxed ${isDarkMode ? "text-gray-400" : "text-slate-600"}`}>
                  {section.points.map((point) => (
                    <li key={point} className="flex items-start gap-2">
                      <span className={`mt-1 inline-block h-2 w-2 rounded-full ${isDarkMode ? "bg-cyan-400" : "bg-blue-600"}`} />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>

          <div className={`mt-10 grid gap-4 md:grid-cols-2`}>
            <div
              className={`rounded-2xl border p-5 ${
                isDarkMode ? "border-gray-600 bg-gray-900/60" : "border-blue-100 bg-blue-50/70"
              }`}
            >
              <div className="mb-2 flex items-center gap-2">
                <Bell className={`h-5 w-5 ${isDarkMode ? "text-blue-300" : "text-blue-600"}`} />
                <p className={`font-semibold ${isDarkMode ? "text-white" : "text-gray-900"}`}>Canal de privacidade</p>
              </div>
              <p className={`text-sm ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>
                Para solicitações sobre dados pessoais, envie um e-mail para <span className="font-medium">privacidade@auramind.com</span>.
              </p>
            </div>

            <div
              className={`rounded-2xl border p-5 ${
                isDarkMode ? "border-gray-600 bg-gray-900/60" : "border-blue-100 bg-blue-50/70"
              }`}
            >
              <div className="mb-2 flex items-center gap-2">
                <Cookie className={`h-5 w-5 ${isDarkMode ? "text-blue-300" : "text-blue-600"}`} />
                <p className={`font-semibold ${isDarkMode ? "text-white" : "text-gray-900"}`}>Preferências de cookies</p>
              </div>
              <p className={`text-sm ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>
                As configurações de cookies podem ser atualizadas nas preferências da sua conta em <Link to="/conta" className="font-semibold text-blue-600 hover:underline">Minha conta</Link>.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}