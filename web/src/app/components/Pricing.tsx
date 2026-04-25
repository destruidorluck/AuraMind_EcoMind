import { Check, CreditCard, DollarSign, TrendingUp, X } from "lucide-react";
import { Link } from "@/next/react-router";
import { useDarkMode } from "../context/DarkModeContext";
import { useLanguage } from "../context/LanguageContext";

const t = <T,>(locale: string, pt: T, en: T, es: T): T => {
  const normalized = String(locale || "").toLowerCase();
  if (normalized.startsWith("en")) return en;
  if (normalized.startsWith("es")) return es;
  return pt;
};

type Plan = {
  id: "basic" | "plus" | "cognition";
  name: string;
  priceLabel: string;
  priceValue: string;
  period: string;
  description: string;
  features: Array<{ text: string; included: boolean }>;
  cta: string;
  popular: boolean;
  isFree: boolean;
  gradient: string;
};

export function Pricing() {
  const { isDarkMode } = useDarkMode();
  const { locale } = useLanguage();

  const plans: Plan[] = t(
    locale,
    [
      {
        id: "basic",
        name: "Aura Basic",
        priceLabel: "Gratis",
        priceValue: "0",
        period: "para sempre",
        description: "Essencial para uso individual.",
        features: [
          { text: "Comandos basicos", included: true },
          { text: "Suporte por e-mail", included: true },
          { text: "1 usuario", included: true },
          { text: "Integracao com calendario", included: false },
          { text: "Analise avancada", included: false },
        ],
        cta: "Comecar Gratis",
        popular: false,
        isFree: true,
        gradient: "from-gray-600 to-gray-700",
      },
      {
        id: "plus",
        name: "Aura Plus",
        priceLabel: "R$ 29,90",
        priceValue: "29,90",
        period: "/mes",
        description: "Plano completo para estudo e trabalho.",
        features: [
          { text: "Interacoes ilimitadas", included: true },
          { text: "Comandos avancados", included: true },
          { text: "Suporte prioritario", included: true },
          { text: "Ate 5 usuarios", included: true },
          { text: "Integracao com calendario e e-mail", included: true },
        ],
        cta: "Assinar Agora",
        popular: true,
        isFree: false,
        gradient: "from-blue-600 to-indigo-600",
      },
      {
        id: "cognition",
        name: "Aura Cognition",
        priceLabel: "R$ 59,90",
        priceValue: "59,90",
        period: "/mes",
        description: "Para equipes e operacoes com escala.",
        features: [
          { text: "Tudo do Aura Plus", included: true },
          { text: "Usuarios ilimitados", included: true },
          { text: "SLA dedicado", included: true },
          { text: "Relatorios personalizados", included: true },
          { text: "API e webhooks", included: true },
        ],
        cta: "Assinar Agora",
        popular: false,
        isFree: false,
        gradient: "from-violet-600 to-blue-700",
      },
    ],
    [
      {
        id: "basic",
        name: "Aura Basic",
        priceLabel: "Free",
        priceValue: "0",
        period: "forever",
        description: "Essential plan for individual usage.",
        features: [
          { text: "Basic commands", included: true },
          { text: "Email support", included: true },
          { text: "1 user", included: true },
          { text: "Calendar integration", included: false },
          { text: "Advanced analytics", included: false },
        ],
        cta: "Start Free",
        popular: false,
        isFree: true,
        gradient: "from-gray-600 to-gray-700",
      },
      {
        id: "plus",
        name: "Aura Plus",
        priceLabel: "$5.90",
        priceValue: "29,90",
        period: "/month",
        description: "Full plan for study and work.",
        features: [
          { text: "Unlimited interactions", included: true },
          { text: "Advanced commands", included: true },
          { text: "Priority support", included: true },
          { text: "Up to 5 users", included: true },
          { text: "Calendar + email integration", included: true },
        ],
        cta: "Subscribe Now",
        popular: true,
        isFree: false,
        gradient: "from-blue-600 to-indigo-600",
      },
      {
        id: "cognition",
        name: "Aura Cognition",
        priceLabel: "$11.90",
        priceValue: "59,90",
        period: "/month",
        description: "For teams and larger operations.",
        features: [
          { text: "Everything in Aura Plus", included: true },
          { text: "Unlimited users", included: true },
          { text: "Dedicated SLA", included: true },
          { text: "Custom reports", included: true },
          { text: "API + webhooks", included: true },
        ],
        cta: "Subscribe Now",
        popular: false,
        isFree: false,
        gradient: "from-violet-600 to-blue-700",
      },
    ],
    [
      {
        id: "basic",
        name: "Aura Basic",
        priceLabel: "Gratis",
        priceValue: "0",
        period: "para siempre",
        description: "Plan esencial para uso individual.",
        features: [
          { text: "Comandos basicos", included: true },
          { text: "Soporte por e-mail", included: true },
          { text: "1 usuario", included: true },
          { text: "Integracion con calendario", included: false },
          { text: "Analitica avanzada", included: false },
        ],
        cta: "Empezar Gratis",
        popular: false,
        isFree: true,
        gradient: "from-gray-600 to-gray-700",
      },
      {
        id: "plus",
        name: "Aura Plus",
        priceLabel: "USD 5.90",
        priceValue: "29,90",
        period: "/mes",
        description: "Plan completo para estudio y trabajo.",
        features: [
          { text: "Interacciones ilimitadas", included: true },
          { text: "Comandos avanzados", included: true },
          { text: "Soporte prioritario", included: true },
          { text: "Hasta 5 usuarios", included: true },
          { text: "Integracion calendario + correo", included: true },
        ],
        cta: "Suscribirse",
        popular: true,
        isFree: false,
        gradient: "from-blue-600 to-indigo-600",
      },
      {
        id: "cognition",
        name: "Aura Cognition",
        priceLabel: "USD 11.90",
        priceValue: "59,90",
        period: "/mes",
        description: "Para equipos y operaciones con escala.",
        features: [
          { text: "Todo Aura Plus", included: true },
          { text: "Usuarios ilimitados", included: true },
          { text: "SLA dedicado", included: true },
          { text: "Reportes personalizados", included: true },
          { text: "API y webhooks", included: true },
        ],
        cta: "Suscribirse",
        popular: false,
        isFree: false,
        gradient: "from-violet-600 to-blue-700",
      },
    ],
  );

  return (
    <div
      className={`py-20 ${
        isDarkMode
          ? "bg-gray-900"
          : "bg-[radial-gradient(circle_at_12%_18%,rgba(59,130,246,0.14),transparent_35%),radial-gradient(circle_at_86%_10%,rgba(99,102,241,0.12),transparent_28%),linear-gradient(180deg,#f8fbff_0%,#eef4ff_45%,#f8fbff_100%)]"
      }`}
    >
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <header className="mb-14 text-center">
          <h1 className={`mb-4 text-4xl font-bold md:text-5xl ${isDarkMode ? "text-white" : "text-gray-900"}`}>
            {t(locale, "Planos e Precos", "Pricing Plans", "Planes y Precios")}
          </h1>
          <p className={`mx-auto max-w-3xl text-xl ${isDarkMode ? "text-gray-300" : "text-slate-600"}`}>
            {t(
              locale,
              "Escolha o plano ideal para sua rotina de foco e produtividade.",
              "Choose the best plan for your productivity and focus routine.",
              "Elige el plan ideal para tu rutina de foco y productividad.",
            )}
          </p>
        </header>

        <section className="mb-16 grid gap-8 md:grid-cols-3">
          {plans.map((plan) => (
            <article
              key={plan.id}
              className={`relative rounded-2xl p-8 transition-transform hover:scale-[1.02] ${
                plan.popular
                  ? "scale-[1.02] border-4 border-blue-500 shadow-2xl"
                  : isDarkMode
                  ? "border-2 border-gray-700 bg-gray-800 shadow-lg"
                  : "border-2 border-blue-100/80 bg-white/90 shadow-[0_20px_60px_rgba(30,64,175,0.12)] backdrop-blur-sm"
              }`}
            >
              {plan.popular && (
                <p className="absolute -top-4 left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-1 text-sm font-semibold text-white">
                  {t(locale, "Mais Popular", "Most Popular", "Mas Popular")}
                </p>
              )}

              <h2 className={`mb-2 text-2xl font-bold ${isDarkMode ? "text-white" : "text-gray-900"}`}>{plan.name}</h2>
              <p className={`mb-5 text-sm ${isDarkMode ? "text-gray-400" : "text-slate-600"}`}>{plan.description}</p>
              <div className="mb-6 flex items-end gap-2">
                <span className={`text-4xl font-bold ${isDarkMode ? "text-white" : "text-gray-900"}`}>{plan.priceLabel}</span>
                {plan.period ? <span className={`${isDarkMode ? "text-gray-400" : "text-slate-600"}`}>{plan.period}</span> : null}
              </div>

              <ul className="mb-8 space-y-3">
                {plan.features.map((feature) => (
                  <li key={feature.text} className="flex items-start gap-3">
                    {feature.included ? (
                      <span className={`mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full ${isDarkMode ? "bg-green-900" : "bg-green-100"}`}>
                        <Check className={`h-3 w-3 ${isDarkMode ? "text-green-400" : "text-green-600"}`} />
                      </span>
                    ) : (
                      <span className={`mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full ${isDarkMode ? "bg-gray-700" : "bg-slate-100"}`}>
                        <X className="h-3 w-3 text-gray-400" />
                      </span>
                    )}
                    <span className={`text-sm ${feature.included ? (isDarkMode ? "text-gray-300" : "text-slate-700") : "text-gray-400"}`}>
                      {feature.text}
                    </span>
                  </li>
                ))}
              </ul>

              <Link
                to={`/checkout?plan=${encodeURIComponent(plan.name)}&price=${encodeURIComponent(plan.priceValue)}&isFree=${plan.isFree ? "true" : "false"}`}
                className={`block w-full rounded-lg px-6 py-3 text-center font-medium transition-[transform,box-shadow,background-color,color] duration-300 ${
                  plan.popular
                    ? `bg-gradient-to-r text-white ${plan.gradient} hover:shadow-xl`
                    : isDarkMode
                    ? "bg-gray-700 text-white hover:bg-gray-600"
                    : "bg-blue-50 text-slate-700 hover:bg-blue-100"
                }`}
              >
                {plan.cta}
              </Link>
            </article>
          ))}
        </section>

        <section
          className={`mb-16 rounded-2xl p-8 md:p-12 text-white ${
            isDarkMode ? "bg-gradient-to-r from-blue-700 to-indigo-700" : "bg-gradient-to-r from-blue-600 to-indigo-600"
          }`}
        >
          <h2 className="mb-4 text-center text-3xl font-bold">
            {t(locale, "Pagamento Simples e Seguro", "Simple and Secure Payments", "Pago Simple y Seguro")}
          </h2>
          <p className="mx-auto mb-8 max-w-3xl text-center text-blue-100">
            {t(
              locale,
              "Checkout direto, com confirmacao rapida e ativacao imediata.",
              "Direct checkout with fast confirmation and instant activation.",
              "Checkout directo con confirmacion rapida y activacion inmediata.",
            )}
          </p>

          <div className="grid items-center gap-4 md:grid-cols-5">
            {[
              t(locale, "Escolha plano", "Choose plan", "Elige plan"),
              t(locale, "Dados de entrega", "Delivery details", "Datos de entrega"),
              t(locale, "Pagamento", "Payment", "Pago"),
              t(locale, "Confirmacao", "Confirmation", "Confirmacion"),
              t(locale, "Ativacao", "Activation", "Activacion"),
            ].map((step, index) => (
              <div key={step} className="rounded-xl bg-white/10 p-4 text-center backdrop-blur-sm">
                <p className="mb-1 text-2xl font-bold">{index + 1}</p>
                <p className="text-sm">{step}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mb-14 grid gap-8 md:grid-cols-3">
          <article className={`rounded-2xl border-2 p-8 ${isDarkMode ? "border-gray-700 bg-gray-800" : "border-blue-100 bg-white shadow-sm"}`}>
            <div className="mb-4 inline-flex rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 p-3 text-white">
              <CreditCard className="h-6 w-6" />
            </div>
            <h3 className={`mb-3 text-xl font-bold ${isDarkMode ? "text-white" : "text-gray-900"}`}>
              {t(locale, "Formas de Pagamento", "Payment Methods", "Formas de Pago")}
            </h3>
            <ul className={`space-y-2 text-sm ${isDarkMode ? "text-gray-300" : "text-slate-600"}`}>
              <li>Stripe</li>
              <li>PayPal</li>
              <li>Mercado Pago</li>
              <li>PIX, boleto e cartoes</li>
            </ul>
          </article>

          <article className={`rounded-2xl border-2 p-8 ${isDarkMode ? "border-gray-700 bg-gray-800" : "border-blue-100 bg-white shadow-sm"}`}>
            <div className="mb-4 inline-flex rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 p-3 text-white">
              <DollarSign className="h-6 w-6" />
            </div>
            <h3 className={`mb-3 text-xl font-bold ${isDarkMode ? "text-white" : "text-gray-900"}`}>
              {t(locale, "Transparencia Total", "Total Transparency", "Transparencia Total")}
            </h3>
            <ul className={`space-y-2 text-sm ${isDarkMode ? "text-gray-300" : "text-slate-600"}`}>
              <li>{t(locale, "Sem taxas ocultas", "No hidden fees", "Sin tarifas ocultas")}</li>
              <li>{t(locale, "Cancelamento livre", "Cancel anytime", "Cancela cuando quieras")}</li>
              <li>{t(locale, "Periodo de garantia", "Guarantee period", "Periodo de garantia")}</li>
            </ul>
          </article>

          <article className={`rounded-2xl border-2 p-8 ${isDarkMode ? "border-gray-700 bg-gray-800" : "border-blue-100 bg-white shadow-sm"}`}>
            <div className="mb-4 inline-flex rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 p-3 text-white">
              <TrendingUp className="h-6 w-6" />
            </div>
            <h3 className={`mb-3 text-xl font-bold ${isDarkMode ? "text-white" : "text-gray-900"}`}>
              {t(locale, "Crescimento Sustentavel", "Sustainable Growth", "Crecimiento Sostenible")}
            </h3>
            <ul className={`space-y-2 text-sm ${isDarkMode ? "text-gray-300" : "text-slate-600"}`}>
              <li>AWS cloud</li>
              <li>{t(locale, "Criptografia ponta a ponta", "End-to-end encryption", "Cifrado de extremo a extremo")}</li>
              <li>{t(locale, "Escalabilidade garantida", "Guaranteed scalability", "Escalabilidad garantizada")}</li>
            </ul>
          </article>
        </section>

        <div className="text-center">
          <p className={`mb-4 ${isDarkMode ? "text-gray-400" : "text-slate-600"}`}>
            {t(
              locale,
              "Ainda nao sabe qual plano escolher?",
              "Still unsure which plan fits you?",
              "Todavia no sabes que plan elegir?",
            )}
          </p>
          <Link
            to="/contato"
            className={`inline-block rounded-lg px-8 py-3 font-medium transition-[background-color,color,box-shadow,transform] duration-300 ${
              isDarkMode ? "bg-blue-900/30 text-blue-300 hover:bg-blue-900/50" : "bg-blue-100/70 text-blue-700 hover:bg-blue-200/70"
            }`}
          >
            {t(locale, "Falar com Especialista", "Talk to a Specialist", "Hablar con un Especialista")}
          </Link>
        </div>
      </div>
    </div>
  );
}
