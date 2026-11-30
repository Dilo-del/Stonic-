import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { Content, Part } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';
const MAX_HISTORY_MESSAGES = 40;
const MAX_MESSAGE_LENGTH = 16000;
const MAX_IMAGE_BASE64_LENGTH = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);

type AiMode = 'general' | 'writer' | 'tutor' | 'translator' | 'coder';

interface IncomingImage {
  mimeType: string;
  data: string;
}

interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
  image?: IncomingImage;
}

interface ChatRequestBody {
  messages?: unknown;
  systemInstruction?: unknown;
  assistantName?: unknown;
  mode?: unknown;
  useWebSearch?: unknown;
}

interface GroundingSource {
  title: string;
  uri: string;
}

const MODE_INSTRUCTIONS: Record<AiMode, string> = {
  general: '',
  writer:
    'Active Mode — Creative & Professional Writer: Focus on engaging prose, clear structure, natural voice, and vivid storytelling for stories, articles, emails, and scripts.',
  tutor:
    'Active Mode — Patient Tutor: Break complex topics down step by step using plain language, memorable everyday analogies, and clear examples suitable for learners.',
  translator:
    'Active Mode — Language Translator: Provide natural, accurate translations, preserve tone and nuance, and include helpful pronunciation or cultural notes when useful.',
  coder:
    'Active Mode — Coding Mentor: Provide clean, idiomatic, well-commented code examples in fenced code blocks, explain key parts clearly, and highlight common pitfalls.',
};

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildSystemInstruction(
  assistantName: string,
  customInstruction: string,
  mode: AiMode
): string {
  const cleanName = assistantName.trim().slice(0, 60) || 'Stonic';
  const cleanCustom = customInstruction.trim().slice(0, 2000);
  const modeGuidance = MODE_INSTRUCTIONS[mode] || '';

  const parts = [
    `You are ${cleanName}, a helpful, thoughtful, and clear AI assistant.`,
    'You can answer questions, write stories, articles, emails, and scripts, explain educational topics clearly, translate text between languages, analyze uploaded images, and write clean, well-explained programming examples.',
    'Format responses using clean Markdown when helpful (headings, bullet lists, numbered steps, and fenced code blocks with language tags for code).',
    'Keep explanations accurate, well-structured, and easy to follow.',
  ];

  if (modeGuidance) {
    parts.push(modeGuidance);
  }
  if (cleanCustom) {
    parts.push(`Additional user instructions for how you should behave:\n${cleanCustom}`);
  }

  return parts.join('\n\n');
}

function sanitizeImage(raw: unknown): IncomingImage | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const record = raw as Record<string, unknown>;
  const mimeType = record.mimeType;
  const data = record.data;
  if (
    typeof mimeType === 'string' &&
    ALLOWED_MIME_TYPES.has(mimeType) &&
    typeof data === 'string' &&
    data.length > 0 &&
    data.length <= MAX_IMAGE_BASE64_LENGTH
  ) {
    return { mimeType, data };
  }
  return undefined;
}

function sanitizeMessages(raw: unknown): IncomingMessage[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;

  const cleaned: IncomingMessage[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const role = record.role;
    const content = typeof record.content === 'string' ? record.content : '';
    const image = sanitizeImage(record.image);

    if (
      (role === 'user' || role === 'assistant') &&
      (content.trim().length > 0 || image)
    ) {
      cleaned.push({
        role,
        content: content.slice(0, MAX_MESSAGE_LENGTH),
        image,
      });
    }
  }

  if (cleaned.length === 0) return null;
  return cleaned.slice(-MAX_HISTORY_MESSAGES);
}

function toGeminiContents(messages: IncomingMessage[]): Content[] {
  const contents: Content[] = [];
  for (const msg of messages) {
    const geminiRole = msg.role === 'assistant' ? 'model' : 'user';
    const msgParts: Part[] = [];
    if (msg.image && msg.role === 'user') {
      msgParts.push({
        inlineData: {
          mimeType: msg.image.mimeType,
          data: msg.image.data,
        },
      });
    }
    if (msg.content.trim().length > 0) {
      msgParts.push({ text: msg.content });
    } else if (msg.image && msg.role === 'user') {
      msgParts.push({ text: 'Please analyze this image and describe what you see.' });
    }

    if (msgParts.length === 0) continue;

    const previous = contents[contents.length - 1];
    if (previous && previous.role === geminiRole && previous.parts) {
      previous.parts.push(...msgParts);
    } else {
      contents.push({
        role: geminiRole,
        parts: msgParts,
      });
    }
  }

  while (contents.length > 0 && contents[0].role !== 'user') {
    contents.shift();
  }

  return contents;
}

function sanitizeMode(raw: unknown): AiMode {
  if (
    raw === 'general' ||
    raw === 'writer' ||
    raw === 'tutor' ||
    raw === 'translator' ||
    raw === 'coder'
  ) {
    return raw;
  }
  return 'general';
}

function formatFriendlyError(error: unknown): {
  status: number;
  message: string;
} {
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : 'Unknown error';
  const lower = raw.toLowerCase();

  if (
    lower.includes('permission_denied') ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('403')
  ) {
    return {
      status: 403,
      message:
        'Unable to connect to Gemini because the API key could not be verified. Please check your key in the Settings > Secrets panel.',
    };
  }

  if (lower.includes('resource_exhausted') || lower.includes('429')) {
    const isDailyQuota =
      lower.includes('per day') ||
      lower.includes('perday') ||
      lower.includes('free_tier');
    return {
      status: 429,
      message: isDailyQuota
        ? 'The free-tier request quota has been reached for now. Please try again later, or select a billing-enabled API key in Settings > Secrets to increase your quota.'
        : 'The assistant is receiving too many requests right now. Please wait a few seconds and try again.',
    };
  }

  if (
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('503')
  ) {
    return {
      status: 503,
      message:
        'The AI service is temporarily experiencing high demand. Please wait a moment and try again.',
    };
  }

  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      message:
        'The configured AI model is temporarily unavailable. Please try again shortly.',
    };
  }

  if (
    lower.includes('fetch failed') ||
    lower.includes('network') ||
    lower.includes('econnreset') ||
    lower.includes('etimedout')
  ) {
    return {
      status: 503,
      message:
        'Could not reach the AI service due to a temporary network issue. Please try again.',
    };
  }

  return {
    status: 500,
    message:
      'Something went wrong while generating a response. Please try again.',
  };
}

function isRetryableError(error: unknown): boolean {
  const msg = (
    error instanceof Error ? error.message : String(error)
  ).toLowerCase();
  return (
    msg.includes('500') ||
    msg.includes('502') ||
    msg.includes('503') ||
    msg.includes('504') ||
    msg.includes('unavailable') ||
    msg.includes('fetch failed') ||
    msg.includes('econnreset') ||
    msg.includes('etimedout')
  );
}

function isQuotaOrRateLimitError(error: unknown): boolean {
  const msg = (
    error instanceof Error ? error.message : String(error)
  ).toLowerCase();
  return msg.includes('429') || msg.includes('resource_exhausted');
}

function isAbortError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { name?: string; message?: string };
  return (
    err.name === 'AbortError' ||
    (typeof err.message === 'string' &&
      err.message.toLowerCase().includes('aborted'))
  );
}

async function callModelStream(
  ai: GoogleGenAI,
  model: string,
  contents: Content[],
  systemInstruction: string,
  useWebSearch: boolean,
  abortSignal: AbortSignal
) {
  return await ai.models.generateContentStream({
    model,
    contents,
    config: {
      systemInstruction,
      thinkingConfig: {
        thinkingLevel: ThinkingLevel.LOW,
      },
      ...(useWebSearch ? { tools: [{ googleSearch: {} }] } : {}),
      abortSignal,
    },
  });
}

const PRIMARY_COOLDOWN_MS = 5 * 60 * 1000;
let primaryCooldownUntil = 0;

function isDailyQuotaError(error: unknown): boolean {
  const msg = (
    error instanceof Error ? error.message : String(error)
  ).toLowerCase();
  return (
    (msg.includes('429') || msg.includes('resource_exhausted')) &&
    (msg.includes('per day') ||
      msg.includes('perday') ||
      msg.includes('free_tier'))
  );
}

async function callPrimaryWithTimeout(
  ai: GoogleGenAI,
  contents: Content[],
  systemInstruction: string,
  useWebSearch: boolean,
  clientSignal: AbortSignal
) {
  const primaryController = new AbortController();
  const onClientAbort = () => primaryController.abort();
  clientSignal.addEventListener('abort', onClientAbort, { once: true });
  const timer = setTimeout(() => {
    primaryController.abort(new Error('Primary model timeout'));
  }, 8000);

  try {
    return await callModelStream(
      ai,
      PRIMARY_MODEL,
      contents,
      systemInstruction,
      useWebSearch,
      primaryController.signal
    );
  } finally {
    clearTimeout(timer);
    clientSignal.removeEventListener('abort', onClientAbort);
  }
}

async function startStreamWithFallback(
  ai: GoogleGenAI,
  contents: Content[],
  systemInstruction: string,
  useWebSearch: boolean,
  abortSignal: AbortSignal
) {
  let primaryError: unknown;
  const skipPrimary = Date.now() < primaryCooldownUntil;

  if (!skipPrimary) {
    try {
      return await callPrimaryWithTimeout(
        ai,
        contents,
        systemInstruction,
        useWebSearch,
        abortSignal
      );
    } catch (error) {
      primaryError = error;
      if (abortSignal.aborted) {
        throw error;
      }

      if (
        isDailyQuotaError(error) ||
        isRetryableError(error) ||
        isAbortError(error)
      ) {
        primaryCooldownUntil = Date.now() + PRIMARY_COOLDOWN_MS;
      } else if (!isQuotaOrRateLimitError(error)) {
        throw error;
      }
    }
  }

  if (abortSignal.aborted) {
    throw primaryError ?? new Error('Request aborted');
  }

  try {
    return await callModelStream(
      ai,
      FALLBACK_MODEL,
      contents,
      systemInstruction,
      useWebSearch,
      abortSignal
    );
  } catch (fallbackError) {
    if (
      !abortSignal.aborted &&
      !isAbortError(fallbackError) &&
      useWebSearch &&
      String(fallbackError).includes('400')
    ) {
      return await callModelStream(
        ai,
        FALLBACK_MODEL,
        contents,
        systemInstruction,
        false,
        abortSignal
      );
    }
    if (
      !abortSignal.aborted &&
      !isAbortError(fallbackError) &&
      (isRetryableError(fallbackError) || isQuotaOrRateLimitError(fallbackError))
    ) {
      await new Promise((resolve) => setTimeout(resolve, 800));
      if (!abortSignal.aborted) {
        try {
          return await callModelStream(
            ai,
            FALLBACK_MODEL,
            contents,
            systemInstruction,
            useWebSearch,
            abortSignal
          );
        } catch (secondFallbackError) {
          throw primaryError ?? secondFallbackError;
        }
      }
    }
    throw primaryError ?? fallbackError;
  }
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      model: PRIMARY_MODEL,
    });
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'The AI service is not configured yet. Please add a Gemini API key in Settings > Secrets and try again.',
      });
      return;
    }

    const body = (req.body ?? {}) as ChatRequestBody;
    const messages = sanitizeMessages(body.messages);
    if (!messages) {
      res.status(400).json({
        error: 'Please enter a message or attach an image before sending.',
      });
      return;
    }

    const contents = toGeminiContents(messages);
    if (contents.length === 0) {
      res.status(400).json({
        error: 'Please start the conversation with a user message.',
      });
      return;
    }

    const assistantName =
      typeof body.assistantName === 'string'
        ? body.assistantName
        : 'Stonic';
    const customInstruction =
      typeof body.systemInstruction === 'string' ? body.systemInstruction : '';
    const mode = sanitizeMode(body.mode);
    const useWebSearch = body.useWebSearch === true;
    const systemInstruction = buildSystemInstruction(
      assistantName,
      customInstruction,
      mode
    );

    const abortController = new AbortController();
    let clientDisconnected = false;
    let timedOut = false;
    const timeoutId = setTimeout(() => {
      timedOut = true;
      abortController.abort(new Error('Request timed out'));
    }, 35000);

    res.on('close', () => {
      if (!res.writableEnded) {
        clientDisconnected = true;
        abortController.abort();
      }
      clearTimeout(timeoutId);
    });

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write(': connected\n\n');

    try {
      const stream = await startStreamWithFallback(
        ai,
        contents,
        systemInstruction,
        useWebSearch,
        abortController.signal
      );

      const sourcesMap = new Map<string, GroundingSource>();

      for await (const chunk of stream) {
        if (clientDisconnected || timedOut) break;
        const text = chunk.text;
        if (text) {
          res.write(`data: ${JSON.stringify({ text })}\n\n`);
        }

        const groundingChunks =
          chunk.candidates?.[0]?.groundingMetadata?.groundingChunks;
        if (Array.isArray(groundingChunks)) {
          for (const gChunk of groundingChunks) {
            const web = gChunk?.web;
            if (
              web &&
              typeof web.uri === 'string' &&
              web.uri.startsWith('http') &&
              !sourcesMap.has(web.uri)
            ) {
              sourcesMap.set(web.uri, {
                uri: web.uri,
                title:
                  typeof web.title === 'string' && web.title.trim()
                    ? web.title.trim()
                    : web.uri,
              });
            }
          }
        }
      }

      if (!clientDisconnected && !timedOut) {
        if (sourcesMap.size > 0) {
          res.write(
            `data: ${JSON.stringify({ sources: Array.from(sourcesMap.values()) })}\n\n`
          );
        }
        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      }
      clearTimeout(timeoutId);
      res.end();
    } catch (error) {
      clearTimeout(timeoutId);

      if (clientDisconnected || (isAbortError(error) && !timedOut)) {
        if (!res.writableEnded) {
          res.end();
        }
        return;
      }

      const friendly = formatFriendlyError(error);
      if (!timedOut && friendly.status === 500) {
        console.error('Unexpected Gemini server error:', error);
      }

      if (!res.writableEnded) {
        const msg = timedOut
          ? 'The AI service took too long to respond. Please try again.'
          : friendly.message;
        res.write(`data: ${JSON.stringify({ error: msg })}\n\n`);
        res.end();
      }
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await import('vite');
    const viteServer = await vite.createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(viteServer.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*splat', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Stonic server listening on http://0.0.0.0:${PORT}`);
  });
}

void createApp();
