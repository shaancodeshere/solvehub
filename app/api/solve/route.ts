import { NextResponse } from 'next/server';
import Groq from 'groq-sdk';
import { GoogleGenAI, Type } from '@google/genai';
import { getCalculatorById } from '@/lib/calculators';
import {
  APP_ORIGIN,
  MAX_AI_BODY_BYTES,
  MAX_AI_QUERY_LENGTH,
} from '@/lib/constants';

export const runtime = 'nodejs';

const PROVIDER_TIMEOUT_MS = 8_000;
const MAX_CONCURRENT_REQUESTS = 4;
const INSTANCE_WINDOW_MS = 60_000;
const INSTANCE_MAX_REQUESTS = 10;

/**
 * Best-effort per-instance concurrency and burst guard.
 * NOTE: In-memory state is NOT shared across distributed Vercel serverless
 * instances and is NOT a substitute for distributed/edge rate limiting.
 */
let activeInFlight = 0;
const instanceRequestTimestamps = new Map<string, number[]>();

function checkBestEffortInstanceLimit(key: string): boolean {
  const now = Date.now();
  const windowStart = now - INSTANCE_WINDOW_MS;
  const recent = (instanceRequestTimestamps.get(key) || []).filter(
    (t) => t > windowStart
  );
  if (recent.length >= INSTANCE_MAX_REQUESTS) {
    instanceRequestTimestamps.set(key, recent);
    return false;
  }
  recent.push(now);
  // Bound map size to prevent unbounded memory growth
  if (instanceRequestTimestamps.size > 200) {
    const oldestKey = instanceRequestTimestamps.keys().next().value;
    if (oldestKey) instanceRequestTimestamps.delete(oldestKey);
  }
  instanceRequestTimestamps.set(key, recent);
  return true;
}

function getAllowedOrigins(req: Request): Set<string> {
  const allowed = new Set<string>([APP_ORIGIN]);
  try {
    allowed.add(new URL(req.url).origin);
  } catch {
    // Ignore malformed request URL
  }
  if (process.env.NODE_ENV !== 'production') {
    allowed.add('http://localhost:3000');
    allowed.add('http://127.0.0.1:3000');
  }
  return allowed;
}

function isOriginAllowed(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return true; // Same-origin/non-browser requests without Origin header
  try {
    const parsedOrigin = new URL(origin).origin;
    return getAllowedOrigins(req).has(parsedOrigin);
  } catch {
    return false;
  }
}

function cleanJsonParse(text: string) {
  let cleaned = text.trim();
  if (cleaned.startsWith('```json')) {
    cleaned = cleaned.replace(/^```json\s*/i, '').replace(/\s*```$/, '');
  } else if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '');
  }
  return JSON.parse(cleaned);
}

async function readBoundedBody(req: Request, maxBytes: number): Promise<string | null> {
  const declaredLength = req.headers.get('content-length');
  if (declaredLength) {
    const parsed = Number(declaredLength);
    if (Number.isFinite(parsed) && parsed > maxBytes) {
      return null;
    }
  }
  const reader = req.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        return null;
      }
      chunks.push(value);
    }
  }

  const combined = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(combined);
}

async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error('TIMEOUT')), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function sanitizeSolverResponse(parsed: unknown) {
  if (!parsed || typeof parsed !== 'object') return null;
  const obj = parsed as Record<string, unknown>;
  if (typeof obj.answer === 'undefined') return null;

  const matchedSlug =
    typeof obj.matchedCalculatorSlug === 'string' &&
    /^[a-z0-9-]+$/.test(obj.matchedCalculatorSlug)
      ? obj.matchedCalculatorSlug
      : null;

  const calc = matchedSlug ? getCalculatorById(matchedSlug) : null;

  return {
    isSolvable: Boolean(obj.isSolvable),
    problemType:
      typeof obj.problemType === 'string' ? obj.problemType.slice(0, 60) : undefined,
    title:
      typeof obj.title === 'string'
        ? obj.title.slice(0, 100)
        : 'AI Quantitative Solution',
    answer: String(obj.answer).slice(0, 500),
    steps: typeof obj.steps === 'string' ? obj.steps.slice(0, 1000) : '',
    matchedCalculatorSlug: calc ? matchedSlug : null,
    matchedCalculatorCategory: calc ? calc.category : null,
  };
}

function safeJson(body: Record<string, unknown>, status: number) {
  return NextResponse.json(body, {
    status,
    headers: {
      'Cache-Control': 'no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export async function POST(req: Request) {
  // Fail-closed gate: external AI processing is disabled by default for the public pilot
  if (process.env.ENABLE_AI_SOLVER !== 'true') {
    return safeJson(
      {
        isSolvable: false,
        title: 'External AI Disabled',
        answer: 'Unavailable during beta pilot',
        steps:
          'External AI processing is disabled for this beta pilot. Standard calculations run locally in your browser.',
        error: 'AI_DISABLED',
      },
      503
    );
  }

  // Origin check (no wildcard CORS)
  if (!isOriginAllowed(req)) {
    return safeJson(
      { error: 'FORBIDDEN_ORIGIN', title: 'Forbidden', answer: 'Request blocked', steps: 'Cross-origin requests are not permitted.' },
      403
    );
  }

  // Content-Type validation
  const contentType = req.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('application/json')) {
    return safeJson(
      { error: 'UNSUPPORTED_MEDIA_TYPE', title: 'Invalid Request', answer: 'JSON required', steps: 'Content-Type must be application/json.' },
      415
    );
  }

  // Best-effort per-instance concurrency guard (not distributed)
  if (activeInFlight >= MAX_CONCURRENT_REQUESTS) {
    return safeJson(
      { error: 'CONCURRENCY_LIMIT', title: 'Busy', answer: 'Please retry shortly', steps: 'The solver is currently handling the maximum number of concurrent requests.' },
      429
    );
  }

  // Best-effort per-instance burst limiter using origin+client header bucket without storing raw IP long-term
  const rawBucket = (req.headers.get('x-forwarded-for') || 'local').split(',')[0].trim();
  const bucketKey = rawBucket.slice(0, 64);
  if (!checkBestEffortInstanceLimit(bucketKey)) {
    return safeJson(
      { error: 'RATE_LIMIT', title: 'Rate Limit', answer: 'Please retry in a minute', steps: 'Too many solver requests were received in a short period.' },
      429
    );
  }

  // Read bounded request body
  const rawBody = await readBoundedBody(req, MAX_AI_BODY_BYTES);
  if (rawBody === null) {
    return safeJson(
      { error: 'PAYLOAD_TOO_LARGE', title: 'Request Too Large', answer: 'Shorten input', steps: `Maximum request size is ${MAX_AI_BODY_BYTES} bytes.` },
      413
    );
  }

  let body: Record<string, unknown>;
  try {
    const parsedBody = JSON.parse(rawBody || '{}');
    if (!parsedBody || typeof parsedBody !== 'object' || Array.isArray(parsedBody)) {
      throw new Error('Invalid JSON object');
    }
    body = parsedBody as Record<string, unknown>;
  } catch {
    return safeJson(
      { error: 'INVALID_JSON', title: 'Invalid Request', answer: 'Malformed JSON', steps: 'Provide a valid JSON payload containing a query string.' },
      400
    );
  }

  // Strict schema validation
  const allowedKeys = new Set(['query', 'consent']);
  for (const key of Object.keys(body)) {
    if (!allowedKeys.has(key)) {
      return safeJson(
        { error: 'INVALID_SCHEMA', title: 'Invalid Request', answer: 'Unexpected field', steps: 'Only the query and consent fields are accepted.' },
        400
      );
    }
  }

  if (body.consent !== true) {
    return safeJson(
      { error: 'CONSENT_REQUIRED', title: 'Consent Required', answer: 'Confirmation needed', steps: 'Explicit user confirmation is required before sending text to external AI providers.' },
      400
    );
  }

  const query = typeof body.query === 'string' ? body.query.trim() : '';
  if (!query) {
    return safeJson(
      { error: 'EMPTY_QUERY', title: 'Invalid Request', answer: 'Empty query', steps: 'Provide a non-empty text snippet to evaluate.' },
      400
    );
  }

  if (query.length > MAX_AI_QUERY_LENGTH) {
    return safeJson(
      { error: 'QUERY_TOO_LONG', title: 'Query Too Long', answer: 'Shorten snippet', steps: `External AI queries are limited to ${MAX_AI_QUERY_LENGTH} characters.` },
      400
    );
  }

  // NOTE: Cross-user shared server-side cache was intentionally removed so one
  // user's submitted text or calculation response is never served to another user.

  const groqApiKey = process.env.GROQ_API_KEY;
  const geminiApiKey = process.env.GEMINI_API_KEY;
  if (!groqApiKey && !geminiApiKey) {
    return safeJson(
      {
        isSolvable: false,
        title: 'Provider Unavailable',
        answer: 'Not configured',
        steps: 'External AI providers are not configured for this deployment.',
        error: 'AI_UNAVAILABLE',
      },
      503
    );
  }

  activeInFlight++;
  try {
    // Tier 1: Primary Solver via Groq (single bounded attempt, no retry loop on 4xx)
    if (groqApiKey) {
      const groq = new Groq({ apiKey: groqApiKey });
      try {
        const completion = await withTimeout(
          groq.chat.completions.create({
            model: 'llama-3.3-70b-versatile',
            messages: [
              {
                role: 'system',
                content:
                  "You are SolveHub's quantitative aptitude engine. Return STRICT JSON with keys: isSolvable (boolean), problemType (string), title (string), answer (string), steps (string), matchedCalculatorSlug (string or null). Keep steps concise in 1 to 2 sentences.",
              },
              {
                role: 'user',
                content: query,
              },
            ],
            response_format: { type: 'json_object' },
            temperature: 0.1,
            max_completion_tokens: 300,
          }),
          PROVIDER_TIMEOUT_MS
        );

        const rawContent = completion.choices[0]?.message?.content;
        if (rawContent) {
          const sanitized = sanitizeSolverResponse(cleanJsonParse(rawContent));
          if (sanitized) {
            return safeJson(sanitized, 200);
          }
        }
      } catch (err: unknown) {
        const statusCode =
          typeof (err as { status?: unknown })?.status === 'number'
            ? (err as { status: number }).status
            : 'error';
        // Do not log user query or provider response bodies
        console.warn(`[SolveHub AI] Primary provider unavailable (${statusCode})`);
      }
    }

    // Tier 2: Fallback Solver via Google Gemini (single bounded attempt)
    if (geminiApiKey) {
      const ai = new GoogleGenAI({ apiKey: geminiApiKey });
      const responseSchema = {
        type: Type.OBJECT,
        properties: {
          isSolvable: { type: Type.BOOLEAN },
          problemType: { type: Type.STRING },
          title: { type: Type.STRING },
          answer: { type: Type.STRING },
          steps: { type: Type.STRING },
          matchedCalculatorSlug: { type: Type.STRING },
        },
        required: ['isSolvable', 'title', 'answer', 'steps'],
      };

      try {
        const response = await withTimeout(
          ai.models.generateContent({
            model: 'gemini-2.0-flash',
            contents: query,
            config: {
              systemInstruction:
                "You are SolveHub's quantitative aptitude and mathematical reasoning engine. Return STRICT JSON conforming to the schema. Keep steps to 1 to 2 concise sentences.",
              responseMimeType: 'application/json',
              responseSchema,
              maxOutputTokens: 220,
              temperature: 0.1,
            },
          }),
          PROVIDER_TIMEOUT_MS
        );

        if (response && response.text) {
          const sanitized = sanitizeSolverResponse(cleanJsonParse(response.text));
          if (sanitized) {
            return safeJson(sanitized, 200);
          }
        }
      } catch (err: unknown) {
        const statusCode =
          typeof (err as { status?: unknown })?.status === 'number'
            ? (err as { status: number }).status
            : 'error';
        console.warn(`[SolveHub AI] Fallback provider unavailable (${statusCode})`);
      }
    }

    return safeJson(
      {
        isSolvable: false,
        title: 'Service Notice',
        answer: 'Please retry later',
        steps: 'External AI solving is temporarily unavailable. Standard calculations continue to work locally.',
        error: 'PROVIDER_UNAVAILABLE',
      },
      503
    );
  } catch {
    console.warn('[SolveHub AI] Request failed');
    return safeJson(
      {
        isSolvable: false,
        title: 'Solver Notice',
        answer: 'Could not evaluate',
        steps: 'The service is temporarily unavailable. Standard calculations continue to work locally.',
        error: 'SERVICE_NOTICE',
      },
      500
    );
  } finally {
    activeInFlight = Math.max(0, activeInFlight - 1);
  }
}
