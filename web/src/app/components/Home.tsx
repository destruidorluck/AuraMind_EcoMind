import { useEffect, useRef, useState } from "react";
import { motion, useScroll, useSpring, useTransform } from "motion/react";
import { Sparkles, MousePointer2, Send, Mic, Volume2, VolumeX } from "lucide-react";
import { Link } from "react-router";
import logoLight from "../../imports/logo-light.png";
import logoDark from "../../imports/logo-dark.png";
import aparelhoMetalico from "../../imports/aparelho-metalico.png";
import aparelhoRoxo from "../../imports/aparelho-roxo.png";
import { useDarkMode } from "../context/DarkModeContext";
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
import { getAuraVisualState, resolveAuraStage } from "../services/auraVisualState";

type Message = {
  role: "user" | "assistant";
  content: string;
};

export function Home() {
  const { isDarkMode } = useDarkMode();
  const containerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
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

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end end"],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 100,
    damping: 30,
    restDelta: 0.001,
  });

  const scale = useTransform(smoothProgress, [0, 0.5], [1, 0.9]);
  const opacity = useTransform(smoothProgress, [0, 0.4], [1, 0.8]);
  const getSpeechRecognitionCtor = () =>
    (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition || null;

  const [rotation, setRotation] = useState<number>(0);
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", content: "Ola! Eu sou a Aura Mind. Como posso iluminar seu dia?" },
  ]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isVoiceBusy, setIsVoiceBusy] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [backendStatus, setBackendStatus] = useState("Conectando a Aura...");
  const [chatError, setChatError] = useState("");
  const [transcriptPreview, setTranscriptPreview] = useState("");
  const [selectedProvider, setSelectedProvider] = useState<AuraProvider>(() => readStoredAuraProvider());

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  useEffect(() => {
    let cancelled = false;

    const probeBackend = async () => {
      const health = await checkAuraHealth();
      if (cancelled) return;

      if (health.success) {
        setBackendStatus(`${getAuraProviderLabel(health.providerUsed)} pronto para conversar`);
        setChatError((current) => (isAuraConnectionError(current) ? "" : current));
        return;
      }

      setBackendStatus("Conectando a Aura...");
    };

    void probeBackend();
    const intervalId = window.setInterval(() => {
      void probeBackend();
    }, 12000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, []);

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
      } catch { }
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
      recognition.lang = "pt-BR";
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
          setBackendStatus(`Ouvindo: \"${preview}\"`);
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
    utterance.lang = "pt-BR";
    utterance.rate = 0.96;
    utterance.pitch = 1;
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  const speakAssistantResponse = async (text: string) => {
    if (!voiceEnabled) return;

    setBackendStatus("Preparando resposta em voz...");

    try {
      const tts = await synthesizeAuraSpeech(text);
      stopPlayback();

      const audioUrl = URL.createObjectURL(tts.blob);
      playbackUrlRef.current = audioUrl;
      const audio = new Audio(audioUrl);
      playbackAudioRef.current = audio;

      audio.onplay = () => setIsSpeaking(true);
      audio.onended = () => {
        setIsSpeaking(false);
        setBackendStatus("Resposta em voz reproduzida");
        stopPlayback();
      };
      audio.onerror = () => {
        setIsSpeaking(false);
        setBackendStatus("Resposta em voz ativada");
        stopPlayback();
        speakWithBrowserTts(text);
      };

      await audio.play();
    } catch {
      setBackendStatus("Resposta em voz ativada");
      speakWithBrowserTts(text);
    }
  };

  const handleRotate = (event: React.MouseEvent) => {
    if (event.buttons === 1) {
      setRotation((previous) => previous + event.movementX * 0.8);
    }
  };

  const handleSend = async (text?: string) => {
    const msg = (text || input).trim();
    if (!msg || isTyping) return;

    const userMessage: Message = { role: "user", content: msg };
    const historyForRequest: AuraMessage[] = messages.slice(-10).map((item) => ({
      role: item.role,
      text: item.content,
    }));

    setMessages((previous) => [...previous, userMessage]);
    setInput("");
    setTranscriptPreview("");
    setIsTyping(true);
    setChatError("");

    try {
      const result = await sendAuraChat({
        message: msg,
        provider: selectedProvider,
        history: historyForRequest,
      });

      setBackendStatus(`${getAuraProviderLabel(result.providerUsed)} pronto para conversar`);
      setMessages((previous) => [...previous, { role: "assistant", content: result.text }]);
      void speakAssistantResponse(result.text);
    } catch (error) {
      const details = error instanceof Error ? error.message : "Falha ao responder.";
      if (isAuraConnectionError(details)) {
        setBackendStatus("Conexao temporariamente indisponivel");
        setChatError("Nao consegui responder agora. Tente novamente em instantes.");
        setMessages((previous) => [
          ...previous,
          {
            role: "assistant",
            content: "Nao consegui responder agora. Tente novamente em instantes.",
          },
        ]);
      } else if (isAuraQuotaError(details)) {
        setBackendStatus("Muitas solicitacoes no momento");
        setChatError("Muitas solicitacoes no momento. Tente novamente em instantes.");
        setMessages((previous) => [
          ...previous,
          {
            role: "assistant",
            content: "Estou com alta demanda no momento. Tente novamente em instantes.",
          },
        ]);
      } else {
        setBackendStatus("Resposta temporariamente indisponivel");
        setChatError("Tive uma instabilidade temporaria ao responder.");
        setMessages((previous) => [
          ...previous,
          {
            role: "assistant",
            content: "Tive uma instabilidade temporaria ao responder. Tente novamente em alguns instantes.",
          },
        ]);
      }
    } finally {
      setIsTyping(false);
    }
  };

  const stopRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state === "recording") {
      setBackendStatus("Finalizando captura de voz...");
      setTranscriptPreview("Finalizando captura...");
      recorder.stop();
      return;
    }

    if (speechRecognitionRef.current) {
      setBackendStatus("Finalizando ditado...");
      try {
        speechRecognitionRef.current.stop();
      } catch {
        stopBrowserRecognition();
      }
      setIsRecording(false);
    }
  };

  const startRecording = async () => {
    if (isRecording || isVoiceBusy || isTyping) return;

    setChatError("");
    setTranscriptPreview("");
    setBackendStatus("Solicitando acesso ao microfone...");
    stopPlayback();
    stopBrowserRecognition(false);
    resetBrowserTranscript();

    const SpeechRecognitionCtor = getSpeechRecognitionCtor();
    const shouldPreferLocalDictation = preferLocalDictationRef.current && Boolean(SpeechRecognitionCtor);
    if (shouldPreferLocalDictation) {
      setBackendStatus("Usando ditado do navegador.");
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
            setBackendStatus("Silencio detectado. Finalizando captura...");
            setTranscriptPreview("Silencio detectado. Processando...");
            try {
              activeRecorder.stop();
            } catch { }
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
          setChatError("Falha durante a gravacao de audio.");
          resetBrowserTranscript();
        };

        recorder.start(250);
        recordingStartedAtRef.current = Date.now();
        setIsRecording(true);
        setBackendStatus("Microfone ativo. Fale normalmente e a captura encerra apos 1,5s de silencio.");
        return;
      } catch (error) {
        stopBrowserRecognition(false);
        cleanupMediaStream();
        setIsRecording(false);
        const details = error instanceof Error ? error.message : "Nao consegui acessar o microfone.";
        setChatError(`Nao consegui acessar o microfone: ${details}`);
        resetBrowserTranscript();
      }
    }

    if (SpeechRecognitionCtor) {
      try {
        const recognition = new SpeechRecognitionCtor();
        speechRecognitionRef.current = recognition;
        speechTranscriptRef.current = "";
        speechHadErrorRef.current = false;

        recognition.lang = "pt-BR";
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
            setBackendStatus(`Ouvindo: "${preview}"`);
            setTranscriptPreview(preview);
          }
        };

        recognition.onerror = (event: any) => {
          speechHadErrorRef.current = true;
          const errorName = String(event?.error || "erro desconhecido");
          console.warn(`Falha no reconhecimento de voz: ${errorName}`);
          setChatError("Nao foi possivel usar o reconhecimento de voz agora.");
          setBackendStatus("Reconhecimento de voz indisponivel");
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
            setChatError("Nao consegui entender sua fala. Tente novamente.");
            setBackendStatus(`${auraProviderLabels[selectedProvider]} pronto para conversar`);
            return;
          }

          setIsVoiceBusy(true);
          setBackendStatus("Mensagem de voz captada. Enviando...");
          try {
            await handleSend(transcript);
          } finally {
            setIsVoiceBusy(false);
          }
        };

        recognition.start();
        setIsRecording(true);
        setBackendStatus("Ouvindo sua voz...");
        return;
      } catch (error) {
        console.warn("Reconhecimento nativo indisponivel:", error);
        setChatError("Reconhecimento de voz indisponivel neste momento.");
      }
    }

    setBackendStatus("Microfone indisponivel");
    if (!hasGetUserMedia) {
      setChatError("Seu navegador nao suporta captura de audio para transcricao.");
      return;
    }

    setChatError("Seu navegador precisa de uma conexao segura para usar o microfone neste dispositivo.");
  };

  const handleVoiceToggle = () => {
    if (isRecording) {
      stopRecording();
      return;
    }
    void startRecording();
  };

  const handleProviderChange = (provider: AuraProvider) => {
    setSelectedProvider(provider);
    writeStoredAuraProvider(provider);
    setChatError("");
    setBackendStatus(`${auraProviderLabels[provider]} selecionado`);
  };

  const hasConnectionIssue = Boolean(chatError) && isAuraConnectionError(chatError);
  const hasQuotaIssue = Boolean(chatError) && !hasConnectionIssue && isAuraQuotaError(chatError);
  const systemStatusLabel = hasConnectionIssue
    ? "Conexao indisponivel"
    : hasQuotaIssue
      ? "Sistema com alta demanda"
      : "Sistema Ativo";
  const systemStatusTextClass = hasConnectionIssue
    ? "text-rose-400"
    : hasQuotaIssue
      ? "text-amber-400"
      : "text-green-500";
  const systemStatusDotClass = hasConnectionIssue
    ? "bg-rose-400"
    : hasQuotaIssue
      ? "bg-amber-400"
      : "animate-pulse bg-green-500";
  const providerSwitchClass = isDarkMode ? "bg-black/30 border border-white/10" : "bg-blue-50 border border-blue-100";
  const primaryMotionClass = "transition-[background-color,border-color,color,box-shadow,transform] duration-200";
  const iconButtonBaseClass = `rounded-xl p-3 shadow-lg ${primaryMotionClass} active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/30 disabled:cursor-not-allowed disabled:opacity-60`;
  const chatInputId = "aura-chat-input";
  const chatStatusId = "aura-chat-status";
  const chatLogId = "aura-chat-log";
  const auraStage = resolveAuraStage({
    hasConnectionIssue,
    hasQuotaIssue,
    hasError: Boolean(chatError) && !hasConnectionIssue && !hasQuotaIssue,
    isRecording,
    hasTranscript: Boolean(transcriptPreview),
    isVoiceBusy,
    isProcessing: isTyping,
    isSpeaking,
  });
  const auraVisual = getAuraVisualState(auraStage);
  const auraOrbStyle = {
    backgroundImage: auraVisual.orbGradient,
    boxShadow: `0 0 30px ${auraVisual.shadow}`,
  };
  const auraHeroGlowStyle = {
    background: auraVisual.glow,
  };
  const auraDemoCardStyle = {
    borderColor: auraVisual.border,
    boxShadow: isDarkMode
      ? `0 0 0 1px ${auraVisual.border}, 0 24px 64px ${auraVisual.shadow}`
      : `0 24px 64px ${auraVisual.shadow}`,
  };
  const auraStatusPillStyle = {
    borderColor: auraVisual.border,
    backgroundColor: auraVisual.ring,
    color: auraVisual.accent,
  };
  const chatSummaryLabel = transcriptPreview
    ? "Status: Ouvindo…"
    : isRecording
      ? "Microfone ativo: pare de falar para enviar."
      : isSpeaking
        ? "Aura está respondendo em voz…"
        : `Modo: ${voiceEnabled ? "Voz ativa" : "Apenas texto"}`;

  return (
    <div
      className={`overflow-x-hidden font-sans transition-colors duration-300 ${isDarkMode ? "bg-black" : "bg-[linear-gradient(180deg,#f8fbff_0%,#eef4ff_45%,#f8fbff_100%)]"
        }`}
      style={{
        paddingLeft: "env(safe-area-inset-left)",
        paddingRight: "env(safe-area-inset-right)",
        paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))",
      }}
    >
      <section
        ref={containerRef}
        className={`relative flex min-h-[calc(100svh-4rem)] items-center justify-center overflow-hidden py-12 transition-colors duration-300 sm:py-16 md:py-20 min-[960px]:py-16 xl:py-0 ${isDarkMode ? "bg-black" : "bg-transparent"
          }`}
      >
        <div className="pointer-events-none absolute -left-24 top-20 h-64 w-64 rounded-full bg-cyan-500/20 blur-3xl" />
        <div className="pointer-events-none absolute right-0 top-0 h-80 w-80 rounded-full bg-purple-600/20 blur-3xl" />
        <div
          className={`pointer-events-none absolute inset-0 ${isDarkMode
            ? "bg-[radial-gradient(circle_at_20%_20%,rgba(10,142,255,0.08),transparent_35%),radial-gradient(circle_at_70%_10%,rgba(137,39,255,0.1),transparent_30%)]"
            : "bg-[radial-gradient(circle_at_20%_20%,rgba(10,142,255,0.08),transparent_35%),radial-gradient(circle_at_70%_10%,rgba(137,39,255,0.08),transparent_30%)]"
            }`}
        />

        <div className="mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:px-8 min-[1180px]:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] min-[1180px]:gap-10 xl:gap-12">
          <div className="z-20 mx-auto flex min-w-0 w-full max-w-[34rem] flex-col items-start space-y-5 text-left sm:space-y-6 md:max-w-[40rem] min-[1180px]:mx-0 min-[1180px]:max-w-[32rem] xl:max-w-[38rem]">
            <div
              className={`rounded-[2rem] border px-4 py-4 backdrop-blur-sm sm:rounded-3xl sm:px-5 sm:py-5 ${isDarkMode
                ? "border-white/10 bg-white/5 shadow-[0_0_40px_rgba(10,142,255,0.15)]"
                : "border-blue-100 bg-white/90 shadow-[0_20px_60px_rgba(37,99,235,0.12)]"
                }`}
            >
              <img
                src={isDarkMode ? logoDark : logoLight}
                className="w-16 min-[380px]:w-20 sm:w-24"
                alt="Logo Auramind"
              />
            </div>

            <h1
              className={`text-[clamp(2.85rem,11vw,5rem)] font-bold leading-[0.92] tracking-tight ${isDarkMode ? "text-white" : "text-zinc-900"
                }`}
            >
              Eco Mind
            </h1>

            <p className="max-w-[10ch] bg-gradient-to-r from-blue-400 via-cyan-300 to-purple-500 bg-clip-text text-[clamp(1.9rem,7vw,3.15rem)] font-semibold leading-[1.02] tracking-tight text-transparent min-[380px]:max-w-[11ch] sm:max-w-[12ch]">
              A Luz do Seu Pensamento.
            </p>

            <p
              className={`max-w-[32ch] text-base leading-relaxed sm:max-w-[38ch] sm:text-lg lg:text-xl ${isDarkMode ? "text-zinc-300" : "text-zinc-600"
                }`}
            >
              Transforme a sua rotina com inteligencia artificial de ponta e automacao residencial avancada em um design impecavel.
            </p>

            <div className="flex w-full flex-col gap-3 pt-2 min-[480px]:w-auto min-[480px]:flex-row min-[480px]:flex-wrap sm:pt-4 sm:gap-4">
              <Link
                to="/planos"
                className={`inline-flex w-full items-center justify-center rounded-full px-8 py-4 font-bold shadow-lg min-[480px]:min-w-[10.5rem] min-[480px]:w-auto ${primaryMotionClass} ${isDarkMode
                  ? "bg-white text-black shadow-white/10 hover:bg-zinc-200"
                  : "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-blue-300/50 hover:from-blue-700 hover:to-indigo-700"
                  }`}
              >
                Comprar
              </Link>
              <Link
                to="/recursos"
                className={`inline-flex w-full items-center justify-center rounded-full border px-8 py-4 font-bold min-[480px]:min-w-[10.5rem] min-[480px]:w-auto ${primaryMotionClass} ${isDarkMode
                  ? "border-white/10 bg-zinc-900/80 text-white hover:bg-zinc-800"
                  : "border-blue-100 bg-white/90 text-slate-900 hover:bg-blue-50"
                  }`}
              >
                Saber mais
              </Link>
            </div>
          </div>

          <motion.div
            style={{ scale, opacity }}
            className="relative z-10 mt-2 flex min-w-0 w-full items-center justify-center min-[1180px]:mt-0 min-[1180px]:justify-self-end"
          >
            <div className="absolute h-[85%] w-[85%] rounded-full blur-[110px]" style={auraHeroGlowStyle} />
            <img
              src={aparelhoMetalico}
              alt="Aparelho Eco Mind"
              className="relative z-10 h-auto w-full max-w-[270px] object-contain drop-shadow-[0_30px_70px_rgba(10,142,255,0.25)] min-[380px]:max-w-[320px] sm:max-w-[360px] md:max-w-[420px] min-[960px]:max-w-[480px] xl:max-w-[560px]"
            />
          </motion.div>
        </div>
      </section>

      <section
        className={`border-t py-20 transition-colors duration-300 sm:py-24 xl:py-32 ${isDarkMode
          ? "border-white/5 bg-zinc-950 text-white"
          : "border-blue-100 bg-[linear-gradient(180deg,#ffffff_0%,#f4f8ff_100%)] text-zinc-900"
          }`}
      >
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 md:grid-cols-2 lg:gap-16 xl:gap-20">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-purple-500">Design Premium</span>
            <h2 className="mb-5 mt-4 text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">Toque e sinta o futuro.</h2>
            <p className={`max-w-md text-base leading-relaxed sm:text-lg ${isDarkMode ? "text-zinc-400" : "text-zinc-600"}`}>
              Interaja com o Eco Mind. Clique e arraste para explorar o acabamento em tecido e a base de aluminio cirurgico.
            </p>
          </div>

          <div
            className={`group relative flex aspect-square cursor-grab items-center justify-center rounded-[2rem] border p-6 transition-colors duration-300 active:cursor-grabbing sm:rounded-[2.5rem] sm:p-10 lg:rounded-[3rem] lg:p-12 ${isDarkMode
              ? "border-white/5 bg-zinc-900/30"
              : "border-blue-100 bg-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.7),0_15px_40px_rgba(37,99,235,0.12)]"
              }`}
            onMouseMove={handleRotate}
          >
            <motion.div style={{ rotateY: rotation }} className="flex h-full w-full items-center justify-center">
              <img
                src={aparelhoRoxo}
                alt="Vista 360 do dispositivo Eco Mind"
                className="pointer-events-none max-h-[90%] object-contain drop-shadow-[0_20px_50px_rgba(168,85,247,0.15)]"
              />
            </motion.div>
            <div
              className={`absolute bottom-8 flex items-center gap-2 text-xs opacity-0 transition-opacity group-hover:opacity-100 ${isDarkMode ? "text-zinc-500" : "text-zinc-400"
                }`}
            >
              <MousePointer2 size={14} aria-hidden="true" /> Arraste para girar
            </div>
          </div>
        </div>
      </section>

      <section
        className={`px-4 py-20 transition-colors duration-300 sm:px-6 sm:py-24 ${isDarkMode ? "bg-black" : "bg-[linear-gradient(180deg,#f4f8ff_0%,#ffffff_100%)]"
          }`}
      >
        <div className="mx-auto max-w-4xl">
          <div
            className={`rounded-[2.2rem] border p-5 shadow-2xl backdrop-blur-md transition-colors duration-300 sm:rounded-[3rem] sm:p-8 lg:p-10 ${isDarkMode
              ? "border-white/5 bg-zinc-900/50"
              : "border-blue-100 bg-white/95 shadow-[0_24px_64px_rgba(37,99,235,0.14)]"
              }`}
            style={auraDemoCardStyle}
          >
            {/* Header com Info do Sistema e Seletor */}
            <div className="mb-8 flex flex-wrap items-center gap-4 sm:mb-10">
              <div className="flex h-14 w-14 items-center justify-center rounded-full" style={auraOrbStyle}>
                <Sparkles className="text-white" size={24} aria-hidden="true" />
              </div>
              <div>
                <h3 className={`text-lg font-bold ${isDarkMode ? "text-white" : "text-zinc-900"}`}>
                  Aura Intelligence
                </h3>
                <span className={`flex items-center gap-1.5 text-xs ${systemStatusTextClass}`}>
                  <span className={`h-2 w-2 rounded-full ${systemStatusDotClass}`} aria-hidden="true" />
                  {systemStatusLabel}
                </span>
                <p id={chatStatusId} className="mt-1 text-xs text-zinc-500" role="status" aria-live="polite">
                  {backendStatus}
                </p>
                <div className="mt-3 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em]" style={auraStatusPillStyle}>
                  <span className={`h-2 w-2 rounded-full ${auraVisual.pulse ? "animate-pulse" : ""}`} style={{ backgroundColor: auraVisual.accent }} />
                  {auraVisual.label}
                </div>

                {/* Seletor com Animação de Deslize */}
                <div className={`relative mt-3 inline-grid grid-cols-2 gap-1 rounded-full p-1 ${providerSwitchClass}`} role="tablist" aria-label="Provedor de IA">
                  {auraProviderOptions.map((provider) => {
                    const isSelected = selectedProvider === provider;
                    return (
                      <button
                        key={provider}
                        type="button"
                        onClick={() => handleProviderChange(provider)}
                        aria-pressed={isSelected}
                        className={`relative px-3 py-1.5 text-xs font-medium transition-colors duration-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/20 ${isSelected
                          ? isDarkMode ? "text-white" : "text-slate-900"
                          : isDarkMode ? "text-zinc-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
                          }`}
                      >
                        {isSelected && (
                          <motion.div
                            layoutId="activeProvider"
                            className={`absolute inset-0 rounded-full shadow-sm ${isDarkMode ? "bg-zinc-700" : "bg-white"
                              }`}
                            transition={{ type: "spring", stiffness: 380, damping: 30 }}
                          />
                        )}
                        <span className="relative z-10">{auraProviderLabels[provider]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Área de Mensagens */}
            <div
              id={chatLogId}
              className="mb-8 h-[18rem] space-y-4 overflow-y-auto pr-1 sm:h-80 sm:pr-2"
              role="log"
              aria-live="polite"
              aria-relevant="additions text"
              aria-busy={isTyping || isVoiceBusy}
            >
              {messages.map((message, index) => (
                <div key={index} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[90%] break-words rounded-2xl p-4 px-5 text-sm leading-relaxed shadow-sm sm:max-w-[85%] sm:px-6 ${message.role === "user"
                      ? "bg-blue-600 text-white"
                      : isDarkMode
                        ? "border border-white/5 bg-white/5 text-zinc-300"
                        : "border border-zinc-200 bg-zinc-100 text-zinc-800"
                      }`}
                  >
                    {message.content}
                  </div>
                </div>
              ))}

              {/* Transcrição ao vivo */}
              {transcriptPreview && (
                <div className="flex justify-end">
                  <motion.div
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    aria-live="polite"
                    className={`max-w-[90%] break-words rounded-2xl px-4 py-3 text-xs leading-relaxed sm:max-w-[85%] ${isDarkMode
                      ? "border border-cyan-500/25 bg-cyan-500/10 text-cyan-100"
                      : "border border-cyan-200 bg-cyan-50 text-cyan-800"
                      }`}
                  >
                    Transcrição ao vivo: {transcriptPreview}
                  </motion.div>
                </div>
              )}

              {/* Status de processamento */}
              {(isTyping || isVoiceBusy) && (
                <div className={`ml-2 flex items-center gap-2 text-xs italic ${isDarkMode ? "text-zinc-500" : "text-zinc-400"}`} role="status" aria-live="polite">
                  <div className="flex gap-1">
                    <span className="h-1 w-1 animate-bounce rounded-full bg-current" style={{ animationDelay: '0ms' }} />
                    <span className="h-1 w-1 animate-bounce rounded-full bg-current" style={{ animationDelay: '150ms' }} />
                    <span className="h-1 w-1 animate-bounce rounded-full bg-current" style={{ animationDelay: '300ms' }} />
                  </div>
                  {isTyping ? "Aura está processando..." : "Aura está transcrevendo sua voz..."}
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input e Controles */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <label htmlFor={chatInputId} className="sr-only">
                Digite sua mensagem para a Aura
              </label>
              <input
                id={chatInputId}
                name="message"
                type="text"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => event.key === "Enter" && handleSend()}
                placeholder="Como posso te ajudar hoje…"
                autoComplete="off"
                disabled={isTyping || isVoiceBusy || isRecording}
                aria-describedby={chatStatusId}
                className={`w-full flex-1 rounded-2xl px-5 py-4 ${primaryMotionClass} focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/20 sm:px-6 sm:py-5 ${isDarkMode
                  ? "border border-white/10 bg-white/5 text-white placeholder:text-zinc-600 focus:border-purple-500"
                  : "border border-blue-100 bg-white text-zinc-900 placeholder:text-zinc-400 focus:border-blue-400 focus:shadow-[0_0_0_4px_rgba(59,130,246,0.15)]"
                  }`}
              />
              <div className="flex w-full flex-wrap items-center justify-start gap-2 sm:w-auto sm:justify-end">
                <button
                  type="button"
                  onClick={() => handleSend()}
                  disabled={isTyping || isVoiceBusy || isRecording}
                  aria-label="Enviar mensagem"
                  className={`${iconButtonBaseClass} bg-purple-600 text-white hover:bg-purple-700`}
                >
                  <Send size={20} aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={handleVoiceToggle}
                  disabled={isTyping || isVoiceBusy}
                  aria-label={isRecording ? "Parar gravação de voz" : "Gravar mensagem de voz"}
                  aria-pressed={isRecording}
                  className={`${iconButtonBaseClass} ${isRecording
                    ? "bg-rose-600 text-white animate-pulse"
                    : isDarkMode
                      ? "bg-zinc-700 text-zinc-100 hover:bg-zinc-600"
                      : "bg-blue-50 border border-blue-100 text-blue-700 hover:bg-blue-100"
                    }`}
                  title={isRecording ? "Parar agora" : "Gravar voz"}
                >
                  <Mic size={20} aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => setVoiceEnabled((prev) => !prev)}
                  aria-label={voiceEnabled ? "Desativar resposta em voz" : "Ativar resposta em voz"}
                  aria-pressed={voiceEnabled}
                  className={`${iconButtonBaseClass} ${isDarkMode
                    ? "bg-zinc-700 text-zinc-100 hover:bg-zinc-600"
                    : "bg-blue-50 border border-blue-100 text-blue-700 hover:bg-blue-100"
                    }`}
                  title={voiceEnabled ? "Desativar resposta em voz" : "Ativar resposta em voz"}
                >
                  {voiceEnabled ? <Volume2 size={20} aria-hidden="true" /> : <VolumeX size={20} aria-hidden="true" />}
                </button>
              </div>
            </div>

            {/* Legend e Erros */}
            <p className="mt-3 text-[10px] uppercase tracking-wider font-semibold opacity-50 sm:text-xs" aria-live="polite">
              {chatSummaryLabel}
            </p>

            {chatError && (
              <p className={`mt-3 text-xs font-medium ${isDarkMode ? "text-rose-400" : "text-rose-600"}`} role="alert">
                {chatError}
              </p>
            )}
          </div>
        </div>
      </section>
    </div >
  );
}
