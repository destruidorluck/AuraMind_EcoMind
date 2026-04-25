import { Link, Navigate, useNavigate } from "@/next/react-router";
import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Github,
  KeyRound,
  LoaderCircle,
  Lock,
  Mail,
  Phone,
} from "lucide-react";
import SvgIcon from "@mui/material/SvgIcon";
import AppleIcon from "@mui/icons-material/Apple";
import { useDarkMode } from "../context/DarkModeContext";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { getRecaptchaSiteKey, hasRecaptchaSiteKey, loadRecaptchaClient } from "../services/recaptcha";

type Feedback = {
  type: "success" | "error";
  message: string;
};

type AuthMethod = "email" | "phone";
type OAuthProvider = "google" | "microsoft" | "apple" | "github";

function GoogleColorIcon(props: React.ComponentProps<typeof SvgIcon>) {
  return (
    <SvgIcon viewBox="0 0 24 24" {...props}>
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </SvgIcon>
  );
}

function MicrosoftColorIcon(props: React.ComponentProps<typeof SvgIcon>) {
  return (
    <SvgIcon viewBox="0 0 24 24" {...props}>
      <path fill="#F35022" d="M1 1h10.5v10.5H1z" />
      <path fill="#7FBA00" d="M12.5 1H23v10.5H12.5z" />
      <path fill="#00A4EF" d="M1 12.5h10.5V23H1z" />
      <path fill="#FFB900" d="M12.5 12.5H23V23H12.5z" />
    </SvgIcon>
  );
}

const providerLabelMap: Record<OAuthProvider, string> = {
  google: "Google",
  microsoft: "Microsoft",
  apple: "Apple",
  github: "GitHub",
};

const socialProviders: OAuthProvider[] = ["google", "microsoft", "apple", "github"];

const isValidEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const hasPhoneDigits = (value: string) => value.replace(/\D/g, "").length >= 10;
const isValidOtp = (value: string) => /^\d{6}$/.test(value.trim());
const t = <T,>(locale: string, pt: T, en: T, es: T): T => {
  const normalized = String(locale || "").toLowerCase();
  if (normalized.startsWith("en")) return en;
  if (normalized.startsWith("es")) return es;
  return pt;
};

export function Login() {
  const navigate = useNavigate();
  const { isDarkMode } = useDarkMode();
  const { locale } = useLanguage();
  const {
    isAuthenticated,
    isLoadingAuth,
    loginWithEmail,
    loginWithProvider,
    requestPasswordRecovery,
    requestPhoneOtp,
    verifyPhoneOtp,
  } = useAuth();
  const tr = <T,>(pt: T, en: T, es: T) => t(locale, pt, en, es);

  const [authMethod, setAuthMethod] = useState<AuthMethod>("email");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRecoveringPassword, setIsRecoveringPassword] = useState(false);
  const [phoneCodeSentTo, setPhoneCodeSentTo] = useState("");
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaError, setCaptchaError] = useState("");
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    phone: "",
    otp: "",
  });
  const [errors, setErrors] = useState<{
    email?: string;
    password?: string;
    phone?: string;
    otp?: string;
    terms?: string;
  }>({});
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);
  const recaptchaWidgetIdRef = useRef<number | null>(null);

  const resetFlowFeedback = () => {
    setErrors({});
    setFeedback(null);
  };

  const resetCaptchaWidget = () => {
    if (recaptchaWidgetIdRef.current !== null && window.grecaptcha) {
      window.grecaptcha.reset(recaptchaWidgetIdRef.current);
    }
    setCaptchaToken("");
  };

  useEffect(() => {
    if (!hasRecaptchaSiteKey || authMethod !== "email") {
      return;
    }

    let isCancelled = false;

    const setupRecaptcha = async () => {
      try {
        const grecaptcha = await loadRecaptchaClient();

        if (isCancelled || !recaptchaContainerRef.current) {
          return;
        }

        if (recaptchaWidgetIdRef.current !== null) {
          return;
        }

        recaptchaWidgetIdRef.current = grecaptcha.render(recaptchaContainerRef.current, {
          sitekey: getRecaptchaSiteKey(),
          theme: isDarkMode ? "dark" : "light",
          callback: (token) => {
            setCaptchaToken(token);
            setCaptchaError("");
          },
          "expired-callback": () => {
            setCaptchaToken("");
            setCaptchaError(
              tr(
                "A verificacao expirou. Marque o reCAPTCHA novamente.",
                "Verification expired. Please check reCAPTCHA again.",
                "La verificacion expiro. Marca reCAPTCHA de nuevo.",
              ),
            );
          },
          "error-callback": () => {
            setCaptchaToken("");
            setCaptchaError(
              tr(
                "Falha ao carregar o reCAPTCHA. Atualize a pagina e tente novamente.",
                "Failed to load reCAPTCHA. Refresh the page and try again.",
                "Error al cargar reCAPTCHA. Actualiza la pagina e intenta de nuevo.",
              ),
            );
          },
        });
      } catch {
        if (isCancelled) {
          return;
        }

        setCaptchaError(
          tr(
            "Nao foi possivel carregar o reCAPTCHA agora.",
            "Could not load reCAPTCHA right now.",
            "No se pudo cargar reCAPTCHA ahora.",
          ),
        );
      }
    };

    void setupRecaptcha();

    return () => {
      isCancelled = true;
    };
  }, [authMethod, isDarkMode, locale]);

  const handleMethodChange = (nextMethod: AuthMethod) => {
    setAuthMethod(nextMethod);
    setPhoneCodeSentTo("");
    setFormData((previous) => ({ ...previous, otp: "" }));
    setCaptchaError("");
    resetCaptchaWidget();
    if (recaptchaContainerRef.current) {
      recaptchaContainerRef.current.innerHTML = "";
    }
    recaptchaWidgetIdRef.current = null;
    resetFlowFeedback();
  };

  const validateEmailForm = () => {
    const nextErrors: typeof errors = {};

    if (!isValidEmail(formData.email.trim().toLowerCase())) {
      nextErrors.email = tr("Informe um email valido.", "Enter a valid email.", "Ingresa un email valido.");
    }

    if (formData.password.trim().length < 6) {
      nextErrors.password = tr(
        "A senha precisa ter ao menos 6 caracteres.",
        "Password must have at least 6 characters.",
        "La contrasena debe tener al menos 6 caracteres.",
      );
    }

    if (!termsAccepted) {
      nextErrors.terms = tr(
        "Voce deve concordar com os Termos e Politicas.",
        "You must agree to the Terms and Policies.",
        "Debes aceptar los Terminos y Politicas.",
      );
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const validatePhoneRequest = () => {
    const nextErrors: typeof errors = {};

    if (!hasPhoneDigits(formData.phone)) {
      nextErrors.phone = tr(
        "Informe um telefone valido com DDD.",
        "Enter a valid phone number with area code.",
        "Ingresa un telefono valido con codigo de area.",
      );
    }

    if (!termsAccepted) {
      nextErrors.terms = tr(
        "Voce deve concordar com os Termos e Politicas.",
        "You must agree to the Terms and Policies.",
        "Debes aceptar los Terminos y Politicas.",
      );
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const validateOtpForm = () => {
    const nextErrors: typeof errors = {};

    if (!hasPhoneDigits(formData.phone)) {
      nextErrors.phone = tr(
        "Informe um telefone valido com DDD.",
        "Enter a valid phone number with area code.",
        "Ingresa un telefono valido con codigo de area.",
      );
    }

    if (!isValidOtp(formData.otp)) {
      nextErrors.otp = tr(
        "Digite o codigo SMS com 6 numeros.",
        "Enter the 6-digit SMS code.",
        "Ingresa el codigo SMS de 6 digitos.",
      );
    }

    if (!termsAccepted) {
      nextErrors.terms = tr(
        "Voce deve concordar com os Termos e Politicas.",
        "You must agree to the Terms and Policies.",
        "Debes aceptar los Terminos y Politicas.",
      );
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (authMethod === "email") {
      if (!validateEmailForm()) {
        setFeedback({
          type: "error",
          message: tr(
            "Revise os campos e aceite os termos para continuar.",
            "Review the fields and accept the terms to continue.",
            "Revisa los campos y acepta los terminos para continuar.",
          ),
        });
        return;
      }

      if (hasRecaptchaSiteKey && !captchaToken) {
        const message = tr(
          "Confirme que voce nao e um robo antes de entrar.",
          "Confirm you are not a robot before signing in.",
          "Confirma que no eres un robot antes de entrar.",
        );
        setCaptchaError(message);
        setFeedback({ type: "error", message });
        return;
      }

      setIsSubmitting(true);

      try {
        const user = await loginWithEmail(
          formData.email.trim().toLowerCase(),
          formData.password,
          captchaToken || undefined,
        );
        setFeedback({
          type: "success",
          message: tr(
            `Bem-vindo, ${user.name}. Redirecionando para sua conta...`,
            `Welcome, ${user.name}. Redirecting to your account...`,
            `Bienvenido, ${user.name}. Redirigiendo a tu cuenta...`,
          ),
        });
        window.setTimeout(() => navigate("/conta"), 700);
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : tr("Erro ao fazer login. Tente novamente.", "Login failed. Try again.", "Error al iniciar sesion. Intenta de nuevo.");
        setFeedback({ type: "error", message });
      } finally {
        setIsSubmitting(false);
        resetCaptchaWidget();
      }

      return;
    }

    if (!phoneCodeSentTo) {
      if (!validatePhoneRequest()) {
        setFeedback({
          type: "error",
          message: tr(
            "Revise o telefone e aceite os termos para continuar.",
            "Review the phone number and accept the terms to continue.",
            "Revisa el telefono y acepta los terminos para continuar.",
          ),
        });
        return;
      }

      setIsSubmitting(true);

      try {
        const normalizedPhone = await requestPhoneOtp(formData.phone);
        setPhoneCodeSentTo(normalizedPhone);
        setFormData((previous) => ({ ...previous, otp: "" }));
        setFeedback({
          type: "success",
          message: tr(
            `Codigo enviado por SMS para ${normalizedPhone}. Digite os 6 numeros para entrar.`,
            `SMS code sent to ${normalizedPhone}. Enter all 6 digits to continue.`,
            `Codigo SMS enviado a ${normalizedPhone}. Ingresa los 6 digitos para continuar.`,
          ),
        });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : tr(
              "Nao foi possivel enviar o codigo SMS.",
              "Could not send the SMS code.",
              "No fue posible enviar el codigo SMS.",
            );
        setFeedback({ type: "error", message });
      } finally {
        setIsSubmitting(false);
      }

      return;
    }

    if (!validateOtpForm()) {
      setFeedback({
        type: "error",
        message: tr(
          "Digite o codigo recebido por SMS para continuar.",
          "Enter the SMS code you received to continue.",
          "Ingresa el codigo SMS recibido para continuar.",
        ),
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const user = await verifyPhoneOtp(formData.phone, formData.otp);
      setFeedback({
        type: "success",
        message: tr(
          `Login confirmado. Ola, ${user.name}!`,
          `Login confirmed. Hello, ${user.name}!`,
          `Inicio de sesion confirmado. Hola, ${user.name}!`,
        ),
      });
      window.setTimeout(() => navigate("/conta"), 700);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : tr(
            "Codigo SMS invalido ou expirado.",
            "Invalid or expired SMS code.",
            "Codigo SMS invalido o vencido.",
          );
      setFeedback({ type: "error", message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePasswordRecovery = async () => {
    const normalizedEmail = formData.email.trim().toLowerCase();

    if (!isValidEmail(normalizedEmail)) {
      setErrors((previous) => ({
        ...previous,
        email: tr("Informe um email valido para recuperar a senha.", "Enter a valid email to recover your password.", "Ingresa un email valido para recuperar tu contrasena."),
      }));
      setFeedback({
        type: "error",
        message: tr(
          "Informe um email valido antes de solicitar a recuperacao.",
          "Enter a valid email before requesting password recovery.",
          "Ingresa un email valido antes de solicitar la recuperacion.",
        ),
      });
      return;
    }

    setIsRecoveringPassword(true);
    setFeedback(null);

    try {
      if (hasRecaptchaSiteKey && !captchaToken) {
        const message = tr(
          "Confirme que voce nao e um robo antes de recuperar a senha.",
          "Confirm you are not a robot before recovering your password.",
          "Confirma que no eres un robot antes de recuperar tu contrasena.",
        );
        setCaptchaError(message);
        setFeedback({ type: "error", message });
        return;
      }

      await requestPasswordRecovery(normalizedEmail, captchaToken || undefined);
      setFeedback({
        type: "success",
        message: tr(
          "Enviamos um link de recuperacao para seu email. Verifique sua caixa de entrada.",
          "We sent a recovery link to your email. Check your inbox.",
          "Enviamos un enlace de recuperacion a tu email. Revisa tu bandeja de entrada.",
        ),
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : tr(
            "Nao foi possivel iniciar a recuperacao de senha.",
            "Could not start password recovery.",
            "No se pudo iniciar la recuperacion de contrasena.",
          );
      setFeedback({ type: "error", message });
    } finally {
      setIsRecoveringPassword(false);
      resetCaptchaWidget();
    }
  };

  const handleSocialLogin = async (provider: OAuthProvider) => {
    if (!termsAccepted) {
      setErrors((previous) => ({
        ...previous,
        terms: tr(
          "Aceite os Termos para usar o login social.",
          "Accept the Terms to use social login.",
          "Acepta los Terminos para usar el inicio de sesion social.",
        ),
      }));
      setFeedback({
        type: "error",
        message: tr(
          "Aceite os Termos de Uso e Politica de Privacidade antes de continuar.",
          "Accept the Terms of Use and Privacy Policy before continuing.",
          "Acepta los Terminos de Uso y la Politica de Privacidad antes de continuar.",
        ),
      });
      return;
    }

    setIsSubmitting(true);

    try {
      setFeedback({
        type: "success",
        message: tr(
          `Redirecionando para ${providerLabelMap[provider]}...`,
          `Redirecting to ${providerLabelMap[provider]}...`,
          `Redirigiendo a ${providerLabelMap[provider]}...`,
        ),
      });
      await loginWithProvider(provider);
      setIsSubmitting(false);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : tr(
            "Erro ao iniciar o login social.",
            "Could not start social login.",
            "No se pudo iniciar el inicio de sesion social.",
          );
      setFeedback({ type: "error", message });
      setIsSubmitting(false);
    }
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = event.target;
    setFormData((previous) => ({ ...previous, [name]: value }));
    setErrors((previous) => ({ ...previous, [name]: undefined }));
    setFeedback(null);
  };

  if (isLoadingAuth) {
    return (
      <div className={`min-h-screen flex items-center justify-center px-6 ${isDarkMode ? "bg-gray-900" : "bg-slate-50"}`}>
        <div
          className={`rounded-3xl px-6 py-5 border flex items-center gap-3 ${
            isDarkMode ? "bg-gray-800 border-gray-700 text-gray-100" : "bg-white border-blue-100 text-slate-700"
          }`}
        >
          <LoaderCircle className="w-5 h-5 animate-spin" />
          {tr("Preparando autenticacao...", "Preparing authentication...", "Preparando autenticacion...")}
        </div>
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/conta" replace />;
  }

  const getCheckboxStyle = (isChecked: boolean, hasError?: boolean) => `
    w-5 h-5 flex-shrink-0 rounded border-2 flex items-center justify-center transition-all duration-200 cursor-pointer
    ${
      isChecked
        ? "bg-blue-600 border-blue-600"
        : hasError
          ? "border-rose-500 bg-rose-500/10"
          : isDarkMode
            ? "border-gray-500 bg-gray-800 hover:border-gray-400"
            : "border-gray-300 bg-white hover:border-gray-400"
    }
  `;

  const socialIconButtonClass = `h-12 w-12 inline-flex items-center justify-center rounded-2xl border transition-all disabled:opacity-70 disabled:cursor-not-allowed ${
    isDarkMode
      ? "border-gray-600 bg-gray-900/60 text-gray-200 hover:bg-gray-700 hover:border-gray-500"
      : "border-blue-100 bg-white text-slate-700 hover:bg-blue-50 hover:border-blue-200 shadow-sm"
  }`;

  return (
    <div
      className={`min-h-screen flex items-center justify-center px-6 py-20 ${
        isDarkMode
          ? "bg-gray-900"
          : "bg-[radial-gradient(circle_at_15%_20%,rgba(59,130,246,0.18),transparent_40%),radial-gradient(circle_at_85%_10%,rgba(168,85,247,0.14),transparent_35%),linear-gradient(180deg,#f8fbff_0%,#eef4ff_100%)]"
      }`}
    >
      <div
        className={`w-full max-w-md rounded-3xl p-8 shadow-2xl ${
          isDarkMode
            ? "bg-gray-800"
            : "bg-white/90 border border-blue-100/80 backdrop-blur-xl shadow-[0_25px_80px_rgba(37,99,235,0.18)]"
        }`}
      >
        <div className="text-center mb-8">
          <h1 className={`text-3xl font-bold mb-2 ${isDarkMode ? "text-white" : "text-gray-900"}`}>
            {tr("Bem-vindo de volta", "Welcome back", "Bienvenido de nuevo")}
          </h1>
          <p className={`text-sm ${isDarkMode ? "text-gray-400" : "text-gray-600"}`}>
            {tr("Entre com email ou telefone.", "Sign in with email or phone.", "Inicia sesion con email o telefono.")}
          </p>
        </div>

        {feedback && (
          <div
            className={`mb-6 rounded-xl border px-4 py-3 flex items-start gap-2 ${
              feedback.type === "success"
                ? isDarkMode
                  ? "bg-emerald-950/30 border-emerald-500/40 text-emerald-100"
                  : "bg-emerald-50 border-emerald-200 text-emerald-800"
                : isDarkMode
                  ? "bg-rose-950/30 border-rose-500/40 text-rose-100"
                  : "bg-rose-50 border-rose-200 text-rose-800"
            }`}
          >
            {feedback.type === "success" ? (
              <CheckCircle2 className="w-5 h-5 mt-0.5 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
            )}
            <p className="text-sm">{feedback.message}</p>
          </div>
        )}

        <div className={`grid grid-cols-2 gap-2 rounded-2xl p-1 mb-6 ${isDarkMode ? "bg-gray-900/60" : "bg-blue-50"}`}>
          <button
            type="button"
            onClick={() => handleMethodChange("email")}
            className={`rounded-xl px-4 py-2.5 text-sm font-medium transition-colors ${
              authMethod === "email"
                ? isDarkMode
                  ? "bg-gray-700 text-white"
                  : "bg-white text-slate-900 shadow-sm"
                : isDarkMode
                  ? "text-gray-400 hover:text-white"
                  : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {tr("Email e senha", "Email and password", "Email y contrasena")}
          </button>
          <button
            type="button"
            onClick={() => handleMethodChange("phone")}
            className={`rounded-xl px-4 py-2.5 text-sm font-medium transition-colors ${
              authMethod === "phone"
                ? isDarkMode
                  ? "bg-gray-700 text-white"
                  : "bg-white text-slate-900 shadow-sm"
                : isDarkMode
                  ? "text-gray-400 hover:text-white"
                  : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {tr("Telefone", "Phone", "Telefono")}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {authMethod === "email" ? (
            <>
              <div>
                <label htmlFor="email" className={`block text-sm font-medium mb-2 ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>
                  {tr("Email", "Email", "Email")}
                </label>
                <div className="relative">
                  <Mail
                    className={`absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 ${
                      isDarkMode ? "text-gray-500" : "text-slate-400"
                    }`}
                  />
                  <input
                    type="email"
                    id="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    required
                    placeholder={tr("seu@email.com", "your@email.com", "tu@email.com")}
                    className={`w-full pl-11 pr-4 py-3 rounded-xl border-2 focus:outline-none transition-colors ${
                      errors.email
                        ? "border-rose-500"
                        : isDarkMode
                          ? "bg-gray-700 border-gray-600 text-white placeholder-gray-500 focus:border-blue-500"
                          : "bg-white border-blue-100 text-slate-900 placeholder:text-slate-400 focus:border-blue-500"
                    }`}
                  />
                </div>
                {errors.email && <p className="mt-1 text-xs text-rose-500">{errors.email}</p>}
              </div>

              <div>
                <label htmlFor="password" className={`block text-sm font-medium mb-2 ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>
                  {tr("Senha", "Password", "Contrasena")}
                </label>
                <div className="relative">
                  <Lock
                    className={`absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 ${
                      isDarkMode ? "text-gray-500" : "text-slate-400"
                    }`}
                  />
                  <input
                    type={showPassword ? "text" : "password"}
                    id="password"
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    required
                    placeholder={tr("Digite sua senha", "Enter your password", "Ingresa tu contrasena")}
                    className={`w-full pl-11 pr-12 py-3 rounded-xl border-2 focus:outline-none transition-colors ${
                      errors.password
                        ? "border-rose-500"
                        : isDarkMode
                          ? "bg-gray-700 border-gray-600 text-white placeholder-gray-500 focus:border-blue-500"
                          : "bg-white border-blue-100 text-slate-900 placeholder:text-slate-400 focus:border-blue-500"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((previous) => !previous)}
                    className={`absolute right-3 top-1/2 transform -translate-y-1/2 ${
                      isDarkMode ? "text-gray-500 hover:text-gray-400" : "text-slate-400 hover:text-slate-600"
                    }`}
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
                {errors.password && <p className="mt-1 text-xs text-rose-500">{errors.password}</p>}
              </div>

              {hasRecaptchaSiteKey && (
                <div>
                  <label className={`block text-sm font-medium mb-2 ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>
                    {tr("Verificacao de seguranca", "Security verification", "Verificacion de seguridad")}
                  </label>
                  <div
                    className={`rounded-xl border p-3 ${
                      isDarkMode ? "border-gray-600 bg-gray-700" : "border-blue-100 bg-white"
                    }`}
                  >
                    <div ref={recaptchaContainerRef} className="flex items-center justify-center min-h-[78px]" />
                  </div>
                  {captchaError && <p className="mt-1 text-xs text-rose-500">{captchaError}</p>}
                </div>
              )}
            </>
          ) : (
            <>
              <div>
                <label htmlFor="phone" className={`block text-sm font-medium mb-2 ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>
                  {tr("Telefone", "Phone", "Telefono")}
                </label>
                <div className="relative">
                  <Phone
                    className={`absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 ${
                      isDarkMode ? "text-gray-500" : "text-slate-400"
                    }`}
                  />
                  <input
                    type="tel"
                    id="phone"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    required
                    placeholder={tr("+55 11 99999-9999", "+1 555 123 4567", "+34 612 345 678")}
                    className={`w-full pl-11 pr-4 py-3 rounded-xl border-2 focus:outline-none transition-colors ${
                      errors.phone
                        ? "border-rose-500"
                        : isDarkMode
                          ? "bg-gray-700 border-gray-600 text-white placeholder-gray-500 focus:border-blue-500"
                          : "bg-white border-blue-100 text-slate-900 placeholder:text-slate-400 focus:border-blue-500"
                    }`}
                  />
                </div>
                {errors.phone && <p className="mt-1 text-xs text-rose-500">{errors.phone}</p>}
              </div>

              {phoneCodeSentTo && (
                <div>
                  <label htmlFor="otp" className={`block text-sm font-medium mb-2 ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>
                    {tr("Codigo SMS", "SMS code", "Codigo SMS")}
                  </label>
                  <div className="relative">
                    <KeyRound
                      className={`absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 ${
                        isDarkMode ? "text-gray-500" : "text-slate-400"
                      }`}
                    />
                    <input
                      type="text"
                      id="otp"
                      name="otp"
                      value={formData.otp}
                      onChange={handleChange}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      placeholder="123456"
                      className={`w-full pl-11 pr-4 py-3 rounded-xl border-2 tracking-[0.3em] focus:outline-none transition-colors ${
                        errors.otp
                          ? "border-rose-500"
                          : isDarkMode
                            ? "bg-gray-700 border-gray-600 text-white placeholder-gray-500 focus:border-blue-500"
                            : "bg-white border-blue-100 text-slate-900 placeholder:text-slate-400 focus:border-blue-500"
                      }`}
                    />
                  </div>
                  {errors.otp && <p className="mt-1 text-xs text-rose-500">{errors.otp}</p>}

                  <button
                    type="button"
                    onClick={() => {
                      setPhoneCodeSentTo("");
                      setFormData((previous) => ({ ...previous, otp: "" }));
                      setFeedback(null);
                    }}
                    className="mt-2 text-xs text-blue-600 hover:text-blue-700"
                  >
                    {tr("Alterar telefone ou reenviar codigo", "Change phone or resend code", "Cambiar telefono o reenviar codigo")}
                  </button>
                </div>
              )}
            </>
          )}

          <div className="flex items-center justify-between mt-2">
            <div className="flex items-center gap-2 cursor-pointer group" onClick={() => setRememberMe((previous) => !previous)}>
              <div className={getCheckboxStyle(rememberMe)}>
                {rememberMe && <Check className="w-3.5 h-3.5 text-white" strokeWidth={3} />}
              </div>
              <span
                className={`text-sm select-none ${
                  isDarkMode ? "text-gray-300 group-hover:text-gray-100" : "text-slate-600 group-hover:text-slate-900"
                }`}
              >
                {tr("Manter-me conectado", "Keep me signed in", "Mantener sesion iniciada")}
              </span>
            </div>
            <button
              type="button"
              onClick={handlePasswordRecovery}
              disabled={isSubmitting || isRecoveringPassword || authMethod !== "email"}
              className="text-sm text-blue-600 hover:text-blue-700 transition-colors font-medium disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isRecoveringPassword
                ? tr("Enviando link...", "Sending link...", "Enviando enlace...")
                : tr("Recuperar senha", "Recover password", "Recuperar contrasena")}
            </button>
          </div>

          <div className="mt-2">
            <div
              className="flex items-start gap-2 cursor-pointer group"
              onClick={() => {
                setTermsAccepted((previous) => !previous);
                setErrors((previous) => ({ ...previous, terms: undefined }));
              }}
            >
              <div className={`mt-0.5 ${getCheckboxStyle(termsAccepted, !!errors.terms)}`}>
                {termsAccepted && <Check className="w-3.5 h-3.5 text-white" strokeWidth={3} />}
              </div>
              <span
                className={`text-sm leading-snug select-none ${
                  isDarkMode ? "text-gray-400 group-hover:text-gray-300" : "text-gray-600 group-hover:text-gray-800"
                }`}
              >
                {tr(
                  "Ao entrar ou criar conta, voce concorda com nossos",
                  "By signing in or creating an account, you agree to our",
                  "Al iniciar sesion o crear una cuenta, aceptas nuestros",
                )}{" "}
                <Link to="/termos" className="text-blue-600 hover:underline" onClick={(event) => event.stopPropagation()}>
                  {tr("Termos de Uso", "Terms of Use", "Terminos de Uso")}
                </Link>{" "}
                {tr("e", "and", "y")}{" "}
                <Link to="/privacidade" className="text-blue-600 hover:underline" onClick={(event) => event.stopPropagation()}>
                  {tr("Politica de Privacidade", "Privacy Policy", "Politica de Privacidad")}
                </Link>
                .
              </span>
            </div>
            {errors.terms && <p className="mt-1 text-xs text-rose-500">{errors.terms}</p>}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full mt-2 py-3 px-6 font-medium text-white bg-gradient-to-r from-purple-600 to-blue-600 rounded-xl hover:from-purple-700 hover:to-blue-700 transition-all shadow-lg hover:shadow-xl focus:ring-4 focus:ring-blue-500/30 disabled:opacity-70 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <span className="inline-flex items-center gap-2">
                <LoaderCircle className="w-4 h-4 animate-spin" />
                {authMethod === "email"
                  ? tr("Validando...", "Validating...", "Validando...")
                  : phoneCodeSentTo
                    ? tr("Confirmando codigo...", "Confirming code...", "Confirmando codigo...")
                    : tr("Enviando SMS...", "Sending SMS...", "Enviando SMS...")}
              </span>
            ) : authMethod === "email" ? (
              tr("Entrar", "Sign in", "Entrar")
            ) : phoneCodeSentTo ? (
              tr("Confirmar codigo", "Confirm code", "Confirmar codigo")
            ) : (
              tr("Receber codigo por SMS", "Receive SMS code", "Recibir codigo por SMS")
            )}
          </button>
        </form>

        <div className="mt-6">
          <p className={`text-center text-xs uppercase tracking-[0.28em] ${isDarkMode ? "text-gray-500" : "text-slate-400"}`}>
            {tr("ou continue com", "or continue with", "o continua con")}
          </p>
          <div className="mt-4 flex items-center justify-center gap-3">
            {socialProviders.map((provider) => (
              <button
                key={provider}
                type="button"
                disabled={isSubmitting}
                onClick={() => handleSocialLogin(provider)}
                aria-label={tr(
                  `Entrar com ${providerLabelMap[provider]}`,
                  `Sign in with ${providerLabelMap[provider]}`,
                  `Entrar con ${providerLabelMap[provider]}`,
                )}
                title={tr(
                  `Entrar com ${providerLabelMap[provider]}`,
                  `Sign in with ${providerLabelMap[provider]}`,
                  `Entrar con ${providerLabelMap[provider]}`,
                )}
                className={socialIconButtonClass}
              >
                {provider === "google" ? (
                  <GoogleColorIcon sx={{ fontSize: 24 }} />
                ) : provider === "microsoft" ? (
                  <MicrosoftColorIcon sx={{ fontSize: 24 }} />
                ) : provider === "apple" ? (
                  <AppleIcon sx={{ fontSize: 24, color: isDarkMode ? "#ffffff" : "#111827" }} />
                ) : (
                  <Github className="h-5 w-5" />
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 text-center">
          <p className={`text-sm ${isDarkMode ? "text-gray-400" : "text-gray-600"}`}>
            {tr("Nao tem uma conta?", "Don't have an account?", "No tienes una cuenta?")}{" "}
            <Link to="/registro" className="text-blue-600 hover:text-blue-700 font-medium transition-colors">
              {tr("Criar conta", "Create account", "Crear cuenta")}
            </Link>
          </p>
        </div>

        <div className="mt-6 text-center">
            <Link to="/" className={`text-sm hover:underline ${isDarkMode ? "text-gray-500 hover:text-gray-400" : "text-gray-500 hover:text-gray-700"}`}>
            {tr("< Voltar para home", "< Back to home", "< Volver al inicio")}
            </Link>
        </div>
      </div>
    </div>
  );
}
