export type AuraStage = "ready" | "listening" | "transcribing" | "processing" | "speaking" | "busy" | "error";

export type AuraStageInputs = {
  hasConnectionIssue: boolean;
  hasQuotaIssue: boolean;
  hasError: boolean;
  isRecording: boolean;
  hasTranscript: boolean;
  isVoiceBusy: boolean;
  isProcessing: boolean;
  isSpeaking: boolean;
};

export type AuraVisualState = {
  stage: AuraStage;
  label: string;
  accent: string;
  secondary: string;
  border: string;
  ring: string;
  glow: string;
  shadow: string;
  orbGradient: string;
  panelTint: string;
  pulse: boolean;
};

const auraVisualStates: Record<AuraStage, AuraVisualState> = {
  ready: {
    stage: "ready",
    label: "Pronta para conversar",
    accent: "#38bdf8",
    secondary: "#6366f1",
    border: "rgba(56, 189, 248, 0.3)",
    ring: "rgba(99, 102, 241, 0.22)",
    glow: "radial-gradient(circle, rgba(56, 189, 248, 0.34) 0%, rgba(99, 102, 241, 0.16) 46%, transparent 74%)",
    shadow: "rgba(56, 189, 248, 0.22)",
    orbGradient: "linear-gradient(135deg, #38bdf8 0%, #6366f1 100%)",
    panelTint: "rgba(8, 15, 32, 0.72)",
    pulse: true,
  },
  listening: {
    stage: "listening",
    label: "Ouvindo",
    accent: "#22d3ee",
    secondary: "#06b6d4",
    border: "rgba(34, 211, 238, 0.34)",
    ring: "rgba(6, 182, 212, 0.24)",
    glow: "radial-gradient(circle, rgba(34, 211, 238, 0.38) 0%, rgba(56, 189, 248, 0.16) 42%, transparent 72%)",
    shadow: "rgba(34, 211, 238, 0.24)",
    orbGradient: "linear-gradient(135deg, #22d3ee 0%, #06b6d4 100%)",
    panelTint: "rgba(6, 26, 32, 0.76)",
    pulse: true,
  },
  transcribing: {
    stage: "transcribing",
    label: "Transcrevendo",
    accent: "#14b8a6",
    secondary: "#0ea5e9",
    border: "rgba(20, 184, 166, 0.34)",
    ring: "rgba(14, 165, 233, 0.22)",
    glow: "radial-gradient(circle, rgba(20, 184, 166, 0.35) 0%, rgba(14, 165, 233, 0.15) 44%, transparent 74%)",
    shadow: "rgba(20, 184, 166, 0.24)",
    orbGradient: "linear-gradient(135deg, #14b8a6 0%, #0ea5e9 100%)",
    panelTint: "rgba(7, 30, 32, 0.76)",
    pulse: true,
  },
  processing: {
    stage: "processing",
    label: "Processando",
    accent: "#8b5cf6",
    secondary: "#ec4899",
    border: "rgba(139, 92, 246, 0.34)",
    ring: "rgba(236, 72, 153, 0.22)",
    glow: "radial-gradient(circle, rgba(139, 92, 246, 0.38) 0%, rgba(236, 72, 153, 0.16) 44%, transparent 76%)",
    shadow: "rgba(139, 92, 246, 0.26)",
    orbGradient: "linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)",
    panelTint: "rgba(24, 13, 38, 0.76)",
    pulse: true,
  },
  speaking: {
    stage: "speaking",
    label: "Respondendo em voz",
    accent: "#f59e0b",
    secondary: "#f97316",
    border: "rgba(245, 158, 11, 0.34)",
    ring: "rgba(249, 115, 22, 0.22)",
    glow: "radial-gradient(circle, rgba(245, 158, 11, 0.36) 0%, rgba(249, 115, 22, 0.16) 44%, transparent 76%)",
    shadow: "rgba(245, 158, 11, 0.26)",
    orbGradient: "linear-gradient(135deg, #f59e0b 0%, #f97316 100%)",
    panelTint: "rgba(42, 24, 6, 0.76)",
    pulse: true,
  },
  busy: {
    stage: "busy",
    label: "Alta demanda",
    accent: "#fb923c",
    secondary: "#f59e0b",
    border: "rgba(251, 146, 60, 0.34)",
    ring: "rgba(245, 158, 11, 0.22)",
    glow: "radial-gradient(circle, rgba(251, 146, 60, 0.34) 0%, rgba(245, 158, 11, 0.14) 44%, transparent 74%)",
    shadow: "rgba(251, 146, 60, 0.24)",
    orbGradient: "linear-gradient(135deg, #fb923c 0%, #f59e0b 100%)",
    panelTint: "rgba(38, 23, 7, 0.76)",
    pulse: false,
  },
  error: {
    stage: "error",
    label: "Instabilidade",
    accent: "#f43f5e",
    secondary: "#ef4444",
    border: "rgba(244, 63, 94, 0.34)",
    ring: "rgba(239, 68, 68, 0.22)",
    glow: "radial-gradient(circle, rgba(244, 63, 94, 0.34) 0%, rgba(239, 68, 68, 0.14) 44%, transparent 74%)",
    shadow: "rgba(244, 63, 94, 0.24)",
    orbGradient: "linear-gradient(135deg, #f43f5e 0%, #ef4444 100%)",
    panelTint: "rgba(38, 10, 20, 0.76)",
    pulse: false,
  },
};

export function resolveAuraStage(inputs: AuraStageInputs): AuraStage {
  if (inputs.hasConnectionIssue || inputs.hasError) {
    return "error";
  }

  if (inputs.hasQuotaIssue) {
    return "busy";
  }

  if (inputs.isRecording || inputs.hasTranscript) {
    return "listening";
  }

  if (inputs.isVoiceBusy) {
    return "transcribing";
  }

  if (inputs.isProcessing) {
    return "processing";
  }

  if (inputs.isSpeaking) {
    return "speaking";
  }

  return "ready";
}

export function getAuraVisualState(stage: AuraStage) {
  return auraVisualStates[stage];
}
