import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type SupportedLocale = "pt-BR" | "en-US" | "es-ES";

type LanguageOption = {
  code: SupportedLocale;
  label: string;
  shortLabel: string;
  speechRecognitionLang: string;
  speechSynthesisLang: string;
  transcribeLang: string;
};

type LanguageContextValue = {
  locale: SupportedLocale;
  options: LanguageOption[];
  setLocale: (nextLocale: SupportedLocale) => void;
};

const STORAGE_KEY = "auramind.ui.locale";

const LANGUAGE_OPTIONS: LanguageOption[] = [
  {
    code: "pt-BR",
    label: "Portugues",
    shortLabel: "PT",
    speechRecognitionLang: "pt-BR",
    speechSynthesisLang: "pt-BR",
    transcribeLang: "pt-BR",
  },
  {
    code: "en-US",
    label: "English",
    shortLabel: "EN",
    speechRecognitionLang: "en-US",
    speechSynthesisLang: "en-US",
    transcribeLang: "en",
  },
  {
    code: "es-ES",
    label: "Espanol",
    shortLabel: "ES",
    speechRecognitionLang: "es-ES",
    speechSynthesisLang: "es-ES",
    transcribeLang: "es",
  },
];

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

const normalizeLocale = (value: unknown): SupportedLocale => {
  const normalized = String(value || "").toLowerCase();
  if (normalized.startsWith("en")) return "en-US";
  if (normalized.startsWith("es")) return "es-ES";
  return "pt-BR";
};

const readInitialLocale = (): SupportedLocale => {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored) return normalizeLocale(stored);
    return normalizeLocale(window.navigator.language);
  } catch {
    return "pt-BR";
  }
};

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<SupportedLocale>(readInitialLocale);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, locale);
    } catch {}
    document.documentElement.setAttribute("lang", locale);
  }, [locale]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      locale,
      options: LANGUAGE_OPTIONS,
      setLocale: (nextLocale) => setLocaleState(normalizeLocale(nextLocale)),
    }),
    [locale],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }
  return context;
}

export function getLanguageOption(locale: SupportedLocale) {
  return LANGUAGE_OPTIONS.find((option) => option.code === locale) || LANGUAGE_OPTIONS[0];
}

