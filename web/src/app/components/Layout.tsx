'use client'

import { Link, useLocation, useNavigate } from "@/next/react-router";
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
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useDarkMode } from "../context/DarkModeContext";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import logoLight from "../../imports/logo-light.png";
import logoDark from "../../imports/logo-dark.png";
import { resolveAssetUrl } from "@/lib/assets";
import { AuraMusicPlayer } from "./AuraMusicPlayer";

type LayoutCopy = {
  skipToContent: string;
  nav: {
    home: string;
    features: string;
    smartHome: string;
    about: string;
    pricing: string;
    contact: string;
    login: string;
    buy: string;
    openMenu: string;
    closeMenu: string;
    themeLight: string;
    themeDark: string;
    themeLightShort: string;
    themeDarkShort: string;
    language: string;
  };
  account: {
    guest: string;
    hello: string;
    menuLabel: string;
    whoBuying: string;
    profileHint: string;
    yourLists: string;
    wishlist: string;
    recommended: string;
    subscriptions: string;
    yourAccount: string;
    account: string;
    orders: string;
    payments: string;
    security: string;
    continueShopping: string;
    switchAccounts: string;
    logout: string;
    logoutShort: string;
  };
  footer: {
    yourAccount: string;
    discover: string;
    company: string;
    demoChat: string;
    productAbout: string;
    aboutUs: string;
    help: string;
    careers: string;
    blurb: string;
    openAccount: string;
    createAccount: string;
    contactUs: string;
    followUs: string;
    serviceHours: string;
    rights: string;
    terms: string;
    privacy: string;
  };
};

const copyByLocale: Record<string, LayoutCopy> = {
  "pt-BR": {
    skipToContent: "Pular para o conteudo principal",
    nav: {
      home: "Inicio",
      features: "Recursos",
      smartHome: "Casa",
      about: "Sobre",
      pricing: "Planos",
      contact: "Contato",
      login: "Entrar",
      buy: "Comprar",
      openMenu: "Abrir menu principal",
      closeMenu: "Fechar menu principal",
      themeLight: "Ativar modo claro",
      themeDark: "Ativar modo escuro",
      themeLightShort: "Claro",
      themeDarkShort: "Escuro",
      language: "Idioma",
    },
    account: {
      guest: "Conta",
      hello: "Ola",
      menuLabel: "Menu da conta",
      whoBuying: "Quem esta comprando?",
      profileHint: "Gerenciar perfil e preferencias",
      yourLists: "Suas listas",
      wishlist: "Lista de desejos",
      recommended: "Recomendados para voce",
      subscriptions: "Inscricoes e assinaturas",
      yourAccount: "Sua conta",
      account: "Sua conta",
      orders: "Seus pedidos",
      payments: "Pagamentos",
      security: "Seguranca e privacidade",
      continueShopping: "Continuar comprando",
      switchAccounts: "Trocar contas",
      logout: "Sair da conta",
      logoutShort: "Sair",
    },
    footer: {
      yourAccount: "Sua conta",
      discover: "Descobrir",
      company: "Empresa",
      demoChat: "Chat de demonstracao",
      productAbout: "Sobre o produto",
      aboutUs: "Sobre nos",
      help: "Ajuda",
      careers: "Trabalhe conosco",
      blurb:
        "Plataforma de IA para produtividade, automacao residencial e comunicacao inteligente. Conecte seu dia a dia, centralize tarefas e deixe a tecnologia trabalhar a seu favor.",
      openAccount: "Abrir minha conta",
      createAccount: "Criar conta gratuita",
      contactUs: "Fale conosco",
      followUs: "Siga-nos",
      serviceHours: "Seg a Sex, 9h as 18h",
      rights: "Copyright 2026 Auramind. Todos os direitos reservados.",
      terms: "Termos de uso",
      privacy: "Politica de privacidade",
    },
  },
  "en-US": {
    skipToContent: "Skip to main content",
    nav: {
      home: "Home",
      features: "Features",
      smartHome: "Smart Home",
      about: "About",
      pricing: "Pricing",
      contact: "Contact",
      login: "Sign In",
      buy: "Buy",
      openMenu: "Open main menu",
      closeMenu: "Close main menu",
      themeLight: "Enable light mode",
      themeDark: "Enable dark mode",
      themeLightShort: "Light",
      themeDarkShort: "Dark",
      language: "Language",
    },
    account: {
      guest: "Account",
      hello: "Hi",
      menuLabel: "Account menu",
      whoBuying: "Who is shopping?",
      profileHint: "Manage profile and preferences",
      yourLists: "Your lists",
      wishlist: "Wishlist",
      recommended: "Recommended for you",
      subscriptions: "Plans and subscriptions",
      yourAccount: "Your account",
      account: "Your account",
      orders: "Your orders",
      payments: "Payments",
      security: "Security and privacy",
      continueShopping: "Continue shopping",
      switchAccounts: "Switch accounts",
      logout: "Sign out",
      logoutShort: "Sign out",
    },
    footer: {
      yourAccount: "Your account",
      discover: "Discover",
      company: "Company",
      demoChat: "Demo chat",
      productAbout: "About the product",
      aboutUs: "About us",
      help: "Help",
      careers: "Careers",
      blurb:
        "AI platform for productivity, smart-home automation and intelligent communication. Connect your routine, centralize tasks and let technology work for you.",
      openAccount: "Open my account",
      createAccount: "Create free account",
      contactUs: "Contact us",
      followUs: "Follow us",
      serviceHours: "Mon to Fri, 9am to 6pm",
      rights: "Copyright 2026 Auramind. All rights reserved.",
      terms: "Terms of use",
      privacy: "Privacy policy",
    },
  },
  "es-ES": {
    skipToContent: "Ir al contenido principal",
    nav: {
      home: "Inicio",
      features: "Recursos",
      smartHome: "Casa",
      about: "Acerca de",
      pricing: "Planes",
      contact: "Contacto",
      login: "Entrar",
      buy: "Comprar",
      openMenu: "Abrir menu principal",
      closeMenu: "Cerrar menu principal",
      themeLight: "Activar modo claro",
      themeDark: "Activar modo oscuro",
      themeLightShort: "Claro",
      themeDarkShort: "Oscuro",
      language: "Idioma",
    },
    account: {
      guest: "Cuenta",
      hello: "Hola",
      menuLabel: "Menu de cuenta",
      whoBuying: "Quien esta comprando?",
      profileHint: "Gestionar perfil y preferencias",
      yourLists: "Tus listas",
      wishlist: "Lista de deseos",
      recommended: "Recomendado para ti",
      subscriptions: "Planes y suscripciones",
      yourAccount: "Tu cuenta",
      account: "Tu cuenta",
      orders: "Tus pedidos",
      payments: "Pagos",
      security: "Seguridad y privacidad",
      continueShopping: "Seguir comprando",
      switchAccounts: "Cambiar cuentas",
      logout: "Cerrar sesion",
      logoutShort: "Salir",
    },
    footer: {
      yourAccount: "Tu cuenta",
      discover: "Descubrir",
      company: "Empresa",
      demoChat: "Chat de demostracion",
      productAbout: "Sobre el producto",
      aboutUs: "Sobre nosotros",
      help: "Ayuda",
      careers: "Trabaja con nosotros",
      blurb:
        "Plataforma de IA para productividad, automatizacion residencial y comunicacion inteligente. Conecta tu rutina, centraliza tareas y deja que la tecnologia trabaje por ti.",
      openAccount: "Abrir mi cuenta",
      createAccount: "Crear cuenta gratis",
      contactUs: "Contactanos",
      followUs: "Siguenos",
      serviceHours: "Lun a Vie, 9h a 18h",
      rights: "Copyright 2026 Auramind. Todos los derechos reservados.",
      terms: "Terminos de uso",
      privacy: "Politica de privacidad",
    },
  },
};

export function Layout({ children }: { children: ReactNode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [desktopLanguageMenuOpen, setDesktopLanguageMenuOpen] = useState(false);
  const [mobileLanguageMenuOpen, setMobileLanguageMenuOpen] = useState(false);
  const [hasMounted, setHasMounted] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const desktopLanguageMenuRef = useRef<HTMLDivElement>(null);
  const mobileLanguageMenuRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const { isDarkMode, toggleDarkMode } = useDarkMode();
  const { user, isAuthenticated, isLoadingAuth, logout } = useAuth();
  const { locale, options, setLocale } = useLanguage();
  const copy = copyByLocale[locale] || copyByLocale["pt-BR"];
  const selectedLanguageOption = options.find((option) => option.code === locale) || options[0];
  const authUiReady = hasMounted && !isLoadingAuth;
  const hasAuthenticatedUser = authUiReady && isAuthenticated && !!user;

  const accountLinks = hasAuthenticatedUser
    ? [
      { label: copy.account.account, href: "/conta?secao=conta" },
      { label: copy.account.orders, href: "/conta?secao=pedidos" },
      { label: copy.account.payments, href: "/conta?secao=pagamentos" },
      { label: copy.account.subscriptions, href: "/conta?secao=assinaturas" },
    ]
    : [
      { label: copy.footer.createAccount, href: "/registro" },
      { label: copy.nav.login, href: "/login" },
      { label: copy.account.account, href: "/conta?secao=conta" },
      { label: copy.account.subscriptions, href: "/conta?secao=assinaturas" },
    ];

  const navigation = [
    { name: copy.nav.home, href: "/" },
    { name: copy.nav.features, href: "/recursos" },
    { name: copy.nav.smartHome, href: "/casa" },
    { name: copy.nav.about, href: "/sobre" },
    { name: copy.nav.pricing, href: "/planos" },
    { name: copy.nav.contact, href: "/contato" },
  ];

  const footerSections = [
    {
      title: copy.footer.yourAccount,
      links: accountLinks,
    },
    {
      title: copy.footer.discover,
      links: [
        { label: copy.nav.features, href: "/recursos" },
        { label: copy.nav.smartHome, href: "/casa" },
        { label: copy.nav.pricing, href: "/planos" },
        { label: copy.footer.demoChat, href: "/chat" },
        { label: copy.footer.productAbout, href: "/sobre" },
      ],
    },
    {
      title: copy.footer.company,
      links: [
        { label: copy.footer.aboutUs, href: "/sobre" },
        { label: copy.nav.contact, href: "/contato" },
        { label: copy.footer.help, href: "/contato" },
        { label: copy.footer.careers, href: "/contato" },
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
    setHasMounted(true);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    setMobileMenuOpen(false);
    setAccountMenuOpen(false);
    setDesktopLanguageMenuOpen(false);
    setMobileLanguageMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;

      if (accountMenuRef.current && !accountMenuRef.current.contains(target)) {
        setAccountMenuOpen(false);
      }
      if (desktopLanguageMenuRef.current && !desktopLanguageMenuRef.current.contains(target)) {
        setDesktopLanguageMenuOpen(false);
      }
      if (mobileLanguageMenuRef.current && !mobileLanguageMenuRef.current.contains(target)) {
        setMobileLanguageMenuOpen(false);
      }
    };

    if (accountMenuOpen || desktopLanguageMenuOpen || mobileLanguageMenuOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
    }
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [accountMenuOpen, desktopLanguageMenuOpen, mobileLanguageMenuOpen]);

  useEffect(() => {
    if (!mobileMenuOpen && !accountMenuOpen && !desktopLanguageMenuOpen && !mobileLanguageMenuOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
        setAccountMenuOpen(false);
        setDesktopLanguageMenuOpen(false);
        setMobileLanguageMenuOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen, accountMenuOpen, desktopLanguageMenuOpen, mobileLanguageMenuOpen]);

  const handleNavClick = (href: string) => {
    if (href === "/") {
      window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
    }
    setMobileMenuOpen(false);
    setAccountMenuOpen(false);
    setDesktopLanguageMenuOpen(false);
    setMobileLanguageMenuOpen(false);
  };

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      setAccountMenuOpen(false);
      navigate("/");
    }
  };

  const firstName = user?.name?.split(" ")[0] || copy.account.guest;
  const mobileMenuId = "primary-navigation-mobile";
  const accountMenuId = "account-navigation-panel";
  const desktopLanguageMenuId = "layout-language-desktop-menu";
  const mobileLanguageMenuId = "layout-language-mobile-menu";
  const handleLocaleChange = (nextLocale: string) => {
    const selectedOption = options.find((option) => option.code === nextLocale);
    if (!selectedOption) return;
    setLocale(selectedOption.code);
    setDesktopLanguageMenuOpen(false);
    setMobileLanguageMenuOpen(false);
  };

  return (
    <div className={`min-h-screen ${isDarkMode ? "bg-gray-900" : "bg-[linear-gradient(180deg,#f8fbff_0%,#eef4ff_45%,#f8fbff_100%)]"}`}>
      <a
        href="#main-content"
        className="sr-only fixed left-4 top-4 z-[70] rounded-full bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-lg focus:not-sr-only"
      >
        {copy.skipToContent}
      </a>

      {/* Scrollbar customizada */}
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
        className={`fixed w-full top-0 z-50 backdrop-blur-sm border-b ${isDarkMode ? "bg-gray-900/95 border-gray-800" : "bg-white/85 border-blue-100 shadow-[0_10px_30px_rgba(37,99,235,0.12)]"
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
              <img src={resolveAssetUrl(isDarkMode ? logoDark : logoLight)} alt="Auramind" className="h-7 w-auto min-[380px]:h-8 sm:h-10" />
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
                  className={`whitespace-nowrap text-sm transition-colors ${isActive(item.href)
                      ? "text-blue-600 font-medium"
                      : isDarkMode
                        ? "text-gray-300 hover:text-white"
                        : "text-slate-600 hover:text-blue-700"
                    }`}
                >
                  {item.name}
                </Link>
              ))}

              <div ref={desktopLanguageMenuRef} className="relative inline-block">
                <button
                  type="button"
                  onClick={() => {
                    setDesktopLanguageMenuOpen((prev) => !prev);
                    setMobileLanguageMenuOpen(false);
                    setAccountMenuOpen(false);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg border pl-2.5 pr-2 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] transition-all duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/20 ${
                    isDarkMode
                      ? "border-gray-700 bg-gray-800 text-gray-200 hover:bg-gray-700"
                      : "border-blue-100 bg-white text-slate-700 hover:bg-blue-50"
                  }`}
                  aria-label={copy.nav.language}
                  aria-haspopup="listbox"
                  aria-expanded={desktopLanguageMenuOpen}
                  aria-controls={desktopLanguageMenuId}
                >
                  <span>{selectedLanguageOption.shortLabel}</span>
                  <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${desktopLanguageMenuOpen ? "rotate-180" : ""}`} />
                </button>

                <div
                  id={desktopLanguageMenuId}
                  role="listbox"
                  aria-label={copy.nav.language}
                  className={`absolute right-0 z-50 mt-2 w-44 origin-top-right rounded-xl border p-1.5 shadow-2xl transition-all duration-200 ${
                    desktopLanguageMenuOpen
                      ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
                      : "pointer-events-none -translate-y-1 scale-95 opacity-0"
                  } ${
                    isDarkMode
                      ? "border-gray-700 bg-gray-900 shadow-black/50"
                      : "border-blue-100 bg-white shadow-[0_20px_50px_rgba(37,99,235,0.15)]"
                  }`}
                >
                  {options.map((option) => (
                    <button
                      key={option.code}
                      type="button"
                      onClick={() => handleLocaleChange(option.code)}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                        locale === option.code
                          ? isDarkMode
                            ? "bg-blue-900/40 text-blue-100"
                            : "bg-blue-50 text-blue-700"
                          : isDarkMode
                            ? "text-gray-200 hover:bg-gray-800"
                            : "text-slate-700 hover:bg-blue-50"
                      }`}
                      role="option"
                      aria-selected={locale === option.code}
                    >
                      <span className="font-medium">{option.label}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-[0.12em] ${
                          locale === option.code
                            ? isDarkMode
                              ? "bg-blue-500/30 text-blue-100"
                              : "bg-blue-100 text-blue-700"
                            : isDarkMode
                              ? "bg-gray-700 text-gray-300"
                              : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {option.shortLabel}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={toggleDarkMode}
                className={`p-2 rounded-lg transition-colors ${isDarkMode ? "text-gray-300 hover:bg-gray-800" : "text-slate-600 hover:bg-blue-50"
                  }`}
                aria-label={isDarkMode ? copy.nav.themeLight : copy.nav.themeDark}
                aria-pressed={isDarkMode}
              >
                {isDarkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </button>

              {!authUiReady ? (
                <div className="h-11 w-24" />
              ) : hasAuthenticatedUser && user ? (
                <div ref={accountMenuRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setAccountMenuOpen((prev) => !prev)}
                    className={`flex items-center gap-2 rounded-full pl-1.5 pr-3 py-1.5 border transition-colors ${isDarkMode
                        ? "border-gray-700 hover:bg-gray-800 text-gray-200"
                        : "border-blue-100 hover:bg-blue-50 text-slate-700"
                      }`}
                    aria-haspopup="menu"
                    aria-expanded={accountMenuOpen}
                    aria-controls={accountMenuId}
                  >
                    <img src={user.avatarUrl} alt={user.name} className="w-8 h-8 rounded-full" />
                    <span className="text-sm font-medium">{copy.account.hello}, {firstName}</span>
                    <ChevronDown className="w-4 h-4" />
                  </button>

                  {accountMenuOpen && (
                    <div
                      id={accountMenuId}
                      aria-label={copy.account.menuLabel}
                      className={`absolute right-0 mt-3 w-[min(620px,calc(100vw-2rem))] rounded-xl border shadow-2xl overflow-hidden ${isDarkMode ? "bg-gray-900 border-gray-700" : "bg-white border-blue-100 shadow-[0_14px_40px_rgba(37,99,235,0.16)]"
                        }`}
                    >
                      <div className={`${isDarkMode ? "bg-cyan-900/30" : "bg-blue-50"} px-5 py-4 border-b ${isDarkMode ? "border-gray-700" : "border-blue-100"}`}>
                        <div className="flex items-center gap-3">
                          <img src={user.avatarUrl} alt={user.name} className="w-11 h-11 rounded-full" />
                          <div>
                            <p className={`text-sm font-semibold ${isDarkMode ? "text-white" : "text-gray-900"}`}>{copy.account.whoBuying} {user.name}</p>
                            <p className={`text-xs ${isDarkMode ? "text-cyan-200" : "text-blue-700"}`}>{copy.account.profileHint}</p>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2">
                        <div className={`p-5 sm:border-r ${isDarkMode ? "border-gray-700" : "border-gray-200"}`}>
                          <h3 className={`font-semibold mb-3 ${isDarkMode ? "text-white" : "text-gray-900"}`}>{copy.account.yourLists}</h3>
                          <div className="space-y-2 text-sm">
                            <Link to="/conta?secao=recomendacoes" onClick={() => setAccountMenuOpen(false)} className={`block ${isDarkMode ? "text-gray-300 hover:text-white" : "text-gray-700 hover:text-gray-900"}`}>
                              {copy.account.wishlist}
                            </Link>
                            <Link to="/conta?secao=recomendacoes" onClick={() => setAccountMenuOpen(false)} className={`block ${isDarkMode ? "text-gray-300 hover:text-white" : "text-gray-700 hover:text-gray-900"}`}>
                              {copy.account.recommended}
                            </Link>
                            <Link to="/conta?secao=assinaturas" onClick={() => setAccountMenuOpen(false)} className={`block ${isDarkMode ? "text-gray-300 hover:text-white" : "text-gray-700 hover:text-gray-900"}`}>
                              {copy.account.subscriptions}
                            </Link>
                          </div>
                        </div>

                        <div className="p-5">
                          <h3 className={`font-semibold mb-3 ${isDarkMode ? "text-white" : "text-gray-900"}`}>{copy.account.yourAccount}</h3>
                          <div className="grid grid-cols-1 gap-1 text-sm">
                            <Link to="/conta?secao=conta" onClick={() => setAccountMenuOpen(false)} className={`px-2 py-1.5 rounded ${isDarkMode ? "text-gray-300 hover:bg-gray-800 hover:text-white" : "text-slate-700 hover:bg-blue-50 hover:text-blue-800"}`}>
                              {copy.account.account}
                            </Link>
                            <Link to="/conta?secao=pedidos" onClick={() => setAccountMenuOpen(false)} className={`px-2 py-1.5 rounded ${isDarkMode ? "text-gray-300 hover:bg-gray-800 hover:text-white" : "text-slate-700 hover:bg-blue-50 hover:text-blue-800"}`}>
                              {copy.account.orders}
                            </Link>
                            <Link to="/conta?secao=pagamentos" onClick={() => setAccountMenuOpen(false)} className={`px-2 py-1.5 rounded ${isDarkMode ? "text-gray-300 hover:bg-gray-800 hover:text-white" : "text-slate-700 hover:bg-blue-50 hover:text-blue-800"}`}>
                              {copy.account.payments}
                            </Link>
                            <Link to="/conta?secao=assinaturas" onClick={() => setAccountMenuOpen(false)} className={`px-2 py-1.5 rounded ${isDarkMode ? "text-gray-300 hover:bg-gray-800 hover:text-white" : "text-slate-700 hover:bg-blue-50 hover:text-blue-800"}`}>
                              {copy.account.subscriptions}
                            </Link>
                            <Link to="/conta?secao=seguranca" onClick={() => setAccountMenuOpen(false)} className={`px-2 py-1.5 rounded ${isDarkMode ? "text-gray-300 hover:bg-gray-800 hover:text-white" : "text-slate-700 hover:bg-blue-50 hover:text-blue-800"}`}>
                              {copy.account.security}
                            </Link>
                            <Link to="/chat" onClick={() => setAccountMenuOpen(false)} className={`px-2 py-1.5 rounded ${isDarkMode ? "text-gray-300 hover:bg-gray-800 hover:text-white" : "text-slate-700 hover:bg-blue-50 hover:text-blue-800"}`}>
                              {copy.account.continueShopping}
                            </Link>
                          </div>

                          <div className={`mt-4 pt-3 border-t ${isDarkMode ? "border-gray-700" : "border-gray-200"} space-y-2`}>
                            <button
                              type="button"
                              className={`w-full text-left text-sm px-2 py-1.5 rounded ${isDarkMode ? "text-gray-300 hover:bg-gray-800 hover:text-white" : "text-slate-700 hover:bg-blue-50 hover:text-blue-800"
                                }`}
                            >
                              {copy.account.switchAccounts}
                            </button>
                            <button
                              type="button"
                              onClick={handleLogout}
                              className={`w-full flex items-center gap-2 text-sm px-2 py-1.5 rounded ${isDarkMode ? "text-rose-300 hover:bg-rose-950/40" : "text-rose-700 hover:bg-rose-50"
                                }`}
                            >
                              <LogOut className="w-4 h-4" />
                              {copy.account.logout}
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
                  className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors ${isDarkMode ? "text-gray-300 hover:bg-gray-800" : "text-slate-700 hover:bg-blue-50"
                    }`}
                >
                  <User className="w-4 h-4" />
                  {copy.nav.login}
                </Link>
              )}

              <Link
                to="/planos"
                className="px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-purple-600 to-blue-600 rounded-lg transition-[background-color,box-shadow,transform] duration-200 hover:from-purple-700 hover:to-blue-700"
              >
                {copy.nav.buy}
              </Link>
            </div>

            <button
              type="button"
              className={`min-[1200px]:hidden shrink-0 p-2 rounded-lg transition-colors ${isDarkMode ? "text-gray-300 hover:bg-gray-800" : "text-slate-600 hover:bg-blue-50"
                }`}
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? copy.nav.closeMenu : copy.nav.openMenu}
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
            aria-label={copy.nav.openMenu}
            className={`min-[1200px]:hidden max-h-[calc(100svh-4rem)] overflow-y-auto border-t ${isDarkMode ? "bg-gray-900 border-gray-800" : "bg-white/95 border-blue-100"
              }`}
          >
            <div className="space-y-1 px-4 py-4 sm:px-6">
              {navigation.map((item) => (
                <Link
                  key={item.name}
                  to={item.href}
                  onClick={() => handleNavClick(item.href)}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className={`block px-4 py-3 rounded-lg text-base transition-colors ${isActive(item.href)
                      ? "text-blue-600 bg-blue-50 font-medium"
                      : isDarkMode
                        ? "text-gray-300 hover:bg-gray-800"
                        : "text-slate-600 hover:bg-blue-50"
                    }`}
                >
                  {item.name}
                </Link>
              ))}

              {!authUiReady ? null : hasAuthenticatedUser && user ? (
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
                      {copy.account.account}
                    </Link>
                    <Link to="/conta?secao=pedidos" onClick={() => setMobileMenuOpen(false)} className={`flex items-center gap-2 text-sm px-3 py-2 rounded-lg ${isDarkMode ? "text-gray-300 hover:bg-gray-700" : "text-slate-700 hover:bg-white"}`}>
                      <Package className="w-4 h-4" />
                      {copy.account.orders}
                    </Link>
                    <Link to="/conta?secao=pagamentos" onClick={() => setMobileMenuOpen(false)} className={`flex items-center gap-2 text-sm px-3 py-2 rounded-lg ${isDarkMode ? "text-gray-300 hover:bg-gray-700" : "text-slate-700 hover:bg-white"}`}>
                      <CreditCard className="w-4 h-4" />
                      {copy.account.payments}
                    </Link>
                    <button
                      onClick={handleLogout}
                      className={`w-full text-left flex items-center gap-2 text-sm px-3 py-2 rounded-lg ${isDarkMode ? "text-rose-300 hover:bg-rose-950/40" : "text-rose-700 hover:bg-rose-50"
                        }`}
                    >
                      <LogOut className="w-4 h-4" />
                      {copy.account.logoutShort}
                    </button>
                  </div>
                </div>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-center gap-2 mt-4 px-4 py-3 rounded-lg ${isDarkMode ? "bg-gray-800 text-gray-300" : "bg-blue-50 text-slate-700"
                    }`}
                >
                  <User className="w-5 h-5" />
                  {copy.nav.login}
                </Link>
              )}

              <div ref={mobileLanguageMenuRef} className="mt-3">
                <p className={`mb-2 block text-xs font-semibold uppercase tracking-[0.14em] ${isDarkMode ? "text-gray-400" : "text-slate-500"}`}>
                  {copy.nav.language}
                </p>

                <button
                  type="button"
                  onClick={() => setMobileLanguageMenuOpen((prev) => !prev)}
                  className={`w-full rounded-lg border px-3 py-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/20 ${
                    isDarkMode ? "border-gray-700 bg-gray-800 text-gray-200" : "border-blue-100 bg-white text-slate-700"
                  }`}
                  aria-expanded={mobileLanguageMenuOpen}
                  aria-controls={mobileLanguageMenuId}
                  aria-label={copy.nav.language}
                >
                  <span className="flex items-center justify-between">
                    <span className="font-medium">{selectedLanguageOption.label}</span>
                    <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${mobileLanguageMenuOpen ? "rotate-180" : ""}`} />
                  </span>
                </button>

                <div
                  id={mobileLanguageMenuId}
                  className={`grid transition-all duration-300 ease-out ${mobileLanguageMenuOpen ? "mt-2 grid-rows-[1fr] opacity-100" : "mt-0 grid-rows-[0fr] opacity-0"}`}
                >
                  <div className="overflow-hidden">
                    <div
                      className={`space-y-1 rounded-xl border p-1.5 ${
                        isDarkMode ? "border-gray-700 bg-gray-900" : "border-blue-100 bg-white"
                      }`}
                    >
                      {options.map((option) => (
                        <button
                          key={option.code}
                          type="button"
                          onClick={() => handleLocaleChange(option.code)}
                          className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                            locale === option.code
                              ? isDarkMode
                                ? "bg-blue-900/40 text-blue-100"
                                : "bg-blue-50 text-blue-700"
                              : isDarkMode
                                ? "text-gray-200 hover:bg-gray-800"
                                : "text-slate-700 hover:bg-blue-50"
                          }`}
                        >
                          <span>{option.label}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-[0.12em] ${
                              locale === option.code
                                ? isDarkMode
                                  ? "bg-blue-500/30 text-blue-100"
                                  : "bg-blue-100 text-blue-700"
                                : isDarkMode
                                  ? "bg-gray-700 text-gray-300"
                                  : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {option.shortLabel}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex gap-2 mt-3">
                <button
                  type="button"
                  onClick={toggleDarkMode}
                  className={`flex-1 px-4 py-3 rounded-lg transition-colors flex items-center justify-center gap-2 ${isDarkMode ? "bg-gray-800 text-gray-300" : "bg-blue-50 text-slate-700"
                    }`}
                  aria-label={isDarkMode ? copy.nav.themeLight : copy.nav.themeDark}
                  aria-pressed={isDarkMode}
                >
                  {isDarkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
                  {isDarkMode ? copy.nav.themeLightShort : copy.nav.themeDarkShort}
                </button>
                <Link
                  to="/planos"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 px-4 py-3 text-center text-sm font-medium text-white bg-gradient-to-r from-purple-600 to-blue-600 rounded-lg transition-[background-color,box-shadow,transform] duration-200 hover:from-purple-700 hover:to-blue-700"
                >
                  {copy.nav.buy}
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      <main id="main-content" className="pt-[calc(4rem+env(safe-area-inset-top))]">
        {children}
      </main>
      {hasMounted ? <AuraMusicPlayer /> : null}
      <footer className="mt-20 px-6 pb-[calc(2rem+env(safe-area-inset-bottom))] lg:px-8">
        <div
          className={`mx-auto max-w-7xl rounded-[2rem] border p-8 md:p-12 ${isDarkMode
              ? "bg-gray-900 border-gray-800 text-white shadow-[0_24px_80px_rgba(0,0,0,0.35)]"
              : "bg-white/90 border-blue-100 text-slate-900 shadow-[0_24px_80px_rgba(37,99,235,0.16)] backdrop-blur-sm"
            }`}
        >
          <div
            className={`mb-10 flex flex-col gap-6 border-b pb-8 md:flex-row md:items-center md:justify-between ${isDarkMode ? "border-gray-800" : "border-blue-100"
              }`}
          >
            <div>
              <div className="mb-4 flex items-center gap-3">
                <img src={resolveAssetUrl(isDarkMode ? logoDark : logoLight)} alt="Auramind" className="h-11 w-auto" />
                <span className="bg-gradient-to-r from-cyan-400 via-blue-500 to-purple-500 bg-clip-text text-2xl font-aura font-bold tracking-wide text-transparent">
                  Auramind
                </span>
              </div>
              <p className={`max-w-2xl text-sm md:text-base ${isDarkMode ? "text-gray-300" : "text-slate-600"}`}>
                {copy.footer.blurb}
              </p>
            </div>

            {authUiReady && (
              <Link
                to={hasAuthenticatedUser ? "/conta?secao=conta" : "/registro"}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 px-5 py-3 text-sm font-semibold text-white transition-[background-color,box-shadow,transform] duration-200 hover:from-purple-700 hover:to-blue-700"
              >
                {hasAuthenticatedUser ? copy.footer.openAccount : copy.footer.createAccount}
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
                {copy.footer.contactUs}
              </h3>
              <ul className={`space-y-2 text-sm ${isDarkMode ? "text-gray-400" : "text-slate-600"}`}>
                <li>contato.aura.mind@assistente.com</li>
                <li>+55 (11) 4002-8922</li>
                <li>{copy.footer.serviceHours}</li>
              </ul>

              <h4 className={`mb-3 mt-6 text-xs font-semibold uppercase tracking-[0.16em] ${isDarkMode ? "text-gray-300" : "text-slate-700"}`}>
                {copy.footer.followUs}
              </h4>
              <div className="flex flex-wrap gap-2">
                {socialLinks.map((social) => (
                  <a
                    key={social.label}
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={social.label}
                    className={`rounded-full border p-2 transition-colors ${isDarkMode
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
            className={`mt-10 flex flex-col gap-4 border-t pt-6 text-sm md:flex-row md:items-center md:justify-between ${isDarkMode ? "border-gray-800 text-gray-400" : "border-blue-100 text-slate-500"
              }`}
          >
            <p>{copy.footer.rights}</p>
            <div className="flex flex-wrap gap-5">
              <Link to="/termos" className={`transition-colors ${isDarkMode ? "hover:text-white" : "hover:text-blue-700"}`}>
                {copy.footer.terms}
              </Link>
              <Link to="/privacidade" className={`transition-colors ${isDarkMode ? "hover:text-white" : "hover:text-blue-700"}`}>
                {copy.footer.privacy}
              </Link>
              <Link to="/contato" className={`transition-colors ${isDarkMode ? "hover:text-white" : "hover:text-blue-700"}`}>
                {copy.footer.help}
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
