import {
  GoogleGenAI,
  MediaResolution,
  type Content,
  type GenerateContentConfig,
  type ThinkingLevel,
} from '@google/genai';

export type HistoryItem = {
  role?: string;
  text?: string;
};

export type LLMProvider = 'gemini' | 'llama';

type AppError = Error & {
  details?: string;
  status?: number;
};

type LlamaChatCompletionResponse = {
  choices?: Array<{
    message?: {
      content?: string | Array<{ text?: string; type?: string }>;
    };
  }>;
  error?: {
    message?: string;
  } | string;
};

type GeminiConfig = {
  fallbackModels: string[];
  preferredModel: string;
  preferredThinkingLevel?: ThinkingLevel;
  requestTimeoutMs: number;
  safetySettings?: GenerateContentConfig['safetySettings'];
  useUrlContextTool?: boolean;
};

type LlamaConfig = {
  apiKey: string;
  baseUrl: string;
  maxOutputTokens: number;
  model: string;
  requestTimeoutMs: number;
  temperature: number;
};

export type LLMManagerOptions = {
  genAI: GoogleGenAI;
  gemini: GeminiConfig;
  llama: LlamaConfig;
  systemPrompt: string;
};

export type LLMManagerRequest = {
  history?: HistoryItem[];
  message: string;
  requestedProvider?: LLMProvider;
};

export type LLMManagerResult = {
  fallbackUsed: boolean;
  modelName: string;
  provider: LLMProvider;
  providerRequested: LLMProvider;
  text: string;
};

const createAppError = (message: string, status = 500, details?: string) => {
  const error = new Error(message) as AppError;
  error.status = status;
  if (details) {
    error.details = details;
  }
  return error;
};

const uniqueModelList = (preferred: string, fallbacks: string[]) => [...new Set([preferred, ...fallbacks])];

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

const getErrorInfo = (error: unknown) => {
  const maybeError = error as Partial<AppError> | undefined;
  const maybeStatus = maybeError?.status ?? (maybeError as { statusCode?: number } | undefined)?.statusCode;

  return {
    details: maybeError?.details || '',
    message: maybeError?.message || 'Erro desconhecido',
    status: typeof maybeStatus === 'number' ? maybeStatus : undefined,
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

const isAdvancedChatConfigUnsupported = (error: unknown) => {
  const { status, message } = getErrorInfo(error);
  const normalized = message.toLowerCase();

  if (status !== 400) {
    return false;
  }

  return (
    normalized.includes('thinking') ||
    normalized.includes('url context') ||
    normalized.includes('urlcontext') ||
    normalized.includes('url_context') ||
    normalized.includes('media resolution') ||
    normalized.includes('mediaresolution') ||
    (normalized.includes('tool') && normalized.includes('supported'))
  );
};

const shouldFallbackFromGemini = (error: unknown) => {
  const { status, message } = getErrorInfo(error);
  const normalized = message.toLowerCase();

  if (status === 429) {
    return true;
  }

  if (typeof status === 'number' && status >= 500 && status < 600) {
    return true;
  }

  if (status === 408 || status === 504) {
    return true;
  }

  return (
    normalized.includes('resource_exhausted') ||
    normalized.includes('quota') ||
    normalized.includes('rate limit') ||
    normalized.includes('timed out') ||
    normalized.includes('timeout') ||
    normalized.includes('aborterror') ||
    normalized.includes('deadline exceeded') ||
    normalized.includes('internal') ||
    normalized.includes('unavailable') ||
    normalized.includes('503') ||
    normalized.includes('502') ||
    normalized.includes('500')
  );
};

const buildChatContents = (message: string, history: HistoryItem[]): Content[] => [
  ...history
    .filter((item) => item?.text)
    .map((item) => ({
      role: item.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: String(item.text) }],
    })),
  {
    role: 'user',
    parts: [{ text: message }],
  },
];

const buildLlamaMessages = (systemPrompt: string, message: string, history: HistoryItem[]) => [
  { role: 'system', content: systemPrompt },
  ...history
    .filter((item) => item?.text)
    .map((item) => ({
      role: item.role === 'assistant' ? 'assistant' : 'user',
      content: cleanText(String(item.text)),
    })),
  { role: 'user', content: cleanText(message) },
];

const normalizeLlamaText = (content: unknown) => {
  if (typeof content === 'string') {
    return cleanText(content);
  }

  if (Array.isArray(content)) {
    return cleanText(
      content
        .map((item) => (typeof item === 'object' && item ? String((item as { text?: string }).text || '') : ''))
        .join(' '),
    );
  }

  return '';
};

const withTimeout = async <T>(promise: Promise<T>, timeoutMs: number, label: string) => {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    return promise;
  }

  return await new Promise<T>((resolve, reject) => {
    const timeoutId = globalThis.setTimeout(() => {
      reject(createAppError(`Timeout ao ${label}.`, 504));
    }, timeoutMs);

    promise.then(
      (value) => {
        globalThis.clearTimeout(timeoutId);
        resolve(value);
      },
      (error) => {
        globalThis.clearTimeout(timeoutId);
        reject(error);
      },
    );
  });
};

const fetchWithTimeout = async (url: string, init: RequestInit, timeoutMs: number) => {
  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } catch (error) {
    const normalized = String((error as Error | undefined)?.message || '').toLowerCase();
    if ((error as Error | undefined)?.name === 'AbortError' || normalized.includes('aborted')) {
      throw createAppError('Timeout ao consultar o fallback Llama.', 504);
    }
    throw error;
  } finally {
    globalThis.clearTimeout(timeoutId);
  }
};

export class LLMManager {
  private readonly genAI: GoogleGenAI;
  private readonly gemini: GeminiConfig;
  private readonly llama: LlamaConfig;
  private readonly systemPrompt: string;

  constructor(options: LLMManagerOptions) {
    this.genAI = options.genAI;
    this.gemini = options.gemini;
    this.llama = options.llama;
    this.systemPrompt = options.systemPrompt;
  }

  public isLlamaEnabled() {
    return Boolean(this.llama.baseUrl && this.llama.model && this.llama.apiKey);
  }

  public async generate(request: LLMManagerRequest): Promise<LLMManagerResult> {
    const message = cleanText(request.message);
    const history = request.history || [];
    const requestedProvider = request.requestedProvider === 'llama' ? 'llama' : 'gemini';

    if (!message) {
      throw createAppError('Mensagem vazia.', 400);
    }

    if (requestedProvider === 'llama') {
      const llamaResult = await this.generateWithLlama(message, history);
      return {
        fallbackUsed: false,
        modelName: llamaResult.modelName,
        provider: 'llama',
        providerRequested: 'llama',
        text: llamaResult.text,
      };
    }

    try {
      const geminiResult = await this.generateWithGemini(message, history);
      return {
        fallbackUsed: false,
        modelName: geminiResult.modelName,
        provider: 'gemini',
        providerRequested: 'gemini',
        text: geminiResult.text,
      };
    } catch (geminiError) {
      if (!shouldFallbackFromGemini(geminiError) || !this.isLlamaEnabled()) {
        throw geminiError;
      }

      const geminiInfo = getErrorInfo(geminiError);
      console.warn(`[llm] Gemini indisponivel (${geminiInfo.message}). Tentando fallback Llama.`);

      try {
        const llamaResult = await this.generateWithLlama(message, history);
        return {
          fallbackUsed: true,
          modelName: llamaResult.modelName,
          provider: 'llama',
          providerRequested: 'gemini',
          text: llamaResult.text,
        };
      } catch (llamaError) {
        const llamaInfo = getErrorInfo(llamaError);
        throw createAppError(
          `Gemini falhou (${geminiInfo.message}) e o fallback Llama tambem falhou (${llamaInfo.message}).`,
          llamaInfo.status || geminiInfo.status || 502,
          llamaInfo.details || geminiInfo.details,
        );
      }
    }
  }

  private buildGeminiChatConfig(advanced = true): GenerateContentConfig {
    const config: GenerateContentConfig = {
      systemInstruction: this.systemPrompt,
      temperature: 0.8,
      topP: 0.9,
      maxOutputTokens: 350,
      safetySettings: this.gemini.safetySettings,
    };

    if (!advanced) {
      return config;
    }

    config.mediaResolution = MediaResolution.MEDIA_RESOLUTION_HIGH;
    if (this.gemini.preferredThinkingLevel) {
      config.thinkingConfig = {
        thinkingLevel: this.gemini.preferredThinkingLevel,
      };
    }

    if (this.gemini.useUrlContextTool) {
      config.tools = [{ urlContext: {} }];
    }

    return config;
  }

  private async generateWithGemini(message: string, history: HistoryItem[]) {
    const contents = buildChatContents(message, history);
    let lastError: unknown = null;

    for (const modelName of uniqueModelList(this.gemini.preferredModel, this.gemini.fallbackModels)) {
      try {
        const result = await withTimeout(
          this.genAI.models.generateContent({
            model: modelName,
            contents,
            config: this.buildGeminiChatConfig(true),
          }),
          this.gemini.requestTimeoutMs,
          'responder com Gemini',
        );

        return {
          modelName,
          text: cleanText(result.text || ''),
        };
      } catch (error) {
        lastError = error;

        if (isAdvancedChatConfigUnsupported(error)) {
          try {
            const basicResult = await withTimeout(
              this.genAI.models.generateContent({
                model: modelName,
                contents,
                config: this.buildGeminiChatConfig(false),
              }),
              this.gemini.requestTimeoutMs,
              'responder com Gemini',
            );

            return {
              modelName,
              text: cleanText(basicResult.text || ''),
            };
          } catch (basicConfigError) {
            lastError = basicConfigError;
            if (!isModelNotFoundError(basicConfigError)) {
              throw basicConfigError;
            }
            continue;
          }
        }

        if (!isModelNotFoundError(error)) {
          throw error;
        }
      }
    }

    throw lastError;
  }

  private async generateWithLlama(message: string, history: HistoryItem[]) {
    if (!this.isLlamaEnabled()) {
      throw createAppError('LLAMA_API_KEY, LLAMA_API_BASE_URL ou LLAMA_MODEL nao configurado no .env.', 500);
    }

    const response = await fetchWithTimeout(
      `${this.llama.baseUrl}/chat/completions`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.llama.apiKey}`,
        },
        body: JSON.stringify({
          model: this.llama.model,
          messages: buildLlamaMessages(this.systemPrompt, message, history),
          temperature: this.llama.temperature,
          max_tokens: this.llama.maxOutputTokens,
        }),
      },
      this.llama.requestTimeoutMs,
    );

    const data = (await response.json().catch(() => null)) as LlamaChatCompletionResponse | null;
    if (!response.ok) {
      const errorMessage =
        typeof data?.error === 'string' ? data.error : data?.error?.message || `Falha HTTP ${response.status}.`;
      throw createAppError(`Erro ao responder com Llama: ${errorMessage}`, response.status);
    }

    const text = normalizeLlamaText(data?.choices?.[0]?.message?.content);
    if (!text) {
      throw createAppError('A resposta do Llama veio vazia.', 502);
    }

    return {
      modelName: this.llama.model,
      text,
    };
  }
}
