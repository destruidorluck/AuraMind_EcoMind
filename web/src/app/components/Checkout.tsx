import { useSearchParams, Link } from "react-router";
import { useEffect, useState } from "react";
import {
  CreditCard,
  Check,
  QrCode,
  Barcode,
  ChevronLeft,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { useDarkMode } from "../context/DarkModeContext";
import { useAuth } from "../context/AuthContext";
import logoAuraMind from "../../imports/logo-light.png";

type PaymentMethod = "credit-card" | "pix" | "boleto";
type PaymentPlatform = "mercadopago" | "stripe" | "paypal";

type DeliveryData = {
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  cep: string;
};

type CardData = {
  number: string;
  name: string;
  expiry: string;
  cvv: string;
};

type Feedback = {
  type: "success" | "error";
  title: string;
  message: string;
};

type CheckoutPayload = {
  customer: {
    name: string;
    email: string;
    phone: string;
    address: {
      street: string;
      city: string;
      state: string;
      cep: string;
    };
  };
  order: {
    plan: {
      name: string;
      monthlyPriceCents: number;
      billingCycle: "monthly" | "free";
      currency: "BRL";
    };
    hardwarePriceCents: number;
    shippingPriceCents: number;
    totalPriceCents: number;
  };
  payment: {
    method: PaymentMethod;
    platform: PaymentPlatform;
    cardLast4?: string;
  };
};

const HARDWARE_PRICE = 800.9;
const SHIPPING_PRICE = 0;

const digitsOnly = (value: string) => value.replace(/\D/g, "");
const normalizeSpaces = (value: string) => value.trim().replace(/\s+/g, " ");
const normalizeEmail = (value: string) => value.trim().toLowerCase();

const parseCurrencyParam = (value: string | null) => {
  if (!value) return 0;
  const cleaned = value.replace(/[^\d,.-]/g, "").replace(".", "").replace(",", ".");
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
};

const formatCurrency = (value: number) =>
  value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  });

const formatPhone = (value: string) => {
  const digits = digitsOnly(value).slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
};

const formatCep = (value: string) => {
  const digits = digitsOnly(value).slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
};

const formatCardNumber = (value: string) =>
  digitsOnly(value)
    .slice(0, 16)
    .replace(/(.{4})/g, "$1 ")
    .trim();

const formatExpiry = (value: string) => {
  const digits = digitsOnly(value).slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
};

const isValidEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

const isValidCardNumber = (value: string) => {
  const digits = digitsOnly(value);
  if (digits.length !== 16) return false;

  let sum = 0;
  let shouldDouble = false;

  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits[i]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }

  return sum % 10 === 0;
};

const isValidExpiry = (value: string) => {
  const match = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(value);
  if (!match) return false;

  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  const lastValidDate = new Date(year, month, 0, 23, 59, 59, 999);
  return lastValidDate >= new Date();
};

export function Checkout() {
  const [searchParams] = useSearchParams();
  const { isDarkMode } = useDarkMode();
  const { user, isAuthenticated } = useAuth();

  const planName = searchParams.get("plan") || "Aura Plus";
  const parsedPlanPrice = parseCurrencyParam(searchParams.get("price"));
  const isFreePlan = searchParams.get("isFree") === "true" || parsedPlanPrice === 0;
  const planPrice = isFreePlan ? 0 : parsedPlanPrice;
  const totalPrice = HARDWARE_PRICE + planPrice + SHIPPING_PRICE;

  const [step, setStep] = useState(1);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("credit-card");
  const [paymentPlatform, setPaymentPlatform] = useState<PaymentPlatform>("mercadopago");

  const [deliveryData, setDeliveryData] = useState<DeliveryData>({
    name: "",
    email: "",
    phone: "",
    address: "",
    city: "",
    state: "",
    cep: "",
  });

  const [cardData, setCardData] = useState<CardData>({
    number: "",
    name: "",
    expiry: "",
    cvv: "",
  });

  const [deliveryErrors, setDeliveryErrors] = useState<Partial<Record<keyof DeliveryData, string>>>({});
  const [cardErrors, setCardErrors] = useState<Partial<Record<keyof CardData, string>>>({});
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [checkoutPayload, setCheckoutPayload] = useState<CheckoutPayload | null>(null);

  useEffect(() => {
    if (!isAuthenticated || !user) {
      return;
    }

    const userEmail = user.email.includes("@") ? user.email : "";

    setDeliveryData((previous) => ({
      name: previous.name || user.name || "",
      email: previous.email || userEmail,
      phone: previous.phone || user.phone || "",
      address: previous.address || user.address || "",
      city: previous.city || user.city || "",
      state: previous.state || user.state || "",
      cep: previous.cep || user.cep || "",
    }));
  }, [isAuthenticated, user]);

  const inputClass = (hasError: boolean) =>
    `w-full px-4 py-3 rounded-xl border-2 focus:outline-none transition-colors ${
      hasError
        ? "border-rose-500"
        : isDarkMode
        ? "bg-gray-700 border-gray-600 text-white focus:border-blue-500"
        : "bg-white border-blue-100 text-slate-900 focus:border-blue-500 focus:shadow-[0_0_0_4px_rgba(59,130,246,0.15)]"
    }`;

  const showError = (message: string) => {
    setFeedback({ type: "error", title: "Revise as informacoes", message });
  };

  const showSuccess = (message: string) => {
    setFeedback({ type: "success", title: "Compra finalizada", message });
  };

  const handleDeliveryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target as { name: keyof DeliveryData; value: string };
    let formattedValue = value;

    if (name === "phone") formattedValue = formatPhone(value);
    if (name === "cep") formattedValue = formatCep(value);
    if (name === "state") formattedValue = value.replace(/[^a-zA-Z]/g, "").toUpperCase().slice(0, 2);

    setDeliveryData((prev) => ({ ...prev, [name]: formattedValue }));
    setDeliveryErrors((prev) => ({ ...prev, [name]: undefined }));
    setFeedback(null);
  };

  const handleCardChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target as { name: keyof CardData; value: string };
    let formattedValue = value;

    if (name === "number") formattedValue = formatCardNumber(value);
    if (name === "expiry") formattedValue = formatExpiry(value);
    if (name === "cvv") formattedValue = digitsOnly(value).slice(0, 4);

    setCardData((prev) => ({ ...prev, [name]: formattedValue }));
    setCardErrors((prev) => ({ ...prev, [name]: undefined }));
    setFeedback(null);
  };

  const validateDeliveryStep = () => {
    const errors: Partial<Record<keyof DeliveryData, string>> = {};

    if (normalizeSpaces(deliveryData.name).length < 3) errors.name = "Informe o nome completo.";
    if (!isValidEmail(normalizeEmail(deliveryData.email))) errors.email = "Email invalido.";
    if (digitsOnly(deliveryData.phone).length < 10) errors.phone = "Telefone invalido.";
    if (normalizeSpaces(deliveryData.address).length < 5) errors.address = "Endereco muito curto.";
    if (normalizeSpaces(deliveryData.city).length < 2) errors.city = "Cidade invalida.";
    if (deliveryData.state.trim().length !== 2) errors.state = "Use a sigla do estado.";
    if (digitsOnly(deliveryData.cep).length !== 8) errors.cep = "CEP invalido.";

    setDeliveryErrors(errors);

    if (Object.keys(errors).length > 0) {
      showError("Confira os dados de entrega antes de continuar.");
      return false;
    }

    return true;
  };

  const validatePaymentStep = () => {
    if (paymentMethod !== "credit-card") {
      setCardErrors({});
      return true;
    }

    const errors: Partial<Record<keyof CardData, string>> = {};

    if (!isValidCardNumber(cardData.number)) errors.number = "Numero de cartao invalido.";
    if (normalizeSpaces(cardData.name).length < 3) errors.name = "Nome no cartao invalido.";
    if (!isValidExpiry(cardData.expiry)) errors.expiry = "Validade invalida ou expirada.";
    if (digitsOnly(cardData.cvv).length < 3) errors.cvv = "CVV invalido.";

    setCardErrors(errors);

    if (Object.keys(errors).length > 0) {
      showError("Confira os dados do cartao para continuar.");
      return false;
    }

    return true;
  };

  const handleNextStep = () => {
    if (step === 1 && !validateDeliveryStep()) return;
    if (step === 2 && !validatePaymentStep()) return;
    setFeedback(null);
    if (step < 3) setStep(step + 1);
  };

  const handlePreviousStep = () => {
    if (step > 1) setStep(step - 1);
    setFeedback(null);
  };

  const buildPayload = (): CheckoutPayload => ({
    customer: {
      name: normalizeSpaces(deliveryData.name),
      email: normalizeEmail(deliveryData.email),
      phone: digitsOnly(deliveryData.phone),
      address: {
        street: normalizeSpaces(deliveryData.address),
        city: normalizeSpaces(deliveryData.city),
        state: deliveryData.state.trim().toUpperCase(),
        cep: digitsOnly(deliveryData.cep),
      },
    },
    order: {
      plan: {
        name: planName,
        monthlyPriceCents: Math.round(planPrice * 100),
        billingCycle: isFreePlan ? "free" : "monthly",
        currency: "BRL",
      },
      hardwarePriceCents: Math.round(HARDWARE_PRICE * 100),
      shippingPriceCents: Math.round(SHIPPING_PRICE * 100),
      totalPriceCents: Math.round(totalPrice * 100),
    },
    payment: {
      method: paymentMethod,
      platform: paymentPlatform,
      cardLast4: paymentMethod === "credit-card" ? digitsOnly(cardData.number).slice(-4) : undefined,
    },
  });

  const handleFinish = () => {
    if (!validateDeliveryStep()) {
      setStep(1);
      return;
    }
    if (!validatePaymentStep()) {
      setStep(2);
      return;
    }

    setCheckoutPayload(buildPayload());
    showSuccess("Pagamento validado. Dados prontos para integracao com banco de dados.");
  };

  return (
    <div className={`min-h-screen py-20 px-6 ${isDarkMode ? "bg-gray-900" : "bg-[radial-gradient(circle_at_10%_18%,rgba(59,130,246,0.16),transparent_34%),radial-gradient(circle_at_88%_8%,rgba(168,85,247,0.13),transparent_30%),linear-gradient(180deg,#f8fbff_0%,#eef4ff_46%,#f8fbff_100%)]"}`}>
      <div className="mx-auto max-w-6xl">
        <div className="mb-8">
          <Link
            to="/planos"
            className={`inline-flex items-center gap-2 text-sm hover:underline mb-4 ${isDarkMode ? "text-gray-400" : "text-slate-600"}`}
          >
            <ChevronLeft className="w-4 h-4" />
            Voltar para planos
          </Link>
        </div>

        {feedback && (
          <div
            className={`mb-6 rounded-xl border px-4 py-3 flex items-start gap-3 ${
              feedback.type === "success"
                ? isDarkMode
                  ? "border-emerald-500/40 bg-emerald-950/30 text-emerald-100"
                  : "border-emerald-200 bg-emerald-50 text-emerald-800"
                : isDarkMode
                ? "border-rose-500/40 bg-rose-950/30 text-rose-100"
                : "border-rose-200 bg-rose-50 text-rose-800"
            }`}
            role="status"
            aria-live="polite"
          >
            {feedback.type === "success" ? (
              <CheckCircle2 className="w-5 h-5 mt-0.5 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
            )}
            <div>
              <p className="font-semibold">{feedback.title}</p>
              <p className="text-sm">{feedback.message}</p>
            </div>
          </div>
        )}

        <div className="mb-12">
          <div className="flex items-center justify-center gap-4">
            {[1, 2, 3].map((num) => (
              <div key={num} className="flex items-center gap-4">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold ${
                    step >= num
                      ? "bg-gradient-to-r from-purple-600 to-blue-600 text-white"
                      : isDarkMode
                      ? "bg-gray-700 text-gray-400"
                      : "bg-blue-100 text-blue-700"
                  }`}
                >
                  {step > num ? <Check className="w-5 h-5" /> : num}
                </div>
                {num < 3 && (
                  <div
                    className={`w-16 h-1 rounded ${
                      step > num
                        ? "bg-gradient-to-r from-purple-600 to-blue-600"
                        : isDarkMode
                        ? "bg-gray-700"
                        : "bg-blue-100"
                    }`}
                  />
                )}
              </div>
            ))}
          </div>
          <div className="flex justify-center gap-24 mt-3">
            <span className={`text-xs ${isDarkMode ? "text-gray-400" : "text-slate-600"}`}>Dados</span>
            <span className={`text-xs ${isDarkMode ? "text-gray-400" : "text-slate-600"}`}>Pagamento</span>
            <span className={`text-xs ${isDarkMode ? "text-gray-400" : "text-slate-600"}`}>Confirmacao</span>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            <div className={`rounded-2xl p-8 border ${isDarkMode ? "bg-gray-800 border-gray-700" : "bg-white/90 border-blue-100 shadow-[0_22px_56px_rgba(37,99,235,0.15)] backdrop-blur-sm"} shadow-lg`}>
              {step === 1 && (
                <div>
                  <h2 className={`text-2xl font-bold mb-6 ${isDarkMode ? "text-white" : "text-gray-900"}`}>
                    Dados de entrega
                  </h2>
                  <div className="space-y-4">
                    <div>
                      <label className={`block text-sm font-medium mb-2 ${isDarkMode ? "text-gray-300" : "text-gray-700"}`}>Nome completo</label>
                      <input type="text" name="name" value={deliveryData.name} onChange={handleDeliveryChange} className={inputClass(!!deliveryErrors.name)} />
                      {deliveryErrors.name && <p className="mt-1 text-xs text-rose-500">{deliveryErrors.name}</p>}
                    </div>

                    <div className="grid md:grid-cols-2 gap-4">
                      <div>
                        <label className={`block text-sm font-medium mb-2 ${isDarkMode ? "text-gray-300" : "text-gray-700"}`}>Email</label>
                        <input type="email" name="email" value={deliveryData.email} onChange={handleDeliveryChange} className={inputClass(!!deliveryErrors.email)} />
                        {deliveryErrors.email && <p className="mt-1 text-xs text-rose-500">{deliveryErrors.email}</p>}
                      </div>
                      <div>
                        <label className={`block text-sm font-medium mb-2 ${isDarkMode ? "text-gray-300" : "text-gray-700"}`}>Telefone</label>
                        <input type="tel" name="phone" value={deliveryData.phone} onChange={handleDeliveryChange} placeholder="(11) 99999-9999" inputMode="tel" className={inputClass(!!deliveryErrors.phone)} />
                        {deliveryErrors.phone && <p className="mt-1 text-xs text-rose-500">{deliveryErrors.phone}</p>}
                      </div>
                    </div>

                    <div>
                      <label className={`block text-sm font-medium mb-2 ${isDarkMode ? "text-gray-300" : "text-gray-700"}`}>Endereco</label>
                      <input type="text" name="address" value={deliveryData.address} onChange={handleDeliveryChange} className={inputClass(!!deliveryErrors.address)} />
                      {deliveryErrors.address && <p className="mt-1 text-xs text-rose-500">{deliveryErrors.address}</p>}
                    </div>

                    <div className="grid md:grid-cols-3 gap-4">
                      <div>
                        <label className={`block text-sm font-medium mb-2 ${isDarkMode ? "text-gray-300" : "text-gray-700"}`}>Cidade</label>
                        <input type="text" name="city" value={deliveryData.city} onChange={handleDeliveryChange} className={inputClass(!!deliveryErrors.city)} />
                        {deliveryErrors.city && <p className="mt-1 text-xs text-rose-500">{deliveryErrors.city}</p>}
                      </div>
                      <div>
                        <label className={`block text-sm font-medium mb-2 ${isDarkMode ? "text-gray-300" : "text-gray-700"}`}>Estado</label>
                        <input type="text" name="state" value={deliveryData.state} onChange={handleDeliveryChange} placeholder="SP" className={inputClass(!!deliveryErrors.state)} />
                        {deliveryErrors.state && <p className="mt-1 text-xs text-rose-500">{deliveryErrors.state}</p>}
                      </div>
                      <div>
                        <label className={`block text-sm font-medium mb-2 ${isDarkMode ? "text-gray-300" : "text-gray-700"}`}>CEP</label>
                        <input type="text" name="cep" value={deliveryData.cep} onChange={handleDeliveryChange} placeholder="12345-678" inputMode="numeric" className={inputClass(!!deliveryErrors.cep)} />
                        {deliveryErrors.cep && <p className="mt-1 text-xs text-rose-500">{deliveryErrors.cep}</p>}
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-4 mt-8">
                    <Link to="/planos" className={`flex-1 py-3 px-6 font-medium rounded-xl transition-all text-center ${isDarkMode ? "bg-gray-700 text-white hover:bg-gray-600" : "bg-blue-50 text-slate-700 hover:bg-blue-100"}`}>
                      Voltar
                    </Link>
                    <button onClick={handleNextStep} className="flex-1 py-3 px-6 font-medium text-white bg-gradient-to-r from-purple-600 to-blue-600 rounded-xl hover:from-purple-700 hover:to-blue-700 transition-all">
                      Continuar
                    </button>
                  </div>
                </div>
              )}
              {step === 2 && (
                <div>
                  <h2 className={`text-2xl font-bold mb-6 ${isDarkMode ? "text-white" : "text-gray-900"}`}>Pagamento</h2>

                  <div className="mb-6">
                    <label className={`block text-sm font-medium mb-3 ${isDarkMode ? "text-gray-300" : "text-gray-700"}`}>Plataforma de pagamento</label>
                    <div className="grid grid-cols-3 gap-3">
                      {(["mercadopago", "stripe", "paypal"] as PaymentPlatform[]).map((platform) => (
                        <button
                          key={platform}
                          onClick={() => setPaymentPlatform(platform)}
                          className={`py-3 px-4 rounded-xl border-2 font-medium transition-all capitalize ${
                            paymentPlatform === platform
                              ? "border-blue-500 bg-blue-50 text-blue-700"
                              : isDarkMode
                              ? "border-gray-600 bg-gray-700 text-gray-300 hover:bg-gray-600"
                              : "border-blue-100 bg-white text-slate-700 hover:bg-blue-50"
                          }`}
                        >
                          {platform === "mercadopago" ? "Mercado Pago" : platform}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mb-6">
                    <div className={`flex gap-2 border-b-2 ${isDarkMode ? "border-gray-700" : "border-gray-200"}`}>
                      {([
                        { id: "credit-card", label: "Cartao", icon: CreditCard },
                        { id: "pix", label: "PIX", icon: QrCode },
                        { id: "boleto", label: "Boleto", icon: Barcode },
                      ] as const).map((method) => (
                        <button
                          key={method.id}
                          onClick={() => setPaymentMethod(method.id)}
                          className={`flex items-center gap-2 px-4 py-3 font-medium transition-colors ${
                            paymentMethod === method.id
                              ? "text-blue-600 border-b-2 border-blue-600 -mb-0.5"
                              : isDarkMode
                              ? "text-gray-400 hover:text-gray-300"
                              : "text-slate-600 hover:text-blue-700"
                          }`}
                        >
                          <method.icon className="w-5 h-5" />
                          {method.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {paymentMethod === "credit-card" && (
                    <div className="space-y-4">
                      <div>
                        <label className={`block text-sm font-medium mb-2 ${isDarkMode ? "text-gray-300" : "text-gray-700"}`}>Numero do cartao</label>
                        <input type="text" name="number" value={cardData.number} onChange={handleCardChange} placeholder="1234 5678 9012 3456" inputMode="numeric" className={inputClass(!!cardErrors.number)} />
                        {cardErrors.number && <p className="mt-1 text-xs text-rose-500">{cardErrors.number}</p>}
                      </div>

                      <div>
                        <label className={`block text-sm font-medium mb-2 ${isDarkMode ? "text-gray-300" : "text-gray-700"}`}>Nome no cartao</label>
                        <input type="text" name="name" value={cardData.name} onChange={handleCardChange} placeholder="Nome como esta no cartao" className={inputClass(!!cardErrors.name)} />
                        {cardErrors.name && <p className="mt-1 text-xs text-rose-500">{cardErrors.name}</p>}
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className={`block text-sm font-medium mb-2 ${isDarkMode ? "text-gray-300" : "text-gray-700"}`}>Validade</label>
                          <input type="text" name="expiry" value={cardData.expiry} onChange={handleCardChange} placeholder="MM/AA" inputMode="numeric" className={inputClass(!!cardErrors.expiry)} />
                          {cardErrors.expiry && <p className="mt-1 text-xs text-rose-500">{cardErrors.expiry}</p>}
                        </div>
                        <div>
                          <label className={`block text-sm font-medium mb-2 ${isDarkMode ? "text-gray-300" : "text-gray-700"}`}>CVV</label>
                          <input type="text" name="cvv" value={cardData.cvv} onChange={handleCardChange} placeholder="123" inputMode="numeric" className={inputClass(!!cardErrors.cvv)} />
                          {cardErrors.cvv && <p className="mt-1 text-xs text-rose-500">{cardErrors.cvv}</p>}
                        </div>
                      </div>

                      <div className={`flex items-center gap-2 text-sm ${isDarkMode ? "text-gray-400" : "text-slate-600"}`}>
                        <Check className="w-4 h-4 text-green-500" />
                        <span>Pagamento seguro e criptografado</span>
                      </div>
                    </div>
                  )}

                  {paymentMethod === "pix" && (
                    <div className={`text-center py-8 rounded-xl ${isDarkMode ? "bg-gray-700" : "bg-blue-50/80 border border-blue-100"}`}>
                      <div className="w-48 h-48 mx-auto mb-4 bg-white rounded-xl flex items-center justify-center">
                        <QrCode className="w-32 h-32 text-gray-800" />
                      </div>
                      <p className={`text-sm ${isDarkMode ? "text-gray-300" : "text-slate-600"}`}>Escaneie o QR Code com seu app de pagamento</p>
                      <p className={`text-xs mt-2 ${isDarkMode ? "text-gray-500" : "text-gray-500"}`}>Confirmacao instantanea</p>
                    </div>
                  )}

                  {paymentMethod === "boleto" && (
                    <div className={`text-center py-8 rounded-xl ${isDarkMode ? "bg-gray-700" : "bg-blue-50/80 border border-blue-100"}`}>
                      <Barcode className={`w-32 h-32 mx-auto mb-4 ${isDarkMode ? "text-gray-400" : "text-slate-600"}`} />
                      <p className={`text-sm mb-4 ${isDarkMode ? "text-gray-300" : "text-slate-600"}`}>O boleto sera enviado para o email informado</p>
                      <p className={`text-xs ${isDarkMode ? "text-gray-500" : "text-gray-500"}`}>Prazo de pagamento: 3 dias uteis</p>
                    </div>
                  )}

                  <div className="flex gap-4 mt-8">
                    <button onClick={handlePreviousStep} className={`flex-1 py-3 px-6 font-medium rounded-xl transition-all ${isDarkMode ? "bg-gray-700 text-white hover:bg-gray-600" : "bg-blue-50 text-slate-700 hover:bg-blue-100"}`}>
                      Voltar
                    </button>
                    <button onClick={handleNextStep} className="flex-1 py-3 px-6 font-medium text-white bg-gradient-to-r from-purple-600 to-blue-600 rounded-xl hover:from-purple-700 hover:to-blue-700 transition-all">
                      Continuar
                    </button>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="text-center py-8">
                  <div className="w-20 h-20 mx-auto mb-6 bg-gradient-to-r from-green-500 to-green-600 rounded-full flex items-center justify-center">
                    <Check className="w-10 h-10 text-white" />
                  </div>
                  <h2 className={`text-2xl font-bold mb-4 ${isDarkMode ? "text-white" : "text-gray-900"}`}>Tudo pronto!</h2>
                  <p className={`mb-8 ${isDarkMode ? "text-gray-400" : "text-slate-600"}`}>Revise as informacoes antes de finalizar</p>

                  <div className={`text-left rounded-xl p-6 mb-8 ${isDarkMode ? "bg-gray-700" : "bg-blue-50/70 border border-blue-100"}`}>
                    <h3 className={`font-semibold mb-3 ${isDarkMode ? "text-white" : "text-gray-900"}`}>Resumo da compra</h3>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between"><span className={isDarkMode ? "text-gray-400" : "text-slate-600"}>Plano:</span><span className={isDarkMode ? "text-white" : "text-slate-900"}>{planName} {isFreePlan ? "(gratuito)" : ""}</span></div>
                      <div className="flex justify-between"><span className={isDarkMode ? "text-gray-400" : "text-slate-600"}>Pagamento:</span><span className={isDarkMode ? "text-white" : "text-slate-900"}>{paymentMethod === "credit-card" ? "Cartao de Credito" : paymentMethod === "pix" ? "PIX" : "Boleto"}</span></div>
                      <div className="flex justify-between"><span className={isDarkMode ? "text-gray-400" : "text-slate-600"}>Plataforma:</span><span className={`capitalize ${isDarkMode ? "text-white" : "text-slate-900"}`}>{paymentPlatform === "mercadopago" ? "Mercado Pago" : paymentPlatform}</span></div>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <button onClick={handlePreviousStep} className={`flex-1 py-3 px-6 font-medium rounded-xl transition-all ${isDarkMode ? "bg-gray-700 text-white hover:bg-gray-600" : "bg-blue-50 text-slate-700 hover:bg-blue-100"}`}>
                      Voltar
                    </button>
                    <button onClick={handleFinish} className="flex-1 py-3 px-6 font-medium text-white bg-gradient-to-r from-purple-600 to-blue-600 rounded-xl hover:from-purple-700 hover:to-blue-700 transition-all">
                      Finalizar compra
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-1">
            <div className={`rounded-2xl p-6 border ${isDarkMode ? "bg-gray-800 border-gray-700" : "bg-white/90 border-blue-100 shadow-[0_20px_52px_rgba(37,99,235,0.14)] backdrop-blur-sm"} shadow-lg sticky top-24`}>
              <h3 className={`text-xl font-bold mb-6 ${isDarkMode ? "text-white" : "text-gray-900"}`}>Resumo do pedido</h3>

              <div className="mb-6 text-center">
                {/* Aqui está a correção do tamanho da logo do Aura Mind */}
                <img src={logoAuraMind} alt="Aura Mind" className="w-full max-w-[10rem] md:max-w-[12rem] h-auto object-contain mx-auto mb-4" />
                <p className={`text-sm ${isDarkMode ? "text-gray-400" : "text-slate-600"}`}>A LUZ DO SEU PENSAMENTO</p>
              </div>

              <div className="space-y-4 mb-6">
                <div className="flex justify-between">
                  <span className={isDarkMode ? "text-gray-400" : "text-slate-600"}>Plano {planName}</span>
                  <span className={`font-semibold ${isDarkMode ? "text-white" : "text-gray-900"}`}>{isFreePlan ? "Gratis" : formatCurrency(planPrice)}</span>
                </div>
                <div className="flex justify-between">
                  <span className={isDarkMode ? "text-gray-400" : "text-slate-600"}>Hardware Aura Mind</span>
                  <span className={`font-semibold ${isDarkMode ? "text-white" : "text-gray-900"}`}>{formatCurrency(HARDWARE_PRICE)}</span>
                </div>
                <div className="flex justify-between text-green-600">
                  <span>Frete</span>
                  <span className="font-semibold">{SHIPPING_PRICE === 0 ? "Gratis" : formatCurrency(SHIPPING_PRICE)}</span>
                </div>
                <div className={`border-t pt-4 ${isDarkMode ? "border-gray-700" : "border-blue-100"}`}>
                  <div className="flex justify-between text-lg font-bold">
                    <span className={isDarkMode ? "text-white" : "text-gray-900"}>Total</span>
                    <span className="text-blue-600">{formatCurrency(totalPrice)}</span>
                  </div>
                  <p className={`text-xs mt-2 ${isDarkMode ? "text-gray-500" : "text-gray-500"}`}>{isFreePlan ? "Plano sem mensalidade." : `+ ${formatCurrency(planPrice)} apos o primeiro mes`}</p>
                </div>
              </div>

              <div className={`text-xs p-3 rounded-xl ${isDarkMode ? "bg-gray-700 text-gray-400" : "bg-blue-100/80 text-blue-800 border border-blue-200/70"}`}>
                Entrega em ate 7 dias uteis
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
