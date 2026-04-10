import { Link } from "react-router";
import { FileText, ShieldCheck, Scale, AlertTriangle, RefreshCw } from "lucide-react";
import { useDarkMode } from "../context/DarkModeContext";

const sections = [
  {
    title: "1. Aceitação dos termos",
    description:
      "Ao acessar e utilizar a plataforma Auramind, você confirma que leu, compreendeu e concorda com estes Termos de Uso e com a Política de Privacidade.",
    bullets: [
      "Se você não concordar com qualquer parte deste documento, não deve utilizar os serviços.",
      "Você declara possuir capacidade legal para contratar e aceitar estes termos.",
    ],
  },
  {
    title: "2. Cadastro e segurança da conta",
    description:
      "Para utilizar recursos personalizados, pode ser necessário criar uma conta com informações corretas e atualizadas.",
    bullets: [
      "Você é responsável por manter a confidencialidade das credenciais de acesso.",
      "As atividades realizadas em sua conta são de sua responsabilidade.",
      "A Auramind pode suspender contas em caso de uso indevido, fraude ou violação destes termos.",
    ],
  },
  {
    title: "3. Uso permitido da plataforma",
    description:
      "A plataforma deve ser utilizada de forma lícita, ética e compatível com a finalidade do serviço.",
    bullets: [
      "Não é permitido explorar vulnerabilidades, realizar engenharia reversa ou comprometer a segurança.",
      "Não é permitido utilizar a plataforma para spam, fraude, abuso ou distribuição de conteúdo ilegal.",
      "Integrações de terceiros devem respeitar os respectivos termos de cada provedor.",
    ],
  },
  {
    title: "4. Propriedade intelectual",
    description:
      "Marcas, interface, software, design e conteúdo institucional da Auramind são protegidos por direitos de propriedade intelectual.",
    bullets: [
      "Não é permitido copiar, reproduzir ou distribuir conteúdo protegido sem autorização expressa.",
      "Você mantém os direitos sobre os dados fornecidos por você, concedendo apenas as licenças necessárias para a operação do serviço.",
    ],
  },
  {
    title: "5. Limitação de responsabilidade",
    description:
      "A Auramind atua para manter a estabilidade e a segurança, mas não garante disponibilidade ininterrupta ou ausência total de falhas.",
    bullets: [
      "Não nos responsabilizamos por danos indiretos, lucros cessantes ou perdas decorrentes de indisponibilidade temporária.",
      "Falhas causadas por serviços de terceiros, internet ou uso inadequado não são de responsabilidade direta da Auramind.",
    ],
  },
  {
    title: "6. Alterações e vigência",
    description:
      "Estes Termos podem ser atualizados para refletir evoluções legais, técnicas e operacionais da plataforma.",
    bullets: [
      "Quando houver mudanças relevantes, publicaremos a versão revisada nesta página.",
      "A continuidade de uso após as alterações representa concordância com a nova versão.",
    ],
  },
];

const highlights = [
  {
    icon: FileText,
    title: "Transparência contratual",
    text: "Regras claras para o uso da plataforma, responsabilidades e direitos.",
  },
  {
    icon: ShieldCheck,
    title: "Segurança e conformidade",
    text: "Práticas de proteção de conta e controle de acesso alinhadas com as boas práticas.",
  },
  {
    icon: Scale,
    title: "Equilíbrio entre as partes",
    text: "Termos pensados para proteger o usuário, o produto e a operação.",
  },
];

export function TermsOfUse() {
  const { isDarkMode } = useDarkMode();

  return (
    <div
      className={`py-20 transition-colors duration-300 ${
        isDarkMode
          ? "bg-gray-900"
          : "bg-[radial-gradient(circle_at_15%_15%,rgba(59,130,246,0.14),transparent_35%),radial-gradient(circle_at_90%_10%,rgba(168,85,247,0.12),transparent_35%),linear-gradient(180deg,#f8fbff_0%,#eef4ff_50%,#f8fbff_100%)]"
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
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-lg">
                <FileText className="h-7 w-7" />
              </div>
              <div>
                <h1 className={`text-3xl font-bold md:text-4xl ${isDarkMode ? "text-white" : "text-gray-900"}`}>
                  Termos de Uso
                </h1>
                <p className={`text-sm ${isDarkMode ? "text-gray-400" : "text-slate-600"}`}>
                  Última atualização: 07 de abril de 2026
                </p>
              </div>
            </div>

            <Link
              to="/privacidade"
              className={`rounded-xl border px-4 py-2 text-sm font-medium transition-colors ${
                isDarkMode
                  ? "border-gray-600 text-gray-200 hover:bg-gray-700"
                  : "border-blue-100 text-slate-700 hover:bg-blue-50"
              }`}
            >
              Ler Política de Privacidade
            </Link>
          </div>
        </div>

        <div className="mb-10 grid grid-cols-1 gap-5 md:grid-cols-3">
          {highlights.map((item) => (
            <div
              key={item.title}
              className={`rounded-2xl border p-6 ${
                isDarkMode
                  ? "border-gray-700 bg-gray-800"
                  : "border-blue-100 bg-white/90 shadow-[0_10px_30px_rgba(37,99,235,0.1)]"
              }`}
            >
              <div className="mb-4 inline-flex rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 p-2 text-white">
                <item.icon className="h-5 w-5" />
              </div>
              <h2 className={`mb-2 text-lg font-semibold ${isDarkMode ? "text-white" : "text-gray-900"}`}>{item.title}</h2>
              <p className={`text-sm leading-relaxed ${isDarkMode ? "text-gray-400" : "text-slate-600"}`}>{item.text}</p>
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
            {sections.map((section) => (
              <section key={section.title}>
                <h3 className={`mb-3 text-2xl font-semibold ${isDarkMode ? "text-white" : "text-gray-900"}`}>{section.title}</h3>
                <p className={`mb-4 text-base leading-relaxed ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>
                  {section.description}
                </p>
                <ul className={`space-y-2 text-sm leading-relaxed ${isDarkMode ? "text-gray-400" : "text-slate-600"}`}>
                  {section.bullets.map((bullet) => (
                    <li key={bullet} className="flex items-start gap-2">
                      <span className={`mt-1 inline-block h-2 w-2 rounded-full ${isDarkMode ? "bg-purple-400" : "bg-blue-600"}`} />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>

          <div
            className={`mt-10 rounded-2xl border p-5 ${
              isDarkMode ? "border-gray-600 bg-gray-900/60" : "border-blue-100 bg-blue-50/70"
            }`}
          >
            <div className="mb-2 flex items-center gap-2">
              <AlertTriangle className={`h-5 w-5 ${isDarkMode ? "text-amber-300" : "text-amber-600"}`} />
              <p className={`font-semibold ${isDarkMode ? "text-white" : "text-gray-900"}`}>Dúvidas sobre estes termos?</p>
            </div>
            <p className={`text-sm ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>
              Entre em contato pelo e-mail <span className="font-medium">juridico@auramind.com</span> ou acesse a página de{" "}
              <Link to="/contato" className="font-semibold text-blue-600 hover:underline">
                Contato
              </Link>
              .
            </p>
          </div>
        </div>

        <div className="mt-8 flex items-center justify-end gap-2 text-sm">
          <RefreshCw className={`h-4 w-4 ${isDarkMode ? "text-gray-500" : "text-slate-500"}`} />
          <span className={isDarkMode ? "text-gray-400" : "text-slate-500"}>
            Este documento pode ser revisado conforme a evolução legal e técnica do serviço.
          </span>
        </div>
      </div>
    </div>
  );
}