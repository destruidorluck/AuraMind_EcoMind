'use client'

import type { ReactNode } from "react";
import { LanguageProvider } from "@/app/context/LanguageContext";
import { DarkModeProvider } from "@/app/context/DarkModeContext";
import { AuthProvider } from "@/app/context/AuthContext";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <LanguageProvider>
      <DarkModeProvider>
        <AuthProvider>{children}</AuthProvider>
      </DarkModeProvider>
    </LanguageProvider>
  );
}
