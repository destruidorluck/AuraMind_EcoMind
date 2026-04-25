'use client'

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

interface ThemeContextType {
  theme: "light" | "dark";
  isDarkMode: boolean;
  toggleTheme: () => void;
  toggleDarkMode: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);
const DEFAULT_THEME = "dark";

const readInitialTheme = (): "light" | "dark" => {
  if (typeof window === "undefined") {
    return DEFAULT_THEME;
  }

  const savedTheme = window.localStorage.getItem("theme");
  if (savedTheme === "light" || savedTheme === "dark") {
    return savedTheme;
  }

  const legacySaved = window.localStorage.getItem("darkMode");
  if (legacySaved) {
    return JSON.parse(legacySaved) ? "dark" : "light";
  }

  return DEFAULT_THEME;
};

const applyTheme = (theme: "light" | "dark") => {
  document.documentElement.classList.toggle("dark", theme === "dark");
};

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<"light" | "dark">(DEFAULT_THEME);
  const [hasInitialized, setHasInitialized] = useState(false);

  useEffect(() => {
    const initialTheme = readInitialTheme();
    setTheme(initialTheme);
    applyTheme(initialTheme);
    setHasInitialized(true);
  }, []);

  useEffect(() => {
    if (!hasInitialized) {
      return;
    }

    window.localStorage.setItem("theme", theme);
    applyTheme(theme);
  }, [hasInitialized, theme]);

  const toggleTheme = () => {
    setTheme((previous) => (previous === "light" ? "dark" : "light"));
  };

  const isDarkMode = theme === "dark";

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isDarkMode,
        toggleTheme,
        toggleDarkMode: toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export const DarkModeProvider = ThemeProvider;

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within ThemeProvider (or DarkModeProvider)");
  }
  return context;
}

export function useDarkMode() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useDarkMode must be used within DarkModeProvider (or ThemeProvider)");
  }
  return context;
}
