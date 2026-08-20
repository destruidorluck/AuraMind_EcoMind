'use client'

import { motion } from "motion/react";
import {
  auraProviderLabels,
  auraProviderOptions,
  type AuraProvider,
} from "../../services/auramindApi";

type AuraProviderSelectorProps = {
  ariaLabel: string;
  className: string;
  isDarkMode: boolean;
  onProviderChange: (provider: AuraProvider) => void;
  selectedProvider: AuraProvider;
  size?: "compact" | "comfortable";
};

export function AuraProviderSelector({
  ariaLabel,
  className,
  isDarkMode,
  onProviderChange,
  selectedProvider,
  size = "compact",
}: AuraProviderSelectorProps) {
  const buttonSizeClass =
    size === "comfortable" ? "px-4 py-2 text-sm" : "px-3 py-1.5 text-xs";

  return (
    <div
      className={`relative inline-grid grid-cols-2 gap-1 rounded-2xl p-1 sm:grid-cols-4 sm:rounded-full ${className}`}
      role="tablist"
      aria-label={ariaLabel}
    >
      {auraProviderOptions.map((provider) => {
        const isSelected = selectedProvider === provider;

        return (
          <button
            key={provider}
            type="button"
            onClick={() => onProviderChange(provider)}
            aria-pressed={isSelected}
            className={`relative rounded-full font-medium transition-colors duration-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/20 ${buttonSizeClass} ${isSelected
              ? isDarkMode ? "text-white" : "text-slate-900"
              : isDarkMode ? "text-zinc-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
              }`}
          >
            {isSelected && (
              <motion.div
                layoutId="activeAuraProvider"
                className={`absolute inset-0 rounded-full shadow-sm ${isDarkMode ? "bg-zinc-700" : "bg-white"}`}
                transition={{ type: "spring", stiffness: 380, damping: 30 }}
              />
            )}
            <span className="relative z-10">{auraProviderLabels[provider]}</span>
          </button>
        );
      })}
    </div>
  );
}

