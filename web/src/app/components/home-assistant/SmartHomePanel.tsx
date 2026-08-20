'use client'

import {
  AlertTriangle,
  CheckCircle2,
  Home,
  Lightbulb,
  Loader2,
  Palette,
  Power,
  RefreshCw,
  SlidersHorizontal,
  WifiOff,
} from "lucide-react";
import { useMemo } from "react";
import { useDarkMode } from "../../context/DarkModeContext";
import { useLanguage } from "../../context/LanguageContext";
import { useSmartHome } from "../../hooks/useSmartHome";
import type { SmartHomeLight } from "../../services/smartHomeApi";

type SmartHomeCopy = {
  title: string;
  subtitle: string;
  refresh: string;
  discovering: string;
  active: string;
  unavailable: string;
  notConfigured: string;
  empty: string;
  backend: string;
  lights: string;
  on: string;
  off: string;
  toggle: string;
  refreshDevice: string;
  brightness: string;
  color: string;
};

const copyByLocale: Record<string, SmartHomeCopy> = {
  "pt-BR": {
    title: "Casa inteligente",
    subtitle: "Controle as luzes expostas no Home Assistant e use a Aura como ponte segura para sua automacao.",
    refresh: "Atualizar",
    discovering: "Buscando dispositivos...",
    active: "Home Assistant conectado",
    unavailable: "Backend ou Home Assistant indisponivel",
    notConfigured: "Configure HOME_ASSISTANT_URL e HOME_ASSISTANT_TOKEN no backend para listar dispositivos reais.",
    empty: "Nenhuma entidade light.* foi encontrada no Home Assistant.",
    backend: "Backend",
    lights: "Luzes",
    on: "Ligada",
    off: "Desligada",
    toggle: "Alternar luz",
    refreshDevice: "Atualizar dispositivo",
    brightness: "Brilho",
    color: "Cor",
  },
  "en-US": {
    title: "Smart home",
    subtitle: "Control lights exposed in Home Assistant and let Aura act as the secure bridge for automation.",
    refresh: "Refresh",
    discovering: "Discovering devices...",
    active: "Home Assistant connected",
    unavailable: "Backend or Home Assistant unavailable",
    notConfigured: "Set HOME_ASSISTANT_URL and HOME_ASSISTANT_TOKEN in the backend to list real devices.",
    empty: "No light.* entity was found in Home Assistant.",
    backend: "Backend",
    lights: "Lights",
    on: "On",
    off: "Off",
    toggle: "Toggle light",
    refreshDevice: "Refresh device",
    brightness: "Brightness",
    color: "Color",
  },
  "es-ES": {
    title: "Casa inteligente",
    subtitle: "Controla las luces expuestas en Home Assistant y usa Aura como puente seguro para tu automatizacion.",
    refresh: "Actualizar",
    discovering: "Buscando dispositivos...",
    active: "Home Assistant conectado",
    unavailable: "Backend o Home Assistant no disponible",
    notConfigured: "Configura HOME_ASSISTANT_URL y HOME_ASSISTANT_TOKEN en el backend para listar dispositivos reales.",
    empty: "No se encontro ninguna entidad light.* en Home Assistant.",
    backend: "Backend",
    lights: "Luces",
    on: "Encendida",
    off: "Apagada",
    toggle: "Alternar luz",
    refreshDevice: "Actualizar dispositivo",
    brightness: "Brillo",
    color: "Color",
  },
};

const colorPresets: Array<{ label: string; value: [number, number, number]; className: string }> = [
  { label: "Azul", value: [37, 99, 235], className: "bg-blue-500" },
  { label: "Ciano", value: [6, 182, 212], className: "bg-cyan-400" },
  { label: "Roxo", value: [147, 51, 234], className: "bg-purple-600" },
  { label: "Rosa", value: [244, 63, 94], className: "bg-rose-500" },
  { label: "Verde", value: [34, 197, 94], className: "bg-green-500" },
  { label: "Quente", value: [245, 158, 11], className: "bg-amber-500" },
];

const brightnessPresets = [25, 50, 75, 100];

const supportsColor = (light: SmartHomeLight) =>
  (light.supported_color_modes || []).some((mode) => String(mode).toLowerCase().includes("rgb"));

function SmartHomeStatus({
  configured,
  error,
  isDarkMode,
  t,
}: {
  configured: boolean | null;
  error: string;
  isDarkMode: boolean;
  t: SmartHomeCopy;
}) {
  if (configured === false) {
    return (
      <div className={`rounded-2xl border px-4 py-3 text-sm ${isDarkMode ? "border-amber-400/20 bg-amber-400/10 text-amber-100" : "border-amber-200 bg-amber-50 text-amber-900"}`}>
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <p>{t.notConfigured}</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`rounded-2xl border px-4 py-3 text-sm ${isDarkMode ? "border-rose-400/20 bg-rose-400/10 text-rose-100" : "border-rose-200 bg-rose-50 text-rose-900"}`}>
        <div className="flex items-start gap-3">
          <WifiOff className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <p>{error}</p>
        </div>
      </div>
    );
  }

  if (configured) {
    return (
      <div className={`rounded-2xl border px-4 py-3 text-sm ${isDarkMode ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-100" : "border-emerald-200 bg-emerald-50 text-emerald-900"}`}>
        <div className="flex items-center gap-3">
          <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
          <p>{t.active}</p>
        </div>
      </div>
    );
  }

  return null;
}

function SmartHomeLightCard({
  active,
  isDarkMode,
  light,
  onBrightness,
  onColor,
  onRefresh,
  onToggle,
  t,
}: {
  active: boolean;
  isDarkMode: boolean;
  light: SmartHomeLight;
  onBrightness: (light: SmartHomeLight, brightnessPct: number) => void;
  onColor: (light: SmartHomeLight, rgbColor: [number, number, number]) => void;
  onRefresh: (entityId: string) => void;
  onToggle: (light: SmartHomeLight) => void;
  t: SmartHomeCopy;
}) {
  const isOn = light.state === "on";
  const canUseColor = supportsColor(light);
  const brightness = light.brightness_pct ?? 0;

  return (
    <article
      className={`rounded-2xl border p-5 shadow-lg transition-colors ${isDarkMode
        ? "border-white/10 bg-white/[0.04] text-white shadow-black/20"
        : "border-blue-100 bg-white text-slate-950 shadow-blue-100/70"
        }`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white shadow-lg shadow-blue-600/20">
            <Lightbulb className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="truncate text-lg font-bold">{light.name}</h2>
          <p className={`mt-1 truncate text-xs ${isDarkMode ? "text-zinc-400" : "text-slate-500"}`}>
            {light.entity_id}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onToggle(light)}
          disabled={active}
          aria-label={t.toggle}
          aria-pressed={isOn}
          className={`rounded-xl p-3 transition-[background-color,color,transform] duration-200 active:scale-95 disabled:cursor-wait disabled:opacity-60 ${isOn
            ? "bg-emerald-500 text-white"
            : isDarkMode
              ? "bg-zinc-800 text-zinc-200 hover:bg-zinc-700"
              : "bg-slate-100 text-slate-700 hover:bg-blue-50"
            }`}
        >
          {active ? <Loader2 className="h-5 w-5 animate-spin" /> : <Power className="h-5 w-5" />}
        </button>
      </div>

      <div className="mt-5 flex items-center justify-between">
        <span className={`text-xs font-semibold uppercase tracking-[0.16em] ${isOn ? "text-emerald-500" : isDarkMode ? "text-zinc-500" : "text-slate-500"}`}>
          {isOn ? t.on : t.off}
        </span>
        <button
          type="button"
          onClick={() => onRefresh(light.entity_id)}
          className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${isDarkMode ? "text-zinc-300 hover:bg-white/10" : "text-slate-600 hover:bg-blue-50"}`}
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          {t.refreshDevice}
        </button>
      </div>

      <div className={`mt-5 border-t pt-5 ${isDarkMode ? "border-white/10" : "border-blue-100"}`}>
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          {t.brightness}
          <span className={`ml-auto text-xs font-medium ${isDarkMode ? "text-zinc-400" : "text-slate-500"}`}>
            {brightness || "--"}%
          </span>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {brightnessPresets.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => onBrightness(light, value)}
              disabled={active}
              className={`rounded-lg px-2 py-2 text-xs font-semibold transition-colors disabled:cursor-wait disabled:opacity-60 ${brightness === value
                ? "bg-blue-600 text-white"
                : isDarkMode
                  ? "bg-zinc-800 text-zinc-200 hover:bg-zinc-700"
                  : "bg-blue-50 text-blue-700 hover:bg-blue-100"
                }`}
            >
              {value}%
            </button>
          ))}
        </div>
      </div>

      {canUseColor && (
        <div className={`mt-5 border-t pt-5 ${isDarkMode ? "border-white/10" : "border-blue-100"}`}>
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
            <Palette className="h-4 w-4" aria-hidden="true" />
            {t.color}
          </div>
          <div className="grid grid-cols-6 gap-2">
            {colorPresets.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => onColor(light, preset.value)}
                disabled={active}
                aria-label={`${t.color}: ${preset.label}`}
                title={preset.label}
                className={`h-9 rounded-lg border border-white/30 shadow-sm transition-transform active:scale-95 disabled:cursor-wait disabled:opacity-60 ${preset.className}`}
              />
            ))}
          </div>
        </div>
      )}
    </article>
  );
}

export function SmartHomePanel() {
  const { isDarkMode } = useDarkMode();
  const { locale } = useLanguage();
  const t = copyByLocale[locale] || copyByLocale["pt-BR"];
  const {
    activeEntityId,
    baseUrl,
    configured,
    discoverLights,
    error,
    isLoading,
    isRefreshing,
    lights,
    refreshLight,
    setBrightness,
    setRgbColor,
    toggleLight,
  } = useSmartHome(true);

  const statusLabel = useMemo(() => {
    if (isLoading) return t.discovering;
    if (configured === false) return t.notConfigured;
    if (error) return t.unavailable;
    if (configured) return t.active;
    return t.discovering;
  }, [configured, error, isLoading, t]);

  return (
    <section
      className={`min-h-[calc(100svh-4rem)] px-4 py-12 transition-colors sm:px-6 lg:px-8 ${isDarkMode
        ? "bg-[linear-gradient(180deg,#05070c_0%,#0f172a_45%,#05070c_100%)] text-white"
        : "bg-[linear-gradient(180deg,#f8fbff_0%,#edf5ff_45%,#ffffff_100%)] text-slate-950"
        }`}
    >
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className={`mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl ${isDarkMode ? "bg-white/10" : "bg-blue-50"} text-blue-500`}>
              <Home className="h-7 w-7" aria-hidden="true" />
            </div>
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{t.title}</h1>
            <p className={`mt-4 max-w-2xl text-base leading-relaxed sm:text-lg ${isDarkMode ? "text-zinc-300" : "text-slate-600"}`}>
              {t.subtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void discoverLights().catch(() => {})}
            disabled={isLoading || isRefreshing}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition-[background-color,transform] duration-200 hover:bg-blue-700 active:scale-95 disabled:cursor-wait disabled:opacity-70"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading || isRefreshing ? "animate-spin" : ""}`} aria-hidden="true" />
            {t.refresh}
          </button>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-[1fr_auto] md:items-center">
          <SmartHomeStatus configured={configured} error={error} isDarkMode={isDarkMode} t={t} />
          <div className={`rounded-2xl border px-4 py-3 text-sm ${isDarkMode ? "border-white/10 bg-white/[0.04] text-zinc-300" : "border-blue-100 bg-white text-slate-600"}`}>
            <span className="font-semibold">{t.backend}:</span> {baseUrl || "detectando"}
          </div>
        </div>

        <div className="mt-10 flex items-center justify-between">
          <h2 className="text-xl font-bold">{t.lights}</h2>
          <span className={`text-sm ${isDarkMode ? "text-zinc-400" : "text-slate-500"}`}>
            {lights.length} light.*
          </span>
        </div>

        {isLoading ? (
          <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((item) => (
              <div key={item} className={`h-72 animate-pulse rounded-2xl border ${isDarkMode ? "border-white/10 bg-white/[0.04]" : "border-blue-100 bg-white"}`} />
            ))}
          </div>
        ) : lights.length > 0 ? (
          <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {lights.map((light) => (
              <SmartHomeLightCard
                key={light.entity_id}
                active={activeEntityId === light.entity_id}
                isDarkMode={isDarkMode}
                light={light}
                onBrightness={(target, value) => void setBrightness(target, value)}
                onColor={(target, value) => void setRgbColor(target, value)}
                onRefresh={(entityId) => void refreshLight(entityId)}
                onToggle={(target) => void toggleLight(target)}
                t={t}
              />
            ))}
          </div>
        ) : (
          <div className={`mt-5 rounded-2xl border px-5 py-8 text-center ${isDarkMode ? "border-white/10 bg-white/[0.04] text-zinc-300" : "border-blue-100 bg-white text-slate-600"}`}>
            <Lightbulb className="mx-auto mb-4 h-10 w-10 text-blue-500" aria-hidden="true" />
            <p>{configured === false ? t.notConfigured : error || t.empty}</p>
          </div>
        )}

        <p className={`mt-6 text-xs ${isDarkMode ? "text-zinc-500" : "text-slate-500"}`} role="status" aria-live="polite">
          {statusLabel}
        </p>
      </div>
    </section>
  );
}

