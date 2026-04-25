import { Bell, Cookie, Database, Lock, UserCheck, Users } from "lucide-react";
import { Link } from "@/next/react-router";
import { useDarkMode } from "../context/DarkModeContext";
import { useLanguage } from "../context/LanguageContext";

const t = <T,>(locale: string, pt: T, en: T, es: T): T => {
  const normalized = String(locale || "").toLowerCase();
  if (normalized.startsWith("en")) return en;
  if (normalized.startsWith("es")) return es;
  return pt;
};

type PolicyBlock = {
  title: string;
  description: string;
  points: string[];
};

type PolicyCard = {
  icon: typeof Database;
  title: string;
  text: string;
};

export function PrivacyPolicy() {
  const { isDarkMode } = useDarkMode();
  const { locale } = useLanguage();

  const policyBlocks: PolicyBlock[] = t(
    locale,
    [
      {
        title: "1. Dados coletados",
        description: "Coletamos apenas dados necessarios para conta, seguranca e operacao do servico.",
        points: [
          "Conta: nome, e-mail, metodo de login e avatar.",
          "Uso: sessoes, preferencias e interacoes com recursos.",
          "Tecnico: IP, navegador, dispositivo e logs de erro.",
        ],
      },
      {
        title: "2. Finalidade do tratamento",
        description: "Os dados sao usados para autenticar, personalizar e melhorar a experiencia.",
        points: [
          "Proteger a conta contra acesso indevido.",
          "Habilitar funcionalidades de conta e suporte.",
          "Gerar metricas agregadas para melhoria continua.",
        ],
      },
      {
        title: "3. Compartilhamento",
        description: "Nao vendemos dados pessoais. Compartilhamento ocorre apenas quando necessario.",
        points: [
          "Servicos de infraestrutura, autenticacao e pagamento.",
          "Obrigacao legal ou ordem judicial.",
          "Integracoes conectadas pelo proprio usuario.",
        ],
      },
      {
        title: "4. Direitos do titular",
        description: "Voce pode solicitar acesso, correcao, portabilidade e exclusao quando aplicavel.",
        points: [
          "Solicitar copia dos dados da sua conta.",
          "Atualizar informacoes no perfil.",
          "Pedir exclusao de conta conforme base legal.",
        ],
      },
    ],
    [
      {
        title: "1. Collected data",
        description: "We only collect data required for account, security and service operation.",
        points: [
          "Account: name, email, sign-in method and avatar.",
          "Usage: sessions, preferences and feature interactions.",
          "Technical: IP, browser, device and error logs.",
        ],
      },
      {
        title: "2. Processing purpose",
        description: "Data is used to authenticate, personalize and improve your experience.",
        points: [
          "Protect the account from unauthorized access.",
          "Enable account and support features.",
          "Generate aggregate metrics for continuous improvement.",
        ],
      },
      {
        title: "3. Data sharing",
        description: "We do not sell personal data. Sharing happens only when necessary.",
        points: [
          "Infrastructure, authentication and payment services.",
          "Legal obligation or court order.",
          "Integrations connected by the user.",
        ],
      },
      {
        title: "4. User rights",
        description: "You may request access, correction, portability and deletion where applicable.",
        points: [
          "Request a copy of account data.",
          "Update profile information.",
          "Request account deletion according to legal basis.",
        ],
      },
    ],
    [
      {
        title: "1. Datos recopilados",
        description: "Recopilamos solo datos necesarios para cuenta, seguridad y operacion.",
        points: [
          "Cuenta: nombre, correo, metodo de acceso y avatar.",
          "Uso: sesiones, preferencias e interacciones.",
          "Tecnico: IP, navegador, dispositivo y logs de error.",
        ],
      },
      {
        title: "2. Finalidad del tratamiento",
        description: "Los datos se usan para autenticar, personalizar y mejorar la experiencia.",
        points: [
          "Proteger la cuenta de accesos no autorizados.",
          "Habilitar funciones de cuenta y soporte.",
          "Generar metricas agregadas para mejora continua.",
        ],
      },
      {
        title: "3. Comparticion de datos",
        description: "No vendemos datos personales. Solo compartimos cuando es necesario.",
        points: [
          "Servicios de infraestructura, autenticacion y pagos.",
          "Obligacion legal o orden judicial.",
          "Integraciones autorizadas por el usuario.",
        ],
      },
      {
        title: "4. Derechos del titular",
        description: "Puedes solicitar acceso, correccion, portabilidad y eliminacion cuando aplique.",
        points: [
          "Solicitar copia de datos de la cuenta.",
          "Actualizar informacion del perfil.",
          "Pedir eliminacion segun base legal.",
        ],
      },
    ],
  );

  const cards: PolicyCard[] = t(
    locale,
    [
      { icon: Database, title: "Minimizacao", text: "Coletamos apenas o necessario para o produto funcionar." },
      { icon: Lock, title: "Protecao", text: "Camadas de seguranca desde o design da plataforma." },
      { icon: Users, title: "Sem venda de dados", text: "Dados pessoais nao sao comercializados." },
      { icon: UserCheck, title: "Controle do usuario", text: "Voce decide sobre acesso, correcao e exclusao." },
    ],
    [
      { icon: Database, title: "Minimization", text: "We collect only what is necessary to operate the product." },
      { icon: Lock, title: "Protection", text: "Security controls are built into the platform by design." },
      { icon: Users, title: "No data sales", text: "Personal data is never sold to third parties." },
      { icon: UserCheck, title: "User control", text: "You can request access, correction and deletion." },
    ],
    [
      { icon: Database, title: "Minimizacion", text: "Recopilamos solo lo necesario para operar el producto." },
      { icon: Lock, title: "Proteccion", text: "Controles de seguridad aplicados desde el diseno." },
      { icon: Users, title: "Sin venta de datos", text: "No se venden datos personales a terceros." },
      { icon: UserCheck, title: "Control del usuario", text: "Puedes solicitar acceso, correccion y eliminacion." },
    ],
  );

  return (
    <div
      className={`py-20 transition-colors duration-300 ${
        isDarkMode
          ? "bg-gray-900"
          : "bg-[radial-gradient(circle_at_10%_20%,rgba(37,99,235,0.14),transparent_32%),radial-gradient(circle_at_92%_8%,rgba(14,165,233,0.12),transparent_30%),linear-gradient(180deg,#f8fbff_0%,#eef4ff_55%,#f8fbff_100%)]"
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
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-lg">
                <Lock className="h-7 w-7" />
              </div>
              <div>
                <h1 className={`text-3xl font-bold md:text-4xl ${isDarkMode ? "text-white" : "text-gray-900"}`}>
                  {t(locale, "Politica de Privacidade", "Privacy Policy", "Politica de Privacidad")}
                </h1>
                <p className={`text-sm ${isDarkMode ? "text-gray-400" : "text-slate-600"}`}>
                  {t(locale, "Atualizado em 07 de abril de 2026", "Updated on April 7, 2026", "Actualizado el 7 de abril de 2026")}
                </p>
              </div>
            </div>

            <Link
              to="/termos"
              className={`rounded-xl border px-4 py-2 text-sm font-medium transition-colors ${
                isDarkMode ? "border-gray-600 text-gray-200 hover:bg-gray-700" : "border-blue-100 text-slate-700 hover:bg-blue-50"
              }`}
            >
              {t(locale, "Ler Termos de Uso", "Read Terms of Use", "Leer Terminos de Uso")}
            </Link>
          </div>
        </header>

        <section className="mb-10 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
          {cards.map((card) => (
            <article
              key={card.title}
              className={`rounded-2xl border p-6 ${
                isDarkMode ? "border-gray-700 bg-gray-800" : "border-blue-100 bg-white/90 shadow-[0_10px_30px_rgba(37,99,235,0.1)]"
              }`}
            >
              <div className="mb-4 inline-flex rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 p-2 text-white">
                <card.icon className="h-5 w-5" />
              </div>
              <h2 className={`mb-2 text-lg font-semibold ${isDarkMode ? "text-white" : "text-gray-900"}`}>{card.title}</h2>
              <p className={`text-sm leading-relaxed ${isDarkMode ? "text-gray-400" : "text-slate-600"}`}>{card.text}</p>
            </article>
          ))}
        </section>

        <section
          className={`rounded-3xl border p-8 md:p-10 ${
            isDarkMode ? "border-gray-700 bg-gray-800" : "border-blue-100 bg-white shadow-[0_16px_45px_rgba(37,99,235,0.12)]"
          }`}
        >
          <div className="space-y-8">
            {policyBlocks.map((section) => (
              <article key={section.title}>
                <h3 className={`mb-3 text-2xl font-semibold ${isDarkMode ? "text-white" : "text-gray-900"}`}>{section.title}</h3>
                <p className={`mb-4 text-base leading-relaxed ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>{section.description}</p>
                <ul className={`space-y-2 text-sm leading-relaxed ${isDarkMode ? "text-gray-400" : "text-slate-600"}`}>
                  {section.points.map((point) => (
                    <li key={point} className="flex items-start gap-2">
                      <span className={`mt-1 inline-block h-2 w-2 rounded-full ${isDarkMode ? "bg-cyan-400" : "bg-blue-600"}`} />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-2">
            <div className={`rounded-2xl border p-5 ${isDarkMode ? "border-gray-600 bg-gray-900/60" : "border-blue-100 bg-blue-50/70"}`}>
              <div className="mb-2 flex items-center gap-2">
                <Bell className={`h-5 w-5 ${isDarkMode ? "text-blue-300" : "text-blue-600"}`} />
                <p className={`font-semibold ${isDarkMode ? "text-white" : "text-gray-900"}`}>
                  {t(locale, "Canal de Privacidade", "Privacy Channel", "Canal de Privacidad")}
                </p>
              </div>
              <p className={`text-sm ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>
                {t(
                  locale,
                  "Solicitacoes sobre dados pessoais: privacidade@auramind.com.",
                  "Personal data requests: privacidade@auramind.com.",
                  "Solicitudes sobre datos personales: privacidade@auramind.com.",
                )}
              </p>
            </div>

            <div className={`rounded-2xl border p-5 ${isDarkMode ? "border-gray-600 bg-gray-900/60" : "border-blue-100 bg-blue-50/70"}`}>
              <div className="mb-2 flex items-center gap-2">
                <Cookie className={`h-5 w-5 ${isDarkMode ? "text-blue-300" : "text-blue-600"}`} />
                <p className={`font-semibold ${isDarkMode ? "text-white" : "text-gray-900"}`}>
                  {t(locale, "Preferencias de Cookies", "Cookie Preferences", "Preferencias de Cookies")}
                </p>
              </div>
              <p className={`text-sm ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>
                {t(
                  locale,
                  "As configuracoes podem ser ajustadas em Minha Conta.",
                  "Settings can be updated in My Account.",
                  "Las configuraciones se pueden ajustar en Mi Cuenta.",
                )}
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
