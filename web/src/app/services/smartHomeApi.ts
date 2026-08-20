import {
  buildApiCandidates,
  buildEndpointUrl,
  fetchWithTimeout,
  toPublicBaseUrl,
} from "./auramindApi";

const SMART_HOME_TIMEOUT_MS = 12000;

export type SmartHomeLight = {
  entity_id: string;
  name: string;
  state: string;
  brightness?: number | null;
  brightness_pct?: number | null;
  supported_color_modes: string[];
  color_mode?: string | null;
  rgb_color?: number[] | null;
  effect?: string | null;
  effect_list: string[];
};

export type SmartHomeAction = "turn_on" | "turn_off" | "toggle" | "status";

export type SmartHomeLightControlRequest = {
  entity_id: string;
  action: SmartHomeAction;
  brightness_pct?: number;
  rgb_color?: [number, number, number];
  color_hex?: string;
  color_temperature_kelvin?: number;
  effect?: string;
  mode?: "color" | "white";
};

type SmartHomeApiBase = {
  success?: boolean;
  configured?: boolean;
  mode?: string;
  error?: string;
  baseUrl?: string;
};

export type SmartHomeDiscoverResult = SmartHomeApiBase & {
  lights?: SmartHomeLight[];
};

export type SmartHomeLightStatusResult = SmartHomeApiBase & {
  light?: SmartHomeLight;
};

export type SmartHomeControlResult = SmartHomeApiBase & {
  entity_id?: string;
  action?: string;
  state?: unknown;
  result?: unknown;
};

const normalizeErrorMessage = (value: unknown) =>
  String(value || "").replace(/\s+/g, " ").trim();

const requestSmartHomeJson = async <T extends SmartHomeApiBase>(
  path: string,
  init: RequestInit,
): Promise<T> => {
  const candidates = buildApiCandidates();
  const errors: string[] = [];

  for (const baseUrl of candidates) {
    const endpoint = buildEndpointUrl(baseUrl, path);

    try {
      const response = await fetchWithTimeout(endpoint, init, SMART_HOME_TIMEOUT_MS);
      const data = (await response.json().catch(() => null)) as T | null;

      if (!response.ok) {
        if (data?.configured === false) {
          return { ...data, baseUrl: toPublicBaseUrl(baseUrl) };
        }
        if (data?.error && response.status !== 404) {
          return { ...data, baseUrl: toPublicBaseUrl(baseUrl) };
        }
        throw new Error(data?.error || `Falha HTTP ${response.status} em ${endpoint}.`);
      }

      if (!data) {
        throw new Error(`Resposta invalida em ${endpoint}.`);
      }

      return { ...data, baseUrl: toPublicBaseUrl(baseUrl) };
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Erro desconhecido";
      errors.push(`${endpoint}: ${reason}`);
    }
  }

  throw new Error(
    errors.length
      ? `Nao foi possivel conectar ao Home Assistant agora. ${normalizeErrorMessage(errors[0])}`
      : "Nao foi possivel conectar ao Home Assistant agora.",
  );
};

export const discoverSmartHomeLights = () =>
  requestSmartHomeJson<SmartHomeDiscoverResult>("/api/smart-home/lights/discover", {
    method: "GET",
  });

export const getSmartHomeLightStatus = (entityId: string) =>
  requestSmartHomeJson<SmartHomeLightStatusResult>("/api/smart-home/lights/status", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ entity_id: entityId }),
  });

export const controlSmartHomeLight = (request: SmartHomeLightControlRequest) =>
  requestSmartHomeJson<SmartHomeControlResult>("/api/smart-home/lights/control", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(request),
  });

