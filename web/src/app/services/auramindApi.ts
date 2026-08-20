import {
  readAuraMusicClientContext,
  type AuraMusicAction,
  type AuraMusicClientContext,
  type AuraMusicPayload,
} from "./auraMusic";

export type AuraRole = "user" | "assistant";
export type AuraProvider = "gemini" | "groq" | "openai" | "llama";

export type AuraMessage = {
  role: AuraRole;
  text: string;
};

type AuraMusicResponsePayload = {
  action?: AuraMusicAction | string;
  source?: string;
  autoplay?: boolean;
  radio_mode?: boolean;
  video_id?: string;
  audio_url?: string;
  audioUrl?: string;
  youtube_url?: string;
  spotify_url?: string;
  title?: string;
  artist?: string;
  thumbnail_url?: string;
  search_query?: string;
};

type AuraChatRequest = {
  message: string;
  history: AuraMessage[];
  provider?: AuraProvider;
  clientContext?: AuraClientContext | null;
  locale?: string;
};

type AuraChatResponse = {
  success?: boolean;
  response?: string;
  error?: string;
  provider_used?: string;
  music?: AuraMusicResponsePayload | null;
};

type AuraNextMusicResponse = {
  success?: boolean;
  error?: string;
  music?: AuraMusicResponsePayload | null;
};

export type AuraNextMusicRequest = {
  videoId?: string;
  searchQuery?: string;
  title?: string;
  artist?: string;
  excludeVideoIds?: string[];
  locale?: string;
};

type AuraTranscribeResponse = {
  success?: boolean;
  text?: string;
  error?: string;
  provider_used?: string;
};

export type AuraChatResult = {
  text: string;
  providerUsed: string;
  baseUrl: string;
  music: AuraMusicPayload | null;
};

export type AuraTranscribeResult = {
  text: string;
  providerUsed: string;
  baseUrl: string;
};

export type AuraTtsResult = {
  blob: Blob;
  providerUsed: string;
  contentType: string;
  baseUrl: string;
};

export type AuraHealthResult = {
  success: boolean;
  providerUsed: string;
  baseUrl: string;
  featureSummary: string;
  diagnostics: string[];
};

export const auraProviderOptions: AuraProvider[] = ["gemini", "groq", "openai", "llama"];
export const auraProviderLabels: Record<AuraProvider, string> = {
  gemini: "Gemini",
  groq: "Groq",
  openai: "OpenAI",
  llama: "Llama",
};

type AuraClientWeatherContext = {
  source: "browser_open_meteo";
  captured_at: string;
  timezone?: string;
  latitude: number;
  longitude: number;
  weather_code?: number | null;
  temperature_c?: number | null;
  apparent_temperature_c?: number | null;
  wind_speed_kmh?: number | null;
  condition?: string;
  summary: string;
};

export type AuraClientContext = {
  source: "browser";
  locale: string;
  timezone: string;
  local_time_iso: string;
  local_time_24h: string;
  utc_offset_min: number;
  weather?: AuraClientWeatherContext;
  music?: AuraMusicClientContext;
};

const DEFAULT_PROVIDER: AuraProvider = "gemini";
const AURA_PROVIDER_STORAGE_KEY = "auramind.chat.provider";
const REQUEST_TIMEOUT_MS = 25000;
const HEALTH_TIMEOUT_MS = 6000;
const MUSIC_NEXT_TIMEOUT_MS = 12000;
const LOCAL_BACKEND_URL = "http://localhost:3002";
const EMULATOR_BACKEND_URL = "http://10.0.2.2:3002";
const LEGACY_TS_BACKEND_URL = "http://localhost:3003";
const LEGACY_TS_BACKEND_LOOPBACK_URL = "http://127.0.0.1:3003";
const SAME_ORIGIN_SENTINEL = "__same_origin__";
const BACKEND_OVERRIDE_STORAGE_KEY = "auramind.backend.url";
const CLIENT_WEATHER_TIMEOUT_MS = 9000;
const CLIENT_LOCATION_TIMEOUT_MS = 7000;
const CLIENT_WEATHER_CACHE_TTL_MS = 5 * 60 * 1000;
const QUOTA_ERROR_PATTERNS = [
  /resource_exhausted/i,
  /\bquota\b/i,
  /rate(?:\s|-|_)?limit/i,
  /\bcota\b/i,
  /\b429\b/i,
];
const CONNECTION_ERROR_PATTERNS = [
  /failed to fetch/i,
  /networkerror/i,
  /econnrefused/i,
  /connection refused/i,
  /timeout/i,
  /timed out/i,
  /aborterror/i,
  /falha http/i,
  /backend offline/i,
  /nao foi possivel conectar/i,
];
const TRANSCRIBE_PROVIDER_PLAN = ["whisper_local", "auto", "openai", "gemini"] as const;

const normalizeBaseUrl = (value: string) => value.trim().replace(/\/+$/, "");
const normalizeErrorMessage = (value: unknown) => String(value || "").replace(/\s+/g, " ").trim();
export const normalizeAuraProvider = (value: unknown): AuraProvider =>
  String(value || "").trim().toLowerCase() === "llama"
    ? "llama"
    : String(value || "").trim().toLowerCase() === "groq"
      ? "groq"
    : String(value || "").trim().toLowerCase() === "openai"
      ? "openai"
      : "gemini";

const normalizeAuraMusicAction = (value: unknown): AuraMusicAction => {
  const normalized = String(value || "play").trim().toLowerCase();
  if (normalized === "stop" || normalized === "next" || normalized === "previous") {
    return normalized;
  }
  return "play";
};

const normalizeAuraMusicPayload = (payload: AuraMusicResponsePayload | null | undefined): AuraMusicPayload | null => {
  const action = normalizeAuraMusicAction(payload?.action);
  const videoId = String(payload?.video_id || "").trim();
  if (action === "play" && !videoId) return null;

  return {
    action,
    source: String(payload?.source || "youtube").trim() || "youtube",
    autoplay: payload?.autoplay !== false,
    radioMode: payload?.radio_mode !== false,
    videoId,
    audioUrl: String(payload?.audio_url || payload?.audioUrl || "").trim(),
    youtubeUrl: String(payload?.youtube_url || "").trim(),
    spotifyUrl: String(payload?.spotify_url || "").trim(),
    title: String(payload?.title || "").trim(),
    artist: String(payload?.artist || "").trim(),
    thumbnailUrl: String(payload?.thumbnail_url || "").trim(),
    searchQuery: String(payload?.search_query || "").trim(),
  };
};

export const readStoredAuraProvider = (): AuraProvider => {
  try {
    return normalizeAuraProvider(window.localStorage.getItem(AURA_PROVIDER_STORAGE_KEY) || "");
  } catch {
    return DEFAULT_PROVIDER;
  }
};

export const writeStoredAuraProvider = (provider: AuraProvider) => {
  try {
    window.localStorage.setItem(AURA_PROVIDER_STORAGE_KEY, normalizeAuraProvider(provider));
  } catch {}
};

export const getAuraProviderLabel = (provider: string) => {
  const normalized = String(provider || "").trim().toLowerCase();
  if (normalized.includes("llama")) return "Llama";
  if (normalized.includes("groq")) return "Groq";
  if (normalized.includes("openai")) return "OpenAI";
  if (normalized.includes("gemini")) return "Gemini";
  return "Aura";
};

const normalizeIntentText = (value: string) =>
  String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();

const WEATHER_INTENT_TERMS = ["clima", "tempo", "temperatura", "chuva", "frio", "calor", "vento"];

const isWeatherIntent = (normalizedMessage: string) =>
  WEATHER_INTENT_TERMS.some((term) => normalizedMessage.includes(term));

const hasExplicitWeatherLocation = (message: string) => {
  const normalized = normalizeIntentText(message);
  if (!isWeatherIntent(normalized)) return false;
  return /\b(em|no|na|para|de|do|da)\s+[a-z0-9 ]{3,}$/.test(normalized);
};

const weatherCodeToText = (code: number, locale = "pt-BR") => {
  const mappingPt: Record<number, string> = {
    0: "ceu limpo",
    1: "quase limpo",
    2: "parcialmente nublado",
    3: "nublado",
    45: "nevoeiro",
    48: "nevoeiro com geada",
    51: "garoa fraca",
    53: "garoa moderada",
    55: "garoa intensa",
    61: "chuva fraca",
    63: "chuva moderada",
    65: "chuva forte",
    71: "neve fraca",
    73: "neve moderada",
    75: "neve forte",
    80: "pancadas fracas",
    81: "pancadas moderadas",
    82: "pancadas fortes",
    95: "trovoadas",
    96: "trovoadas com granizo fraco",
    99: "trovoadas com granizo forte",
  };
  const mappingEn: Record<number, string> = {
    0: "clear sky",
    1: "mostly clear",
    2: "partly cloudy",
    3: "overcast",
    45: "fog",
    48: "freezing fog",
    51: "light drizzle",
    53: "moderate drizzle",
    55: "dense drizzle",
    61: "light rain",
    63: "moderate rain",
    65: "heavy rain",
    71: "light snow",
    73: "moderate snow",
    75: "heavy snow",
    80: "light showers",
    81: "moderate showers",
    82: "strong showers",
    95: "thunderstorm",
    96: "thunderstorm with light hail",
    99: "thunderstorm with heavy hail",
  };
  const mappingEs: Record<number, string> = {
    0: "cielo despejado",
    1: "casi despejado",
    2: "parcialmente nublado",
    3: "nublado",
    45: "niebla",
    48: "niebla helada",
    51: "llovizna leve",
    53: "llovizna moderada",
    55: "llovizna intensa",
    61: "lluvia leve",
    63: "lluvia moderada",
    65: "lluvia fuerte",
    71: "nieve leve",
    73: "nieve moderada",
    75: "nieve intensa",
    80: "chubascos leves",
    81: "chubascos moderados",
    82: "chubascos fuertes",
    95: "tormenta electrica",
    96: "tormenta con granizo leve",
    99: "tormenta con granizo fuerte",
  };
  const normalizedLocale = String(locale || "").toLowerCase();
  if (normalizedLocale.startsWith("en")) return mappingEn[code] || "variable conditions";
  if (normalizedLocale.startsWith("es")) return mappingEs[code] || "condiciones variables";
  return mappingPt[code] || "condicoes variaveis";
};

const toFiniteNumber = (value: unknown) => {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
};

const formatOneDecimal = (value: number | null) => (value == null ? "--" : value.toFixed(1));

const getBrowserLocale = () => {
  try {
    return String(window.navigator.language || "pt-BR");
  } catch {
    return "pt-BR";
  }
};

const normalizeLocale = (value: unknown) => {
  const normalized = String(value || "").trim();
  return normalized || getBrowserLocale();
};

const getBrowserTimezone = () => {
  try {
    return String(Intl.DateTimeFormat().resolvedOptions().timeZone || "");
  } catch {
    return "";
  }
};

const formatLocalTime24h = (now: Date, locale: string, timezone: string) => {
  try {
    return new Intl.DateTimeFormat(locale || "pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      ...(timezone ? { timeZone: timezone } : {}),
    }).format(now);
  } catch {
    return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  }
};

const readGeolocationPermissionState = async (): Promise<PermissionState | "unsupported"> => {
  try {
    if (!window.navigator.permissions?.query) return "unsupported";
    const status = await window.navigator.permissions.query({
      name: "geolocation" as PermissionName,
    });
    return status.state;
  } catch {
    return "unsupported";
  }
};

const requestBrowserCoordinates = async (): Promise<GeolocationCoordinates | null> =>
  new Promise((resolve) => {
    if (!window.navigator.geolocation?.getCurrentPosition) {
      resolve(null);
      return;
    }

    window.navigator.geolocation.getCurrentPosition(
      (position) => resolve(position.coords),
      () => resolve(null),
      {
        enableHighAccuracy: false,
        maximumAge: 120000,
        timeout: CLIENT_LOCATION_TIMEOUT_MS,
      },
    );
  });

let cachedClientWeather: { expiresAt: number; data: AuraClientWeatherContext } | null = null;

const fetchBrowserWeatherForCoordinates = async (
  latitude: number,
  longitude: number,
  locale: string,
): Promise<AuraClientWeatherContext | null> => {
  try {
    const endpoint = new URL("https://api.open-meteo.com/v1/forecast");
    endpoint.searchParams.set("latitude", String(latitude));
    endpoint.searchParams.set("longitude", String(longitude));
    endpoint.searchParams.set(
      "current",
      "temperature_2m,apparent_temperature,weather_code,wind_speed_10m",
    );
    endpoint.searchParams.set("timezone", "auto");

    const response = await fetchWithTimeout(
      endpoint.toString(),
      {
        method: "GET",
      },
      CLIENT_WEATHER_TIMEOUT_MS,
    );
    if (!response.ok) return null;

    const payload = (await response.json().catch(() => null)) as
      | {
          timezone?: string;
          current?: {
            temperature_2m?: number;
            apparent_temperature?: number;
            weather_code?: number;
            wind_speed_10m?: number;
          };
        }
      | null;

    const current = payload?.current || {};
    const weatherCode = toFiniteNumber(current.weather_code);
    const temperature = toFiniteNumber(current.temperature_2m);
    const apparentTemperature = toFiniteNumber(current.apparent_temperature);
    const windSpeed = toFiniteNumber(current.wind_speed_10m);
    const condition = weatherCode == null ? weatherCodeToText(3, locale) : weatherCodeToText(weatherCode, locale);
    const normalizedLocale = String(locale || "").toLowerCase();
    const summary = normalizedLocale.startsWith("en")
      ? `Right now near your location, weather is ${condition}, temperature ${formatOneDecimal(
        temperature,
      )}C, feels like ${formatOneDecimal(apparentTemperature)}C and wind at ${formatOneDecimal(
        windSpeed,
      )} km/h.`
      : normalizedLocale.startsWith("es")
        ? `Ahora cerca de tu ubicacion, el clima esta ${condition}, temperatura de ${formatOneDecimal(
          temperature,
        )}C, sensacion de ${formatOneDecimal(apparentTemperature)}C y viento en ${formatOneDecimal(
          windSpeed,
        )} km/h.`
        : `Agora na sua localizacao aproximada, o tempo esta em ${condition}, com temperatura de ${formatOneDecimal(
          temperature,
        )}C, sensacao de ${formatOneDecimal(apparentTemperature)}C e vento em ${formatOneDecimal(
          windSpeed,
        )} km/h.`;

    return {
      source: "browser_open_meteo",
      captured_at: new Date().toISOString(),
      timezone: String(payload?.timezone || ""),
      latitude,
      longitude,
      weather_code: weatherCode,
      temperature_c: temperature,
      apparent_temperature_c: apparentTemperature,
      wind_speed_kmh: windSpeed,
      condition,
      summary,
    };
  } catch {
    return null;
  }
};

const collectBrowserWeatherContext = async (locale: string): Promise<AuraClientWeatherContext | null> => {
  const now = Date.now();
  if (cachedClientWeather && cachedClientWeather.expiresAt > now) {
    return cachedClientWeather.data;
  }

  const geolocationState = await readGeolocationPermissionState();
  if (geolocationState === "denied") return null;

  const coordinates = await requestBrowserCoordinates();
  if (!coordinates) return null;

  const weather = await fetchBrowserWeatherForCoordinates(
    coordinates.latitude,
    coordinates.longitude,
    locale,
  );
  if (!weather) return null;

  cachedClientWeather = {
    data: weather,
    expiresAt: now + CLIENT_WEATHER_CACHE_TTL_MS,
  };
  return weather;
};

const buildClientContext = async (message: string, preferredLocale?: string): Promise<AuraClientContext> => {
  const normalizedMessage = normalizeIntentText(message);
  const locale = normalizeLocale(preferredLocale);
  const timezone = getBrowserTimezone();
  const now = new Date();
  const context: AuraClientContext = {
    source: "browser",
    locale,
    timezone,
    local_time_iso: now.toISOString(),
    local_time_24h: formatLocalTime24h(now, locale, timezone),
    utc_offset_min: -now.getTimezoneOffset(),
  };

  if (isWeatherIntent(normalizedMessage) && !hasExplicitWeatherLocation(message)) {
    const weatherContext = await collectBrowserWeatherContext(locale);
    if (weatherContext) {
      context.weather = weatherContext;
    }
  }

  const musicContext = readAuraMusicClientContext();
  if (musicContext) {
    context.music = musicContext;
  }

  return context;
};

const shortenText = (value: string, maxLength = 220) => {
  if (value.length <= maxLength) return value;
  return `${value.slice(0, maxLength - 3).trimEnd()}...`;
};

const buildCompactAttemptSummary = (errors: string[]) => {
  const unique = [...new Set(errors.map((item) => normalizeErrorMessage(item)).filter(Boolean))];
  const topAttempts = unique.slice(0, 3).map((item) => shortenText(item));
  return topAttempts.join(" | ");
};

const buildBackendErrorMessage = (baseMessage: string, errors: string[]) => {
  const summary = buildCompactAttemptSummary(errors);
  return summary ? baseMessage : baseMessage;
};

const shouldSkipProviderForEndpoint = (errorMessage: string) =>
  /provider invalido/i.test(normalizeErrorMessage(errorMessage));

const isWhisperSetupError = (message: string) => {
  const normalized = normalizeErrorMessage(message);
  return /openai-whisper|whisper local|ffmpeg/.test(normalized.toLowerCase());
};

export const isAuraQuotaError = (message: string) => {
  const normalized = normalizeErrorMessage(message);
  if (!normalized) return false;
  return QUOTA_ERROR_PATTERNS.some((pattern) => pattern.test(normalized));
};

export const isAuraConnectionError = (message: string) => {
  const normalized = normalizeErrorMessage(message);
  if (!normalized || isAuraQuotaError(normalized)) return false;
  return CONNECTION_ERROR_PATTERNS.some((pattern) => pattern.test(normalized));
};

const isLoopbackHost = (hostname: string) => hostname === "localhost" || hostname === "127.0.0.1";

const isCapacitorRuntime = () => {
  const capacitor = (window as any)?.Capacitor;
  if (!capacitor) return false;
  if (typeof capacitor.isNativePlatform === "function") {
    return Boolean(capacitor.isNativePlatform());
  }

  const platform = String(capacitor.getPlatform?.() || "");
  return Boolean(platform && platform !== "web");
};

const supportsSameOriginApi = () => {
  const protocol = String(window.location.protocol || "");
  if (protocol === "capacitor:" || protocol === "ionic:") {
    return false;
  }
  return true;
};

const readStoredBackendOverride = () => {
  try {
    return normalizeBaseUrl(window.localStorage.getItem(BACKEND_OVERRIDE_STORAGE_KEY) || "");
  } catch {
    return "";
  }
};

const readGlobalBackendOverride = () => {
  try {
    return normalizeBaseUrl((window as any).__AURAMIND_API_URL__ || "");
  } catch {
    return "";
  }
};

export const toPublicBaseUrl = (baseUrl: string) =>
  baseUrl === SAME_ORIGIN_SENTINEL ? "same-origin" : baseUrl;

export function setAuraBackendOverride(baseUrl: string) {
  const normalized = normalizeBaseUrl(baseUrl);

  try {
    if (normalized) {
      window.localStorage.setItem(BACKEND_OVERRIDE_STORAGE_KEY, normalized);
    } else {
      window.localStorage.removeItem(BACKEND_OVERRIDE_STORAGE_KEY);
    }
  } catch {}
}

const summarizeFeatureMap = (features: Record<string, boolean> | undefined) => {
  if (!features || typeof features !== "object") return "";

  const active = Object.entries(features)
    .filter(([, enabled]) => Boolean(enabled))
    .map(([feature]) => feature)
    .slice(0, 4);

  return active.length ? `Recursos ativos: ${active.join(", ")}` : "Sem recursos de IA ativos.";
};

export const buildApiCandidates = () => {
  const envBase = normalizeBaseUrl(process.env.NEXT_PUBLIC_AURAMIND_API_URL || "");
  const envMobileBase = normalizeBaseUrl(process.env.NEXT_PUBLIC_AURAMIND_MOBILE_API_URL || "");
  const envLegacyTsBase = normalizeBaseUrl(process.env.NEXT_PUBLIC_AURAMIND_TS_API_URL || "");
  const storedOverride = readStoredBackendOverride();
  const runtimeOverride = readGlobalBackendOverride();
  const isLocalHost = isLoopbackHost(window.location.hostname);
  const nativeApp = isCapacitorRuntime();
  const directHostBackend = `http://${window.location.hostname}:3002`;
  const candidates = [
    envBase || null,
    envMobileBase || null,
    envLegacyTsBase || null,
    runtimeOverride || null,
    storedOverride || null,
    supportsSameOriginApi() ? SAME_ORIGIN_SENTINEL : null,
    directHostBackend,
    ...(isLocalHost ? [LOCAL_BACKEND_URL] : []),
    ...(isLocalHost ? [LEGACY_TS_BACKEND_URL, LEGACY_TS_BACKEND_LOOPBACK_URL] : []),
    ...(nativeApp ? [EMULATOR_BACKEND_URL] : []),
  ].filter((item): item is string => Boolean(item));
  return [...new Set(candidates)];
};

export const buildEndpointUrl = (baseUrl: string, path: string) => {
  if (baseUrl === SAME_ORIGIN_SENTINEL || !baseUrl) return path;
  return `${baseUrl}${path}`;
};

const isNgrokUrl = (url: string) => {
  try {
    return new URL(url, window.location.origin).hostname.includes("ngrok");
  } catch {
    return false;
  }
};

export const fetchWithTimeout = async (url: string, init: RequestInit, timeoutMs: number) => {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);
  const headers = new Headers(init.headers || {});
  if (isNgrokUrl(url)) {
    headers.set("ngrok-skip-browser-warning", "true");
  }

  try {
    return await fetch(url, {
      ...init,
      headers,
      signal: controller.signal,
    });
  } finally {
    window.clearTimeout(timeoutId);
  }
};

const normalizeHistory = (history: AuraMessage[]) =>
  history
    .map((item) => ({
      role: item.role === "assistant" ? "assistant" : "user",
      text: String(item.text || "").trim(),
    }))
    .filter((item) => item.text.length > 0);

const resolveAudioExtension = (mimeType: string) => {
  const normalized = String(mimeType || "").toLowerCase();
  if (normalized.includes("webm")) return "webm";
  if (normalized.includes("wav")) return "wav";
  if (normalized.includes("ogg")) return "ogg";
  if (normalized.includes("mp4")) return "mp4";
  if (normalized.includes("mpeg") || normalized.includes("mp3")) return "mp3";
  return "webm";
};

type AuraHealthResponse = {
  success?: boolean;
  default_provider?: string;
  features?: Record<string, boolean>;
  error?: string;
};

export async function checkAuraHealth(): Promise<AuraHealthResult> {
  const candidates = buildApiCandidates();
  const diagnostics: string[] = [];

  for (const baseUrl of candidates) {
    const endpoint = buildEndpointUrl(baseUrl, "/api/health");

    try {
      const response = await fetchWithTimeout(
        endpoint,
        {
          method: "GET",
        },
        HEALTH_TIMEOUT_MS,
      );

      const data: AuraHealthResponse | null = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.error || `Falha HTTP ${response.status} em ${endpoint}.`);
      }

      if (!data?.success) {
        throw new Error(data?.error || `Healthcheck invalido em ${endpoint}.`);
      }

      return {
        success: true,
        providerUsed: data.default_provider || DEFAULT_PROVIDER,
        baseUrl: toPublicBaseUrl(baseUrl),
        featureSummary: summarizeFeatureMap(data.features),
        diagnostics,
      };
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Erro desconhecido";
      diagnostics.push(`${endpoint}: ${reason}`);
    }
  }

  return {
    success: false,
    providerUsed: DEFAULT_PROVIDER,
    baseUrl: "",
    featureSummary: "Backend offline.",
    diagnostics,
  };
}

export async function sendAuraChat(request: AuraChatRequest): Promise<AuraChatResult> {
  const message = String(request.message || "").trim();
  if (!message) {
    throw new Error("Mensagem vazia.");
  }

  const provider = request.provider || DEFAULT_PROVIDER;
  const payload: Record<string, unknown> = {
    message,
    provider,
    history: normalizeHistory(request.history || []),
    locale: normalizeLocale(request.locale),
  };
  const locale = normalizeLocale(request.locale);
  const clientContext = request.clientContext || (await buildClientContext(message, locale));
  if (clientContext) {
    payload.client_context = clientContext;
  }

  const candidates = buildApiCandidates();
  const errors: string[] = [];

  for (const baseUrl of candidates) {
    const endpoint = buildEndpointUrl(baseUrl, "/api/chat");

    try {
      const response = await fetchWithTimeout(
        endpoint,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        },
        REQUEST_TIMEOUT_MS,
      );

      const data: AuraChatResponse | null = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.error || `Falha HTTP ${response.status} em ${endpoint}.`);
      }

      if (!data?.success || !data.response) {
        throw new Error(data?.error || `Resposta invalida em ${endpoint}.`);
      }

      return {
        text: data.response,
        providerUsed: data.provider_used || provider,
        baseUrl: toPublicBaseUrl(baseUrl),
        music: normalizeAuraMusicPayload(data.music),
      };
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Erro desconhecido";
      errors.push(`${endpoint}: ${reason}`);
    }
  }

  throw new Error(buildBackendErrorMessage("Nao foi possivel conectar agora.", errors));
}

export async function requestNextAuraMusicTrack(request: AuraNextMusicRequest): Promise<AuraMusicPayload | null> {
  const videoId = String(request.videoId || "").trim();
  const searchQuery = String(request.searchQuery || "").trim();
  const title = String(request.title || "").trim();
  const artist = String(request.artist || "").trim();
  const locale = normalizeLocale(request.locale);
  const excludeVideoIds = (request.excludeVideoIds || [])
    .map((item) => String(item || "").trim())
    .filter(Boolean)
    .slice(-50);

  if (!videoId && !searchQuery) {
    return null;
  }

  const payload: Record<string, unknown> = {
    video_id: videoId,
    search_query: searchQuery,
    title,
    artist,
    locale,
    exclude_video_ids: excludeVideoIds,
  };

  const candidates = buildApiCandidates();
  const errors: string[] = [];

  for (const baseUrl of candidates) {
    const endpoint = buildEndpointUrl(baseUrl, "/api/music/next");

    try {
      const response = await fetchWithTimeout(
        endpoint,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        },
        MUSIC_NEXT_TIMEOUT_MS,
      );

      const data: AuraNextMusicResponse | null = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.error || `Falha HTTP ${response.status} em ${endpoint}.`);
      }
      if (!data?.success) {
        throw new Error(data?.error || `Resposta invalida em ${endpoint}.`);
      }

      return normalizeAuraMusicPayload(data.music);
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Erro desconhecido";
      errors.push(`${endpoint}: ${reason}`);
    }
  }

  throw new Error(buildBackendErrorMessage("Nao foi possivel buscar a proxima musica agora.", errors));
}

export async function transcribeAuraAudio(
  audioBlob: Blob,
  options?: { locale?: string },
): Promise<AuraTranscribeResult> {
  if (!audioBlob || audioBlob.size <= 0) {
    throw new Error("Audio vazio para transcricao.");
  }

  const candidates = buildApiCandidates();
  const errors: string[] = [];
  const extension = resolveAudioExtension(audioBlob.type);
  const fileName = `auramind-capture-${Date.now()}.${extension}`;
  const locale = normalizeLocale(options?.locale);

  for (const baseUrl of candidates) {
    const endpoint = buildEndpointUrl(baseUrl, "/api/transcribe");
    for (const requestedProvider of TRANSCRIBE_PROVIDER_PLAN) {
      const formData = new FormData();
      formData.append("audio", audioBlob, fileName);
      formData.append("provider", requestedProvider);
      formData.append("locale", locale);

      try {
        const response = await fetchWithTimeout(
          endpoint,
          {
            method: "POST",
            body: formData,
          },
          REQUEST_TIMEOUT_MS,
        );

        const data: AuraTranscribeResponse | null = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(data?.error || `Falha HTTP ${response.status} em ${endpoint}.`);
        }

        if (!data?.success || !data.text) {
          throw new Error(data?.error || `Resposta invalida de transcricao em ${endpoint}.`);
        }

        return {
          text: data.text,
          providerUsed: data.provider_used || requestedProvider,
          baseUrl: toPublicBaseUrl(baseUrl),
        };
      } catch (error) {
        const reason = error instanceof Error ? error.message : "Erro desconhecido";
        errors.push(`${endpoint} [provider=${requestedProvider}]: ${reason}`);
        if (shouldSkipProviderForEndpoint(reason)) {
          continue;
        }
      }
    }
  }

  if (errors.some((item) => isAuraQuotaError(item))) {
    if (errors.some((item) => isWhisperSetupError(item))) {
      throw new Error(
        "A transcricao por voz esta temporariamente indisponivel. Tente novamente em instantes.",
      );
    }
    throw new Error(
      "A cota do provider para transcrever audio foi atingida agora. Tente novamente em instantes.",
    );
  }

  if (errors.some((item) => isWhisperSetupError(item))) {
    throw new Error(
      "A transcricao por voz esta temporariamente indisponivel. Tente novamente em instantes.",
    );
  }

  throw new Error(
    buildBackendErrorMessage("Nao foi possivel transcrever sua mensagem agora.", errors),
  );
}

export async function synthesizeAuraSpeech(
  text: string,
  options?: { locale?: string },
): Promise<AuraTtsResult> {
  const normalizedText = String(text || "").trim();
  if (!normalizedText) {
    throw new Error("Texto vazio para sintese de voz.");
  }

  const candidates = buildApiCandidates();
  const errors: string[] = [];
  const locale = normalizeLocale(options?.locale);

  for (const baseUrl of candidates) {
    const endpoint = buildEndpointUrl(baseUrl, "/api/tts");

    try {
      const response = await fetchWithTimeout(
        endpoint,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            text: normalizedText,
            provider: "gemini",
            locale,
          }),
        },
        REQUEST_TIMEOUT_MS,
      );

      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error || `Falha HTTP ${response.status} em ${endpoint}.`);
      }

      const arrayBuffer = await response.arrayBuffer();
      if (!arrayBuffer.byteLength) {
        throw new Error(`Audio vazio retornado por ${endpoint}.`);
      }

      const contentType = response.headers.get("Content-Type") || "audio/mpeg";
      const providerUsed = response.headers.get("X-AuraMind-Tts-Provider") || "gemini";

      return {
        blob: new Blob([arrayBuffer], { type: contentType }),
        providerUsed,
        contentType,
        baseUrl: toPublicBaseUrl(baseUrl),
      };
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Erro desconhecido";
      errors.push(`${endpoint}: ${reason}`);
    }
  }

  throw new Error(buildBackendErrorMessage("Nao foi possivel gerar a resposta em voz agora.", errors));
}




