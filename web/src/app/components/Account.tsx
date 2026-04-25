import { Link, Navigate, useSearchParams } from "@/next/react-router";
import { useEffect, useRef, useState } from "react";
import {
  User,
  Settings,
  Package,
  CreditCard,
  Shield,
  Bell,
  Heart,
  ChevronRight,
  Camera,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Mail,
} from "lucide-react";
import { useDarkMode } from "../context/DarkModeContext";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import {
  getProfileRecord,
  hasSupabaseProfileConfig,
  updateProfileRecord,
  uploadAvatarAndSyncProfile,
} from "../services/supabaseProfile";

type AccountSection = "conta" | "pedidos" | "assinaturas" | "pagamentos" | "seguranca" | "recomendacoes";

type Feedback = {
  type: "success" | "error" | "info";
  message: string;
};

type ProfileExtras = {
  phone: string;
  address: string;
  city: string;
  state: string;
  cep: string;
};

const t = <T,>(locale: string, pt: T, en: T, es: T): T => {
  const normalized = String(locale || "").toLowerCase();
  if (normalized.startsWith("en")) return en;
  if (normalized.startsWith("es")) return es;
  return pt;
};

const PROFILE_EXTRAS_STORAGE_PREFIX = "auramind_profile_extras";

const safeTrim = (value: string) => value.trim();
const normalizePhone = (value: string) => value.replace(/[^\d()+\-\s]/g, "").slice(0, 20);
const normalizeStateCode = (value: string) => value.replace(/[^a-zA-Z]/g, "").toUpperCase().slice(0, 2);
const normalizeCep = (value: string) => value.replace(/\D/g, "").slice(0, 8).replace(/(\d{5})(\d{1,3})/, "$1-$2");

export function Account() {
  const { isDarkMode } = useDarkMode();
  const { locale } = useLanguage();
  const { isAuthenticated, isLoadingAuth, user, updateUserProfile } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const tr = <T,>(pt: T, en: T, es: T) => t(locale, pt, en, es);

  const sectionTitles: Record<AccountSection, string> = {
    conta: tr("Dados da conta", "Account details", "Datos de la cuenta"),
    pedidos: tr("Seus pedidos", "Your orders", "Tus pedidos"),
    assinaturas: tr("Assinaturas", "Subscriptions", "Suscripciones"),
    pagamentos: tr("Pagamentos", "Payments", "Pagos"),
    seguranca: tr("Seguranca e privacidade", "Security and privacy", "Seguridad y privacidad"),
    recomendacoes: tr("Recomendacoes", "Recommendations", "Recomendaciones"),
  };

  const sectionItems: Array<{ icon: typeof User; label: string; value: AccountSection }> = [
    { icon: User, label: tr("Perfil", "Profile", "Perfil"), value: "conta" },
    { icon: Package, label: tr("Pedidos", "Orders", "Pedidos"), value: "pedidos" },
    { icon: CreditCard, label: tr("Pagamentos", "Payments", "Pagos"), value: "pagamentos" },
    { icon: Shield, label: tr("Seguranca", "Security", "Seguridad"), value: "seguranca" },
    { icon: Heart, label: tr("Lista de desejos", "Wishlist", "Lista de deseos"), value: "recomendacoes" },
    { icon: Bell, label: tr("Notificacoes", "Notifications", "Notificaciones"), value: "assinaturas" },
  ];

  const rawSection = searchParams.get("secao") as AccountSection | null;
  const section: AccountSection = rawSection && rawSection in sectionTitles ? rawSection : "conta";

  const [profileName, setProfileName] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [profileAddress, setProfileAddress] = useState("");
  const [profileCity, setProfileCity] = useState("");
  const [profileState, setProfileState] = useState("");
  const [profileCep, setProfileCep] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const userId = user?.id ?? "";
  const userName = user?.name ?? "";
  const userAvatarUrl = user?.avatarUrl ?? "";
  const extrasStorageKey = userId ? `${PROFILE_EXTRAS_STORAGE_PREFIX}_${userId}` : "";

  useEffect(() => {
    setProfileName(userName);
  }, [userName]);

  useEffect(() => {
    if (!extrasStorageKey) {
      setProfilePhone("");
      setProfileAddress("");
      setProfileCity("");
      setProfileState("");
      setProfileCep("");
      return;
    }

    const stored = localStorage.getItem(extrasStorageKey);
    if (!stored) {
      setProfilePhone("");
      setProfileAddress("");
      setProfileCity("");
      setProfileState("");
      setProfileCep("");
      return;
    }

    try {
      const parsed = JSON.parse(stored) as ProfileExtras;
      setProfilePhone(parsed.phone || "");
      setProfileAddress(parsed.address || "");
      setProfileCity(parsed.city || "");
      setProfileState(parsed.state || "");
      setProfileCep(parsed.cep || "");
    } catch {
      setProfilePhone("");
      setProfileAddress("");
      setProfileCity("");
      setProfileState("");
      setProfileCep("");
    }
  }, [extrasStorageKey]);

  useEffect(() => {
    let isMounted = true;

    if (!hasSupabaseProfileConfig || !userId) {
      return () => {
        isMounted = false;
      };
    }

    void getProfileRecord(userId)
      .then((profile) => {
        if (!isMounted || !profile) return;

        if (profile.full_name) {
          setProfileName(profile.full_name);
          if (profile.full_name !== userName) {
            updateUserProfile({ name: profile.full_name });
          }
        }

        if (profile.avatar_url && profile.avatar_url !== userAvatarUrl) {
          updateUserProfile({ avatarUrl: profile.avatar_url });
        }

        setProfilePhone(profile.phone || "");
        setProfileAddress(profile.address || "");
        setProfileCity(profile.city || "");
        setProfileState(profile.state || "");
        setProfileCep(profile.cep || "");
        updateUserProfile({
          phone: profile.phone || null,
          address: profile.address || null,
          city: profile.city || null,
          state: profile.state || null,
          cep: profile.cep || null,
        });

        localStorage.setItem(
          extrasStorageKey,
          JSON.stringify({
            phone: profile.phone || "",
            address: profile.address || "",
            city: profile.city || "",
            state: profile.state || "",
            cep: profile.cep || "",
          }),
        );
      })
      .catch((error) => {
        console.warn("Falha ao carregar perfil salvo no Supabase:", error);
      });

    return () => {
      isMounted = false;
    };
  }, [extrasStorageKey, updateUserProfile, userAvatarUrl, userId, userName]);

  if (isLoadingAuth) {
    return (
      <div className={`min-h-screen flex items-center justify-center px-6 ${isDarkMode ? "bg-gray-900" : "bg-slate-50"}`}>
        <div
          className={`rounded-3xl px-6 py-5 border flex items-center gap-3 ${
            isDarkMode ? "bg-gray-800 border-gray-700 text-gray-100" : "bg-white border-blue-100 text-slate-700"
          }`}
        >
          <Loader2 className="w-5 h-5 animate-spin" />
          {tr("Carregando sua conta...", "Loading your account...", "Cargando tu cuenta...")}
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  const sectionTitle = sectionTitles[section];

  const handleSectionChange = (nextSection: AccountSection) => {
    const next = new URLSearchParams(searchParams);
    next.set("secao", nextSection);
    setSearchParams(next);
    setFeedback(null);
  };

  const handleAvatarClick = () => {
    avatarInputRef.current?.click();
  };

  const handleAvatarFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setFeedback({
        type: "error",
        message: tr("Selecione um arquivo de imagem valido.", "Select a valid image file.", "Selecciona un archivo de imagen valido."),
      });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setFeedback({
        type: "error",
        message: tr("A imagem deve ter no maximo 5MB.", "Image size must be at most 5MB.", "La imagen debe tener como maximo 5MB."),
      });
      return;
    }

    setIsUploadingAvatar(true);
    setFeedback(null);

    try {
      const uploadResult = await uploadAvatarAndSyncProfile(user.id, file);
      updateUserProfile({ avatarUrl: uploadResult.avatarUrl });

      if (uploadResult.warning) {
        setFeedback({ type: "info", message: uploadResult.warning });
      } else {
        setFeedback({
          type: "success",
          message: tr("Imagem de perfil atualizada com sucesso.", "Profile image updated successfully.", "Imagen de perfil actualizada con exito."),
        });
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : tr("Falha ao atualizar imagem de perfil.", "Failed to update profile image.", "Error al actualizar la imagen de perfil.");
      setFeedback({ type: "error", message });
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async () => {
    const normalizedName = safeTrim(profileName);

    if (normalizedName.length < 3) {
      setFeedback({
        type: "error",
        message: tr("Informe um nome com ao menos 3 caracteres.", "Enter a name with at least 3 characters.", "Ingresa un nombre con al menos 3 caracteres."),
      });
      return;
    }

    setIsSavingProfile(true);
    setFeedback(null);

    try {
      updateUserProfile({ name: normalizedName });

      const extras: ProfileExtras = {
        phone: normalizePhone(profilePhone),
        address: safeTrim(profileAddress),
        city: safeTrim(profileCity),
        state: normalizeStateCode(profileState),
        cep: normalizeCep(profileCep),
      };
      localStorage.setItem(extrasStorageKey, JSON.stringify(extras));
      updateUserProfile({
        name: normalizedName,
        phone: extras.phone || null,
        address: extras.address || null,
        city: extras.city || null,
        state: extras.state || null,
        cep: extras.cep || null,
      });

      const dbResult = await updateProfileRecord(user.id, {
        full_name: normalizedName,
        phone: extras.phone || null,
        address: extras.address || null,
        city: extras.city || null,
        state: extras.state || null,
        cep: extras.cep || null,
      });

      if (dbResult.warning) {
        setFeedback({ type: "info", message: dbResult.warning });
      } else {
        setFeedback({
          type: "success",
          message: tr("Perfil atualizado com sucesso.", "Profile updated successfully.", "Perfil actualizado con exito."),
        });
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : tr("Falha ao salvar alteracoes do perfil.", "Failed to save profile changes.", "Error al guardar los cambios del perfil.");
      setFeedback({ type: "error", message });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const feedbackClass =
    feedback?.type === "success"
      ? isDarkMode
        ? "border-emerald-500/40 bg-emerald-950/30 text-emerald-100"
        : "border-emerald-200 bg-emerald-50 text-emerald-800"
      : feedback?.type === "error"
      ? isDarkMode
        ? "border-rose-500/40 bg-rose-950/30 text-rose-100"
        : "border-rose-200 bg-rose-50 text-rose-800"
      : isDarkMode
      ? "border-cyan-500/40 bg-cyan-950/30 text-cyan-100"
      : "border-cyan-200 bg-cyan-50 text-cyan-800";

  const renderSectionContent = () => {
    if (section === "conta") {
      return (
        <div className="space-y-6">
          <div className={`rounded-2xl p-6 border ${isDarkMode ? "border-gray-700 bg-gray-900/30" : "border-blue-100 bg-white"}`}>
            <div className="flex flex-col sm:flex-row sm:items-center gap-5 mb-6">
              <img src={user.avatarUrl} alt={user.name} className="w-24 h-24 rounded-full border-4 border-blue-500/40 object-cover" />
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleAvatarClick}
                  disabled={isUploadingAvatar}
                  className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                    isDarkMode
                      ? "bg-gray-700 text-white hover:bg-gray-600 disabled:opacity-60"
                      : "bg-blue-50 text-slate-800 border border-blue-100 hover:bg-blue-100 disabled:opacity-60"
                  }`}
                >
                  {isUploadingAvatar ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
                  {isUploadingAvatar ? tr("Enviando...", "Uploading...", "Subiendo...") : tr("Trocar imagem", "Change image", "Cambiar imagen")}
                </button>
                <p className={`text-xs ${isDarkMode ? "text-gray-400" : "text-slate-500"}`}>
                  {tr("PNG, JPG ou WEBP ate 5MB.", "PNG, JPG or WEBP up to 5MB.", "PNG, JPG o WEBP hasta 5MB.")}
                </p>
              </div>
              <input ref={avatarInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarFileChange} />
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className={`block text-sm font-medium mb-2 ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>
                  {tr("Nome", "Name", "Nombre")}
                </label>
                <input
                  type="text"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className={`w-full px-4 py-3 rounded-xl border-2 focus:outline-none transition-colors ${
                    isDarkMode
                      ? "bg-gray-700 border-gray-600 text-white focus:border-blue-500"
                      : "bg-white border-blue-100 text-slate-900 focus:border-blue-500 focus:shadow-[0_0_0_4px_rgba(59,130,246,0.15)]"
                  }`}
                />
              </div>
              <div>
                <label className={`block text-sm font-medium mb-2 ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>
                  {tr("Email ou telefone", "Email or phone", "Email o telefono")}
                </label>
                <div
                  className={`w-full px-4 py-3 rounded-xl border-2 ${
                    isDarkMode ? "bg-gray-800 border-gray-700 text-gray-300" : "bg-slate-50 border-blue-100 text-slate-600"
                  }`}
                >
                  <span className="inline-flex items-center gap-2 text-sm">
                    <Mail className="w-4 h-4" />
                    {user.email}
                  </span>
                </div>
              </div>
              <div>
                <label className={`block text-sm font-medium mb-2 ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>
                  {tr("Telefone", "Phone", "Telefono")}
                </label>
                <input
                  type="text"
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(normalizePhone(e.target.value))}
                  placeholder={tr("(11) 99999-9999", "(555) 123-4567", "612 345 678")}
                  className={`w-full px-4 py-3 rounded-xl border-2 focus:outline-none transition-colors ${
                    isDarkMode
                      ? "bg-gray-700 border-gray-600 text-white focus:border-blue-500"
                      : "bg-white border-blue-100 text-slate-900 focus:border-blue-500 focus:shadow-[0_0_0_4px_rgba(59,130,246,0.15)]"
                  }`}
                />
              </div>
              <div>
                <label className={`block text-sm font-medium mb-2 ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>
                  {tr("Endereco", "Address", "Direccion")}
                </label>
                <input
                  type="text"
                  value={profileAddress}
                  onChange={(e) => setProfileAddress(e.target.value)}
                  placeholder={tr("Rua, numero, bairro", "Street, number, district", "Calle, numero, barrio")}
                  className={`w-full px-4 py-3 rounded-xl border-2 focus:outline-none transition-colors ${
                    isDarkMode
                      ? "bg-gray-700 border-gray-600 text-white focus:border-blue-500"
                      : "bg-white border-blue-100 text-slate-900 focus:border-blue-500 focus:shadow-[0_0_0_4px_rgba(59,130,246,0.15)]"
                  }`}
                />
              </div>
              <div>
                <label className={`block text-sm font-medium mb-2 ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>
                  {tr("Cidade", "City", "Ciudad")}
                </label>
                <input
                  type="text"
                  value={profileCity}
                  onChange={(e) => setProfileCity(e.target.value)}
                  placeholder={tr("Sao Paulo", "San Francisco", "Madrid")}
                  className={`w-full px-4 py-3 rounded-xl border-2 focus:outline-none transition-colors ${
                    isDarkMode
                      ? "bg-gray-700 border-gray-600 text-white focus:border-blue-500"
                      : "bg-white border-blue-100 text-slate-900 focus:border-blue-500 focus:shadow-[0_0_0_4px_rgba(59,130,246,0.15)]"
                  }`}
                />
              </div>
              <div>
                <label className={`block text-sm font-medium mb-2 ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>
                  {tr("Estado", "State", "Estado")}
                </label>
                <input
                  type="text"
                  value={profileState}
                  onChange={(e) => setProfileState(normalizeStateCode(e.target.value))}
                  placeholder={tr("SP", "CA", "MD")}
                  className={`w-full px-4 py-3 rounded-xl border-2 focus:outline-none transition-colors ${
                    isDarkMode
                      ? "bg-gray-700 border-gray-600 text-white focus:border-blue-500"
                      : "bg-white border-blue-100 text-slate-900 focus:border-blue-500 focus:shadow-[0_0_0_4px_rgba(59,130,246,0.15)]"
                  }`}
                />
              </div>
              <div>
                <label className={`block text-sm font-medium mb-2 ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>
                  {tr("CEP", "ZIP code", "Codigo postal")}
                </label>
                <input
                  type="text"
                  value={profileCep}
                  onChange={(e) => setProfileCep(normalizeCep(e.target.value))}
                  placeholder="00000-000"
                  className={`w-full px-4 py-3 rounded-xl border-2 focus:outline-none transition-colors ${
                    isDarkMode
                      ? "bg-gray-700 border-gray-600 text-white focus:border-blue-500"
                      : "bg-white border-blue-100 text-slate-900 focus:border-blue-500 focus:shadow-[0_0_0_4px_rgba(59,130,246,0.15)]"
                  }`}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleSaveProfile}
              disabled={isSavingProfile}
              className="mt-5 inline-flex items-center gap-2 px-5 py-3 rounded-xl font-medium text-white bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 disabled:opacity-60"
            >
              {isSavingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {isSavingProfile ? tr("Salvando...", "Saving...", "Guardando...") : tr("Salvar configuracoes", "Save settings", "Guardar configuracion")}
            </button>
          </div>
        </div>
      );
    }

    if (section === "pedidos") {
      return (
        <div className="grid sm:grid-cols-2 gap-4">
          {[
            {
              title: tr("Pedido #1042", "Order #1042", "Pedido #1042"),
              value: tr("A caminho", "On the way", "En camino"),
              detail: tr("Previsao: 3 dias uteis", "Estimated: 3 business days", "Estimado: 3 dias habiles"),
            },
            {
              title: tr("Pedido #1031", "Order #1031", "Pedido #1031"),
              value: tr("Entregue", "Delivered", "Entregado"),
              detail: tr("Recebido em 04/04/2026", "Received on April 4, 2026", "Recibido el 4/4/2026"),
            },
          ].map((item) => (
            <div key={item.title} className={`rounded-xl p-4 border ${isDarkMode ? "border-gray-700 bg-gray-900/30" : "border-blue-100 bg-white"}`}>
              <p className={`text-sm font-semibold ${isDarkMode ? "text-white" : "text-slate-900"}`}>{item.title}</p>
              <p className={`mt-2 text-sm ${isDarkMode ? "text-blue-300" : "text-blue-700"}`}>{item.value}</p>
              <p className={`mt-1 text-xs ${isDarkMode ? "text-gray-400" : "text-slate-500"}`}>{item.detail}</p>
            </div>
          ))}
        </div>
      );
    }

    if (section === "pagamentos") {
      return (
        <div className="grid sm:grid-cols-2 gap-4">
          {[
            { title: tr("Cartao principal", "Primary card", "Tarjeta principal"), value: tr("Final 4242", "Ending 4242", "Terminacion 4242") },
            { title: tr("Metodo alternativo", "Alternative method", "Metodo alternativo"), value: tr("PIX ativado", "PIX enabled", "PIX activado") },
            { title: tr("Proxima cobranca", "Next billing", "Proximo cobro"), value: tr("29,90 em 15/04/2026", "29.90 on April 15, 2026", "29,90 el 15/04/2026") },
            { title: tr("Historico", "History", "Historial"), value: tr("Ultimo pagamento aprovado", "Last payment approved", "Ultimo pago aprobado") },
          ].map((item) => (
            <div key={item.title} className={`rounded-xl p-4 border ${isDarkMode ? "border-gray-700 bg-gray-900/30" : "border-blue-100 bg-white"}`}>
              <p className={`text-xs uppercase tracking-wide ${isDarkMode ? "text-gray-400" : "text-slate-500"}`}>{item.title}</p>
              <p className={`mt-2 font-medium ${isDarkMode ? "text-white" : "text-slate-900"}`}>{item.value}</p>
            </div>
          ))}
        </div>
      );
    }

    if (section === "seguranca") {
      return (
        <div className="space-y-4">
          {[
            tr("Verificacao em duas etapas", "Two-step verification", "Verificacion en dos pasos"),
            tr("Sessoes ativas", "Active sessions", "Sesiones activas"),
            tr("Dispositivos conectados", "Connected devices", "Dispositivos conectados"),
            tr("Historico de acesso", "Access history", "Historial de acceso"),
          ].map((item) => (
            <div key={item} className={`rounded-xl p-4 border flex items-center justify-between ${isDarkMode ? "border-gray-700 bg-gray-900/30" : "border-blue-100 bg-white"}`}>
              <span className={isDarkMode ? "text-gray-200" : "text-slate-800"}>{item}</span>
              <span className={`text-xs ${isDarkMode ? "text-gray-400" : "text-slate-500"}`}>{tr("Em breve", "Coming soon", "Proximamente")}</span>
            </div>
          ))}
        </div>
      );
    }

    if (section === "assinaturas") {
      return (
        <div className="space-y-4">
          {[
            { title: tr("Plano atual", "Current plan", "Plan actual"), value: tr("Sem assinatura ativa", "No active subscription", "Sin suscripcion activa") },
            { title: tr("Avisos por email", "Email alerts", "Alertas por email"), value: tr("Ativado", "Enabled", "Activado") },
            { title: tr("Push no celular", "Mobile push", "Push en el celular"), value: tr("Desativado", "Disabled", "Desactivado") },
          ].map((item) => (
            <div key={item.title} className={`rounded-xl p-4 border ${isDarkMode ? "border-gray-700 bg-gray-900/30" : "border-blue-100 bg-white"}`}>
              <p className={`text-xs uppercase tracking-wide ${isDarkMode ? "text-gray-400" : "text-slate-500"}`}>{item.title}</p>
              <p className={`mt-2 font-medium ${isDarkMode ? "text-white" : "text-slate-900"}`}>{item.value}</p>
            </div>
          ))}
        </div>
      );
    }

    return (
      <div className="grid sm:grid-cols-2 gap-4">
        {[
          { title: tr("Lista de desejos", "Wishlist", "Lista de deseos"), value: tr("3 itens salvos", "3 saved items", "3 elementos guardados") },
          { title: tr("Sugeridos para voce", "Suggested for you", "Sugeridos para ti"), value: tr("6 recomendacoes novas", "6 new recommendations", "6 recomendaciones nuevas") },
        ].map((item) => (
          <div key={item.title} className={`rounded-xl p-4 border ${isDarkMode ? "border-gray-700 bg-gray-900/30" : "border-blue-100 bg-white"}`}>
            <p className={`text-xs uppercase tracking-wide ${isDarkMode ? "text-gray-400" : "text-slate-500"}`}>{item.title}</p>
            <p className={`mt-2 font-medium ${isDarkMode ? "text-white" : "text-slate-900"}`}>{item.value}</p>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className={`min-h-screen py-20 px-6 ${isDarkMode ? "bg-gray-900" : "bg-[linear-gradient(180deg,#f8fbff_0%,#edf4ff_48%,#f8fbff_100%)]"}`}>
      <div className="mx-auto max-w-6xl">
        <div className={`rounded-3xl p-8 md:p-10 mb-8 border ${isDarkMode ? "bg-gray-800 border-gray-700" : "bg-white border-blue-100 shadow-[0_20px_50px_rgba(37,99,235,0.12)]"} shadow-lg`}>
          <div className="flex flex-col md:flex-row md:items-center gap-6 md:gap-8">
            <img src={user.avatarUrl} alt={user.name} className="w-24 h-24 rounded-full border-4 border-blue-500/40 object-cover" />
            <div className="flex-1">
              <p className={`text-sm ${isDarkMode ? "text-blue-300" : "text-blue-700"}`}>
                {tr("Bem-vindo de volta", "Welcome back", "Bienvenido de nuevo")}
              </p>
              <h1 className={`text-3xl font-bold mt-1 ${isDarkMode ? "text-white" : "text-gray-900"}`}>{user.name}</h1>
              <p className={`text-sm mt-2 ${isDarkMode ? "text-gray-300" : "text-slate-600"}`}>{user.email}</p>
              <p className={`text-xs mt-1 uppercase tracking-wide ${isDarkMode ? "text-gray-400" : "text-slate-500"}`}>
                {tr("Metodo de acesso:", "Sign-in method:", "Metodo de acceso:")} {user.provider}
              </p>
            </div>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          <div className={`rounded-2xl p-6 border ${isDarkMode ? "bg-gray-800 border-gray-700" : "bg-white border-blue-100 shadow-sm"}`}>
            <h2 className={`text-xl font-semibold mb-4 ${isDarkMode ? "text-white" : "text-gray-900"}`}>
              {tr("Atalhos da conta", "Account shortcuts", "Accesos de la cuenta")}
            </h2>
            <div className="space-y-2">
              {sectionItems.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => handleSectionChange(item.value)}
                  className={`w-full flex items-center justify-between px-3 py-3 rounded-xl transition-colors ${
                    section === item.value
                      ? isDarkMode
                        ? "bg-blue-900/40 text-blue-200"
                        : "bg-blue-100 text-blue-800"
                      : isDarkMode
                      ? "text-gray-300 hover:bg-gray-700"
                      : "text-slate-700 hover:bg-blue-50"
                  }`}
                >
                  <span className="flex items-center gap-3 text-sm font-medium">
                    <item.icon className="w-4 h-4" />
                    {item.label}
                  </span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              ))}
            </div>

            <Link
              to={`/conta?secao=${section}`}
              className={`mt-4 inline-flex text-xs hover:underline ${isDarkMode ? "text-gray-400" : "text-slate-500"}`}
            >
              {tr("Link direto da secao atual", "Direct link to current section", "Enlace directo a la seccion actual")}
            </Link>
          </div>

          <div className={`lg:col-span-2 rounded-2xl p-6 border ${isDarkMode ? "bg-gray-800 border-gray-700" : "bg-white border-blue-100 shadow-sm"}`}>
            <div className="flex items-center gap-3 mb-6">
              <Settings className={`w-5 h-5 ${isDarkMode ? "text-blue-300" : "text-blue-600"}`} />
              <h2 className={`text-xl font-semibold ${isDarkMode ? "text-white" : "text-gray-900"}`}>{sectionTitle}</h2>
            </div>

            {feedback && (
              <div className={`mb-6 rounded-xl border px-4 py-3 flex items-start gap-2 ${feedbackClass}`}>
                {feedback.type === "error" ? <AlertCircle className="w-5 h-5 mt-0.5" /> : <CheckCircle2 className="w-5 h-5 mt-0.5" />}
                <p className="text-sm">{feedback.message}</p>
              </div>
            )}

            {renderSectionContent()}

            {section !== "conta" && (
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
                <div className={`rounded-xl p-4 border ${isDarkMode ? "border-gray-700 bg-gray-900/30" : "border-blue-100 bg-white"}`}>
                  <p className={`text-xs uppercase tracking-wide ${isDarkMode ? "text-gray-400" : "text-slate-500"}`}>{tr("Telefone", "Phone", "Telefono")}</p>
                  <p className={`mt-2 font-medium ${isDarkMode ? "text-white" : "text-slate-900"}`}>{profilePhone || tr("Nao configurado", "Not set", "No configurado")}</p>
                </div>
                <div className={`rounded-xl p-4 border ${isDarkMode ? "border-gray-700 bg-gray-900/30" : "border-blue-100 bg-white"}`}>
                  <p className={`text-xs uppercase tracking-wide ${isDarkMode ? "text-gray-400" : "text-slate-500"}`}>{tr("Endereco principal", "Primary address", "Direccion principal")}</p>
                  <p className={`mt-2 font-medium ${isDarkMode ? "text-white" : "text-slate-900"}`}>{profileAddress || tr("Nao configurado", "Not set", "No configurado")}</p>
                </div>
                <div className={`rounded-xl p-4 border ${isDarkMode ? "border-gray-700 bg-gray-900/30" : "border-blue-100 bg-white"}`}>
                  <p className={`text-xs uppercase tracking-wide ${isDarkMode ? "text-gray-400" : "text-slate-500"}`}>{tr("Cidade e estado", "City and state", "Ciudad y estado")}</p>
                  <p className={`mt-2 font-medium ${isDarkMode ? "text-white" : "text-slate-900"}`}>
                    {profileCity || profileState
                      ? `${profileCity || tr("Cidade", "City", "Ciudad")}${profileState ? `, ${profileState}` : ""}`
                      : tr("Nao configurado", "Not set", "No configurado")}
                  </p>
                </div>
                <div className={`rounded-xl p-4 border ${isDarkMode ? "border-gray-700 bg-gray-900/30" : "border-blue-100 bg-white"}`}>
                  <p className={`text-xs uppercase tracking-wide ${isDarkMode ? "text-gray-400" : "text-slate-500"}`}>{tr("CEP", "ZIP code", "Codigo postal")}</p>
                  <p className={`mt-2 font-medium ${isDarkMode ? "text-white" : "text-slate-900"}`}>{profileCep || tr("Nao configurado", "Not set", "No configurado")}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
