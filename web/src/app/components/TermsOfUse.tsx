import { AlertTriangle, FileText, RefreshCw, Scale, ShieldCheck } from "lucide-react";
import { Link } from "@/next/react-router";
import { useDarkMode } from "../context/DarkModeContext";
import { useLanguage } from "../context/LanguageContext";

const t = <T,>(locale: string, pt: T, en: T, es: T): T => {
  const normalized = String(locale || "").toLowerCase();
  if (normalized.startsWith("en")) return en;
  if (normalized.startsWith("es")) return es;
  return pt;
};

type TermSection = {
  title: string;
  description: string;
  bullets: string[];
};

export function TermsOfUse() {
  const { isDarkMode } = useDarkMode();
  const { locale } = useLanguage();

  const sections: TermSection[] = t(
    locale,
    [
      {
        title: "1. Aceitacao",
        description: "Ao usar a plataforma, voce concorda com estes Termos e com a Politica de Privacidade.",
        bullets: [
          "Se nao concordar com qualquer parte, nao utilize o servico.",
          "Voce declara capacidade legal para aceitar estes termos.",
        ],
      },
      {
        title: "2. Conta e seguranca",
        description: "Para recursos personalizados pode ser necessario cadastro com dados reais.",
        bullets: [
          "Mantenha suas credenciais sob sigilo.",
          "A atividade da conta e de responsabilidade do titular.",
          "Contas podem ser suspensas em caso de uso indevido.",
        ],
      },
      {
        title: "3. Uso permitido",
        description: "O servico deve ser usado de forma etica, licita e compatível com a finalidade.",
        bullets: [
          "Nao explorar vulnerabilidades nem comprometer seguranca.",
          "Nao utilizar para fraude, spam ou conteudo ilegal.",
          "Respeitar termos de integracoes de terceiros.",
        ],
      },
      {
        title: "4. Responsabilidade",
        description: "Buscamos estabilidade, mas indisponibilidades podem ocorrer.",
        bullets: [
          "Nao ha garantia de disponibilidade ininterrupta.",
          "Falhas de terceiros ou internet nao sao de responsabilidade direta da Aura Mind.",
        ],
      },
    ],
    [
      {
        title: "1. Acceptance",
        description: "By using the platform, you agree to these Terms and the Privacy Policy.",
        bullets: [
          "If you disagree with any part, do not use the service.",
          "You confirm legal capacity to accept these terms.",
        ],
      },
      {
        title: "2. Account and security",
        description: "Personalized features may require account registration with accurate data.",
        bullets: [
          "Keep your credentials confidential.",
          "Account activity is the user's responsibility.",
          "Accounts may be suspended in cases of misuse.",
        ],
      },
      {
        title: "3. Permitted use",
        description: "The service must be used ethically, lawfully and for its intended purpose.",
        bullets: [
          "Do not exploit vulnerabilities or compromise security.",
          "Do not use the service for fraud, spam or illegal content.",
          "Respect terms of third-party integrations.",
        ],
      },
      {
        title: "4. Liability",
        description: "We pursue stability, but service interruptions can happen.",
        bullets: [
          "Continuous availability is not guaranteed.",
          "Third-party or internet failures are not directly Aura Mind liability.",
        ],
      },
    ],
    [
      {
        title: "1. Aceptacion",
        description: "Al usar la plataforma aceptas estos Terminos y la Politica de Privacidad.",
        bullets: [
          "Si no estas de acuerdo, no uses el servicio.",
          "Declaras capacidad legal para aceptar estos terminos.",
        ],
      },
      {
        title: "2. Cuenta y seguridad",
        description: "Funciones personalizadas pueden requerir registro con datos correctos.",
        bullets: [
          "Mantener credenciales bajo confidencialidad.",
          "La actividad de la cuenta es responsabilidad del titular.",
          "Las cuentas pueden suspenderse por uso indebido.",
        ],
      },
      {
        title: "3. Uso permitido",
        description: "El servicio debe usarse de forma etica, legal y acorde al objetivo.",
        bullets: [
          "No explotar vulnerabilidades ni comprometer seguridad.",
          "No usar para fraude, spam o contenido ilegal.",
          "Respetar terminos de integraciones de terceros.",
        ],
      },
      {
        title: "4. Responsabilidad",
        description: "Buscamos estabilidad, pero pueden existir interrupciones.",
        bullets: [
          "No se garantiza disponibilidad ininterrumpida.",
          "Fallos de terceros o internet no son responsabilidad directa de Aura Mind.",
        ],
      },
    ],
  );

  const highlights = t(
    locale,
    [
      { icon: FileText, title: "Regras Claras", text: "Termos objetivos para uso do servico." },
      { icon: ShieldCheck, title: "Seguranca", text: "Boas praticas para proteger contas e dados." },
      { icon: Scale, title: "Equilibrio", text: "Direitos e deveres para usuario e plataforma." },
    ],
    [
      { icon: FileText, title: "Clear Rules", text: "Objective terms for platform usage." },
      { icon: ShieldCheck, title: "Security", text: "Best practices to protect accounts and data." },
      { icon: Scale, title: "Balance", text: "Rights and duties for users and platform." },
    ],
    [
      { icon: FileText, title: "Reglas Claras", text: "Terminos directos para uso de la plataforma." },
      { icon: ShieldCheck, title: "Seguridad", text: "Buenas practicas para proteger cuentas y datos." },
      { icon: Scale, title: "Equilibrio", text: "Derechos y deberes para usuarios y plataforma." },
    ],
  );

  return (
    <div
      className={`py-20 transition-colors duration-300 ${
        isDarkMode
          ? "bg-gray-900"
          : "bg-[radial-gradient(circle_at_15%_15%,rgba(59,130,246,0.14),transparent_35%),radial-gradient(circle_at_90%_10%,rgba(99,102,241,0.12),transparent_35%),linear-gradient(180deg,#f8fbff_0%,#eef4ff_50%,#f8fbff_100%)]"
      }`}
    >
      <div className="mx-auto max-w-6xl px-6 lg:px-8">
        <header
          className={`mb-10 rounded-3xl border p-8 md:p-10 ${
            isDarkMode
              ? "border-gray-700 bg-gradient-to-br from-gray-800 to-gray-900"
              : "border-blue-100 bg-white/90 shadow-[0_20px_55px_rgba(37,99,235,0.14)] backdrop-blur-sm"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg">
                <FileText className="h-7 w-7" />
              </div>
              <div>
                <h1 className={`text-3xl font-bold md:text-4xl ${isDarkMode ? "text-white" : "text-gray-900"}`}>
                  {t(locale, "Termos de Uso", "Terms of Use", "Terminos de Uso")}
                </h1>
                <p className={`text-sm ${isDarkMode ? "text-gray-400" : "text-slate-600"}`}>
                  {t(locale, "Atualizado em 07 de abril de 2026", "Updated on April 7, 2026", "Actualizado el 7 de abril de 2026")}
                </p>
              </div>
            </div>

            <Link
              to="/privacidade"
              className={`rounded-xl border px-4 py-2 text-sm font-medium transition-colors ${
                isDarkMode ? "border-gray-600 text-gray-200 hover:bg-gray-700" : "border-blue-100 text-slate-700 hover:bg-blue-50"
              }`}
            >
              {t(locale, "Ler Politica de Privacidade", "Read Privacy Policy", "Leer Politica de Privacidad")}
            </Link>
          </div>
        </header>

        <section className="mb-10 grid grid-cols-1 gap-5 md:grid-cols-3">
          {highlights.map((item) => (
            <article
              key={item.title}
              className={`rounded-2xl border p-6 ${
                isDarkMode ? "border-gray-700 bg-gray-800" : "border-blue-100 bg-white/90 shadow-[0_10px_30px_rgba(37,99,235,0.1)]"
              }`}
            >
              <div className="mb-4 inline-flex rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 p-2 text-white">
                <item.icon className="h-5 w-5" />
              </div>
              <h2 className={`mb-2 text-lg font-semibold ${isDarkMode ? "text-white" : "text-gray-900"}`}>{item.title}</h2>
              <p className={`text-sm leading-relaxed ${isDarkMode ? "text-gray-400" : "text-slate-600"}`}>{item.text}</p>
            </article>
          ))}
        </section>

        <section
          className={`rounded-3xl border p-8 md:p-10 ${
            isDarkMode ? "border-gray-700 bg-gray-800" : "border-blue-100 bg-white shadow-[0_16px_45px_rgba(37,99,235,0.12)]"
          }`}
        >
          <div className="space-y-8">
            {sections.map((section) => (
              <article key={section.title}>
                <h3 className={`mb-3 text-2xl font-semibold ${isDarkMode ? "text-white" : "text-gray-900"}`}>{section.title}</h3>
                <p className={`mb-4 text-base leading-relaxed ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>{section.description}</p>
                <ul className={`space-y-2 text-sm leading-relaxed ${isDarkMode ? "text-gray-400" : "text-slate-600"}`}>
                  {section.bullets.map((bullet) => (
                    <li key={bullet} className="flex items-start gap-2">
                      <span className={`mt-1 inline-block h-2 w-2 rounded-full ${isDarkMode ? "bg-indigo-400" : "bg-blue-600"}`} />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>

          <div className={`mt-10 rounded-2xl border p-5 ${isDarkMode ? "border-gray-600 bg-gray-900/60" : "border-blue-100 bg-blue-50/70"}`}>
            <div className="mb-2 flex items-center gap-2">
              <AlertTriangle className={`h-5 w-5 ${isDarkMode ? "text-amber-300" : "text-amber-600"}`} />
              <p className={`font-semibold ${isDarkMode ? "text-white" : "text-gray-900"}`}>
                {t(locale, "Duvidas sobre estes termos?", "Questions about these terms?", "Dudas sobre estos terminos?")}
              </p>
            </div>
            <p className={`text-sm ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>
              {t(
                locale,
                "Fale com juridico@auramind.com ou acesse a pagina de contato.",
                "Contact juridico@auramind.com or visit the contact page.",
                "Escribe a juridico@auramind.com o visita la pagina de contacto.",
              )}
            </p>
          </div>
        </section>

        <div className="mt-8 flex items-center justify-end gap-2 text-sm">
          <RefreshCw className={`h-4 w-4 ${isDarkMode ? "text-gray-500" : "text-slate-500"}`} />
          <span className={isDarkMode ? "text-gray-400" : "text-slate-500"}>
            {t(
              locale,
              "Este documento pode ser revisado conforme evolucao legal e tecnica.",
              "This document may be updated as legal and technical requirements evolve.",
              "Este documento puede actualizarse segun evolucion legal y tecnica.",
            )}
          </span>
        </div>
      </div>
    </div>
  );
}
