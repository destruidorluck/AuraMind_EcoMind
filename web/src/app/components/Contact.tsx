import { Mail, Phone, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useDarkMode } from "../context/DarkModeContext";
import { useLanguage } from "../context/LanguageContext";

const t = <T,>(locale: string, pt: T, en: T, es: T): T => {
  const normalized = String(locale || "").toLowerCase();
  if (normalized.startsWith("en")) return en;
  if (normalized.startsWith("es")) return es;
  return pt;
};

export function Contact() {
  const { isDarkMode } = useDarkMode();
  const { user, isAuthenticated } = useAuth();
  const { locale } = useLanguage();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    subject: "",
    message: "",
  });

  useEffect(() => {
    if (!isAuthenticated || !user) return;
    const userEmail = user.email.includes("@") ? user.email : "";
    setFormData((previous) => ({
      ...previous,
      name: previous.name || user.name || "",
      email: previous.email || userEmail,
    }));
  }, [isAuthenticated, user]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    alert(
      t(
        locale,
        "Mensagem enviada com sucesso. Retornaremos em breve.",
        "Message sent successfully. We will get back to you soon.",
        "Mensaje enviado con exito. Te responderemos pronto.",
      ),
    );
    setFormData({ name: "", email: "", subject: "", message: "" });
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFormData((previous) => ({
      ...previous,
      [event.target.name]: event.target.value,
    }));
  };

  return (
    <div
      className={`py-20 ${
        isDarkMode
          ? "bg-gray-900"
          : "bg-[radial-gradient(circle_at_12%_18%,rgba(59,130,246,0.14),transparent_35%),radial-gradient(circle_at_86%_8%,rgba(99,102,241,0.12),transparent_30%),linear-gradient(180deg,#f8fbff_0%,#eef4ff_45%,#f8fbff_100%)]"
      }`}
    >
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <header className="mb-16 text-center">
          <h1 className={`mb-4 text-4xl font-bold md:text-5xl ${isDarkMode ? "text-white" : "text-gray-900"}`}>
            {t(locale, "Entre em Contato", "Get in Touch", "Ponte en Contacto")}
          </h1>
          <p className={`mx-auto max-w-3xl text-xl ${isDarkMode ? "text-gray-300" : "text-slate-600"}`}>
            {t(
              locale,
              "Duvidas, sugestoes ou parceria. Nosso time responde rapido.",
              "Questions, suggestions or partnerships. Our team answers fast.",
              "Dudas, sugerencias o alianzas. Nuestro equipo responde rapido.",
            )}
          </p>
        </header>

        <div className="grid gap-12 lg:grid-cols-3">
          <aside className="space-y-8 lg:col-span-1">
            <section>
              <h2 className={`mb-6 text-2xl font-bold ${isDarkMode ? "text-white" : "text-gray-900"}`}>
                {t(locale, "Informacoes de Contato", "Contact Information", "Informacion de Contacto")}
              </h2>

              <div className="space-y-6">
                <article className="flex items-start gap-4">
                  <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 text-white">
                    <Mail className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className={`mb-1 font-semibold ${isDarkMode ? "text-white" : "text-gray-900"}`}>E-mail</h3>
                    <p className={isDarkMode ? "text-gray-300" : "text-slate-600"}>contato.aura.mind@assistente.com</p>
                  </div>
                </article>

                <article className="flex items-start gap-4">
                  <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white">
                    <Phone className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className={`mb-1 font-semibold ${isDarkMode ? "text-white" : "text-gray-900"}`}>
                      {t(locale, "Telefone", "Phone", "Telefono")}
                    </h3>
                    <p className={isDarkMode ? "text-gray-300" : "text-slate-600"}>+55 (11) 4002-8922</p>
                  </div>
                </article>
              </div>
            </section>

            <section
              className={`rounded-2xl p-6 ${
                isDarkMode ? "bg-gradient-to-br from-gray-800 to-gray-900" : "border border-blue-100 bg-gradient-to-br from-white/90 to-blue-50/80 shadow-sm"
              }`}
            >
              <h3 className={`mb-2 font-semibold ${isDarkMode ? "text-white" : "text-gray-900"}`}>
                {t(locale, "Horario de Atendimento", "Business Hours", "Horario de Atencion")}
              </h3>
              <p className={`text-sm leading-relaxed ${isDarkMode ? "text-gray-300" : "text-slate-600"}`}>
                {t(locale, "Segunda a Sexta: 9h as 18h", "Monday to Friday: 9am to 6pm", "Lunes a Viernes: 9h a 18h")}
                <br />
                {t(locale, "Sabado: 9h as 13h", "Saturday: 9am to 1pm", "Sabado: 9h a 13h")}
                <br />
                {t(locale, "Canal prioritario 24/7", "Priority channel 24/7", "Canal prioritario 24/7")}
              </p>
            </section>
          </aside>

          <section className="lg:col-span-2">
            <div
              className={`rounded-2xl border-2 p-8 ${
                isDarkMode ? "border-gray-700 bg-gray-800" : "border-blue-100 bg-white/90 shadow-[0_18px_45px_rgba(37,99,235,0.14)] backdrop-blur-sm"
              }`}
            >
              <h2 className={`mb-6 text-2xl font-bold ${isDarkMode ? "text-white" : "text-gray-900"}`}>
                {t(locale, "Envie sua Mensagem", "Send Your Message", "Envia tu Mensaje")}
              </h2>

              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid gap-6 md:grid-cols-2">
                  <div>
                    <label htmlFor="name" className={`mb-2 block text-sm font-medium ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>
                      {t(locale, "Nome Completo", "Full Name", "Nombre Completo")}
                    </label>
                    <input
                      id="name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      value={formData.name}
                      onChange={handleChange}
                      required
                      placeholder={t(locale, "Seu nome…", "Your name…", "Tu nombre…")}
                      className={`w-full rounded-lg border-2 px-4 py-3 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/20 ${
                        isDarkMode
                          ? "border-gray-600 bg-gray-700 text-white placeholder-gray-500 focus:border-blue-500"
                          : "border-blue-100 bg-white text-slate-900 placeholder:text-slate-400 focus:border-blue-500"
                      }`}
                    />
                  </div>

                  <div>
                    <label htmlFor="email" className={`mb-2 block text-sm font-medium ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>
                      E-mail
                    </label>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      spellCheck={false}
                      value={formData.email}
                      onChange={handleChange}
                      required
                      placeholder="you@email.com"
                      className={`w-full rounded-lg border-2 px-4 py-3 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/20 ${
                        isDarkMode
                          ? "border-gray-600 bg-gray-700 text-white placeholder-gray-500 focus:border-blue-500"
                          : "border-blue-100 bg-white text-slate-900 placeholder:text-slate-400 focus:border-blue-500"
                      }`}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="subject" className={`mb-2 block text-sm font-medium ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>
                    {t(locale, "Assunto", "Subject", "Asunto")}
                  </label>
                  <select
                    id="subject"
                    name="subject"
                    value={formData.subject}
                    onChange={handleChange}
                    required
                    className={`w-full rounded-lg border-2 px-4 py-3 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/20 ${
                      isDarkMode ? "border-gray-600 bg-gray-700 text-white focus:border-blue-500" : "border-blue-100 bg-white text-slate-900 focus:border-blue-500"
                    }`}
                  >
                    <option value="">{t(locale, "Selecione um assunto", "Select a subject", "Selecciona un asunto")}</option>
                    <option value="duvida">{t(locale, "Duvida geral", "General question", "Duda general")}</option>
                    <option value="suporte">{t(locale, "Suporte tecnico", "Technical support", "Soporte tecnico")}</option>
                    <option value="vendas">{t(locale, "Comercial", "Sales", "Ventas")}</option>
                    <option value="parceria">{t(locale, "Parceria", "Partnership", "Alianza")}</option>
                    <option value="outro">{t(locale, "Outro", "Other", "Otro")}</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="message" className={`mb-2 block text-sm font-medium ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>
                    {t(locale, "Mensagem", "Message", "Mensaje")}
                  </label>
                  <textarea
                    id="message"
                    name="message"
                    rows={6}
                    autoComplete="off"
                    value={formData.message}
                    onChange={handleChange}
                    required
                    placeholder={t(locale, "Digite sua mensagem…", "Type your message…", "Escribe tu mensaje…")}
                    className={`w-full resize-none rounded-lg border-2 px-4 py-3 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/20 ${
                      isDarkMode
                        ? "border-gray-600 bg-gray-700 text-white placeholder-gray-500 focus:border-blue-500"
                        : "border-blue-100 bg-white text-slate-900 placeholder:text-slate-400 focus:border-blue-500"
                    }`}
                  />
                </div>

                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-8 py-4 font-medium text-white shadow-lg transition-[transform,box-shadow,background-color] duration-300 hover:from-blue-700 hover:to-indigo-700 hover:shadow-xl"
                >
                  <Send className="h-5 w-5" />
                  {t(locale, "Enviar Mensagem", "Send Message", "Enviar Mensaje")}
                </button>
              </form>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
