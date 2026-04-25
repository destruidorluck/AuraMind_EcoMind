import { useEffect, useRef, useState } from "react";
import { Send, Mic, Sparkles, Volume2, VolumeX } from "lucide-react";
import { useDarkMode } from "../context/DarkModeContext";
import { getLanguageOption, useLanguage } from "../context/LanguageContext";
import {
  auraProviderLabels,
  auraProviderOptions,
  checkAuraHealth,
  getAuraProviderLabel,
  isAuraConnectionError,
  isAuraQuotaError,
  readStoredAuraProvider,
  sendAuraChat,
  synthesizeAuraSpeech,
  type AuraProvider,
  type AuraMessage,
  writeStoredAuraProvider,
} from "../services/auramindApi";
import {
  DEFAULT_VAD_SILENCE_DURATION_MS,
  VoiceActivityMonitor,
  cleanVoiceText,
  processCapturedVoiceInput,
} from "../services/voiceCapture";
import { dispatchAuraMusicPlay, dispatchAuraMusicStop } from "../services/auraMusic";
import { getAuraVisualState, resolveAuraStage } from "../services/auraVisualState";

type ChatMessage = {
  role: "user" | "assistant";
  text: string;
};

export function Chat() {
  const { isDarkMode } = useDarkMode();
  const { locale } = useLanguage();
  const languageOption = getLanguageOption(locale);
  const t = (pt: string, en: string, es: string) =>
    locale === "en-US" ? en : locale === "es-ES" ? es : pt;
  const getSpeechRecognitionCtor = () =>
    (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition || null;
  const speechRecognitionRef = useRef<any>(null);
  const speechTranscriptRef = useRef<string>("");
  const speechHadErrorRef = useRef(false);
  const browserFinalTranscriptRef = useRef<string>("");
  const browserInterimTranscriptRef = useRef<string>("");
  const preferLocalDictationRef = useRef(false);
  const recordingStartedAtRef = useRef(0);
  const keepBrowserRecognitionAliveRef = useRef(false);
  const browserRecognitionRestartTimeoutRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const voiceActivityMonitorRef = useRef<VoiceActivityMonitor | null>(null);
  const playbackAudioRef = useRef<HTMLAudioElement | null>(null);
  const playbackUrlRef = useRef<string>("");
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isVoiceBusy, setIsVoiceBusy] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [chatError, setChatError] = useState("");
  const [backendStatus, setBackendStatus] = useState(
    t("Conectando a Aura...", "Connecting to Aura...", "Conectando con Aura..."),
  );
  const [transcriptPreview, setTranscriptPreview] = useState("");
  const [selectedProvider, setSelectedProvider] = useState<AuraProvider>(auraProviderOptions[0] || "gemini");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      text: t(
        "Ola! Sou a Aura Mind. Experimente comecar com um comando sugerido.",
        "Hi! I am Aura Mind. Try starting with a suggested command.",
        "Hola! Soy Aura Mind. Prueba comenzar con un comando sugerido.",
      ),
    },
  ]);

  const suggestions = [
    t(
      "Agende as luzes da sala para reuniao",
      "Schedule living room lights for a meeting",
      "Programa las luces de la sala para una reunion",
    ),
    t(
      "Crie um lembrete para amanha cedo",
      "Create a reminder for tomorrow morning",
      "Crea un recordatorio para manana temprano",
    ),
    t("Sugira musica relaxante", "Suggest relaxing music", "Sugiere musica relajante"),
    t(
      "Me lembre de beber agua em 1 hora",
      "Remind me to drink water in 1 hour",
      "Recuerdame beber agua en 1 hora",
    ),
    t("Como esta o clima hoje?", "How is the weather today?", "Como esta el clima hoy?"),
    t("Crie uma nova atividade", "Create a new activity", "Crea una nueva actividad"),
  ];

  useEffect(() => {
    setMessages((current) => {
      if (current.length !== 1 || current[0]?.role !== "assistant") {
        return current;
      }
      return [
        {
          role: "assistant",
          text: t(
            "Ola! Sou a Aura Mind. Experimente comecar com um comando sugerido.",
            "Hi! I am Aura Mind. Try starting with a suggested command.",
            "Hola! Soy Aura Mind. Prueba comenzar con un comando sugerido.",
          ),
        },
      ];
    });
  }, [locale]);

  useEffect(() => {
    setSelectedProvider(readStoredAuraProvider());
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, isVoiceBusy, transcriptPreview]);

  useEffect(() => {
    let cancelled = false;

    const probeBackend = async () => {
      const health = await checkAuraHealth();
      if (cancelled) return;

      if (health.success) {
        setBackendStatus(
          t(
            `${getAuraProviderLabel(health.providerUsed)} pronto para conversar`,
            `${getAuraProviderLabel(health.providerUsed)} ready to chat`,
            `${getAuraProviderLabel(health.providerUsed)} listo para conversar`,
          ),
        );
        setChatError((current) => (isAuraConnectionError(current) ? "" : current));
        return;
      }

      setBackendStatus(t("Conectando a Aura...", "Connecting to Aura...", "Conectando con Aura..."));
    };

    void probeBackend();
    const intervalId = window.setInterval(() => {
      void probeBackend();
    }, 12000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [locale]);

  const stopPlayback = () => {
    if (playbackAudioRef.current) {
      playbackAudioRef.current.pause();
      playbackAudioRef.current = null;
    }

    if (playbackUrlRef.current) {
      URL.revokeObjectURL(playbackUrlRef.current);
      playbackUrlRef.current = "";
    }

    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  };

  const cleanupMediaStream = () => {
    voiceActivityMonitorRef.current?.stop();
    voiceActivityMonitorRef.current = null;
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaStreamRef.current = null;
    mediaRecorderRef.current = null;
    audioChunksRef.current = [];
    recordingStartedAtRef.current = 0;
  };

  const resetBrowserTranscript = () => {
    browserFinalTranscriptRef.current = "";
    browserInterimTranscriptRef.current = "";
  };

  const getBrowserTranscript = () =>
    cleanVoiceText(`${browserFinalTranscriptRef.current} ${browserInterimTranscriptRef.current}`);

  const stopBrowserRecognition = (preserveTranscript = true) => {
    keepBrowserRecognitionAliveRef.current = false;
    if (browserRecognitionRestartTimeoutRef.current != null) {
      window.clearTimeout(browserRecognitionRestartTimeoutRef.current);
      browserRecognitionRestartTimeoutRef.current = null;
    }

    if (speechRecognitionRef.current) {
      try {
        speechRecognitionRef.current.onresult = null;
        speechRecognitionRef.current.onerror = null;
        speechRecognitionRef.current.onend = null;
        speechRecognitionRef.current.stop();
      } catch {}
      speechRecognitionRef.current = null;
    }

    if (!preserveTranscript) {
      resetBrowserTranscript();
    }
  };

  const startBrowserRecognitionForRecorder = () => {
    const SpeechRecognitionCtor = getSpeechRecognitionCtor();
    if (!SpeechRecognitionCtor || speechRecognitionRef.current) return false;

    try {
      keepBrowserRecognitionAliveRef.current = true;
      const recognition = new SpeechRecognitionCtor();
      speechRecognitionRef.current = recognition;
      recognition.lang = languageOption.speechRecognitionLang;
      recognition.interimResults = true;
      recognition.continuous = true;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event: any) => {
        let finalText = browserFinalTranscriptRef.current;
        let interimText = "";

        for (let index = event.resultIndex; index < event.results.length; index += 1) {
          const result = event.results[index];
          const transcript = cleanVoiceText(String(result?.[0]?.transcript || ""));
          if (!transcript) continue;

          if (result.isFinal) {
            finalText = cleanVoiceText(`${finalText} ${transcript}`);
          } else {
            interimText = cleanVoiceText(`${interimText} ${transcript}`);
          }
        }

        browserFinalTranscriptRef.current = finalText;
        browserInterimTranscriptRef.current = interimText;

        const preview = getBrowserTranscript();
        if (preview) {
          setTranscriptPreview(preview);
          setBackendStatus(
            t(`Ouvindo: \"${preview}\"`, `Listening: \"${preview}\"`, `Escuchando: \"${preview}\"`),
          );
        }
      };

      recognition.onerror = (event: any) => {
        const errorCode = String(event?.error || "");
        if (["not-allowed", "service-not-allowed"].includes(errorCode)) {
          keepBrowserRecognitionAliveRef.current = false;
        }
        if (!["aborted", "no-speech"].includes(errorCode)) {
          console.warn(`Reconhecimento local falhou: ${errorCode || "erro_desconhecido"}`);
        }
      };

      recognition.onend = () => {
        speechRecognitionRef.current = null;
        if (
          keepBrowserRecognitionAliveRef.current &&
          mediaRecorderRef.current?.state === "recording"
        ) {
          if (browserRecognitionRestartTimeoutRef.current != null) {
            window.clearTimeout(browserRecognitionRestartTimeoutRef.current);
          }
          browserRecognitionRestartTimeoutRef.current = window.setTimeout(() => {
            browserRecognitionRestartTimeoutRef.current = null;
            if (
              keepBrowserRecognitionAliveRef.current &&
              mediaRecorderRef.current?.state === "recording" &&
              !speechRecognitionRef.current
            ) {
              startBrowserRecognitionForRecorder();
            }
          }, 180);
        }
      };

      recognition.start();
      return true;
    } catch {
      speechRecognitionRef.current = null;
      return false;
    }
  };

  useEffect(() => {
    return () => {
      stopBrowserRecognition(false);
      cleanupMediaStream();
      stopPlayback();
    };
  }, []);

  const speakWithBrowserTts = (text: string) => {
    if (!("speechSynthesis" in window)) return;

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = languageOption.speechSynthesisLang;
    utterance.rate = 0.96;
    utterance.pitch = 1;
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  const speakAssistantResponse = async (text: string) => {
    if (!voiceEnabled) return;

    setBackendStatus(
      t("Preparando resposta em voz...", "Preparing voice response...", "Preparando respuesta de voz..."),
    );

    try {
      const tts = await synthesizeAuraSpeech(text, { locale });
      stopPlayback();

      const audioUrl = URL.createObjectURL(tts.blob);
      playbackUrlRef.current = audioUrl;
      const audio = new Audio(audioUrl);
      playbackAudioRef.current = audio;

      audio.onplay = () => setIsSpeaking(true);
      audio.onended = () => {
        setIsSpeaking(false);
        setBackendStatus(
          t("Resposta em voz reproduzida", "Voice response played", "Respuesta de voz reproducida"),
        );
        stopPlayback();
      };
      audio.onerror = () => {
        setIsSpeaking(false);
        setBackendStatus(
          t("Resposta em voz ativada", "Voice response enabled", "Respuesta de voz activada"),
        );
        stopPlayback();
        speakWithBrowserTts(text);
      };

      await audio.play();
    } catch {
      setBackendStatus(
        t("Resposta em voz ativada", "Voice response enabled", "Respuesta de voz activada"),
      );
      speakWithBrowserTts(text);
    }
  };

  const handleSend = async (forcedMessage?: string) => {
    const currentMessage = (forcedMessage || message).trim();
    if (!currentMessage || loading) return;

    const userMessage: ChatMessage = { role: "user", text: currentMessage };
    const historyForRequest: AuraMessage[] = messages.slice(-10).map((item) => ({
      role: item.role,
      text: item.text,
    }));

    setMessages((previous) => [...previous, userMessage]);
    setMessage("");
    setTranscriptPreview("");
    setLoading(true);
    setChatError("");

    try {
      const result = await sendAuraChat({
        message: currentMessage,
        provider: selectedProvider,
        history: historyForRequest,
        locale,
      });

      setBackendStatus(
        t(
          `${getAuraProviderLabel(result.providerUsed)} pronto para conversar`,
          `${getAuraProviderLabel(result.providerUsed)} ready to chat`,
          `${getAuraProviderLabel(result.providerUsed)} listo para conversar`,
        ),
      );
      setMessages((previous) => [...previous, { role: "assistant", text: result.text }]);
      if (result.music) {
        if (result.music.action === "stop") {
          dispatchAuraMusicStop();
          void speakAssistantResponse(result.text);
        } else {
          stopPlayback();
          dispatchAuraMusicPlay(result.music);
        }
      } else {
        void speakAssistantResponse(result.text);
      }
    } catch (error) {
      const details = error instanceof Error ? error.message : "Falha ao responder.";
      if (isAuraConnectionError(details)) {
        setBackendStatus(
          t(
            "Conexao temporariamente indisponivel",
            "Connection temporarily unavailable",
            "Conexion temporalmente no disponible",
          ),
        );
        setChatError(
          t(
            "Nao consegui responder agora. Tente novamente em instantes.",
            "I could not answer right now. Please try again in a moment.",
            "No pude responder ahora. Intenta de nuevo en unos momentos.",
          ),
        );
        setMessages((previous) => [
          ...previous,
          {
            role: "assistant",
            text: t(
              "Nao consegui responder agora. Tente novamente em instantes.",
              "I could not answer right now. Please try again in a moment.",
              "No pude responder ahora. Intenta de nuevo en unos momentos.",
            ),
          },
        ]);
      } else if (isAuraQuotaError(details)) {
        setBackendStatus(
          t(
            "Muitas solicitacoes no momento",
            "Too many requests right now",
            "Demasiadas solicitudes en este momento",
          ),
        );
        setChatError(
          t(
            "Muitas solicitacoes no momento. Tente novamente em instantes.",
            "Too many requests right now. Please try again in a moment.",
            "Demasiadas solicitudes en este momento. Intenta de nuevo en unos momentos.",
          ),
        );
        setMessages((previous) => [
          ...previous,
          {
            role: "assistant",
            text: t(
              "Estou com alta demanda no momento. Tente novamente em instantes.",
              "I am handling high demand right now. Please try again in a moment.",
              "Tengo alta demanda en este momento. Intenta de nuevo en unos momentos.",
            ),
          },
        ]);
      } else {
        setBackendStatus(
          t(
            "Resposta temporariamente indisponivel",
            "Response temporarily unavailable",
            "Respuesta temporalmente no disponible",
          ),
        );
        setChatError(
          t(
            "Tive uma instabilidade temporaria ao responder.",
            "I had a temporary instability while responding.",
            "Tuve una inestabilidad temporal al responder.",
          ),
        );
        setMessages((previous) => [
          ...previous,
          {
            role: "assistant",
            text: t(
              "Tive uma instabilidade temporaria ao responder. Tente novamente em alguns instantes.",
              "I had a temporary instability while responding. Please try again in a few moments.",
              "Tuve una inestabilidad temporal al responder. Intenta de nuevo en unos momentos.",
            ),
          },
        ]);
      }
    } finally {
      setLoading(false);
    }
  };

  const stopRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state === "recording") {
      setBackendStatus(
        t("Finalizando captura de voz...", "Finishing voice capture...", "Finalizando captura de voz..."),
      );
      setTranscriptPreview(t("Finalizando captura...", "Finishing capture...", "Finalizando captura..."));
      recorder.stop();
      return;
    }

    if (speechRecognitionRef.current) {
      setBackendStatus(t("Finalizando ditado...", "Finishing dictation...", "Finalizando dictado..."));
      try {
        speechRecognitionRef.current.stop();
      } catch {
        stopBrowserRecognition();
      }
      setIsRecording(false);
    }
  };

  const startRecording = async () => {
    if (loading || isVoiceBusy || isRecording) return;

    setChatError("");
    setTranscriptPreview("");
    setBackendStatus(
      t(
        "Solicitando acesso ao microfone...",
        "Requesting microphone access...",
        "Solicitando acceso al microfono...",
      ),
    );
    stopPlayback();
    stopBrowserRecognition(false);
    resetBrowserTranscript();

    const SpeechRecognitionCtor = getSpeechRecognitionCtor();
    const shouldPreferLocalDictation = preferLocalDictationRef.current && Boolean(SpeechRecognitionCtor);
    if (shouldPreferLocalDictation) {
      setBackendStatus(
        t("Usando ditado do navegador.", "Using browser dictation.", "Usando dictado del navegador."),
      );
    }

    const hasGetUserMedia = Boolean(navigator.mediaDevices?.getUserMedia);
    const canUseMediaRecorder =
      !shouldPreferLocalDictation && hasGetUserMedia && typeof MediaRecorder !== "undefined";

    if (canUseMediaRecorder) {
      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: {
              channelCount: 1,
              noiseSuppression: true,
              echoCancellation: true,
              autoGainControl: true,
            },
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        }
        mediaStreamRef.current = stream;
        audioChunksRef.current = [];

        const mimeCandidates = [
          "audio/webm;codecs=opus",
          "audio/webm",
          "audio/mp4",
          "audio/ogg;codecs=opus",
        ];
        const selectedMimeType = mimeCandidates.find(
          (mimeType) =>
            typeof MediaRecorder.isTypeSupported === "function" && MediaRecorder.isTypeSupported(mimeType),
        );

        const recorder = selectedMimeType
          ? new MediaRecorder(stream, { mimeType: selectedMimeType })
          : new MediaRecorder(stream);

        mediaRecorderRef.current = recorder;
        startBrowserRecognitionForRecorder();
        voiceActivityMonitorRef.current?.stop();
        voiceActivityMonitorRef.current = new VoiceActivityMonitor(stream, {
          onAutoStop: () => {
            const activeRecorder = mediaRecorderRef.current;
            if (!activeRecorder || activeRecorder.state !== "recording") return;
            setBackendStatus(
              t(
                "Silencio detectado. Finalizando captura...",
                "Silence detected. Finishing capture...",
                "Silencio detectado. Finalizando captura...",
              ),
            );
            setTranscriptPreview(
              t(
                "Silencio detectado. Processando...",
                "Silence detected. Processing...",
                "Silencio detectado. Procesando...",
              ),
            );
            try {
              activeRecorder.stop();
            } catch {}
          },
          silenceDurationMs: DEFAULT_VAD_SILENCE_DURATION_MS,
        });
        void voiceActivityMonitorRef.current.start();
        recorder.ondataavailable = (event) => {
          if (event.data.size > 0) {
            audioChunksRef.current.push(event.data);
          }
        };

        recorder.onstop = async () => {
          setIsRecording(false);
          stopBrowserRecognition(true);
          const recordingDurationMs = Math.max(0, Date.now() - (recordingStartedAtRef.current || Date.now()));
          const browserTranscript = getBrowserTranscript();
          const chunks = [...audioChunksRef.current];
          const blobType = recorder.mimeType || "audio/webm";
          cleanupMediaStream();
          await processCapturedVoiceInput({
            browserTranscript,
            chunks,
            locale,
            clearBrowserTranscript: resetBrowserTranscript,
            onSendTranscript: handleSend,
            preferLocalDictationRef,
            recorderMimeType: blobType,
            recordingDurationMs,
            selectedProvider,
            setBackendStatus,
            setChatError,
            setIsVoiceBusy,
            setTranscriptPreview,
          });
        };

        recorder.onerror = () => {
          setIsRecording(false);
          stopBrowserRecognition(false);
          cleanupMediaStream();
          setChatError(
            t(
              "Falha durante a gravacao de audio.",
              "Audio recording failed.",
              "Fallo durante la grabacion de audio.",
            ),
          );
          resetBrowserTranscript();
        };

        recorder.start(250);
        recordingStartedAtRef.current = Date.now();
        setIsRecording(true);
        setBackendStatus(
          t(
            "Microfone ativo. Fale normalmente e a captura encerra apos 1,5s de silencio.",
            "Microphone active. Speak normally and capture ends after 1.5s of silence.",
            "Microfono activo. Habla normalmente y la captura termina tras 1.5s de silencio.",
          ),
        );
        return;
      } catch (error) {
        stopBrowserRecognition(false);
        cleanupMediaStream();
        setIsRecording(false);
        const details = error instanceof Error ? error.message : t("Nao consegui acessar o microfone.", "I could not access the microphone.", "No pude acceder al microfono.");
        setChatError(
          t(
            `Nao consegui acessar o microfone: ${details}`,
            `I could not access the microphone: ${details}`,
            `No pude acceder al microfono: ${details}`,
          ),
        );
        resetBrowserTranscript();
      }
    }

    if (SpeechRecognitionCtor) {
      try {
        const recognition = new SpeechRecognitionCtor();
        speechRecognitionRef.current = recognition;
        speechTranscriptRef.current = "";
        speechHadErrorRef.current = false;

        recognition.lang = languageOption.speechRecognitionLang;
        recognition.interimResults = true;
        recognition.continuous = false;
        recognition.maxAlternatives = 1;

        recognition.onresult = (event: any) => {
          let finalText = "";
          let interimText = "";

          for (let index = 0; index < event.results.length; index += 1) {
            const transcript = String(event.results[index]?.[0]?.transcript || "");
            if (!transcript) continue;

            if (event.results[index].isFinal) {
              finalText += `${transcript} `;
            } else {
              interimText += `${transcript} `;
            }
          }

          const resolvedFinal = finalText.trim();
          if (resolvedFinal) {
            speechTranscriptRef.current = resolvedFinal;
          }

          const preview = (resolvedFinal || interimText).trim();
          if (preview) {
            setBackendStatus(
              t(`Ouvindo: "${preview}"`, `Listening: "${preview}"`, `Escuchando: "${preview}"`),
            );
            setTranscriptPreview(preview);
          }
        };

        recognition.onerror = (event: any) => {
          speechHadErrorRef.current = true;
          const errorName = String(event?.error || t("erro desconhecido", "unknown error", "error desconocido"));
          console.warn(`Falha no reconhecimento de voz: ${errorName}`);
          setChatError(
            t(
              "Nao foi possivel usar o reconhecimento de voz agora.",
              "Voice recognition is unavailable right now.",
              "No fue posible usar el reconocimiento de voz ahora.",
            ),
          );
          setBackendStatus(
            t(
              "Reconhecimento de voz indisponivel",
              "Voice recognition unavailable",
              "Reconocimiento de voz no disponible",
            ),
          );
          setTranscriptPreview("");
          setIsRecording(false);
        };

        recognition.onend = async () => {
          const transcript = speechTranscriptRef.current.trim();
          const hadError = speechHadErrorRef.current;
          speechRecognitionRef.current = null;
          setIsRecording(false);
          setTranscriptPreview("");

          if (hadError) return;

          if (!transcript) {
            setChatError(
              t(
                "Nao consegui entender sua fala. Tente novamente.",
                "I could not understand your speech. Please try again.",
                "No pude entender tu voz. Intenta nuevamente.",
              ),
            );
            setBackendStatus(
              t(
                `${auraProviderLabels[selectedProvider]} pronto para conversar`,
                `${auraProviderLabels[selectedProvider]} ready to chat`,
                `${auraProviderLabels[selectedProvider]} listo para conversar`,
              ),
            );
            return;
          }

          setIsVoiceBusy(true);
          setBackendStatus(
            t(
              "Mensagem de voz captada. Enviando...",
              "Voice message captured. Sending...",
              "Mensaje de voz capturado. Enviando...",
            ),
          );
          try {
            await handleSend(transcript);
          } finally {
            setIsVoiceBusy(false);
          }
        };

        recognition.start();
        setIsRecording(true);
        setBackendStatus(t("Ouvindo sua voz...", "Listening to your voice...", "Escuchando tu voz..."));
        return;
      } catch (error) {
        console.warn("Reconhecimento nativo indisponivel:", error);
        setChatError(
          t(
            "Reconhecimento de voz indisponivel neste momento.",
            "Voice recognition is unavailable right now.",
            "Reconocimiento de voz no disponible en este momento.",
          ),
        );
      }
    }

    setBackendStatus(t("Microfone indisponivel", "Microphone unavailable", "Microfono no disponible"));
    if (!hasGetUserMedia) {
      setChatError(
        t(
          "Seu navegador nao suporta captura de audio para transcricao.",
          "Your browser does not support audio capture for transcription.",
          "Tu navegador no soporta captura de audio para transcripcion.",
        ),
      );
      return;
    }

    setChatError(
      t(
        "Seu navegador precisa de uma conexao segura para usar o microfone neste dispositivo.",
        "Your browser needs a secure connection to use the microphone on this device.",
        "Tu navegador necesita una conexion segura para usar el microfono en este dispositivo.",
      ),
    );
  };

  const handleVoiceToggle = () => {
    if (isRecording) {
      stopRecording();
      return;
    }
    void startRecording();
  };

  const handleSuggestionClick = (suggestion: string) => {
    setMessage(suggestion);
  };

  const handleProviderChange = (provider: AuraProvider) => {
    setSelectedProvider(provider);
    writeStoredAuraProvider(provider);
    setChatError("");
    setBackendStatus(
      t(
        `${auraProviderLabels[provider]} selecionado`,
        `${auraProviderLabels[provider]} selected`,
        `${auraProviderLabels[provider]} seleccionado`,
      ),
    );
  };

  const pageClass = isDarkMode
    ? "bg-gray-900"
    : "bg-[radial-gradient(circle_at_12%_16%,rgba(59,130,246,0.16),transparent_35%),radial-gradient(circle_at_86%_8%,rgba(168,85,247,0.12),transparent_30%),linear-gradient(180deg,#f8fbff_0%,#eef4ff_45%,#f8fbff_100%)]";
  const titleClass = isDarkMode ? "text-white" : "text-slate-900";
  const subtitleClass = isDarkMode ? "text-gray-400" : "text-slate-600";
  const chatBoxClass = isDarkMode
    ? "bg-gray-800/50"
    : "bg-white/90 border border-blue-100 shadow-[0_20px_52px_rgba(37,99,235,0.14)]";
  const assistantBubbleClass = isDarkMode
    ? "bg-gray-700 text-gray-100"
    : "bg-blue-50 text-slate-800 border border-blue-100";
  const suggestionsLabelClass = isDarkMode ? "text-gray-400" : "text-slate-600";
  const suggestionButtonClass = isDarkMode
    ? "bg-gray-800 hover:bg-gray-700 text-gray-300"
    : "bg-white border border-blue-100 hover:bg-blue-50 text-slate-700";
  const inputWrapClass = isDarkMode
    ? "bg-gray-800/80"
    : "bg-white/90 border border-blue-100 shadow-[0_16px_40px_rgba(37,99,235,0.12)]";
  const inputClass = isDarkMode
    ? "bg-gray-700 text-white placeholder-gray-400 focus:ring-blue-500"
    : "bg-white text-slate-900 placeholder:text-slate-400 border border-blue-100 focus:ring-blue-500 focus:shadow-[0_0_0_4px_rgba(59,130,246,0.15)]";
  const micButtonClass = isRecording
    ? "bg-rose-600 text-white hover:bg-rose-700"
    : isDarkMode
    ? "bg-gray-700 text-gray-300 hover:bg-gray-600"
    : "bg-blue-50 text-blue-700 border border-blue-100 hover:bg-blue-100";
  const infoClass = isDarkMode ? "text-gray-500" : "text-slate-500";
  const providerSwitchClass = isDarkMode ? "bg-gray-900/70" : "bg-blue-50";
  const hasConnectionIssue = Boolean(chatError) && isAuraConnectionError(chatError);
  const hasQuotaIssue = Boolean(chatError) && !hasConnectionIssue && isAuraQuotaError(chatError);
  const auraStage = resolveAuraStage({
    hasConnectionIssue,
    hasQuotaIssue,
    hasError: Boolean(chatError) && !hasConnectionIssue && !hasQuotaIssue,
    isRecording,
    hasTranscript: Boolean(transcriptPreview),
    isVoiceBusy,
    isProcessing: loading,
    isSpeaking,
  });
  const auraVisual = getAuraVisualState(auraStage);
  const auraOrbStyle = {
    backgroundImage: auraVisual.orbGradient,
    boxShadow: `0 0 34px ${auraVisual.shadow}`,
  };
  const auraCardStyle = {
    borderColor: auraVisual.border,
    boxShadow: `0 22px 56px ${auraVisual.shadow}`,
  };
  const auraGlowStyle = {
    background: auraVisual.glow,
  };
  const auraStatusPillStyle = {
    borderColor: auraVisual.border,
    backgroundColor: auraVisual.ring,
    color: auraVisual.accent,
  };
  const auraInputStyle = isDarkMode
    ? { boxShadow: `0 18px 44px ${auraVisual.shadow}` }
    : { borderColor: auraVisual.border, boxShadow: `0 18px 44px ${auraVisual.shadow}` };

  return (
    <div
      className={`min-h-screen px-3 py-14 sm:px-6 sm:py-20 ${pageClass}`}
      style={{
        paddingLeft: "max(0.75rem, env(safe-area-inset-left))",
        paddingRight: "max(0.75rem, env(safe-area-inset-right))",
        paddingBottom: "max(1rem, env(safe-area-inset-bottom))",
      }}
    >
      <div className="relative mx-auto max-w-4xl">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-[8%] top-8 h-52 blur-3xl" style={auraGlowStyle} />
        <div className="text-center mb-12">
          <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full" style={auraOrbStyle}>
            <Sparkles className="h-10 w-10 text-white" />
          </div>
          <h1 className={`mb-4 text-3xl font-bold sm:text-4xl ${titleClass}`}>
            {t("Experimente a Aura Mind", "Try Aura Mind", "Prueba Aura Mind")}
          </h1>
          <p className={subtitleClass}>
            {t(
              "Converse com a Aura usando o modelo que preferir.",
              "Talk to Aura using the model you prefer.",
              "Habla con Aura usando el modelo que prefieras.",
            )}
          </p>
          <div className="mx-auto mt-4 inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em]" style={auraStatusPillStyle}>
            <span className={`h-2.5 w-2.5 rounded-full ${auraVisual.pulse ? "animate-pulse" : ""}`} style={{ backgroundColor: auraVisual.accent }} />
            {auraVisual.label}
          </div>
          <div className={`mx-auto mt-5 inline-grid grid-cols-2 gap-1 rounded-full p-1 ${providerSwitchClass}`}>
            {auraProviderOptions.map((provider) => (
              <button
                key={provider}
                type="button"
                onClick={() => handleProviderChange(provider)}
                className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                  selectedProvider === provider
                    ? isDarkMode
                      ? "bg-gray-700 text-white"
                      : "bg-white text-slate-900 shadow-sm"
                    : isDarkMode
                    ? "text-gray-400 hover:text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {auraProviderLabels[provider]}
              </button>
            ))}
          </div>
        </div>

        <div
          className={`mb-6 min-h-[320px] max-h-[58vh] overflow-y-auto rounded-3xl p-4 backdrop-blur-sm sm:min-h-[400px] sm:max-h-[500px] sm:p-6 ${chatBoxClass}`}
          style={auraCardStyle}
        >
          <div className="space-y-4">
            {messages.map((item, index) => (
              <div key={index} className={`flex ${item.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[88%] break-words rounded-2xl px-4 py-3 sm:max-w-[72%] ${
                    item.role === "user" ? "bg-gradient-to-r from-purple-600 to-blue-600 text-white" : assistantBubbleClass
                  }`}
                >
                  {item.text}
                </div>
              </div>
            ))}

            {transcriptPreview && (
              <div className="flex justify-end">
                <div
                  className={`max-w-[88%] break-words rounded-2xl px-4 py-3 text-xs sm:max-w-[72%] ${
                    isDarkMode
                      ? "border border-cyan-500/25 bg-cyan-500/10 text-cyan-100"
                      : "border border-cyan-200 bg-cyan-50 text-cyan-800"
                  }`}
                >
                  {t("Transcricao ao vivo", "Live transcript", "Transcripcion en vivo")}: {transcriptPreview}
                </div>
              </div>
            )}

            {loading && (
              <div className={`text-xs italic ${isDarkMode ? "text-gray-400" : "text-slate-500"}`}>
                {t("Aura esta processando...", "Aura is processing...", "Aura esta procesando...")}
              </div>
            )}

            {isVoiceBusy && (
              <div className={`text-xs italic ${isDarkMode ? "text-gray-400" : "text-slate-500"}`}>
                {t(
                  "Aura esta transcrevendo sua voz...",
                  "Aura is transcribing your voice...",
                  "Aura esta transcribiendo tu voz...",
                )}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>

        <div className="mb-6">
          <p className={`mb-3 text-sm ${suggestionsLabelClass}`}>
            {t("Comandos sugeridos:", "Suggested commands:", "Comandos sugeridos:")}
          </p>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((suggestion, index) => (
              <button
                key={index}
                onClick={() => handleSuggestionClick(suggestion)}
                disabled={loading || isVoiceBusy || isRecording}
                className={`rounded-full px-3 py-2 text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-60 sm:px-4 sm:text-sm ${suggestionButtonClass}`}
              >
                {suggestion}
              </button>
            ))}
          </div>
        </div>

        <div className={`flex flex-col gap-3 rounded-2xl p-3 backdrop-blur-sm sm:flex-row sm:items-center sm:p-4 ${inputWrapClass}`} style={auraInputStyle}>
          <input
            type="text"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && handleSend()}
            placeholder={t("Digite sua mensagem...", "Type your message...", "Escribe tu mensaje...")}
            disabled={loading || isVoiceBusy || isRecording}
            className={`w-full flex-1 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 ${inputClass}`}
          />
          <div className="flex w-full flex-wrap items-center justify-start gap-2 sm:w-auto sm:justify-end">
            <button
              type="button"
              onClick={() => handleSend()}
              disabled={loading || isVoiceBusy || isRecording}
              className="rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 p-3 transition-all hover:from-purple-700 hover:to-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              aria-label={t("Enviar mensagem", "Send message", "Enviar mensaje")}
            >
              <Send className="h-5 w-5 text-white" />
            </button>
            <button
              type="button"
              onClick={handleVoiceToggle}
              disabled={loading || isVoiceBusy}
              className={`rounded-xl p-3 transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${micButtonClass}`}
              aria-label={
                isRecording
                  ? t("Parar gravacao de voz", "Stop voice recording", "Detener grabacion de voz")
                  : t("Gravar mensagem de voz", "Record voice message", "Grabar mensaje de voz")
              }
              aria-pressed={isRecording}
              title={isRecording ? t("Parar agora", "Stop now", "Detener ahora") : t("Gravar voz", "Record voice", "Grabar voz")}
            >
              <Mic className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setVoiceEnabled((previous) => !previous)}
              className={`rounded-xl p-3 transition-colors ${
                isDarkMode
                  ? "bg-gray-700 text-gray-300 hover:bg-gray-600"
                  : "bg-blue-50 text-blue-700 border border-blue-100 hover:bg-blue-100"
              }`}
              aria-label={
                voiceEnabled
                  ? t("Desativar resposta em voz", "Disable voice response", "Desactivar respuesta de voz")
                  : t("Ativar resposta em voz", "Enable voice response", "Activar respuesta de voz")
              }
              aria-pressed={voiceEnabled}
              title={
                voiceEnabled
                  ? t("Desativar resposta em voz", "Disable voice response", "Desactivar respuesta de voz")
                  : t("Ativar resposta em voz", "Enable voice response", "Activar respuesta de voz")
              }
            >
              {voiceEnabled ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {chatError && (
          <p className={`mt-3 text-xs ${isDarkMode ? "text-rose-400" : "text-rose-600"}`}>
            {chatError}
          </p>
        )}

        <p className={`mt-4 text-center text-xs ${infoClass}`}>
          {transcriptPreview
            ? t(
              `Transcricao parcial: "${transcriptPreview}"`,
              `Partial transcript: "${transcriptPreview}"`,
              `Transcripcion parcial: "${transcriptPreview}"`,
            )
            : isRecording
            ? t(
              "Microfone ativo: a captura encerra automaticamente apos 1,5s de silencio.",
              "Microphone active: capture ends automatically after 1.5s of silence.",
              "Microfono activo: la captura termina automaticamente tras 1.5s de silencio.",
            )
            : isSpeaking
            ? t("Aura esta falando agora.", "Aura is speaking now.", "Aura esta hablando ahora.")
            : voiceEnabled
            ? t(
              `${backendStatus} | resposta em voz ativada`,
              `${backendStatus} | voice response enabled`,
              `${backendStatus} | respuesta de voz activada`,
            )
            : t(
              `${backendStatus} | resposta em voz desativada`,
              `${backendStatus} | voice response disabled`,
              `${backendStatus} | respuesta de voz desactivada`,
            )}
        </p>
      </div>
    </div>
  );
}
