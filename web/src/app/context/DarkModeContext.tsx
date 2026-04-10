import { createContext, useContext, useState, useEffect, ReactNode } from 'react';

// 1. Definição da Tipagem (Combinando os dois códigos)
interface ThemeContextType {
  theme: 'light' | 'dark';
  isDarkMode: boolean;
  toggleTheme: () => void;
  toggleDarkMode: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

// 2. Provedor Unificado
export function ThemeProvider({ children }: { children: ReactNode }) {
  // Inicialização inteligente: tenta ler o novo formato, depois o antigo, ou define 'dark'
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme) return savedTheme as 'light' | 'dark';

    const legacySaved = localStorage.getItem('darkMode');
    if (legacySaved) return JSON.parse(legacySaved) ? 'dark' : 'light';

    return 'dark'; 
  });

  // Efeito para persistência e manipulação da classe no HTML
  useEffect(() => {
    localStorage.setItem('theme', theme);
    // Adiciona ou remove a classe .dark no <html> para o Tailwind/CSS funcionar
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  // Valor derivado para manter compatibilidade com o código 1
  const isDarkMode = theme === 'dark';

  return (
    <ThemeContext.Provider 
      value={{ 
        theme, 
        isDarkMode, 
        toggleTheme, 
        toggleDarkMode: toggleTheme // A mesma função serve para ambos
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

// 3. Exportações de compatibilidade (Aliases)
// Isso evita que você precise renomear os componentes no seu App.tsx ou Main.tsx
export const DarkModeProvider = ThemeProvider;

// 4. Hooks customizados
export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider (or DarkModeProvider)');
  }
  return context;
}

// Mantendo o useDarkMode para não quebrar seus componentes atuais
export function useDarkMode() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useDarkMode must be used within DarkModeProvider (or ThemeProvider)');
  }
  return context;
}