import { Link } from "react-router";
import { Check, X, CreditCard, DollarSign, TrendingUp } from "lucide-react";
import { useDarkMode } from "../context/DarkModeContext";

export function Pricing() {
  const { isDarkMode } = useDarkMode();

  const plans = [
    {
      name: "Aura Basic",
      price: "Grátis",
      period: "para sempre",
      description: "Experiência completa de assistente residencial",
      features: [
        { text: "Acesso a comandos básicos", included: true },
        { text: "Suporte por e-mail", included: true },
        { text: "1 usuário", included: true },
        { text: "Integração com calendário", included: false },
        { text: "Análise de dados avançada", included: false },
        { text: "Suporte prioritário", included: false },
        { text: "API personalizada", included: false },
      ],
      cta: "Começar Grátis",
      ctaLink: "/checkout",
      popular: false,
      gradient: "from-gray-600 to-gray-700",
    },
    {
      name: "Aura Plus",
      price: "29,90",
      period: "/mês",
      description: "Para estudantes sem fronteiras",
      features: [
        { text: "Interações ilimitadas", included: true },
        { text: "Todos os comandos avançados", included: true },
        { text: "Suporte prioritário", included: true },
        { text: "Até 5 usuários", included: true },
        { text: "Integração com calendário e e-mail", included: true },
        { text: "Análise de dados avançada", included: true },
        { text: "Backup automático na nuvem", included: true },
        { text: "API personalizada", included: false },
      ],
      cta: "Assinar Agora",
      ctaLink: "/checkout",
      popular: true,
      gradient: "from-blue-600 to-purple-600",
    },
    {
      name: "Aura Cognition",
      price: "59,90",
      period: "/mês",
      description: "Para equipes e empresas com necessidades complexas",
      features: [
        { text: "Interações ilimitadas", included: true },
        { text: "Recursos empresariais completos", included: true },
        { text: "Suporte dedicado 24/7", included: true },
        { text: "Usuários ilimitados", included: true },
        { text: "Integração com todas ferramentas", included: true },
        { text: "Análise e relatórios personalizados", included: true },
        { text: "SLA garantido", included: true },
        { text: "API e webhooks personalizados", included: true },
      ],
      cta: "Assinar Agora",
      ctaLink: "/checkout",
      popular: false,
      gradient: "from-purple-600 to-blue-700",
    },
  ];

  return (
    <div className={`py-20 ${isDarkMode ? 'bg-gray-900' : 'bg-[linear-gradient(180deg,#f8fbff_0%,#eef4ff_45%,#f8fbff_100%)]'}`}>
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-16">
          <h1 className={`text-4xl md:text-5xl font-bold mb-4 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
            Planos e Preços
          </h1>
          <p className={`text-xl max-w-3xl mx-auto ${isDarkMode ? 'text-gray-400' : 'text-slate-600'}`}>
            Escolha o plano ideal para você ou sua jornada acadêmica.
          </p>
        </div>

        {/* Pricing Cards */}
        <div className="grid md:grid-cols-3 gap-8 mb-16">
          {plans.map((plan, index) => (
            <div
              key={index}
              className={`relative rounded-2xl ${
                plan.popular
                  ? "border-4 border-blue-500 shadow-2xl scale-105"
                  : isDarkMode
                  ? "border-2 border-gray-700 shadow-lg"
                  : "border-2 border-blue-100/80 shadow-[0_20px_60px_rgba(30,64,175,0.12)]"
              } ${isDarkMode ? 'bg-gray-800' : 'bg-white/90 backdrop-blur-sm'} p-8 transition-transform hover:scale-105`}
            >
              {plan.popular && (
                <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                  <span className="bg-gradient-to-r from-blue-600 to-purple-600 text-white px-4 py-1 rounded-full text-sm font-semibold">
                    Mais Popular
                  </span>
                </div>
              )}

              <div className="text-center mb-8">
                <h3 className={`text-2xl font-bold mb-2 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{plan.name}</h3>
                <p className={`text-sm mb-4 ${isDarkMode ? 'text-gray-400' : 'text-slate-600'}`}>{plan.description}</p>
                <div className="flex items-end justify-center gap-1">
                  <span className={`text-4xl font-bold ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{plan.price}</span>
                  {plan.period && <span className={`mb-1 ${isDarkMode ? 'text-gray-400' : 'text-slate-600'}`}>{plan.period}</span>}
                </div>
              </div>

              <ul className="space-y-3 mb-8">
                {plan.features.map((feature, fIndex) => (
                  <li key={fIndex} className="flex items-start gap-3">
                    {feature.included ? (
                      <div className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 ${isDarkMode ? 'bg-green-900' : 'bg-green-100'}`}>
                        <Check className={`w-3 h-3 ${isDarkMode ? 'text-green-400' : 'text-green-600'}`} />
                      </div>
                    ) : (
                      <div className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 ${isDarkMode ? 'bg-gray-700' : 'bg-slate-100'}`}>
                        <X className="w-3 h-3 text-gray-400" />
                      </div>
                    )}
                    <span
                      className={`text-sm ${
                        feature.included ? (isDarkMode ? 'text-gray-300' : 'text-slate-700') : 'text-gray-400'
                      }`}
                    >
                      {feature.text}
                    </span>
                  </li>
                ))}
              </ul>

              <Link
                to={`${plan.ctaLink}?plan=${encodeURIComponent(plan.name)}&price=${encodeURIComponent(plan.name === "Aura Basic" ? "0" : plan.price)}&isFree=${plan.name === "Aura Basic" ? "true" : "false"}`}
                className={`block w-full py-3 px-6 text-center font-medium rounded-lg transition-all ${
                  plan.popular
                    ? `text-white bg-gradient-to-r ${plan.gradient} hover:shadow-xl`
                    : isDarkMode
                    ? "text-white bg-gray-700 hover:bg-gray-600"
                    : "text-slate-700 bg-blue-50 hover:bg-blue-100"
                }`}
              >
                {plan.cta}
              </Link>
            </div>
          ))}
        </div>

        {/* Payment Journey Section */}
        <div className={`rounded-2xl p-8 md:p-12 mb-16 ${isDarkMode ? 'bg-gradient-to-r from-blue-700 to-purple-700' : 'bg-gradient-to-r from-blue-600 to-purple-600'} text-white`}>
          <h2 className="text-3xl font-bold mb-6 text-center">
            Jornada de Pagamento Simples e Intuitiva
          </h2>
          <p className={`text-center mb-8 max-w-3xl mx-auto ${isDarkMode ? 'text-blue-200' : 'text-blue-100'}`}>
            Processos de pagamento seguros e rápidos para você começar imediatamente
          </p>

          <div className="grid md:grid-cols-5 gap-4 items-center">
            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 text-center">
              <div className="text-2xl font-bold mb-2">1</div>
              <p className="text-sm">Acesse o Aura-Mind</p>
            </div>
            <div className="hidden md:block text-center text-2xl">→</div>
            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 text-center">
              <div className="text-2xl font-bold mb-2">2</div>
              <p className="text-sm">Escolha seu plano</p>
            </div>
            <div className="hidden md:block text-center text-2xl">→</div>
            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 text-center">
              <div className="text-2xl font-bold mb-2">3</div>
              <p className="text-sm">Realize o pagamento</p>
            </div>
            <div className="hidden md:block text-center text-2xl">→</div>
            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 text-center">
              <div className="text-2xl font-bold mb-2">4</div>
              <p className="text-sm">Confirmação instantânea</p>
            </div>
            <div className="hidden md:block text-center text-2xl">→</div>
            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 text-center">
              <div className="text-2xl font-bold mb-2">5</div>
              <p className="text-sm">Serviço ativado!</p>
            </div>
          </div>
        </div>

        {/* Payment Methods & Infrastructure */}
        <div className="grid md:grid-cols-3 gap-8 mb-16">
          <div className={`rounded-2xl p-8 border-2 ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-blue-100 shadow-sm'}`}>
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center mb-4">
              <CreditCard className="w-6 h-6 text-white" />
            </div>
            <h3 className={`text-xl font-bold mb-3 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
              Formas de Pagamento
            </h3>
            <ul className={`space-y-2 text-sm ${isDarkMode ? 'text-gray-300' : 'text-slate-600'}`}>
              <li>✓ Stripe (Internacional)</li>
              <li>✓ PayPal</li>
              <li>✓ Mercado Pago (Brasil)</li>
              <li>✓ PIX, Boleto e Cartões</li>
            </ul>
          </div>

          <div className={`rounded-2xl p-8 border-2 ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-blue-100 shadow-sm'}`}>
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-500 to-purple-600 flex items-center justify-center mb-4">
              <DollarSign className="w-6 h-6 text-white" />
            </div>
            <h3 className={`text-xl font-bold mb-3 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
              Transparência Total
            </h3>
            <ul className={`space-y-2 text-sm ${isDarkMode ? 'text-gray-300' : 'text-slate-600'}`}>
              <li>✓ Sem taxas ocultas</li>
              <li>✓ Cancelamento a qualquer momento</li>
              <li>✓ 14 dias de garantia</li>
              <li>✓ Preços claros e justos</li>
            </ul>
          </div>

          <div className={`rounded-2xl p-8 border-2 ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-blue-100 shadow-sm'}`}>
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center mb-4">
              <TrendingUp className="w-6 h-6 text-white" />
            </div>
            <h3 className={`text-xl font-bold mb-3 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
              Modelo Sustentável
            </h3>
            <ul className={`space-y-2 text-sm ${isDarkMode ? 'text-gray-300' : 'text-slate-600'}`}>
              <li>✓ Infraestrutura em nuvem (AWS)</li>
              <li>✓ Segurança e criptografia</li>
              <li>✓ Escalabilidade garantida</li>
              <li>✓ Investimento em inovação</li>
            </ul>
          </div>
        </div>

        {/* FAQ Section */}
        <div className={`rounded-2xl p-8 md:p-12 border-2 ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-blue-100 shadow-sm'}`}>
          <h2 className={`text-3xl font-bold mb-8 text-center ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
            Perguntas Frequentes sobre Pagamento
          </h2>
          <div className="grid md:grid-cols-2 gap-8">
            <div>
              <h3 className={`font-semibold mb-2 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                Posso cancelar a qualquer momento?
              </h3>
              <p className={`text-sm ${isDarkMode ? 'text-gray-300' : 'text-slate-600'}`}>
                Sim! Todos os planos podem ser cancelados a qualquer momento sem multas ou taxas adicionais. Você terá acesso até o final do período já pago.
              </p>
            </div>
            <div>
              <h3 className={`font-semibold mb-2 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                Quais formas de pagamento são aceitas?
              </h3>
              <p className={`text-sm ${isDarkMode ? 'text-gray-300' : 'text-slate-600'}`}>
                Aceitamos Stripe, PayPal e Mercado Pago. Você pode pagar com cartões de crédito (Visa, Mastercard, Amex), boleto bancário e PIX. Pagamentos internacionais também são aceitos.
              </p>
            </div>
            <div>
              <h3 className={`font-semibold mb-2 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                Existe período de teste?
              </h3>
              <p className={`text-sm ${isDarkMode ? 'text-gray-300' : 'text-slate-600'}`}>
                Sim! Todos os planos pagos têm 14 dias de garantia. Se não ficar satisfeito, devolvemos 100% do valor. Você também pode começar com o plano Básico gratuito.
              </p>
            </div>
            <div>
              <h3 className={`font-semibold mb-2 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                Posso mudar de plano depois?
              </h3>
              <p className={`text-sm ${isDarkMode ? 'text-gray-300' : 'text-slate-600'}`}>
                Com certeza! Você pode fazer upgrade ou downgrade do seu plano a qualquer momento. O valor é ajustado proporcionalmente ao período restante.
              </p>
            </div>
            <div>
              <h3 className={`font-semibold mb-2 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                Há desconto para pagamento anual?
              </h3>
              <p className={`text-sm ${isDarkMode ? 'text-gray-300' : 'text-slate-600'}`}>
                Sim! Pagando anualmente, você ganha 2 meses grátis (economize 16%). Entre em contato com nossa equipe para ativar esta opção especial.
              </p>
            </div>
            <div>
              <h3 className={`font-semibold mb-2 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                O pagamento é seguro?
              </h3>
              <p className={`text-sm ${isDarkMode ? 'text-gray-300' : 'text-slate-600'}`}>
                Totalmente seguro! Utilizamos plataformas certificadas (Stripe, PayPal, Mercado Pago) com criptografia de ponta a ponta. Seus dados nunca são armazenados diretamente por nós.
              </p>
            </div>
          </div>
        </div>

        {/* Extra CTA */}
        <div className="mt-12 text-center">
          <p className={`mb-4 ${isDarkMode ? 'text-gray-400' : 'text-slate-600'}`}>Ainda tem dúvidas sobre qual plano escolher?</p>
          <Link
            to="/contato"
            className={`inline-block px-8 py-3 font-medium rounded-lg transition-all ${
              isDarkMode
                ? 'text-blue-400 bg-blue-900/30 hover:bg-blue-900/50'
                : 'text-blue-700 bg-blue-100/70 hover:bg-blue-200/70'
            }`}
          >
            Fale com Nossa Equipe
          </Link>
        </div>
      </div>
    </div>
  );
}

