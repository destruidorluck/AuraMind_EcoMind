import { useCallback, useEffect, useMemo, useState } from "react";
import {
  controlSmartHomeLight,
  discoverSmartHomeLights,
  getSmartHomeLightStatus,
  type SmartHomeLight,
  type SmartHomeLightControlRequest,
} from "../services/smartHomeApi";

const upsertLight = (lights: SmartHomeLight[], nextLight: SmartHomeLight) => {
  const existingIndex = lights.findIndex((item) => item.entity_id === nextLight.entity_id);
  if (existingIndex === -1) {
    return [...lights, nextLight].sort((a, b) => a.name.localeCompare(b.name));
  }

  return lights.map((item, index) => (index === existingIndex ? nextLight : item));
};

export function useSmartHome(autoLoad = true) {
  const [lights, setLights] = useState<SmartHomeLight[]>([]);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [baseUrl, setBaseUrl] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [activeEntityId, setActiveEntityId] = useState("");

  const discoverLights = useCallback(async () => {
    setIsLoading(true);
    setError("");

    try {
      const result = await discoverSmartHomeLights();
      setConfigured(result.configured !== false);
      setBaseUrl(result.baseUrl || "");

      if (result.success) {
        setLights(result.lights || []);
      } else {
        setLights([]);
        setError(result.error || "Home Assistant indisponivel.");
      }

      return result;
    } catch (caughtError) {
      const message = caughtError instanceof Error ? caughtError.message : "Home Assistant indisponivel.";
      setConfigured(null);
      setLights([]);
      setError(message);
      throw caughtError;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const refreshLight = useCallback(async (entityId: string) => {
    const normalizedEntityId = String(entityId || "").trim();
    if (!normalizedEntityId) return null;

    setIsRefreshing(true);
    setError("");

    try {
      const result = await getSmartHomeLightStatus(normalizedEntityId);
      setConfigured(result.configured !== false);
      setBaseUrl(result.baseUrl || "");

      if (result.success && result.light) {
        setLights((current) => upsertLight(current, result.light as SmartHomeLight));
        return result.light;
      }

      setError(result.error || "Nao foi possivel atualizar a lampada.");
      return null;
    } catch (caughtError) {
      const message = caughtError instanceof Error ? caughtError.message : "Nao foi possivel atualizar a lampada.";
      setError(message);
      return null;
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  const controlLight = useCallback(
    async (request: SmartHomeLightControlRequest) => {
      const entityId = String(request.entity_id || "").trim();
      if (!entityId) return null;

      setActiveEntityId(entityId);
      setError("");

      try {
        const result = await controlSmartHomeLight(request);
        setConfigured(result.configured !== false);
        setBaseUrl(result.baseUrl || "");

        if (!result.success) {
          setError(result.error || "Nao foi possivel controlar a lampada.");
          return result;
        }

        await refreshLight(entityId);
        return result;
      } catch (caughtError) {
        const message = caughtError instanceof Error ? caughtError.message : "Nao foi possivel controlar a lampada.";
        setError(message);
        return null;
      } finally {
        setActiveEntityId("");
      }
    },
    [refreshLight],
  );

  const toggleLight = useCallback(
    (light: SmartHomeLight) =>
      controlLight({
        entity_id: light.entity_id,
        action: light.state === "on" ? "turn_off" : "turn_on",
      }),
    [controlLight],
  );

  const setBrightness = useCallback(
    (light: SmartHomeLight, brightnessPct: number) =>
      controlLight({
        entity_id: light.entity_id,
        action: "turn_on",
        brightness_pct: Math.max(0, Math.min(Math.round(brightnessPct), 100)),
      }),
    [controlLight],
  );

  const setRgbColor = useCallback(
    (light: SmartHomeLight, rgbColor: [number, number, number]) =>
      controlLight({
        entity_id: light.entity_id,
        action: "turn_on",
        rgb_color: rgbColor,
        mode: "color",
      }),
    [controlLight],
  );

  useEffect(() => {
    if (!autoLoad) return;
    void discoverLights().catch(() => {});
  }, [autoLoad, discoverLights]);

  return useMemo(
    () => ({
      activeEntityId,
      baseUrl,
      configured,
      controlLight,
      discoverLights,
      error,
      isLoading,
      isRefreshing,
      lights,
      refreshLight,
      setBrightness,
      setRgbColor,
      toggleLight,
    }),
    [
      activeEntityId,
      baseUrl,
      configured,
      controlLight,
      discoverLights,
      error,
      isLoading,
      isRefreshing,
      lights,
      refreshLight,
      setBrightness,
      setRgbColor,
      toggleLight,
    ],
  );
}

