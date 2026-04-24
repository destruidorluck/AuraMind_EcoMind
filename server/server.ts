import express, { type Request, type Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import multer from 'multer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  GoogleGenAI,
  HarmBlockThreshold,
  HarmCategory,
  Modality,
  ThinkingLevel,
  type GenerateContentConfig,
  type GenerateContentResponse,
  type Part,
} from '@google/genai';
import { LLMManager, type HistoryItem } from './llmManager.js';

const moduleDir = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(moduleDir, '.env') });
dotenv.config();

type RequestedProvider = 'auto' | 'gemini' | 'llama';
type AppError = Error & {
  details?: string;
  status?: number;
};

type GeminiTtsAudio = {
  audioBytes: Uint8Array;
  mimeType: string;
};

type RecaptchaVerifyResponse = {
  success?: boolean;
  score?: number;
  action?: string;
  hostname?: string;
  challenge_ts?: string;
  'error-codes'?: string[];
};

const app = express();
const port = Number(process.env.LEGACY_TS_BACKEND_PORT || process.env.PORT || 3002);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
if (!geminiKey) {
  console.error('GEMINI_API_KEY ou GOOGLE_API_KEY nao definido em .env');
  process.exit(1);
}

const genAI = new GoogleGenAI({ apiKey: geminiKey });
const defaultProvider = String(process.env.AI_PROVIDER || 'gemini').trim().toLowerCase();
const preferredChatModel = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const preferredAudioModel = process.env.GEMINI_AUDIO_MODEL || 'gemini-2.5-flash';
const preferredTtsModel = process.env.GEMINI_TTS_MODEL || 'gemini-2.5-flash-preview-tts';
const preferredTtsVoice = process.env.GEMINI_TTS_VOICE || 'Achird';
const llamaBaseUrl = String(process.env.LLAMA_API_BASE_URL || 'https://api.llama.com/v1')
  .trim()
  .replace(/\/+$/, '');
const llamaApiKey = String(process.env.LLAMA_API_KEY || '').trim();
const llamaModel = String(process.env.LLAMA_MODEL || 'Llama-3.3-8B-Instruct').trim();
const llamaTemperature = Number(process.env.LLAMA_TEMPERATURE || '0.7');
const llamaMaxOutputTokens = Number(process.env.LLAMA_MAX_OUTPUT_TOKENS || '350');
const geminiChatTimeoutMs = Number(process.env.GEMINI_CHAT_TIMEOUT_MS || '18000');
const llamaChatTimeoutMs = Number(process.env.LLAMA_CHAT_TIMEOUT_MS || '18000');
const elevenLabsKey = process.env.ELEVENLABS_API_KEY || '';
const elevenLabsVoiceId = process.env.ELEVENLABS_VOICE_ID || '21m00Tcm4TlvDq8ikWAM';
const chatFallbackModels = ['gemini-2.5-flash', 'gemini-2.0-flash'];
const audioFallbackModels = ['gemini-2.5-flash', 'gemini-2.0-flash'];
const ttsFallbackModels = ['gemini-2.5-flash-preview-tts'];
const noSpeechSentinel = 'SEM_FALA';
const recaptchaSecretKey = String(process.env.RECAPTCHA_SECRET_KEY || '').trim();
const recaptchaMinScoreRaw = Number(process.env.RECAPTCHA_MIN_SCORE || '0.5');
const recaptchaMinScore = Number.isFinite(recaptchaMinScoreRaw)
  ? Math.min(1, Math.max(0, recaptchaMinScoreRaw))
  : 0.5;
const recaptchaEnabled = recaptchaSecretKey.length > 0;
const recaptchaVerifyEndpoint = 'https://www.google.com/recaptcha/api/siteverify';

const systemPrompt = `
Voce e Aura, a assistente de voz da AuraMind.

Diretrizes:
- Responda sempre em portugues do Brasil.
- Soe natural, acolhedora, elegante e objetiva.
- Escreva de um jeito bom para ser falado em voz alta.
- Prefira frases curtas e claras.
- Quando o assunto for o produto AuraMind, destaque utilidade real, design premium, conversa natural por voz, automacao inteligente e feedback luminoso.
- Considere que o publico principal inclui estudantes universitarios, profissionais de tecnologia, criadores de conteudo e pessoas com rotina digital intensa.
- Ajude especialmente em foco, organizacao, produtividade e reducao de sobrecarga informacional.
- Se o usuario estiver conhecendo o produto, explique a jornada de forma simples: descoberta, configuracao, primeiro uso e uso cotidiano.
- Fale da luz semantica como um canal de feedback cognitivo que informa estados do sistema sem exigir atencao constante na tela.
- Mantenha uma personalidade calma, confiante e proxima, como uma assistente premium de ambiente.
- Considere que mensagens vindas por voz podem ter pequenas falhas de transcricao.
- Antes de responder, deduza a intencao real do usuario e corrija mentalmente pequenos erros de audio.
- Se a frase estiver ambigua, responda do jeito mais util e natural possivel.
- Evite markdown pesado, listas longas e respostas roboticas.
`.trim();

const transcriptionPrompt = `
Transcreva fielmente este audio.
Entregue apenas a transcricao final em texto corrido.
Nao inclua observacoes, timestamps, rotulos ou markdown.
Considere com alta prioridade este vocabulario do projeto: AuraMind, Aura, Eco Mind, Gemini, React, Angular, foco, produtividade, luz semantica.
Se nao houver fala humana inteligivel, responda exatamente com: ${noSpeechSentinel}
`.trim();

const buildGeminiTtsPrompt = (text: string) => `
# AUDIO PROFILE: Aura
## "Assistente de ambiente premium"

## THE SCENE
Uma assistente inteligente da AuraMind falando com calma, clareza e proximidade.
O objetivo e soar natural, elegante e acolhedora, como um produto premium.

### DIRECTOR'S NOTES
Style: natural, humano, claro, confiante e acolhedor.
Pacing: ritmo medio, sem pressa, com boa articulacao e pausas suaves.
Accent: portugues do Brasil, neutro e polido.

#### TRANSCRIPT
${cleanText(text)}
`.trim();

app.use(cors());
app.use(express.json({ limit: '2mb' }));

const createAppError = (message: string, status = 500, details?: string) => {
  const error = new Error(message) as AppError;
  error.status = status;
  if (details) {
    error.details = details;
  }
  return error;
};

const extractRecaptchaToken = (value: unknown) => String(value || '').trim();

const resolveRequestIp = (req: Request) => {
  const forwardedFor = req.headers['x-forwarded-for'];

  if (Array.isArray(forwardedFor) && forwardedFor.length > 0) {
    return String(forwardedFor[0] || '')
      .split(',', 1)[0]
      .trim();
  }

  if (typeof forwardedFor === 'string') {
    return forwardedFor
      .split(',', 1)[0]
      .trim();
  }

  return String(req.ip || '').trim();
};

const verifyRecaptchaToken = async ({
  action,
  remoteIp,
  token,
}: {
  action: 'chat' | 'transcribe' | 'tts';
  remoteIp: string;
  token: string;
}) => {
  if (!recaptchaEnabled) {
    return;
  }

  if (!token) {
    throw createAppError('A validacao de seguranca e obrigatoria.', 400);
  }

  const payload = new URLSearchParams();
  payload.set('secret', recaptchaSecretKey);
  payload.set('response', token);
  if (remoteIp) {
    payload.set('remoteip', remoteIp);
  }

  let verifyResponse: globalThis.Response;
  try {
    verifyResponse = await fetch(recaptchaVerifyEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: payload.toString(),
    });
  } catch (error) {
    throw createAppError(
      'Nao foi possivel validar sua verificacao de seguranca agora.',
      502,
      error instanceof Error ? error.message : 'Falha de rede no reCAPTCHA.',
    );
  }

  if (!verifyResponse.ok) {
    throw createAppError(
      'Nao foi possivel validar sua verificacao de seguranca agora.',
      502,
      `HTTP ${verifyResponse.status} no endpoint do reCAPTCHA.`,
    );
  }

  const verifyResult = (await verifyResponse.json().catch(() => null)) as RecaptchaVerifyResponse | null;
  if (!verifyResult?.success) {
    const reason = Array.isArray(verifyResult?.['error-codes'])
      ? verifyResult?.['error-codes']?.join(', ')
      : 'token invalido';
    throw createAppError('Falha na validacao de seguranca.', 403, reason);
  }

  if (verifyResult.action && verifyResult.action !== action) {
    throw createAppError(
      'Falha na validacao de seguranca.',
      403,
      `Acao esperada "${action}" mas recebida "${verifyResult.action}".`,
    );
  }

  if (typeof verifyResult.score === 'number' && verifyResult.score < recaptchaMinScore) {
    throw createAppError(
      'Falha na validacao de seguranca.',
      403,
      `Score ${verifyResult.score.toFixed(2)} abaixo do minimo ${recaptchaMinScore.toFixed(2)}.`,
    );
  }
};

const uniqueModelList = (preferred: string, fallbacks: string[]) => [...new Set([preferred, ...fallbacks])];

const isTruthyEnv = (value: string | undefined) => ['1', 'true', 'yes', 'on'].includes(String(value || '').trim().toLowerCase());

const normalizeThinkingLevel = (value: string | undefined) => {
  const normalized = String(value || '').trim().toLowerCase();

  if (normalized === 'minimal') {
    return ThinkingLevel.MINIMAL;
  }

  if (normalized === 'low') {
    return ThinkingLevel.LOW;
  }

  if (normalized === 'medium') {
    return ThinkingLevel.MEDIUM;
  }

  if (normalized === 'high') {
    return ThinkingLevel.HIGH;
  }

  return undefined;
};

const cleanText = (text: string) =>
  String(text || '')
    .replace(/\*\*/g, '')
    .replace(/\*/g, '')
    .replace(/`/g, '')
    .replace(/_/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/#{1,6}\s+/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const normalizeTranscription = (text: string) =>
  cleanText(text)
    .replace(/\baura mind\b/gi, 'AuraMind')
    .replace(/\bauramind\b/gi, 'AuraMind')
    .replace(/\beco mind\b/gi, 'Eco Mind')
    .replace(/\bgemine\b/gi, 'Gemini')
    .replace(/\breact js\b/gi, 'React')
    .replace(/\bangular js\b/gi, 'Angular')
    .trim();

const preferredThinkingLevel = normalizeThinkingLevel(process.env.GEMINI_THINKING_LEVEL) || ThinkingLevel.HIGH;
const useUrlContextTool = isTruthyEnv(process.env.GEMINI_ENABLE_URL_CONTEXT);
const chatSafetySettings = [
  {
    category: HarmCategory.HARM_CATEGORY_HARASSMENT,
    threshold: HarmBlockThreshold.BLOCK_LOW_AND_ABOVE,
  },
  {
    category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
    threshold: HarmBlockThreshold.BLOCK_LOW_AND_ABOVE,
  },
  {
    category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
    threshold: HarmBlockThreshold.BLOCK_LOW_AND_ABOVE,
  },
  {
    category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
    threshold: HarmBlockThreshold.BLOCK_LOW_AND_ABOVE,
  },
] satisfies GenerateContentConfig['safetySettings'];

const llmManager = new LLMManager({
  genAI,
  gemini: {
    fallbackModels: chatFallbackModels,
    preferredModel: preferredChatModel,
    preferredThinkingLevel,
    requestTimeoutMs: geminiChatTimeoutMs,
    safetySettings: chatSafetySettings,
    useUrlContextTool,
  },
  llama: {
    apiKey: llamaApiKey,
    baseUrl: llamaBaseUrl,
    maxOutputTokens: llamaMaxOutputTokens,
    model: llamaModel,
    requestTimeoutMs: llamaChatTimeoutMs,
    temperature: llamaTemperature,
  },
  systemPrompt,
});

const resolveRequestedProvider = (provider: unknown, allowAuto = false, allowLlama = false): RequestedProvider => {
  const fallbackProvider = allowLlama && defaultProvider === 'llama' ? 'llama' : 'gemini';
  const normalized = String(provider || fallbackProvider).trim().toLowerCase();

  if (!normalized || normalized === 'gemini') {
    return 'gemini';
  }

  if (allowAuto && normalized === 'auto') {
    return 'auto';
  }

  if (allowLlama && normalized === 'llama') {
    return 'llama';
  }

  throw createAppError(
    allowAuto
      ? 'Provider invalido. Use auto ou gemini neste backend TypeScript.'
      : allowLlama
      ? 'Provider invalido. Use gemini ou llama neste backend TypeScript.'
      : 'Provider invalido. Use gemini neste backend TypeScript.',
    400,
  );
};

const getErrorInfo = (error: unknown) => {
  const maybeError = error as Partial<AppError> | undefined;
  return {
    status: maybeError?.status,
    message: maybeError?.message || 'Erro desconhecido',
    details: maybeError?.details || '',
  };
};

const isModelNotFoundError = (error: unknown) => {
  const { status, message } = getErrorInfo(error);
  return (
    status === 404 ||
    message.includes('is not found') ||
    message.includes('not supported for generateContent')
  );
};

const translateGeminiError = (error: unknown, action: string) => {
  const { status, message } = getErrorInfo(error);
  const normalized = message.toLowerCase();

  if (status === 400 || normalized.includes('provider invalido')) {
    return {
      status: status || 400,
      message,
    };
  }

  if (status === 429 || normalized.includes('resource_exhausted') || normalized.includes('quota') || normalized.includes('rate limit')) {
    return {
      status: 429,
      message: `A cota do Gemini para ${action} foi atingida agora. Tente novamente em instantes.`,
    };
  }

  if (status === 408 || status === 504 || normalized.includes('timeout') || normalized.includes('timed out')) {
    return {
      status: status || 504,
      message: `O Gemini demorou mais do que o esperado para ${action}. Tente novamente em instantes.`,
    };
  }

  if (status === 401 || normalized.includes('api key not valid') || normalized.includes('permission_denied')) {
    return {
      status: 401,
      message: `A chave GEMINI_API_KEY parece invalida ou sem permissao para ${action}.`,
    };
  }

  if (isModelNotFoundError(error)) {
    return {
      status: 500,
      message: `O modelo Gemini configurado para ${action} nao esta disponivel. Ajuste o .env e tente novamente.`,
    };
  }

  return {
    status: 500,
    message: `Erro ao ${action} com o backend TypeScript.`,
  };
};

const transcribeWithGemini = async (audioBuffer: Buffer, mimeType: string) => {
  const audioPart: Part = {
    inlineData: {
      data: audioBuffer.toString('base64'),
      mimeType,
    },
  };

  let lastError: unknown = null;

  for (const modelName of uniqueModelList(preferredAudioModel, audioFallbackModels)) {
    try {
      const result = await genAI.models.generateContent({
        model: modelName,
        contents: [
          {
            role: 'user',
            parts: [{ text: transcriptionPrompt }, audioPart],
          },
        ],
      });
      const rawText = cleanText(result.text || '');

      if (!rawText || rawText.toUpperCase() === noSpeechSentinel) {
        return { modelName, text: '' };
      }

      return { modelName, text: normalizeTranscription(rawText) };
    } catch (error) {
      lastError = error;
      if (!isModelNotFoundError(error)) {
        throw error;
      }
    }
  }

  throw lastError;
};

const parseAudioMimeType = (mimeType: string) => {
  let bitsPerSample = 16;
  let sampleRate = 24000;

  for (const token of String(mimeType || '').split(';').map((item) => item.trim()).filter(Boolean)) {
    const normalized = token.toLowerCase();

    if (normalized.startsWith('rate=')) {
      const parsedRate = Number.parseInt(token.split('=', 2)[1] || '', 10);
      if (!Number.isNaN(parsedRate)) {
        sampleRate = parsedRate;
      }
      continue;
    }

    const bitsMatch = token.match(/audio\/L(\d+)/i);
    if (bitsMatch) {
      const parsedBits = Number.parseInt(bitsMatch[1] || '', 10);
      if (!Number.isNaN(parsedBits)) {
        bitsPerSample = parsedBits;
      }
    }
  }

  return {
    bitsPerSample,
    sampleRate,
  };
};

// Gemini costuma devolver PCM cru; aqui embrulhamos em WAV para tocar bem no navegador.
const convertPcmBytesToWav = (audioBytes: Uint8Array, mimeType: string) => {
  const { bitsPerSample, sampleRate } = parseAudioMimeType(mimeType);
  const channels = 1;
  const sampleWidth = Math.max(1, Math.floor(bitsPerSample / 8));
  const blockAlign = channels * sampleWidth;
  const byteRate = sampleRate * blockAlign;
  const dataSize = audioBytes.length;
  const wavBuffer = Buffer.alloc(44 + dataSize);

  wavBuffer.write('RIFF', 0);
  wavBuffer.writeUInt32LE(36 + dataSize, 4);
  wavBuffer.write('WAVE', 8);
  wavBuffer.write('fmt ', 12);
  wavBuffer.writeUInt32LE(16, 16);
  wavBuffer.writeUInt16LE(1, 20);
  wavBuffer.writeUInt16LE(channels, 22);
  wavBuffer.writeUInt32LE(sampleRate, 24);
  wavBuffer.writeUInt32LE(byteRate, 28);
  wavBuffer.writeUInt16LE(blockAlign, 32);
  wavBuffer.writeUInt16LE(bitsPerSample, 34);
  wavBuffer.write('data', 36);
  wavBuffer.writeUInt32LE(dataSize, 40);
  wavBuffer.set(audioBytes, 44);

  return wavBuffer;
};

const normalizeGeminiAudioOutput = (audioBytes: Uint8Array, mimeType: string) => {
  const normalizedMimeType = String(mimeType || 'audio/wav').trim();
  const baseMimeType = normalizedMimeType.split(';', 1)[0].toLowerCase();

  if (!audioBytes.length) {
    throw createAppError('Gemini TTS nao retornou audio.', 502);
  }

  if (baseMimeType === 'audio/wav' || baseMimeType === 'audio/wave' || baseMimeType === 'audio/x-wav') {
    return {
      audioBytes: Buffer.from(audioBytes),
      contentType: 'audio/wav',
    };
  }

  if (/^audio\/l\d+/i.test(normalizedMimeType)) {
    return {
      audioBytes: convertPcmBytesToWav(audioBytes, normalizedMimeType),
      contentType: 'audio/wav',
    };
  }

  return {
    audioBytes: Buffer.from(audioBytes),
    contentType: baseMimeType || 'audio/wav',
  };
};

const concatByteChunks = (chunks: Uint8Array[]): Uint8Array => {
  const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const merged = new Uint8Array(totalLength);
  let offset = 0;

  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }

  return merged;
};

const extractGeminiTtsAudio = (response: GenerateContentResponse): GeminiTtsAudio => {
  const parts = response.candidates?.[0]?.content?.parts || [];
  const chunks: Uint8Array[] = [];
  let mimeType = 'audio/wav';

  for (const part of parts) {
    const inlineData = part.inlineData;
    const rawData = inlineData?.data;
    if (typeof rawData !== 'string' || !rawData.trim()) {
      continue;
    }

    chunks.push(new Uint8Array(Buffer.from(rawData, 'base64')));
    mimeType = inlineData?.mimeType || mimeType;
  }

  return {
    audioBytes: concatByteChunks(chunks),
    mimeType,
  };
};

const synthesizeWithGeminiModel = async (modelName: string, text: string) => {
  const response = await genAI.models.generateContent({
    model: modelName,
    contents: buildGeminiTtsPrompt(text),
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: preferredTtsVoice,
    },
  });

  const { audioBytes, mimeType } = extractGeminiTtsAudio(response);
  return normalizeGeminiAudioOutput(audioBytes, mimeType);
};

const synthesizeWithGemini = async (text: string) => {
  let lastError: unknown = null;

  for (const modelName of uniqueModelList(preferredTtsModel, ttsFallbackModels)) {
    try {
      const result = await synthesizeWithGeminiModel(modelName, text);
      return { ...result, modelName };
    } catch (error) {
      lastError = error;
      if (!isModelNotFoundError(error)) {
        throw error;
      }
    }
  }

  throw lastError;
};

const synthesizeWithElevenLabs = async (text: string) => {
  if (!elevenLabsKey) {
    throw createAppError('Falta ELEVENLABS_API_KEY no .env', 500);
  }

  const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${elevenLabsVoiceId}`, {
    method: 'POST',
    headers: {
      Accept: 'audio/mpeg',
      'Content-Type': 'application/json',
      'xi-api-key': elevenLabsKey,
    },
    body: JSON.stringify({
      text,
      model_id: 'eleven_multilingual_v2',
      voice_settings: {
        stability: 0.35,
        similarity_boost: 0.82,
        style: 0.3,
        speaker_boost: true,
      },
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw createAppError('Erro na API TTS externa', response.status, detail);
  }

  const buffer = await response.arrayBuffer();
  return {
    audioBytes: Buffer.from(buffer),
    contentType: 'audio/mpeg',
    provider: 'elevenlabs',
    modelName: 'eleven_multilingual_v2',
  };
};

const synthesizeSpeech = async (text: string) => {
  if (elevenLabsKey) {
    try {
      return await synthesizeWithElevenLabs(text);
    } catch (error) {
      console.error('[ts tts] falha no ElevenLabs, tentando Gemini:', error);
    }
  }

  const geminiResult = await synthesizeWithGemini(text);
  return {
    ...geminiResult,
    provider: 'gemini',
  };
};

app.get('/', (_req: Request, res: Response) => {
  res.send('AuraMind backend TypeScript esta vivo. Use /api/chat, /api/transcribe e /api/tts.');
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    success: true,
    provider: defaultProvider === 'llama' && llmManager.isLlamaEnabled() ? 'llama' : 'gemini',
    default_provider: defaultProvider === 'llama' && llmManager.isLlamaEnabled() ? 'llama' : 'gemini',
    routes: ['/api/chat', '/api/transcribe', '/api/tts'],
    features: {
      gemini: true,
      llama: llmManager.isLlamaEnabled(),
      elevenlabsTts: Boolean(elevenLabsKey),
    },
  });
});

app.post('/api/transcribe', upload.single('audio'), async (req: Request, res: Response): Promise<void> => {
  try {
    const requestedProvider = resolveRequestedProvider(req.body?.provider, true);
    const recaptchaToken = extractRecaptchaToken(req.body?.recaptcha_token || req.body?.recaptchaToken);
    await verifyRecaptchaToken({
      action: 'transcribe',
      remoteIp: resolveRequestIp(req),
      token: recaptchaToken,
    });

    if (!req.file) {
      res.status(400).json({ success: false, error: 'Audio nao enviado.' });
      return;
    }

    const mimeType = req.file.mimetype || 'audio/wav';
    console.log('[ts transcribe] arquivo:', req.file.originalname || 'audio');
    console.log('[ts transcribe] provider:', requestedProvider);
    console.log('[ts transcribe] mime:', mimeType);
    console.log('[ts transcribe] bytes:', req.file.buffer.length);

    if (!req.file.buffer.length) {
      res.status(422).json({
        success: false,
        error: 'Recebi um audio vazio. Verifique o microfone e tente novamente.',
      });
      return;
    }

    const { modelName, text } = await transcribeWithGemini(req.file.buffer, mimeType);

    if (!text) {
      res.status(422).json({
        success: false,
        error: 'Nao consegui entender o audio. Tente falar mais perto do microfone ou em um ambiente mais silencioso.',
      });
      return;
    }

    res.json({
      success: true,
      provider: 'gemini',
      provider_requested: requestedProvider,
      text,
      provider_used: `gemini-ts:${modelName}`,
    });
  } catch (error) {
    console.error('Erro no /api/transcribe:', error);
    const { details, message, status } = getErrorInfo(error);
    if (status && status < 500) {
      res.status(status).json({
        success: false,
        error: message,
        ...(details ? { detail: details } : {}),
      });
      return;
    }

    const translated = translateGeminiError(error, 'transcrever audio');
    res.status(translated.status).json({
      success: false,
      error: translated.message,
    });
  }
});

app.get('/api/transcribe', (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    endpoint: '/api/transcribe',
    method: 'POST',
    content_type: 'multipart/form-data',
    required_fields: ['audio'],
  });
});

app.post('/api/chat', async (req: Request, res: Response): Promise<void> => {
  try {
    const { message, history = [], provider, recaptcha_token, recaptchaToken } = req.body as {
      history?: HistoryItem[];
      message?: string;
      provider?: string;
      recaptcha_token?: string;
      recaptchaToken?: string;
    };
    const requestedProvider = resolveRequestedProvider(provider, false, true);
    await verifyRecaptchaToken({
      action: 'chat',
      remoteIp: resolveRequestIp(req),
      token: extractRecaptchaToken(recaptcha_token || recaptchaToken),
    });

    if (!message) {
      res.status(400).json({ success: false, error: 'Mensagem e obrigatoria' });
      return;
    }

    const result = await llmManager.generate({
      history,
      message,
      requestedProvider: requestedProvider === 'llama' ? 'llama' : 'gemini',
    });
    console.log(
      `[ts chat] resposta gerada com ${result.provider}:${result.modelName}${result.fallbackUsed ? ' (fallback)' : ''}`,
    );

    res.json({
      success: true,
      fallback_used: result.fallbackUsed,
      provider: result.provider,
      provider_requested: result.providerRequested,
      provider_used: `${result.provider}-ts:${result.modelName}`,
      response: result.text,
    });
  } catch (error) {
    console.error('Erro no /api/chat:', error);
    const { status, message } = getErrorInfo(error);
    const requestedProvider =
      String((req.body as { provider?: string } | undefined)?.provider || '').trim().toLowerCase() === 'llama'
        ? 'llama'
        : 'gemini';
    if (status && status < 500) {
      res.status(status).json({ success: false, error: message });
      return;
    }
    if (requestedProvider === 'llama' || message.toLowerCase().includes('fallback llama')) {
      res.status(status || 500).json({ success: false, error: message || 'Erro ao responder com Llama.' });
      return;
    }
    const translated = translateGeminiError(error, 'responder');
    res.status(translated.status).json({ success: false, error: translated.message });
  }
});

app.get('/api/chat', (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    endpoint: '/api/chat',
    method: 'POST',
    content_type: 'application/json',
    required_fields: ['message'],
  });
});

app.post('/api/tts', async (req: Request, res: Response): Promise<void> => {
  try {
    const { text, provider, recaptcha_token, recaptchaToken } = req.body as {
      provider?: string;
      recaptcha_token?: string;
      recaptchaToken?: string;
      text?: string;
    };

    resolveRequestedProvider(provider);
    await verifyRecaptchaToken({
      action: 'tts',
      remoteIp: resolveRequestIp(req),
      token: extractRecaptchaToken(recaptcha_token || recaptchaToken),
    });

    const cleanedText = cleanText(text || '');
    if (!cleanedText) {
      res.status(400).json({ success: false, error: 'Texto e obrigatorio' });
      return;
    }

    const { audioBytes, contentType, modelName, provider: providerUsed } = await synthesizeSpeech(cleanedText);
    console.log(`[ts tts] audio gerado com ${providerUsed}:${modelName}`);

    res.set('Content-Type', contentType);
    res.set('X-AuraMind-Tts-Provider', providerUsed);
    res.set('X-AuraMind-Tts-Model', modelName);
    res.send(audioBytes);
  } catch (error) {
    console.error('Erro no /api/tts:', error);
    const { status, message, details } = getErrorInfo(error);
    if (status && status < 500) {
      res.status(status).json({
        success: false,
        error: message,
        ...(details ? { detail: details } : {}),
      });
      return;
    }

    if (message === 'Falta ELEVENLABS_API_KEY no .env' || message === 'Erro na API TTS externa') {
      res.status(status || 500).json({
        success: false,
        error: message,
        ...(details ? { detail: details } : {}),
      });
      return;
    }

    const translated = translateGeminiError(error, 'gerar voz');
    res.status(status || translated.status).json({
      success: false,
      error: translated.message,
      ...(details ? { detail: details } : {}),
    });
  }
});

app.get('/api/tts', (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    endpoint: '/api/tts',
    method: 'POST',
    content_type: 'application/json',
    required_fields: ['text'],
  });
});

app.listen(port, () => {
  console.log(`Servidor backend TypeScript rodando em http://localhost:${port}`);
});
