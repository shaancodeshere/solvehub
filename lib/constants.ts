/**
 * Verified canonical deployment origin (no unverified custom domains).
 * Override via NEXT_PUBLIC_APP_ORIGIN only with an owned HTTPS origin.
 */
function resolveAppOrigin(): string {
  const raw = process.env.NEXT_PUBLIC_APP_ORIGIN?.trim();
  if (raw) {
    try {
      const parsed = new URL(raw);
      if (parsed.protocol === 'https:' && parsed.hostname !== 'solvehub.app') {
        return parsed.origin;
      }
    } catch {
      // Fall back to verified Vercel deployment origin
    }
  }
  return 'https://solvehub-mu.vercel.app';
}

export const APP_ORIGIN = resolveAppOrigin();
export const APP_DISPLAY_HOST = new URL(APP_ORIGIN).host;

/**
 * Feedback link is intentionally disabled (null) unless a verified HTTPS
 * URL or confirmed non-solvehub.app mailto destination is explicitly configured.
 */
function resolveFeedbackUrl(): string | null {
  const raw = process.env.NEXT_PUBLIC_FEEDBACK_URL?.trim();
  if (!raw) return null;
  if (raw.toLowerCase().includes('solvehub.app')) return null;
  if (raw.startsWith('https://')) {
    try {
      new URL(raw);
      return raw;
    } catch {
      return null;
    }
  }
  if (raw.startsWith('mailto:') && /^mailto:[^@\s]+@[^@\s]+\.[^@\s]+/.test(raw)) {
    return raw;
  }
  return null;
}

export const FEEDBACK_URL = resolveFeedbackUrl();

/**
 * Public external AI solver flag.
 * Defaults to false so external AI calls remain disabled during the Reddit pilot.
 */
export const ENABLE_PUBLIC_AI_SOLVER =
  process.env.NEXT_PUBLIC_ENABLE_AI_SOLVER === 'true';

/** Safety & resource limits */
export const MAX_EXPRESSION_LENGTH = 256;
export const MAX_EXPRESSION_TOKENS = 128;
export const MAX_EXPRESSION_DEPTH = 32;
export const MAX_EXPONENT_ABS = 1000;

export const MAX_SHARED_HASH_LENGTH = 16_384;
export const MAX_SHARED_TEXT_LENGTH = 20_000;
export const MAX_SHARED_LINES = 500;

export const MAX_CANVAS_LINES = 1_000;

export const MAX_AI_QUERY_LENGTH = 1_000;
export const MAX_AI_BODY_BYTES = 4_096;

/** Centralized inventory of SolveHub browser storage keys */
export const SOLVEHUB_LOCAL_STORAGE_KEYS = [
  'solvehub_canvas_tabs_v1',
  'solvehub_active_canvas',
  'solvehub_canvas_history',
  'solvehub_active_calculator_output',
  'solvehub_sidebar_open',
  'solvehub_scratchpad',
  'solvehub_mode',
  'theme',
] as const;

export const SOLVEHUB_SESSION_STORAGE_KEYS = ['solvehub_booted'] as const;
