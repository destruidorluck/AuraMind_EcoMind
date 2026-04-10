import { Link, Navigate, useNavigate } from "react-router";
import { useState } from "react";
import { AlertCircle, CheckCircle2, Eye, EyeOff, LoaderCircle, Lock, Mail, User } from "lucide-react";
import { useDarkMode } from "../context/DarkModeContext";
import { useAuth } from "../context/AuthContext";

export function Register() {
  const navigate = useNavigate();
  const { isDarkMode } = useDarkMode();
  const { isAuthenticated, isLoadingAuth, registerWithEmail } = useAuth();

  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
  });
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string }>({});
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const normalizeEmail = (value: string) => value.trim().toLowerCase();
  const normalizeName = (value: string) => value.trim().replace(/\s+/g, " ");
  const isValidEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

  const validateForm = () => {
    const nextErrors: { name?: string; email?: string; password?: string } = {};
    const name = normalizeName(formData.name);
    const email = normalizeEmail(formData.email);
    const password = formData.password.trim();

    if (name.length < 3) {
      nextErrors.name = "Informe seu nome completo.";
    }
    if (!isValidEmail(email)) {
      nextErrors.email = "Informe um email valido.";
    }
    if (password.length < 6) {
      nextErrors.password = "A senha precisa ter ao menos 6 caracteres.";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!validateForm()) {
      setFeedback({ type: "error", message: "Revise os campos antes de criar a conta." });
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await registerWithEmail(
        normalizeEmail(formData.email),
        formData.password,
        normalizeName(formData.name),
      );

      if (result.requiresEmailConfirmation) {
        setFeedback({
          type: "success",
          message: "Conta criada. Verifique seu email para confirmar o acesso antes de entrar.",
        });
        return;
      }

      if (!result.user) {
        setFeedback({
          type: "success",
          message: "Conta criada. Finalize a confirmacao enviada por email para concluir o acesso.",
        });
        return;
      }

      setFeedback({ type: "success", message: `Conta criada. Ola, ${result.user.name}! Redirecionando...` });
      window.setTimeout(() => navigate("/conta"), 700);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Nao foi possivel criar a conta.";
      setFeedback({ type: "error", message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = event.target;
    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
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
          Preparando cadastro...
        </div>
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/conta" replace />;
  }

  return (
    <div
      className={`min-h-screen flex items-center justify-center px-6 py-20 ${
        isDarkMode
          ? "bg-gray-900"
          : "bg-[radial-gradient(circle_at_15%_20%,rgba(56,189,248,0.18),transparent_38%),radial-gradient(circle_at_90%_10%,rgba(99,102,241,0.14),transparent_36%),linear-gradient(180deg,#f8fbff_0%,#edf3ff_100%)]"
      }`}
    >
      <div
        className={`w-full max-w-md rounded-3xl p-8 shadow-2xl ${
          isDarkMode
            ? "bg-gray-800"
            : "bg-white/90 border border-blue-100/80 backdrop-blur-xl shadow-[0_25px_80px_rgba(37,99,235,0.16)]"
        }`}
      >
        <div className="text-center mb-8">
          <h1 className={`text-3xl font-bold mb-2 ${isDarkMode ? "text-white" : "text-gray-900"}`}>Criar conta</h1>
          <p className={`text-sm ${isDarkMode ? "text-gray-400" : "text-gray-600"}`}>Crie sua conta para continuar sua jornada na Aura Mind.</p>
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
            role="status"
            aria-live="polite"
          >
            {feedback.type === "success" ? (
              <CheckCircle2 className="w-5 h-5 mt-0.5 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
            )}
            <p className="text-sm">{feedback.message}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="name" className={`block text-sm font-medium mb-2 ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>
              Nome completo
            </label>
            <div className="relative">
              <User
                className={`absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 ${
                  isDarkMode ? "text-gray-500" : "text-slate-400"
                }`}
              />
              <input
                type="text"
                id="name"
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
                placeholder="Seu nome"
                className={`w-full pl-11 pr-4 py-3 rounded-xl border-2 focus:outline-none transition-colors ${
                  errors.name
                    ? "border-rose-500"
                    : isDarkMode
                      ? "bg-gray-700 border-gray-600 text-white placeholder-gray-500 focus:border-blue-500"
                      : "bg-white border-blue-100 text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:shadow-[0_0_0_4px_rgba(59,130,246,0.15)]"
                }`}
              />
            </div>
            {errors.name && <p className="mt-1 text-xs text-rose-500">{errors.name}</p>}
          </div>

          <div>
            <label htmlFor="email" className={`block text-sm font-medium mb-2 ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>
              Email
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
                placeholder="seu@email.com"
                className={`w-full pl-11 pr-4 py-3 rounded-xl border-2 focus:outline-none transition-colors ${
                  errors.email
                    ? "border-rose-500"
                    : isDarkMode
                      ? "bg-gray-700 border-gray-600 text-white placeholder-gray-500 focus:border-blue-500"
                      : "bg-white border-blue-100 text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:shadow-[0_0_0_4px_rgba(59,130,246,0.15)]"
                }`}
              />
            </div>
            {errors.email && <p className="mt-1 text-xs text-rose-500">{errors.email}</p>}
          </div>

          <div>
            <label htmlFor="password" className={`block text-sm font-medium mb-2 ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>
              Senha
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
                placeholder="Digite sua senha"
                className={`w-full pl-11 pr-12 py-3 rounded-xl border-2 focus:outline-none transition-colors ${
                  errors.password
                    ? "border-rose-500"
                    : isDarkMode
                      ? "bg-gray-700 border-gray-600 text-white placeholder-gray-500 focus:border-blue-500"
                      : "bg-white border-blue-100 text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:shadow-[0_0_0_4px_rgba(59,130,246,0.15)]"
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

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 px-6 font-medium text-white bg-gradient-to-r from-purple-600 to-blue-600 rounded-xl hover:from-purple-700 hover:to-blue-700 transition-all shadow-lg hover:shadow-xl disabled:opacity-70 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <span className="inline-flex items-center gap-2">
                <LoaderCircle className="w-4 h-4 animate-spin" />
                Criando conta...
              </span>
            ) : (
              "Criar conta"
            )}
          </button>
        </form>

        <div className="mt-6 text-center">
          <p className={`text-sm ${isDarkMode ? "text-gray-400" : "text-gray-600"}`}>
            Ja tem uma conta?{" "}
            <Link to="/login" className="text-blue-600 hover:text-blue-700 font-medium transition-colors">
              Entrar
            </Link>
          </p>
        </div>

        <div className="mt-4 text-center">
          <Link
            to="/"
            className={`text-sm hover:underline ${isDarkMode ? "text-gray-500 hover:text-gray-400" : "text-gray-500 hover:text-gray-700"}`}
          >
            &larr; Voltar para home
          </Link>
        </div>

        <div className={`mt-6 pt-6 border-t text-center ${isDarkMode ? "border-gray-700" : "border-gray-200"}`}>
          <p className={`text-xs ${isDarkMode ? "text-gray-500" : "text-gray-500"}`}>
            Ao criar uma conta, voce concorda com nossos{" "}
            <Link to="/termos" className="text-blue-600 hover:underline">
              Termos de Uso
            </Link>{" "}
            e{" "}
            <Link to="/privacidade" className="text-blue-600 hover:underline">
              Politica de Privacidade
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
