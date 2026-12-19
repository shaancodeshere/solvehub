import LZString from 'lz-string';
import {
  MAX_SHARED_HASH_LENGTH,
  MAX_SHARED_LINES,
  MAX_SHARED_TEXT_LENGTH,
} from './constants';

export interface SharedPayloadResult {
  ok: boolean;
  content: string | null;
  lineCount: number;
  error?: string;
}

/**
 * Encodes canvas text into an LZ-compressed URI-safe component string.
 * Enforces size limits before encoding.
 */
export function encodeCanvasState(text: string): string {
  if (!text) return '';
  const bounded = text.slice(0, MAX_SHARED_TEXT_LENGTH);
  return LZString.compressToEncodedURIComponent(bounded);
}

/**
 * Strips non-printable control characters while preserving tabs and newlines.
 */
function stripUnsafeControlChars(input: string): string {
  return input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
}

/**
 * Safely decodes and validates an LZ-compressed shared canvas payload.
 * Never throws and enforces compressed length, decompressed length, and line limits.
 */
export function validateSharedCanvasPayload(
  hashOrPayload: string
): SharedPayloadResult {
  if (!hashOrPayload || typeof hashOrPayload !== 'string') {
    return { ok: false, content: null, lineCount: 0, error: 'Empty shared link payload.' };
  }

  let payload = hashOrPayload.trim();
  if (payload.startsWith('#')) {
    payload = payload.slice(1);
  }
  if (payload.startsWith('c=')) {
    payload = payload.slice(2);
  }

  if (!payload) {
    return { ok: false, content: null, lineCount: 0, error: 'Empty shared link payload.' };
  }

  if (payload.length > MAX_SHARED_HASH_LENGTH) {
    return {
      ok: false,
      content: null,
      lineCount: 0,
      error: 'Shared link payload exceeds the maximum allowed size.',
    };
  }

  // Only allow URL-safe characters produced by compressToEncodedURIComponent
  if (!/^[A-Za-z0-9+\-$]+$/.test(payload)) {
    return {
      ok: false,
      content: null,
      lineCount: 0,
      error: 'Shared link contains invalid characters.',
    };
  }

  try {
    const decompressed = LZString.decompressFromEncodedURIComponent(payload);
    if (typeof decompressed !== 'string' || decompressed.length === 0) {
      return {
        ok: false,
        content: null,
        lineCount: 0,
        error: 'Shared link could not be decoded (corrupted or unsupported format).',
      };
    }

    if (decompressed.length > MAX_SHARED_TEXT_LENGTH) {
      return {
        ok: false,
        content: null,
        lineCount: 0,
        error: 'Shared sheet exceeds the maximum allowed text length (20,000 characters).',
      };
    }

    const sanitized = stripUnsafeControlChars(decompressed).replace(/\r\n/g, '\n');
    const lines = sanitized.split('\n');
    if (lines.length > MAX_SHARED_LINES) {
      return {
        ok: false,
        content: null,
        lineCount: lines.length,
        error: `Shared sheet exceeds the maximum allowed line count (${MAX_SHARED_LINES} lines).`,
      };
    }

    return {
      ok: true,
      content: sanitized,
      lineCount: lines.length,
    };
  } catch {
    return {
      ok: false,
      content: null,
      lineCount: 0,
      error: 'Shared link failed to decode safely.',
    };
  }
}

/**
 * Backward-compatible helper returning validated decoded text or null.
 */
export function decodeCanvasState(hashOrPayload: string): string | null {
  const result = validateSharedCanvasPayload(hashOrPayload);
  return result.ok ? result.content : null;
}
