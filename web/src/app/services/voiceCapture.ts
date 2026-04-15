import {
  auraProviderLabels,
  isAuraConnectionError,
  isAuraQuotaError,
  transcribeAuraAudio,
  type AuraProvider,
} from "./auramindApi";

export const MIN_USABLE_TRANSCRIPT_LENGTH = 2;
export const MIN_RECORDING_TIME_MS = 550;
export const DEFAULT_VAD_SILENCE_THRESHOLD = 0.018;
export const DEFAULT_VAD_SILENCE_DURATION_MS = 1500;

const WAV_MIME_TYPE = "audio/wav";

type MutableBooleanRef = {
  current: boolean;
};

type VoiceActivityMonitorOptions = {
  onAutoStop?: () => void;
  onLevelChange?: (level: number) => void;
  onSpeechStart?: () => void;
  silenceDurationMs?: number;
  silenceThreshold?: number;
};

type ProcessCapturedVoiceInputOptions = {
  browserTranscript: string;
  chunks: Blob[];
  locale?: string;
  clearBrowserTranscript: () => void;
  onSendTranscript: (transcript: string) => Promise<void>;
  preferLocalDictationRef: MutableBooleanRef;
  recorderMimeType: string;
  recordingDurationMs: number;
  selectedProvider: AuraProvider;
  setBackendStatus: (status: string) => void;
  setChatError: (error: string) => void;
  setIsVoiceBusy: (busy: boolean) => void;
  setTranscriptPreview: (preview: string) => void;
};

export const cleanVoiceText = (value: string) => String(value || "").replace(/\s+/g, " ").trim();

const translateByLocale = (locale: string | undefined, pt: string, en: string, es: string) => {
  if (String(locale || "").toLowerCase().startsWith("en")) return en;
  if (String(locale || "").toLowerCase().startsWith("es")) return es;
  return pt;
};

const getAudioContextCtor = () =>
  window.AudioContext || (window as any).webkitAudioContext || null;

const writeWavString = (view: DataView, offset: number, text: string) => {
  for (let index = 0; index < text.length; index += 1) {
    view.setUint8(offset + index, text.charCodeAt(index));
  }
};

const encodeWavBlob = (samples: Float32Array, sampleRate: number) => {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  writeWavString(view, 0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeWavString(view, 8, "WAVE");
  writeWavString(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeWavString(view, 36, "data");
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let index = 0; index < samples.length; index += 1) {
    const sample = Math.max(-1, Math.min(1, samples[index]));
    view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: WAV_MIME_TYPE });
};

const downmixToMono = (audioBuffer: AudioBuffer) => {
  const { numberOfChannels, length } = audioBuffer;
  if (numberOfChannels <= 1) {
    return audioBuffer.getChannelData(0);
  }

  const mono = new Float32Array(length);
  for (let channelIndex = 0; channelIndex < numberOfChannels; channelIndex += 1) {
    const channelData = audioBuffer.getChannelData(channelIndex);
    for (let sampleIndex = 0; sampleIndex < length; sampleIndex += 1) {
      mono[sampleIndex] += channelData[sampleIndex];
    }
  }

  for (let sampleIndex = 0; sampleIndex < length; sampleIndex += 1) {
    mono[sampleIndex] /= numberOfChannels;
  }

  return mono;
};

export const convertAudioBlobToWav = async (inputBlob: Blob): Promise<Blob> => {
  if (!inputBlob.size) return inputBlob;
  if (String(inputBlob.type || "").toLowerCase().includes("wav")) return inputBlob;

  const AudioContextCtor = getAudioContextCtor();
  if (!AudioContextCtor) return inputBlob;

  const audioContext = new AudioContextCtor();
  try {
    const arrayBuffer = await inputBlob.arrayBuffer();
    const decoded = await audioContext.decodeAudioData(arrayBuffer.slice(0));
    const monoSamples = downmixToMono(decoded);
    return encodeWavBlob(monoSamples, decoded.sampleRate || 16000);
  } catch {
    return inputBlob;
  } finally {
    try {
      await audioContext.close();
    } catch {}
  }
};

export class VoiceActivityMonitor {
  private analyser: AnalyserNode | null = null;
  private audioContext: AudioContext | null = null;
  private buffer = new Float32Array(2048);
  private frameId: number | null = null;
  private hasDetectedSpeech = false;
  private lastSpeechAt = 0;
  private source: MediaStreamAudioSourceNode | null = null;
  private stopped = false;

  constructor(
    private readonly stream: MediaStream,
    private readonly options: VoiceActivityMonitorOptions = {},
  ) {}

  async start() {
    const AudioContextCtor = getAudioContextCtor();
    if (!AudioContextCtor) {
      return false;
    }

    this.audioContext = new AudioContextCtor();
    this.source = this.audioContext.createMediaStreamSource(this.stream);
    this.analyser = this.audioContext.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0.18;
    this.buffer = new Float32Array(this.analyser.fftSize);
    this.source.connect(this.analyser);

    try {
      if (this.audioContext.state === "suspended") {
        await this.audioContext.resume();
      }
    } catch {}

    this.tick();
    return true;
  }

  stop() {
    this.stopped = true;

    if (this.frameId != null) {
      window.cancelAnimationFrame(this.frameId);
      this.frameId = null;
    }

    try {
      this.source?.disconnect();
    } catch {}

    try {
      this.analyser?.disconnect();
    } catch {}

    this.source = null;
    this.analyser = null;

    const audioContext = this.audioContext;
    this.audioContext = null;
    if (audioContext) {
      void audioContext.close().catch(() => {});
    }
  }

  private tick = () => {
    if (this.stopped || !this.analyser) {
      return;
    }

    this.analyser.getFloatTimeDomainData(this.buffer);

    let sumSquares = 0;
    for (let index = 0; index < this.buffer.length; index += 1) {
      const sample = this.buffer[index];
      sumSquares += sample * sample;
    }

    const level = Math.sqrt(sumSquares / this.buffer.length);
    const now = performance.now();
    const silenceThreshold = this.options.silenceThreshold ?? DEFAULT_VAD_SILENCE_THRESHOLD;
    const silenceDurationMs = this.options.silenceDurationMs ?? DEFAULT_VAD_SILENCE_DURATION_MS;

    this.options.onLevelChange?.(level);

    if (level >= silenceThreshold) {
      if (!this.hasDetectedSpeech) {
        this.options.onSpeechStart?.();
      }
      this.hasDetectedSpeech = true;
      this.lastSpeechAt = now;
    } else if (this.hasDetectedSpeech && now - this.lastSpeechAt >= silenceDurationMs) {
      this.stopped = true;
      this.options.onAutoStop?.();
      return;
    }

    this.frameId = window.requestAnimationFrame(this.tick);
  };
}

const sendBrowserTranscriptFallback = async (
  transcript: string,
  locale: string | undefined,
  options: Pick<
    ProcessCapturedVoiceInputOptions,
    "clearBrowserTranscript" | "onSendTranscript" | "setBackendStatus" | "setIsVoiceBusy" | "setTranscriptPreview"
  >,
) => {
  options.setIsVoiceBusy(true);
  try {
    options.setBackendStatus(
      translateByLocale(
        locale,
        "Usando ditado do navegador.",
        "Using browser dictation.",
        "Usando dictado del navegador.",
      ),
    );
    options.setTranscriptPreview(transcript);
    await options.onSendTranscript(transcript);
  } finally {
    options.setIsVoiceBusy(false);
    options.clearBrowserTranscript();
  }
};

export const processCapturedVoiceInput = async ({
  browserTranscript,
  chunks,
  locale,
  clearBrowserTranscript,
  onSendTranscript,
  preferLocalDictationRef,
  recorderMimeType,
  recordingDurationMs,
  selectedProvider,
  setBackendStatus,
  setChatError,
  setIsVoiceBusy,
  setTranscriptPreview,
}: ProcessCapturedVoiceInputOptions) => {
  const resolvedBrowserTranscript = cleanVoiceText(browserTranscript);

  if (!chunks.length) {
    if (recordingDurationMs < MIN_RECORDING_TIME_MS && !resolvedBrowserTranscript) {
      setChatError(
        translateByLocale(
          locale,
          "Gravacao muito curta. Fale por pelo menos 1 segundo e tente novamente.",
          "Recording is too short. Speak for at least 1 second and try again.",
          "La grabacion es muy corta. Habla por al menos 1 segundo e intenta nuevamente.",
        ),
      );
      clearBrowserTranscript();
      return;
    }

    if (resolvedBrowserTranscript.length >= MIN_USABLE_TRANSCRIPT_LENGTH) {
      await sendBrowserTranscriptFallback(resolvedBrowserTranscript, locale, {
        clearBrowserTranscript,
        onSendTranscript,
        setBackendStatus,
        setIsVoiceBusy,
        setTranscriptPreview,
      });
      return;
    }

    setChatError(
      translateByLocale(
        locale,
        "Nao consegui capturar audio. Tente novamente.",
        "I could not capture audio. Please try again.",
        "No pude capturar audio. Intenta nuevamente.",
      ),
    );
    clearBrowserTranscript();
    return;
  }

  const rawBlob = new Blob(chunks, { type: recorderMimeType || "audio/webm" });
  const audioBlob = await convertAudioBlobToWav(rawBlob);
  setIsVoiceBusy(true);
  setBackendStatus(
    translateByLocale(
      locale,
      "Transcrevendo sua mensagem...",
      "Transcribing your message...",
      "Transcribiendo tu mensaje...",
    ),
  );
  setTranscriptPreview(
    translateByLocale(
      locale,
      "Audio captado com sucesso. Transcrevendo...",
      "Audio captured successfully. Transcribing...",
      "Audio capturado con exito. Transcribiendo...",
    ),
  );

  try {
    const transcription = await transcribeAuraAudio(audioBlob, { locale });
    const transcriptText = transcription.text.trim();
    preferLocalDictationRef.current = false;

    if (!transcriptText) {
      setChatError(
        translateByLocale(
          locale,
          "Nao consegui entender sua fala. Tente novamente em um ambiente mais silencioso.",
          "I could not understand your speech. Please try again in a quieter place.",
          "No pude entender tu voz. Intenta de nuevo en un ambiente mas silencioso.",
        ),
      );
      setBackendStatus(
        translateByLocale(
          locale,
          `${auraProviderLabels[selectedProvider]} pronto para conversar`,
          `${auraProviderLabels[selectedProvider]} ready to chat`,
          `${auraProviderLabels[selectedProvider]} listo para conversar`,
        ),
      );
      setTranscriptPreview("");
      return;
    }

    setBackendStatus(
      translateByLocale(
        locale,
        "Mensagem pronta para envio",
        "Message ready to send",
        "Mensaje listo para enviar",
      ),
    );
    setTranscriptPreview(transcriptText);
    await onSendTranscript(transcriptText);
  } catch (error) {
    if (resolvedBrowserTranscript.length >= MIN_USABLE_TRANSCRIPT_LENGTH) {
      try {
        setBackendStatus(
          translateByLocale(
            locale,
            "Usando ditado do navegador.",
            "Using browser dictation.",
            "Usando dictado del navegador.",
          ),
        );
        setTranscriptPreview(resolvedBrowserTranscript);
        await onSendTranscript(resolvedBrowserTranscript);
        return;
      } catch {}
    }

    const details = error instanceof Error ? error.message : "Falha ao transcrever audio.";
    if (isAuraQuotaError(details)) {
      preferLocalDictationRef.current = true;
      setChatError(
        translateByLocale(
          locale,
          "A voz esta com alta demanda no momento. Tente novamente em instantes.",
          "Voice features are under high demand right now. Try again in a moment.",
          "Las funciones de voz tienen alta demanda ahora. Intenta de nuevo en unos momentos.",
        ),
      );
      setBackendStatus(
        translateByLocale(
          locale,
          "Ditado do navegador priorizado.",
          "Browser dictation prioritized.",
          "Dictado del navegador priorizado.",
        ),
      );
    } else if (isAuraConnectionError(details)) {
      setChatError(
        translateByLocale(
          locale,
          "A transcricao esta temporariamente indisponivel. Tente novamente.",
          "Transcription is temporarily unavailable. Please try again.",
          "La transcripcion esta temporalmente no disponible. Intenta nuevamente.",
        ),
      );
      setBackendStatus(
        translateByLocale(
          locale,
          "Transcricao temporariamente indisponivel.",
          "Transcription temporarily unavailable.",
          "Transcripcion temporalmente no disponible.",
        ),
      );
    } else {
      setChatError(
        translateByLocale(
          locale,
          "Nao foi possivel transcrever sua mensagem agora.",
          "It was not possible to transcribe your message right now.",
          "No fue posible transcribir tu mensaje ahora.",
        ),
      );
      setBackendStatus(
        translateByLocale(
          locale,
          "Falha temporaria na transcricao.",
          "Temporary transcription failure.",
          "Falla temporal de transcripcion.",
        ),
      );
    }
    setTranscriptPreview("");
  } finally {
    setIsVoiceBusy(false);
    clearBrowserTranscript();
  }
};
