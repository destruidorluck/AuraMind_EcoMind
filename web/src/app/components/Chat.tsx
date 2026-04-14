import { useEffect, useRef, useState } from "react";
import { Send, Mic, Sparkles, Volume2, VolumeX } from "lucide-react";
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

type ChatMessage = {
  role: "user" | "assistant";
  text: string;
};

export function Chat() {
  const { isDarkMode } = useDarkMode();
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
  const [backendStatus, setBackendStatus] = useState("Conectando a Aura...");
  const [transcriptPreview, setTranscriptPreview] = useState("");
  const [selectedProvider, setSelectedProvider] = useState<AuraProvider>(() => readStoredAuraProvider());
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      text: "Ola! Sou a Aura Mind. Experimente comecar com um comando sugerido.",
    },
  ]);

  const suggestions = [
    "Agende as luzes da sala para reuniao",
    "Crie um lembrete para amanha cedo",
    "Sugira musica relaxante",
    "Me lembre de beber agua em 1 hora",
    "Como esta o clima hoje?",
    "Crie uma nova atividade",
  ];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, isVoiceBusy, transcriptPreview]);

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
      });

      setBackendStatus(`${getAuraProviderLabel(result.providerUsed)} pronto para conversar`);
      setMessages((previous) => [...previous, { role: "assistant", text: result.text }]);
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
            text: "Nao consegui responder agora. Tente novamente em instantes.",
          },
        ]);
      } else if (isAuraQuotaError(details)) {
        setBackendStatus("Muitas solicitacoes no momento");
        setChatError("Muitas solicitacoes no momento. Tente novamente em instantes.");
        setMessages((previous) => [
          ...previous,
          {
            role: "assistant",
            text: "Estou com alta demanda no momento. Tente novamente em instantes.",
          },
        ]);
      } else {
        setBackendStatus("Resposta temporariamente indisponivel");
        setChatError("Tive uma instabilidade temporaria ao responder.");
        setMessages((previous) => [
          ...previous,
          {
            role: "assistant",
            text: "Tive uma instabilidade temporaria ao responder. Tente novamente em alguns instantes.",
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
    if (loading || isVoiceBusy || isRecording) return;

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

  const handleSuggestionClick = (suggestion: string) => {
    setMessage(suggestion);
  };

  const handleProviderChange = (provider: AuraProvider) => {
    setSelectedProvider(provider);
    writeStoredAuraProvider(provider);
    setChatError("");
    setBackendStatus(`${auraProviderLabels[provider]} selecionado`);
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
          <h1 className={`mb-4 text-3xl font-bold sm:text-4xl ${titleClass}`}>Experimente a Aura Mind</h1>
          <p className={subtitleClass}>Converse com a Aura usando o modelo que preferir.</p>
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
                  Transcricao ao vivo: {transcriptPreview}
                </div>
              </div>
            )}

            {loading && (
              <div className={`text-xs italic ${isDarkMode ? "text-gray-400" : "text-slate-500"}`}>
                Aura esta processando...
              </div>
            )}

            {isVoiceBusy && (
              <div className={`text-xs italic ${isDarkMode ? "text-gray-400" : "text-slate-500"}`}>
                Aura esta transcrevendo sua voz...
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>

        <div className="mb-6">
          <p className={`mb-3 text-sm ${suggestionsLabelClass}`}>Comandos sugeridos:</p>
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
            placeholder="Digite sua mensagem..."
            disabled={loading || isVoiceBusy || isRecording}
            className={`w-full flex-1 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 ${inputClass}`}
          />
          <div className="flex w-full flex-wrap items-center justify-start gap-2 sm:w-auto sm:justify-end">
            <button
              type="button"
              onClick={() => handleSend()}
              disabled={loading || isVoiceBusy || isRecording}
              className="rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 p-3 transition-all hover:from-purple-700 hover:to-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Send className="h-5 w-5 text-white" />
            </button>
            <button
              type="button"
              onClick={handleVoiceToggle}
              disabled={loading || isVoiceBusy}
              className={`rounded-xl p-3 transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${micButtonClass}`}
              title={isRecording ? "Parar agora" : "Gravar voz"}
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
              title={voiceEnabled ? "Desativar resposta em voz" : "Ativar resposta em voz"}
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
            ? `Transcricao parcial: "${transcriptPreview}"`
            : isRecording
            ? "Microfone ativo: a captura encerra automaticamente apos 1,5s de silencio."
            : isSpeaking
            ? "Aura esta falando agora."
            : voiceEnabled
            ? `${backendStatus} | resposta em voz ativada`
            : `${backendStatus} | resposta em voz desativada`}
        </p>
      </div>
    </div>
  );
}
