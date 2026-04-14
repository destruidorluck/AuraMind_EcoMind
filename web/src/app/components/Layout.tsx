import { Link, Outlet, useLocation, useNavigate } from "react-router";
import {
  Menu,
  X,
  Sun,
  Moon,
  User,
  ChevronDown,
  LogOut,
  Settings,
  Package,
  CreditCard,
  Facebook,
  Instagram,
  Youtube,
  Linkedin,
  Twitter,
  ArrowRight,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useDarkMode } from "../context/DarkModeContext";
import { useAuth } from "../context/AuthContext";
import logoLight from "../../imports/logo-light.png";
import logoDark from "../../imports/logo-dark.png";

export function Layout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const { isDarkMode, toggleDarkMode } = useDarkMode();
  const { user, isAuthenticated, isLoadingAuth, logout } = useAuth();

  const accountLinks = isAuthenticated
    ? [
        { label: "Minha conta", href: "/conta?secao=conta" },
        { label: "Pedidos", href: "/conta?secao=pedidos" },
        { label: "Pagamentos", href: "/conta?secao=pagamentos" },
        { label: "Assinaturas", href: "/conta?secao=assinaturas" },
      ]
    : [
        { label: "Cadastrar-se", href: "/registro" },
        { label: "Entrar", href: "/login" },
        { label: "Minha conta", href: "/conta?secao=conta" },
        { label: "Assinaturas", href: "/conta?secao=assinaturas" },
      ];

  const navigation = [
    { name: "Inicio", href: "/" },
    { name: "Recursos", href: "/recursos" },
    { name: "Sobre", href: "/sobre" },
    { name: "Planos", href: "/planos" },
    { name: "Contato", href: "/contato" },
  ];

  const footerSections = [
    {
      title: "Sua conta",
      links: accountLinks,
    },
    {
      title: "Descobrir",
      links: [
        { label: "Recursos", href: "/recursos" },
        { label: "Planos", href: "/planos" },
        { label: "Chat de demonstracao", href: "/chat" },
        { label: "Sobre o produto", href: "/sobre" },
      ],
    },
    {
      title: "Empresa",
      links: [
        { label: "Sobre nos", href: "/sobre" },
        { label: "Contato", href: "/contato" },
        { label: "Ajuda", href: "/contato" },
        { label: "Trabalhe conosco", href: "/contato" },
      ],
    },
  ];

  const socialLinks = [
    { label: "Facebook", icon: Facebook, href: "https://www.facebook.com" },
    { label: "X", icon: Twitter, href: "https://x.com" },
    { label: "YouTube", icon: Youtube, href: "https://www.youtube.com" },
    { label: "Instagram", icon: Instagram, href: "https://www.instagram.com" },
    { label: "LinkedIn", icon: Linkedin, href: "https://www.linkedin.com" },
  ];

  const isActive = (href: string) => {
    if (href === "/") return location.pathname === "/";
    return location.pathname.startsWith(href);
  };

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    setMobileMenuOpen(false);
    setAccountMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (!accountMenuRef.current) return;
      if (!accountMenuRef.current.contains(event.target as Node)) {
        setAccountMenuOpen(false);
      }
    };

    if (accountMenuOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
    }
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [accountMenuOpen]);

  useEffect(() => {
    if (!mobileMenuOpen && !accountMenuOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
        setAccountMenuOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen, accountMenuOpen]);

  const handleNavClick = (href: string) => {
    if (href === "/") {
      window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
    }
    setMobileMenuOpen(false);
    setAccountMenuOpen(false);
  };

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      setAccountMenuOpen(false);
      navigate("/");
    }
  };

  const firstName = user?.name?.split(" ")[0] || "Conta";
  const mobileMenuId = "primary-navigation-mobile";
  const accountMenuId = "account-navigation-panel";

  return (
    <div className={`min-h-screen ${isDarkMode ? "bg-gray-900" : "bg-[linear-gradient(180deg,#f8fbff_0%,#eef4ff_45%,#f8fbff_100%)]"}`}>
      <a
        href="#main-content"
        className="sr-only fixed left-4 top-4 z-[70] rounded-full bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-lg focus:not-sr-only"
      >
        Pular para o conteúdo principal
      </a>
      
      {/* Estilização da Scrollbar Dinâmica e Mais Colorida */}
      <style>{`
        ::-webkit-scrollbar {
          width: 14px;
        }
        ::-webkit-scrollbar-track {
          background: ${isDarkMode ? "linear-gradient(to bottom, #1d0f3b, #111827)" : "linear-gradient(to bottom, #f3e8ff, #f1f5f9)"};
        }
        ::-webkit-scrollbar-thumb {
          background: ${isDarkMode ? "linear-gradient(to bottom, #a855f7, #3b82f6, #06b6d4)" : "linear-gradient(to bottom, #d8b4fe, #a5b4fc, #99f6e4)"};
          border-radius: 20px;
          border: 2px solid ${isDarkMode ? "#111827" : "#f1f5f9"};
          box-shadow: 0 0 10px rgba(${isDarkMode ? '168, 85, 247, 0.4)' : '108, 142, 235, 0.2)'});
        }
        ::-webkit-scrollbar-thumb:hover {
          background: ${isDarkMode ? "linear-gradient(to bottom, #c084fc, #60a5fa, #22d3ee)" : "linear-gradient(to bottom, #e9d5ff, #bfdbfe, #bef264)"};
          box-shadow: 0 0 15px rgba(${isDarkMode ? '192, 132, 252, 0.6)' : '108, 142, 235, 0.4)'});
        }
        /* Suporte Firefox */
        * {
          scrollbar-width: thin;
          scrollbar-color: ${isDarkMode ? "#a855f7 #1d0f3b" : "#d8b4fe #f3e8ff"};
        }
      `}</style>

      <header
        className={`fixed w-full top-0 z-50 backdrop-blur-sm border-b ${
          isDarkMode ? "bg-gray-900/95 border-gray-800" : "bg-white/85 border-blue-100 shadow-[0_10px_30px_rgba(37,99,235,0.12)]"
        }`}
        style={{
          paddingTop: "env(safe-area-inset-top)",
          paddingLeft: "env(safe-area-inset-left)",
          paddingRight: "env(safe-area-inset-right)",
        }}
      >
        <nav className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
          <div className="flex h-16 min-w-0 items-center justify-between gap-2 sm:gap-4">
            <Link
              to="/"
              onClick={() => handleNavClick("/")}
              className="flex min-w-0 flex-1 items-center gap-2 pr-2 sm:flex-none sm:gap-3 sm:pr-0"
            >
              <img src={isDarkMode ? logoDark : logoLight} alt="Auramind" className="h-7 w-auto min-[380px]:h-8 sm:h-10" />
              <span className="min-w-0 truncate text-[1.2rem] font-aura font-bold leading-none tracking-wide text-transparent bg-gradient-to-r from-cyan-400 via-blue-500 to-purple-500 bg-clip-text min-[360px]:text-[1.35rem] min-[420px]:text-[1.55rem] sm:text-2xl">
                Auramind
              </span>
            </Link>

            <div className="hidden min-[1200px]:flex min-[1200px]:items-center min-[1200px]:gap-5 xl:gap-6 2xl:gap-8">
              {navigation.map((item) => (
                <Link
                  key={item.name}
                  to={item.href}
                  onClick={() => handleNavClick(item.href)}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className={`whitespace-nowrap text-sm transition-colors ${
                    isActive(item.href)
                      ? "text-blue-600 font-medium"
                      : isDarkMode
                      ? "text-gray-300 hover:text-white"
                      : "text-slate-600 hover:text-blue-700"
                  }`}
                >
                  {item.name}
                </Link>
              ))}

              <button
                type="button"
                onClick={toggleDarkMode}
                className={`p-2 rounded-lg transition-colors ${
                  isDarkMode ? "text-gray-300 hover:bg-gray-800" : "text-slate-600 hover:bg-blue-50"
                }`}
                aria-label={isDarkMode ? "Ativar modo claro" : "Ativar modo escuro"}
                aria-pressed={isDarkMode}
              >
                {isDarkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </button>

              {isLoadingAuth ? (
                <div className="h-11 w-24" />
              ) : isAuthenticated && user ? (
                <div ref={accountMenuRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setAccountMenuOpen((prev) => !prev)}
                    className={`flex items-center gap-2 rounded-full pl-1.5 pr-3 py-1.5 border transition-colors ${
                      isDarkMode
                        ? "border-gray-700 hover:bg-gray-800 text-gray-200"
                        : "border-blue-100 hover:bg-blue-50 text-slate-700"
                    }`}
                    aria-haspopup="menu"
                    aria-expanded={accountMenuOpen}
                    aria-controls={accountMenuId}
                  >
                    <img src={user.avatarUrl} alt={user.name} className="w-8 h-8 rounded-full" />
                    <span className="text-sm font-medium">Ola, {firstName}</span>
                    <ChevronDown className="w-4 h-4" />
                  </button>

                  {accountMenuOpen && (
                    <div
                      id={accountMenuId}
                      aria-label="Menu da conta"
                      className={`absolute right-0 mt-3 w-[min(620px,calc(100vw-2rem))] rounded-xl border shadow-2xl overflow-hidden ${
                        isDarkMode ? "bg-gray-900 border-gray-700" : "bg-white border-blue-100 shadow-[0_14px_40px_rgba(37,99,235,0.16)]"
                      }`}
                    >
                      <div className={`${isDarkMode ? "bg-cyan-900/30" : "bg-blue-50"} px-5 py-4 border-b ${isDarkMode ? "border-gray-700" : "border-blue-100"}`}>
                        <div className="flex items-center gap-3">
                          <img src={user.avatarUrl} alt={user.name} className="w-11 h-11 rounded-full" />
                          <div>
                            <p className={`text-sm font-semibold ${isDarkMode ? "text-white" : "text-gray-900"}`}>Quem esta comprando? {user.name}</p>
                            <p className={`text-xs ${isDarkMode ? "text-cyan-200" : "text-blue-700"}`}>Gerenciar perfil e preferencias</p>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2">
                        <div className={`p-5 sm:border-r ${isDarkMode ? "border-gray-700" : "border-gray-200"}`}>
                          <h3 className={`font-semibold mb-3 ${isDarkMode ? "text-white" : "text-gray-900"}`}>Suas listas</h3>
                          <div className="space-y-2 text-sm">
                            <Link to="/conta?secao=recomendacoes" onClick={() => setAccountMenuOpen(false)} className={`block ${isDarkMode ? "text-gray-300 hover:text-white" : "text-gray-700 hover:text-gray-900"}`}>
                              Lista de desejos
                            </Link>
                            <Link to="/conta?secao=recomendacoes" onClick={() => setAccountMenuOpen(false)} className={`block ${isDarkMode ? "text-gray-300 hover:text-white" : "text-gray-700 hover:text-gray-900"}`}>
                              Recomendados para voce
                            </Link>
                            <Link to="/conta?secao=assinaturas" onClick={() => setAccountMenuOpen(false)} className={`block ${isDarkMode ? "text-gray-300 hover:text-white" : "text-gray-700 hover:text-gray-900"}`}>
                              Inscricoes e assinaturas
                            </Link>
                          </div>
                        </div>

                        <div className="p-5">
                          <h3 className={`font-semibold mb-3 ${isDarkMode ? "text-white" : "text-gray-900"}`}>Sua conta</h3>
                          <div className="grid grid-cols-1 gap-1 text-sm">
                            <Link to="/conta?secao=conta" onClick={() => setAccountMenuOpen(false)} className={`px-2 py-1.5 rounded ${isDarkMode ? "text-gray-300 hover:bg-gray-800 hover:text-white" : "text-slate-700 hover:bg-blue-50 hover:text-blue-800"}`}>
                              Sua conta
                            </Link>
                            <Link to="/conta?secao=pedidos" onClick={() => setAccountMenuOpen(false)} className={`px-2 py-1.5 rounded ${isDarkMode ? "text-gray-300 hover:bg-gray-800 hover:text-white" : "text-slate-700 hover:bg-blue-50 hover:text-blue-800"}`}>
                              Seus pedidos
                            </Link>
                            <Link to="/conta?secao=pagamentos" onClick={() => setAccountMenuOpen(false)} className={`px-2 py-1.5 rounded ${isDarkMode ? "text-gray-300 hover:bg-gray-800 hover:text-white" : "text-slate-700 hover:bg-blue-50 hover:text-blue-800"}`}>
                              Pagamentos
                            </Link>
                            <Link to="/conta?secao=assinaturas" onClick={() => setAccountMenuOpen(false)} className={`px-2 py-1.5 rounded ${isDarkMode ? "text-gray-300 hover:bg-gray-800 hover:text-white" : "text-slate-700 hover:bg-blue-50 hover:text-blue-800"}`}>
                              Assinaturas
                            </Link>
                            <Link to="/conta?secao=seguranca" onClick={() => setAccountMenuOpen(false)} className={`px-2 py-1.5 rounded ${isDarkMode ? "text-gray-300 hover:bg-gray-800 hover:text-white" : "text-slate-700 hover:bg-blue-50 hover:text-blue-800"}`}>
                              Seguranca e privacidade
                            </Link>
                            <Link to="/chat" onClick={() => setAccountMenuOpen(false)} className={`px-2 py-1.5 rounded ${isDarkMode ? "text-gray-300 hover:bg-gray-800 hover:text-white" : "text-slate-700 hover:bg-blue-50 hover:text-blue-800"}`}>
                              Continuar comprando
                            </Link>
                          </div>

                          <div className={`mt-4 pt-3 border-t ${isDarkMode ? "border-gray-700" : "border-gray-200"} space-y-2`}>
                            <button
                              type="button"
                              className={`w-full text-left text-sm px-2 py-1.5 rounded ${
                                isDarkMode ? "text-gray-300 hover:bg-gray-800 hover:text-white" : "text-slate-700 hover:bg-blue-50 hover:text-blue-800"
                              }`}
                            >
                              Trocar contas
                            </button>
                            <button
                              type="button"
                              onClick={handleLogout}
                              className={`w-full flex items-center gap-2 text-sm px-2 py-1.5 rounded ${
                                isDarkMode ? "text-rose-300 hover:bg-rose-950/40" : "text-rose-700 hover:bg-rose-50"
                              }`}
                            >
                              <LogOut className="w-4 h-4" />
                              Sair da conta
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <Link
                  to="/login"
                  className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                    isDarkMode ? "text-gray-300 hover:bg-gray-800" : "text-slate-700 hover:bg-blue-50"
                  }`}
                >
                  <User className="w-4 h-4" />
                  Entrar
                </Link>
              )}

              <Link
                to="/planos"
                className="px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-purple-600 to-blue-600 rounded-lg transition-[background-color,box-shadow,transform] duration-200 hover:from-purple-700 hover:to-blue-700"
              >
                Comprar
              </Link>
            </div>

            <button
              type="button"
              className={`min-[1200px]:hidden shrink-0 p-2 rounded-lg transition-colors ${
                isDarkMode ? "text-gray-300 hover:bg-gray-800" : "text-slate-600 hover:bg-blue-50"
              }`}
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? "Fechar menu principal" : "Abrir menu principal"}
              aria-expanded={mobileMenuOpen}
              aria-controls={mobileMenuId}
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </nav>

        {mobileMenuOpen && (
          <div
            id={mobileMenuId}
            aria-label="Menu principal"
            className={`min-[1200px]:hidden max-h-[calc(100svh-4rem)] overflow-y-auto border-t ${
              isDarkMode ? "bg-gray-900 border-gray-800" : "bg-white/95 border-blue-100"
            }`}
          >
            <div className="space-y-1 px-4 py-4 sm:px-6">
              {navigation.map((item) => (
                <Link
                  key={item.name}
                  to={item.href}
                  onClick={() => handleNavClick(item.href)}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className={`block px-4 py-3 rounded-lg text-base transition-colors ${
                    isActive(item.href)
                      ? "text-blue-600 bg-blue-50 font-medium"
                      : isDarkMode
                      ? "text-gray-300 hover:bg-gray-800"
                      : "text-slate-600 hover:bg-blue-50"
                  }`}
                >
                  {item.name}
                </Link>
              ))}

              {isLoadingAuth ? null : isAuthenticated && user ? (
                <div className={`mt-4 rounded-xl p-4 border ${isDarkMode ? "border-gray-700 bg-gray-800" : "border-blue-100 bg-blue-50/60"}`}>
                  <div className="flex items-center gap-3 mb-3">
                    <img src={user.avatarUrl} alt={user.name} className="w-10 h-10 rounded-full" />
                    <div>
                      <p className={`text-sm font-medium ${isDarkMode ? "text-white" : "text-gray-900"}`}>{user.name}</p>
                      <p className={`text-xs ${isDarkMode ? "text-gray-400" : "text-gray-600"}`}>{user.email}</p>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Link to="/conta?secao=conta" onClick={() => setMobileMenuOpen(false)} className={`flex items-center gap-2 text-sm px-3 py-2 rounded-lg ${isDarkMode ? "text-gray-300 hover:bg-gray-700" : "text-slate-700 hover:bg-white"}`}>
                      <Settings className="w-4 h-4" />
                      Minha conta
                    </Link>
                    <Link to="/conta?secao=pedidos" onClick={() => setMobileMenuOpen(false)} className={`flex items-center gap-2 text-sm px-3 py-2 rounded-lg ${isDarkMode ? "text-gray-300 hover:bg-gray-700" : "text-slate-700 hover:bg-white"}`}>
                      <Package className="w-4 h-4" />
                      Pedidos
                    </Link>
                    <Link to="/conta?secao=pagamentos" onClick={() => setMobileMenuOpen(false)} className={`flex items-center gap-2 text-sm px-3 py-2 rounded-lg ${isDarkMode ? "text-gray-300 hover:bg-gray-700" : "text-slate-700 hover:bg-white"}`}>
                      <CreditCard className="w-4 h-4" />
                      Pagamentos
                    </Link>
                    <button
                      onClick={handleLogout}
                      className={`w-full text-left flex items-center gap-2 text-sm px-3 py-2 rounded-lg ${
                        isDarkMode ? "text-rose-300 hover:bg-rose-950/40" : "text-rose-700 hover:bg-rose-50"
                      }`}
                    >
                      <LogOut className="w-4 h-4" />
                      Sair
                    </button>
                  </div>
                </div>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-center gap-2 mt-4 px-4 py-3 rounded-lg ${
                    isDarkMode ? "bg-gray-800 text-gray-300" : "bg-blue-50 text-slate-700"
                  }`}
                >
                  <User className="w-5 h-5" />
                  Entrar
                </Link>
              )}

              <div className="flex gap-2 mt-3">
                <button
                  type="button"
                  onClick={toggleDarkMode}
                  className={`flex-1 px-4 py-3 rounded-lg transition-colors flex items-center justify-center gap-2 ${
                    isDarkMode ? "bg-gray-800 text-gray-300" : "bg-blue-50 text-slate-700"
                  }`}
                  aria-label={isDarkMode ? "Ativar modo claro" : "Ativar modo escuro"}
                  aria-pressed={isDarkMode}
                >
                  {isDarkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
                  {isDarkMode ? "Claro" : "Escuro"}
                </button>
                <Link
                  to="/planos"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 px-4 py-3 text-center text-sm font-medium text-white bg-gradient-to-r from-purple-600 to-blue-600 rounded-lg transition-[background-color,box-shadow,transform] duration-200 hover:from-purple-700 hover:to-blue-700"
                >
                  Comprar
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      <main id="main-content" className="pt-[calc(4rem+env(safe-area-inset-top))]">
        <Outlet />
      </main>
      <footer className="mt-20 px-6 pb-[calc(2rem+env(safe-area-inset-bottom))] lg:px-8">
        <div
          className={`mx-auto max-w-7xl rounded-[2rem] border p-8 md:p-12 ${
            isDarkMode
              ? "bg-gray-900 border-gray-800 text-white shadow-[0_24px_80px_rgba(0,0,0,0.35)]"
              : "bg-white/90 border-blue-100 text-slate-900 shadow-[0_24px_80px_rgba(37,99,235,0.16)] backdrop-blur-sm"
          }`}
        >
          <div
            className={`mb-10 flex flex-col gap-6 border-b pb-8 md:flex-row md:items-center md:justify-between ${
              isDarkMode ? "border-gray-800" : "border-blue-100"
            }`}
          >
            <div>
              <div className="mb-4 flex items-center gap-3">
                <img src={isDarkMode ? logoDark : logoLight} alt="Auramind" className="h-11 w-auto" />
                <span className="bg-gradient-to-r from-cyan-400 via-blue-500 to-purple-500 bg-clip-text text-2xl font-aura font-bold tracking-wide text-transparent">
                  Auramind
                </span>
              </div>
              <p className={`max-w-2xl text-sm md:text-base ${isDarkMode ? "text-gray-300" : "text-slate-600"}`}>
                Plataforma de IA para produtividade, automacao residencial e comunicacao inteligente. Conecte seu dia a dia, centralize tarefas e deixe a tecnologia trabalhar a seu favor.
              </p>
            </div>

            {!isLoadingAuth && (
              <Link
                to={isAuthenticated ? "/conta?secao=conta" : "/registro"}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 px-5 py-3 text-sm font-semibold text-white transition-[background-color,box-shadow,transform] duration-200 hover:from-purple-700 hover:to-blue-700"
              >
                {isAuthenticated ? "Abrir minha conta" : "Criar conta gratuita"}
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>

          <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4">
            {footerSections.map((section) => (
              <div key={section.title}>
                <h3 className={`mb-4 text-sm font-semibold uppercase tracking-[0.16em] ${isDarkMode ? "text-gray-200" : "text-slate-700"}`}>
                  {section.title}
                </h3>
                <ul className="space-y-3">
                  {section.links.map((link) => (
                    <li key={link.label}>
                      <Link
                        to={link.href}
                        onClick={() => handleNavClick(link.href)}
                        className={`text-sm transition-colors ${isDarkMode ? "text-gray-400 hover:text-white" : "text-slate-600 hover:text-blue-700"}`}
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}

            <div>
              <h3 className={`mb-4 text-sm font-semibold uppercase tracking-[0.16em] ${isDarkMode ? "text-gray-200" : "text-slate-700"}`}>
                Fale conosco
              </h3>
              <ul className={`space-y-2 text-sm ${isDarkMode ? "text-gray-400" : "text-slate-600"}`}>
                <li>contato.aura.mind@assistente.com</li>
                <li>+55 (11) 4002-8922</li>
                <li>Seg a Sex, 9h as 18h</li>
              </ul>

              <h4 className={`mb-3 mt-6 text-xs font-semibold uppercase tracking-[0.16em] ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>
                Siga-nos
              </h4>
              <div className="flex flex-wrap gap-2">
                {socialLinks.map((social) => (
                  <a
                    key={social.label}
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={social.label}
                    className={`rounded-full border p-2 transition-colors ${
                      isDarkMode
                        ? "border-gray-700 text-gray-300 hover:border-gray-500 hover:text-white"
                        : "border-blue-100 text-slate-600 hover:border-blue-200 hover:text-blue-700"
                    }`}
                  >
                    <social.icon className="h-4 w-4" />
                  </a>
                ))}
              </div>
            </div>
          </div>

          <div
            className={`mt-10 flex flex-col gap-4 border-t pt-6 text-sm md:flex-row md:items-center md:justify-between ${
              isDarkMode ? "border-gray-800 text-gray-400" : "border-blue-100 text-slate-500"
            }`}
          >
            <p>Copyright 2026 Auramind. Todos os direitos reservados.</p>
            <div className="flex flex-wrap gap-5">
              <Link to="/termos" className={`transition-colors ${isDarkMode ? "hover:text-white" : "hover:text-blue-700"}`}>
                Termos de uso
              </Link>
              <Link to="/privacidade" className={`transition-colors ${isDarkMode ? "hover:text-white" : "hover:text-blue-700"}`}>
                Politica de privacidade
              </Link>
              <Link to="/contato" className={`transition-colors ${isDarkMode ? "hover:text-white" : "hover:text-blue-700"}`}>
                Ajuda
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
