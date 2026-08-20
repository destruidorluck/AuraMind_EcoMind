import { ExternalLink, Music4, Pause, Play, SkipBack, SkipForward, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useDarkMode } from "../context/DarkModeContext";
import { useLanguage } from "../context/LanguageContext";
import { requestNextAuraMusicTrack } from "../services/auramindApi";
import {
  AURA_MUSIC_CONTROL_EVENT,
  AURA_MUSIC_PLAY_EVENT,
  AURA_MUSIC_STOP_EVENT,
  dispatchAuraMusicControl,
  publishAuraMusicState,
  type AuraMusicControlAction,
  type AuraMusicPayload,
} from "../services/auraMusic";

const YOUTUBE_IFRAME_API_SRC = "https://www.youtube.com/iframe_api";
const YOUTUBE_IFRAME_API_TIMEOUT_MS = 10_000;
const MAX_AUTO_RECOVERY_ATTEMPTS = 2;

let youtubeIframePromise: Promise<any> | null = null;

const loadYouTubeIframeApi = () => {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Janela indisponível."));
  }

  if (typeof window.YT?.Player === "function") {
    return Promise.resolve(window.YT);
  }

  if (!youtubeIframePromise) {
    youtubeIframePromise = new Promise((resolve, reject) => {
      const existingScript = document.querySelector<HTMLScriptElement>(`script[src="${YOUTUBE_IFRAME_API_SRC}"]`);
      const previousReady = window.onYouTubeIframeAPIReady;
      let settled = false;
      let pollTimer = 0;
      let timeoutTimer = 0;

      const finish = (error?: Error) => {
        if (settled) return;
        settled = true;
        window.clearInterval(pollTimer);
        window.clearTimeout(timeoutTimer);
        if (error) {
          reject(error);
          return;
        }
        resolve(window.YT);
      };

      const resolveWhenReady = () => {
        if (typeof window.YT?.Player === "function") {
          finish();
        }
      };

      window.onYouTubeIframeAPIReady = () => {
        previousReady?.();
        resolveWhenReady();
      };

      if (existingScript) {
        existingScript.addEventListener("error", () => finish(new Error("Falha ao carregar YouTube IFrame API.")), {
          once: true,
        });
      } else {
        const script = document.createElement("script");
        script.src = YOUTUBE_IFRAME_API_SRC;
        script.async = true;
        script.onerror = () => finish(new Error("Falha ao carregar YouTube IFrame API."));
        document.body.appendChild(script);
      }

      pollTimer = window.setInterval(resolveWhenReady, 100);
      timeoutTimer = window.setTimeout(
        () => finish(new Error("Tempo limite ao carregar YouTube IFrame API.")),
        YOUTUBE_IFRAME_API_TIMEOUT_MS,
      );
      resolveWhenReady();
    }).catch((error) => {
      youtubeIframePromise = null;
      throw error;
    });
  }

  return youtubeIframePromise;
};

type AuraPlaybackMode = "audio" | "youtube" | null;

export function AuraMusicPlayer() {
  const { isDarkMode } = useDarkMode();
  const { locale } = useLanguage();
  const t = (pt: string, en: string, es: string) => (locale === "en-US" ? en : locale === "es-ES" ? es : pt);
  const localeRef = useRef(locale);
  const playerHostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<any>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playbackModeRef = useRef<AuraPlaybackMode>(null);
  const audioFallbackVideoIdRef = useRef("");
  const currentTrackRef = useRef<AuraMusicPayload | null>(null);
  // Short in-session stack used by voice/button "previous track" commands.
  const previousTracksRef = useRef<AuraMusicPayload[]>([]);
  const playedVideoIdsRef = useRef<string[]>([]);
  const loadingNextTrackRef = useRef(false);
  const stopRequestedRef = useRef(false);
  const recoveryAttemptRef = useRef(0);
  const [track, setTrack] = useState<AuraMusicPayload | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [historyDepth, setHistoryDepth] = useState(0);

  useEffect(() => {
    localeRef.current = locale;
  }, [locale]);

  useEffect(() => {
    publishAuraMusicState({
      active: Boolean(track),
      isPlaying,
      hasPrevious: historyDepth > 0,
      track,
    });
  }, [historyDepth, isPlaying, track]);

  const updatePreviousTrackHistory = (history: AuraMusicPayload[]) => {
    const nextHistory = history.slice(-20);
    previousTracksRef.current = nextHistory;
    setHistoryDepth(nextHistory.length);
  };

  const rememberPlayedVideo = (videoId: string) => {
    const normalized = String(videoId || "").trim();
    if (!normalized) return;

    const nextHistory = playedVideoIdsRef.current.filter((item) => item !== normalized);
    nextHistory.push(normalized);
    playedVideoIdsRef.current = nextHistory.slice(-40);
  };

  const stopTrack = (clearTrack = false) => {
    stopRequestedRef.current = true;
    loadingNextTrackRef.current = false;
    recoveryAttemptRef.current = 0;
    playbackModeRef.current = null;
    try {
      audioRef.current?.pause();
      if (clearTrack && audioRef.current) {
        audioRef.current.removeAttribute("src");
        audioRef.current.load();
      }
    } catch {}
    try {
      playerRef.current?.stopVideo?.();
    } catch {}
    setIsPlaying(false);
    if (clearTrack) {
      setTrack(null);
      currentTrackRef.current = null;
      updatePreviousTrackHistory([]);
      playedVideoIdsRef.current = [];
      audioFallbackVideoIdRef.current = "";
      setLoadError("");
    }
  };

  const togglePlayback = async () => {
    try {
      if (playbackModeRef.current === "audio" && audioRef.current) {
        if (isPlaying) {
          audioRef.current.pause();
        } else {
          await audioRef.current.play();
        }
        return;
      }
      if (!playerRef.current) return;
      if (isPlaying) {
        playerRef.current.pauseVideo?.();
        setIsPlaying(false);
      } else {
        playerRef.current.playVideo?.();
        setIsPlaying(true);
      }
    } catch {
      setLoadError(
        t(
          "Não consegui controlar a reprodução agora.",
          "I could not control playback right now.",
          "No pude controlar la reproducción ahora."
        )
      );
    }
  };

  useEffect(() => {
    let disposed = false;
    const translate = (pt: string, en: string, es: string) =>
      localeRef.current === "en-US" ? en : localeRef.current === "es-ES" ? es : pt;

    let mountTrack = async (_nextTrack: AuraMusicPayload, _options?: { rememberPrevious?: boolean }) => {};
    let mountYouTubeTrack = async (_nextTrack: AuraMusicPayload) => {};
    const audio = new Audio();
    audio.preload = "metadata";
    audioRef.current = audio;

    const playNextSimilarTrack = async (reason: "ended" | "error" = "ended") => {
      if (disposed || stopRequestedRef.current || loadingNextTrackRef.current) {
        return;
      }

      const activeTrack = currentTrackRef.current;
      if (!activeTrack || activeTrack.action === "stop" || activeTrack.radioMode === false) {
        return;
      }

      if (reason === "error") {
        recoveryAttemptRef.current += 1;
        if (recoveryAttemptRef.current > MAX_AUTO_RECOVERY_ATTEMPTS) {
          setLoadError(
            translate(
              "Tive bloqueios seguidos no YouTube e parei a troca automatica.",
              "I hit repeated YouTube blocks and stopped auto-recovery.",
              "Hubo bloqueos seguidos en YouTube y detuve la recuperacion automatica."
            )
          );
          return;
        }
        setLoadError(
          translate(
            "Essa faixa falhou. Procurando outra correspondencia...",
            "This track failed. Looking for another match...",
            "Esta pista fallo. Buscando otra coincidencia..."
          )
        );
      }

      loadingNextTrackRef.current = true;
      try {
        const nextTrack = await requestNextAuraMusicTrack({
          videoId: activeTrack.videoId,
          searchQuery: activeTrack.searchQuery,
          title: activeTrack.title,
          artist: activeTrack.artist,
          excludeVideoIds: playedVideoIdsRef.current,
          locale: localeRef.current,
        });

        if (disposed || stopRequestedRef.current) {
          return;
        }

        if (!nextTrack || nextTrack.action === "stop" || !nextTrack.videoId) {
          setLoadError(
            translate(
              reason === "error"
                ? "Nao encontrei alternativa reproduzivel agora."
                : "Nao encontrei outra faixa parecida agora.",
              reason === "error"
                ? "I could not find a playable alternative right now."
                : "I could not find another similar track right now.",
              reason === "error"
                ? "No pude encontrar una alternativa reproducible ahora."
                : "No pude encontrar otra pista parecida ahora."
            )
          );
          return;
        }

        await mountTrack(nextTrack, { rememberPrevious: true });
      } catch (error) {
        console.error(error);
        if (disposed || stopRequestedRef.current) return;
        setLoadError(
          translate(
            "Nao consegui buscar a proxima faixa agora.",
            "I could not fetch the next track right now.",
            "No pude buscar la siguiente pista ahora."
          )
        );
      } finally {
        loadingNextTrackRef.current = false;
      }
    };

    const playPreviousTrack = async () => {
      if (disposed || loadingNextTrackRef.current) return;

      const previousTrack = previousTracksRef.current[previousTracksRef.current.length - 1];
      if (!previousTrack) {
        setLoadError(
          translate(
            "Ainda nao tenho uma faixa anterior nesta sessao.",
            "I do not have a previous track in this session yet.",
            "Todavia no tengo una pista anterior en esta sesion."
          )
        );
        return;
      }

      updatePreviousTrackHistory(previousTracksRef.current.slice(0, -1));
      await mountTrack(previousTrack);
    };

    mountYouTubeTrack = async (nextTrack: AuraMusicPayload) => {
      if (!nextTrack.videoId || nextTrack.action === "stop") return;
      try {
        const YT = await loadYouTubeIframeApi();
        if (disposed || !playerHostRef.current) return;
        if (typeof YT?.Player !== "function") {
          throw new Error("YouTube IFrame API nao disponibilizou um construtor de player.");
        }
        playbackModeRef.current = "youtube";
        audio.pause();
        audio.removeAttribute("src");
        audio.load();

        if (!playerRef.current) {
          const mountNode = document.createElement("div");
          playerHostRef.current.replaceChildren(mountNode);
          const PlayerConstructor = YT.Player;
          playerRef.current = new PlayerConstructor(mountNode, {
            height: "1",
            width: "1",
            videoId: nextTrack.videoId,
            playerVars: {
              autoplay: nextTrack.autoplay === false ? 0 : 1,
              controls: 0,
              rel: 0,
              playsinline: 1,
              modestbranding: 1,
              origin: window.location.origin,
            },
            events: {
              onReady: (event: any) => {
                if (nextTrack.autoplay !== false) {
                  event.target.playVideo();
                } else {
                  setIsPlaying(false);
                }
              },
              onStateChange: (event: any) => {
                const state = Number(event?.data);
                if (state === window.YT?.PlayerState?.PLAYING) {
                  recoveryAttemptRef.current = 0;
                  setIsPlaying(true);
                  return;
                }

                if (state === window.YT?.PlayerState?.ENDED) {
                  setIsPlaying(false);
                  void playNextSimilarTrack("ended");
                  return;
                }

                if (
                  state === window.YT?.PlayerState?.PAUSED ||
                  state === window.YT?.PlayerState?.BUFFERING ||
                  state === window.YT?.PlayerState?.CUED ||
                  state === window.YT?.PlayerState?.UNSTARTED
                ) {
                  setIsPlaying(false);
                }
              },
              onError: () => {
                setLoadError(
                  translate(
                    "O YouTube bloqueou ou falhou ao iniciar essa faixa.",
                    "YouTube blocked or failed to start this track.",
                    "YouTube bloqueó o no pudo iniciar esta pista."
                  )
                );
                setIsPlaying(false);
                void playNextSimilarTrack("error");
              },
            },
          });
          return;
        }

        if (nextTrack.autoplay === false) {
          playerRef.current.cueVideoById?.(nextTrack.videoId);
          setIsPlaying(false);
        } else {
          playerRef.current.loadVideoById?.(nextTrack.videoId);
          playerRef.current.playVideo?.();
          setIsPlaying(true);
        }
      } catch (error) {
        console.error(error);
        setLoadError(
          translate(
            "Não consegui carregar o player do YouTube agora.",
            "I could not load the YouTube fallback right now.",
            "No pude cargar el fallback de YouTube ahora."
          )
        );
        setIsPlaying(false);
      }
    };

    const fallbackToYouTube = async (nextTrack: AuraMusicPayload) => {
      if (
        disposed ||
        !nextTrack.videoId ||
        audioFallbackVideoIdRef.current === nextTrack.videoId
      ) {
        return;
      }
      audioFallbackVideoIdRef.current = nextTrack.videoId;
      setLoadError(
        translate(
          "O audio direto falhou. Tentando pelo YouTube...",
          "Direct audio failed. Trying YouTube...",
          "El audio directo fallo. Intentando con YouTube..."
        )
      );
      await mountYouTubeTrack(nextTrack);
    };

    const playNativeAudio = async (nextTrack: AuraMusicPayload) => {
      if (!nextTrack.audioUrl || disposed) return;
      playbackModeRef.current = "audio";
      try {
        playerRef.current?.stopVideo?.();
      } catch {}

      audio.pause();
      audio.src = nextTrack.audioUrl;
      audio.load();
      if (nextTrack.autoplay === false) {
        setIsPlaying(false);
        return;
      }

      try {
        await audio.play();
      } catch (error) {
        if (disposed || playbackModeRef.current !== "audio") return;
        const errorName = error instanceof DOMException ? error.name : "";
        if (errorName === "NotAllowedError") {
          setLoadError(
            translate(
              "Clique em tocar para iniciar o audio.",
              "Click play to start the audio.",
              "Pulsa reproducir para iniciar el audio."
            )
          );
          setIsPlaying(false);
          return;
        }
        console.error(error);
        await fallbackToYouTube(nextTrack);
      }
    };

    const handleAudioPlaying = () => {
      if (disposed || playbackModeRef.current !== "audio") return;
      recoveryAttemptRef.current = 0;
      setIsPlaying(true);
      setLoadError("");
    };
    const handleAudioPause = () => {
      if (disposed || playbackModeRef.current !== "audio") return;
      setIsPlaying(false);
    };
    const handleAudioEnded = () => {
      if (disposed || playbackModeRef.current !== "audio") return;
      setIsPlaying(false);
      void playNextSimilarTrack("ended");
    };
    const handleAudioError = () => {
      if (disposed || playbackModeRef.current !== "audio") return;
      const activeTrack = currentTrackRef.current;
      if (activeTrack) {
        void fallbackToYouTube(activeTrack);
      }
    };
    audio.addEventListener("playing", handleAudioPlaying);
    audio.addEventListener("pause", handleAudioPause);
    audio.addEventListener("ended", handleAudioEnded);
    audio.addEventListener("error", handleAudioError);

    mountTrack = async (nextTrack: AuraMusicPayload, options: { rememberPrevious?: boolean } = {}) => {
      if (nextTrack.action === "stop" || (!nextTrack.audioUrl && !nextTrack.videoId)) return;
      const activeTrack = currentTrackRef.current;
      if (options.rememberPrevious && activeTrack?.videoId && activeTrack.videoId !== nextTrack.videoId) {
        updatePreviousTrackHistory([...previousTracksRef.current, activeTrack]);
      }
      stopRequestedRef.current = false;
      currentTrackRef.current = nextTrack;
      audioFallbackVideoIdRef.current = "";
      rememberPlayedVideo(nextTrack.videoId);
      setTrack(nextTrack);
      setLoadError("");

      if (nextTrack.audioUrl) {
        await playNativeAudio(nextTrack);
        return;
      }
      await mountYouTubeTrack(nextTrack);
    };

    const handlePlay = (event: Event) => {
      const detail = (event as CustomEvent<AuraMusicPayload>).detail;
      if (!detail) return;
      if (detail.action === "stop") {
        stopTrack(true);
        return;
      }
      if (!detail.videoId && !detail.audioUrl) return;
      updatePreviousTrackHistory([]);
      playedVideoIdsRef.current = [];
      recoveryAttemptRef.current = 0;
      void mountTrack(detail);
    };

    const handleStop = () => stopTrack(true);
    const handleControl = (event: Event) => {
      const action = (event as CustomEvent<{ action?: AuraMusicControlAction }>).detail?.action;
      if (action === "next") {
        void playNextSimilarTrack("ended");
        return;
      }
      if (action === "previous") {
        void playPreviousTrack();
      }
    };

    window.addEventListener(AURA_MUSIC_PLAY_EVENT, handlePlay as EventListener);
    window.addEventListener(AURA_MUSIC_STOP_EVENT, handleStop);
    window.addEventListener(AURA_MUSIC_CONTROL_EVENT, handleControl as EventListener);

    return () => {
      disposed = true;
      stopRequestedRef.current = true;
      window.removeEventListener(AURA_MUSIC_PLAY_EVENT, handlePlay as EventListener);
      window.removeEventListener(AURA_MUSIC_STOP_EVENT, handleStop);
      window.removeEventListener(AURA_MUSIC_CONTROL_EVENT, handleControl as EventListener);
      audio.removeEventListener("playing", handleAudioPlaying);
      audio.removeEventListener("pause", handleAudioPause);
      audio.removeEventListener("ended", handleAudioEnded);
      audio.removeEventListener("error", handleAudioError);
      playbackModeRef.current = null;
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      audioRef.current = null;
      try {
        playerRef.current?.destroy?.();
      } catch {}
      playerRef.current = null;
      playerHostRef.current?.replaceChildren();
    };
  }, []);

  return (
    <>
      <div ref={playerHostRef} className="sr-only" aria-hidden="true" />

      {track ? (
        <aside className="fixed bottom-6 left-6 z-50 w-[min(380px,calc(100vw-2rem))] group">
        
        <div className={`relative overflow-hidden rounded-[1.5rem] transition-shadow duration-500 ${
          isDarkMode ? "shadow-[0_0_40px_-10px_rgba(6,182,212,0.3)] hover:shadow-[0_0_50px_-5px_rgba(168,85,247,0.4)]" : "shadow-xl"
        }`}>
          
          <div className={`absolute inset-[-100%] animate-[spin_4s_linear_infinite] ${
            isDarkMode 
              ? "bg-[conic-gradient(from_0deg,transparent_0_160deg,#06b6d4_220deg,#a855f7_280deg,#3b82f6_360deg)]" 
              : "bg-[conic-gradient(from_0deg,transparent_0_180deg,#60a5fa_240deg,#38bdf8_300deg,#2563eb_360deg)]"
          }`} />

          <div className={`relative m-[1px] flex flex-col rounded-[calc(1.5rem-1px)] backdrop-blur-2xl transition-colors duration-300 ${
            isDarkMode 
              ? "bg-slate-950/90 text-white" 
              : "bg-white/90 text-slate-900"
          }`}>
            
            <div className="flex items-start gap-4 px-5 pb-3 pt-5">
              <div className="relative shrink-0">
                {track.thumbnailUrl ? (
                  <img
                    src={track.thumbnailUrl}
                    alt={track.title || "Capa da música"}
                    className="h-16 w-16 rounded-xl object-cover shadow-lg"
                  />
                ) : (
                  <div className={`flex h-16 w-16 items-center justify-center rounded-xl shadow-inner ${
                    isDarkMode ? "bg-slate-900/50 text-cyan-400" : "bg-blue-50/50 text-blue-600"
                  }`}>
                    <Music4 className="h-7 w-7" />
                  </div>
                )}
                {isPlaying && (
                  <span className="absolute -bottom-1 -right-1 flex h-3 w-3">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-400 opacity-75"></span>
                    <span className="relative inline-flex h-3 w-3 rounded-full bg-cyan-500"></span>
                  </span>
                )}
              </div>

              <div className="min-w-0 flex-1 pt-1">
                <p className={`text-[0.65rem] font-bold uppercase tracking-[0.2em] ${isDarkMode ? "text-cyan-400" : "text-blue-600"}`}>
                  {t("Aura Music", "Aura Music", "Aura Music")}
                </p>
                <p className="mt-1 truncate text-base font-semibold leading-tight">
                  {track.title || t("Faixa encontrada", "Track found", "Pista encontrada")}
                </p>
                <p className={`truncate text-xs mt-0.5 ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
                  {track.artist || t("Reprodução via YouTube", "Playback via YouTube", "Reproducción por YouTube")}
                </p>
              </div>

              <button
                type="button"
                onClick={() => stopTrack(true)}
                className={`shrink-0 rounded-full p-2 transition-all duration-200 ${
                  isDarkMode ? "text-slate-400 hover:bg-white/10 hover:text-white" : "text-slate-500 hover:bg-slate-200/50 hover:text-slate-900"
                }`}
                aria-label={t("Fechar player", "Close player", "Cerrar reproductor")}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className={`flex items-center gap-4 px-5 py-4 ${isDarkMode ? "bg-white/[0.02]" : "bg-black/[0.02]"}`}>
              <button
                type="button"
                onClick={() => dispatchAuraMusicControl("previous")}
                disabled={historyDepth <= 0}
                className={`shrink-0 rounded-full p-2.5 transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-40 ${
                  isDarkMode ? "text-slate-300 hover:bg-white/10 hover:text-white" : "text-slate-600 hover:bg-slate-200"
                }`}
                aria-label={t("Voltar para faixa anterior", "Previous track", "Pista anterior")}
                title={t("Faixa anterior", "Previous track", "Pista anterior")}
              >
                <SkipBack className="h-4 w-4 fill-current" />
              </button>

              <button
                type="button"
                onClick={() => void togglePlayback()}
                className={`group relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition-all duration-300 hover:scale-105 active:scale-95 ${
                  isDarkMode 
                    ? "bg-gradient-to-br from-cyan-400 to-blue-500 text-slate-950 shadow-[0_0_20px_-5px_rgba(6,182,212,0.5)]" 
                    : "bg-gradient-to-br from-blue-500 to-cyan-400 text-white shadow-md"
                }`}
                aria-label={isPlaying ? t("Pausar música", "Pause music", "Pausar música") : t("Tocar música", "Play music", "Reproducir música")}
              >
                {isPlaying ? (
                  <Pause className="h-5 w-5 fill-current" />
                ) : (
                  <Play className="ml-1 h-5 w-5 fill-current" />
                )}
              </button>

              <button
                type="button"
                onClick={() => dispatchAuraMusicControl("next")}
                className={`shrink-0 rounded-full p-2.5 transition-all duration-200 ${
                  isDarkMode ? "text-slate-300 hover:bg-white/10 hover:text-white" : "text-slate-600 hover:bg-slate-200"
                }`}
                aria-label={t("Pular para proxima faixa", "Next track", "Siguiente pista")}
                title={t("Proxima faixa", "Next track", "Siguiente pista")}
              >
                <SkipForward className="h-4 w-4 fill-current" />
              </button>

              <div className="min-w-0 flex-1">
                <p className={`truncate text-xs ${isDarkMode ? "text-slate-300" : "text-slate-600"}`}>
                  {loadError || (isPlaying ? t("Tocando agora...", "Playing now...", "Reproduciendo ahora...") : t("Pronto para tocar", "Ready to play", "Listo para reproducir"))}
                </p>
                <p className={`truncate text-[0.65rem] mt-0.5 ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}>
                   {track.searchQuery ? `Busca: ${track.searchQuery}` : "YouTube Audio"}
                </p>
              </div>

              {track.youtubeUrl && (
                <a
                  href={track.youtubeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={`shrink-0 flex items-center justify-center rounded-full p-2.5 transition-colors ${
                    isDarkMode ? "bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                  title="Abrir no YouTube"
                >
                  <ExternalLink className="h-4 w-4" />
                </a>
              )}
            </div>
          </div>
        </div>
        </aside>
      ) : null}
    </>
  );
}
