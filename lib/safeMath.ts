import {
  MAX_EXPONENT_ABS,
  MAX_EXPRESSION_DEPTH,
  MAX_EXPRESSION_LENGTH,
  MAX_EXPRESSION_TOKENS,
} from './constants';

type Token =
  | { type: 'number'; value: number }
  | { type: 'ident'; name: string }
  | { type: 'op'; op: '+' | '-' | '*' | '/' | '%' | '**' }
  | { type: 'lparen' }
  | { type: 'rparen' };

const FORBIDDEN_IDENTIFIERS = new Set([
  '__proto__',
  'prototype',
  'constructor',
  'window',
  'document',
  'global',
  'globalThis',
  'process',
  'Function',
  'eval',
  'fetch',
  'XMLHttpRequest',
  'localStorage',
  'sessionStorage',
  'indexedDB',
  'alert',
  'confirm',
  'prompt',
]);

/**
 * Tokenizes a pure arithmetic expression. Rejects quotes, semicolons,
 * property access (e.g. a.b), brackets, braces, commas, assignments,
 * bitwise operators, and arbitrary characters.
 */
function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    // Skip whitespace
    if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') {
      i++;
      continue;
    }

    if (tokens.length >= MAX_EXPRESSION_TOKENS) {
      throw new Error('Expression is too complex (token limit exceeded)');
    }

    // Parentheses
    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }

    // Operators
    if (ch === '*') {
      if (input[i + 1] === '*') {
        tokens.push({ type: 'op', op: '**' });
        i += 2;
      } else {
        tokens.push({ type: 'op', op: '*' });
        i++;
      }
      continue;
    }
    if (ch === '^') {
      tokens.push({ type: 'op', op: '**' });
      i++;
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '/' || ch === '%') {
      tokens.push({ type: 'op', op: ch });
      i++;
      continue;
    }

    // Numbers: integer, decimal, optional scientific exponent (e.g. 1e5, 2.5e-3)
    if ((ch >= '0' && ch <= '9') || (ch === '.' && i + 1 < input.length && input[i + 1] >= '0' && input[i + 1] <= '9')) {
      const start = i;
      let sawDot = false;

      while (i < input.length) {
        const c = input[i];
        if (c >= '0' && c <= '9') {
          i++;
        } else if (c === '.' && !sawDot) {
          sawDot = true;
          i++;
        } else {
          break;
        }
      }

      if (i < input.length && (input[i] === 'e' || input[i] === 'E')) {
        const expStart = i;
        i++;
        if (i < input.length && (input[i] === '+' || input[i] === '-')) {
          i++;
        }
        const digitStart = i;
        while (i < input.length && input[i] >= '0' && input[i] <= '9') {
          i++;
        }
        if (i === digitStart) {
          throw new Error('Malformed exponent in number');
        }
        const expVal = parseInt(input.slice(digitStart, i), 10);
        if (!Number.isFinite(expVal) || Math.abs(expVal) > 300) {
          throw new Error('Exponent out of safe range');
        }
        void expStart;
      }

      // Reject trailing dot followed by identifier (e.g. "1.toString")
      if (i < input.length && input[i] === '.') {
        throw new Error('Invalid numeric syntax');
      }

      const rawNum = input.slice(start, i);
      const value = Number(rawNum);
      if (!Number.isFinite(value)) {
        throw new Error(`Invalid number literal: ${rawNum}`);
      }
      tokens.push({ type: 'number', value });
      continue;
    }

    // Identifiers (variables in scope only; no property access or calls)
    if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_') {
      const start = i;
      while (
        i < input.length &&
        ((input[i] >= 'a' && input[i] <= 'z') ||
          (input[i] >= 'A' && input[i] <= 'Z') ||
          (input[i] >= '0' && input[i] <= '9') ||
          input[i] === '_')
      ) {
        i++;
      }
      const name = input.slice(start, i);
      if (FORBIDDEN_IDENTIFIERS.has(name)) {
        throw new Error(`Disallowed identifier: ${name}`);
      }
      tokens.push({ type: 'ident', name });
      continue;
    }

    throw new Error(`Unsupported character in expression: ${ch}`);
  }

  return tokens;
}

/**
 * Deterministic recursive-descent arithmetic evaluator.
 * Zero eval(), zero Function(), bounded length/tokens/recursion depth.
 *
 * Grammar:
 *   expr     := additive
 *   additive := mult (('+' | '-') mult)*
 *   mult     := unary (('*' | '/' | '%') unary)*
 *   unary    := ('+' | '-') unary | power
 *   power    := primary ('**' unary)?
 *   primary  := NUMBER | IDENT | '(' expr ')'
 */
export function safeEvaluateMath(
  expression: string,
  scope: Record<string, number> = {}
): number {
  if (typeof expression !== 'string') {
    throw new Error('Expression must be a string');
  }
  const trimmed = expression.trim();
  if (!trimmed) {
    throw new Error('Expression is empty');
  }
  if (trimmed.length > MAX_EXPRESSION_LENGTH) {
    throw new Error('Expression exceeds maximum allowed length');
  }

  const tokens = tokenize(trimmed);
  if (tokens.length === 0) {
    throw new Error('Expression is empty');
  }

  let pos = 0;

  const peek = (): Token | undefined => tokens[pos];
  const consume = (): Token => tokens[pos++];

  const lookupVariable = (name: string): number => {
    if (FORBIDDEN_IDENTIFIERS.has(name)) {
      throw new Error(`Unknown variable: ${name}`);
    }
    if (Object.prototype.hasOwnProperty.call(scope, name)) {
      const val = scope[name];
      if (typeof val === 'number' && Number.isFinite(val)) return val;
    }
    const lower = name.toLowerCase();
    if (
      !FORBIDDEN_IDENTIFIERS.has(lower) &&
      Object.prototype.hasOwnProperty.call(scope, lower)
    ) {
      const val = scope[lower];
      if (typeof val === 'number' && Number.isFinite(val)) return val;
    }
    throw new Error(`Unknown variable: ${name}`);
  };

  const parsePrimary = (depth: number): number => {
    if (depth > MAX_EXPRESSION_DEPTH) {
      throw new Error('Expression nesting is too deep');
    }
    const tok = peek();
    if (!tok) {
      throw new Error('Unexpected end of expression');
    }

    if (tok.type === 'number') {
      consume();
      return tok.value;
    }

    if (tok.type === 'ident') {
      consume();
      // Disallow function-call syntax like foo(...)
      if (peek()?.type === 'lparen') {
        throw new Error(`Function calls are not permitted: ${tok.name}()`);
      }
      return lookupVariable(tok.name);
    }

    if (tok.type === 'lparen') {
      consume();
      const value = parseAdditive(depth + 1);
      const next = consume();
      if (!next || next.type !== 'rparen') {
        throw new Error('Unmatched opening parenthesis');
      }
      return value;
    }

    throw new Error('Unexpected token in expression');
  };

  const parsePower = (depth: number): number => {
    const base = parsePrimary(depth);
    const tok = peek();
    if (tok && tok.type === 'op' && tok.op === '**') {
      consume();
      const exp = parseUnary(depth + 1);
      if (!Number.isFinite(exp) || Math.abs(exp) > MAX_EXPONENT_ABS) {
        throw new Error('Exponent out of safe range');
      }
      const res = Math.pow(base, exp);
      if (!Number.isFinite(res)) {
        throw new Error('Result out of safe numeric range');
      }
      return res;
    }
    return base;
  };

  const parseUnary = (depth: number): number => {
    if (depth > MAX_EXPRESSION_DEPTH) {
      throw new Error('Expression nesting is too deep');
    }
    const tok = peek();
    if (tok && tok.type === 'op' && (tok.op === '+' || tok.op === '-')) {
      consume();
      const val = parseUnary(depth + 1);
      return tok.op === '-' ? -val : val;
    }
    return parsePower(depth);
  };

  const parseMultiplicative = (depth: number): number => {
    let left = parseUnary(depth);
    while (true) {
      const tok = peek();
      if (!tok || tok.type !== 'op' || (tok.op !== '*' && tok.op !== '/' && tok.op !== '%')) {
        break;
      }
      consume();
      const right = parseUnary(depth);
      if (tok.op === '*') {
        left = left * right;
      } else if (tok.op === '/') {
        if (right === 0) {
          throw new Error('Division by zero');
        }
        left = left / right;
      } else {
        if (right === 0) {
          throw new Error('Modulo by zero');
        }
        left = left % right;
      }
      if (!Number.isFinite(left)) {
        throw new Error('Result out of safe numeric range');
      }
    }
    return left;
  };

  const parseAdditive = (depth: number): number => {
    let left = parseMultiplicative(depth);
    while (true) {
      const tok = peek();
      if (!tok || tok.type !== 'op' || (tok.op !== '+' && tok.op !== '-')) {
        break;
      }
      consume();
      const right = parseMultiplicative(depth);
      left = tok.op === '+' ? left + right : left - right;
      if (!Number.isFinite(left)) {
        throw new Error('Result out of safe numeric range');
      }
    }
    return left;
  };

  const result = parseAdditive(0);
  if (pos !== tokens.length) {
    throw new Error('Unexpected trailing tokens in expression');
  }
  if (typeof result !== 'number' || Number.isNaN(result) || !Number.isFinite(result)) {
    throw new Error('Expression evaluated to an invalid number');
  }

  return Object.is(result, -0) ? 0 : result;
}

/**
 * Checks whether a numeric string uses an ambiguous or non-US decimal comma
 * format (e.g. "12,50" or "1.234,56") instead of US grouping ("12,000" or "12,000.50").
 */
export function hasAmbiguousDecimalComma(raw: string): boolean {
  const cleaned = raw.replace(/[$€£₹¥\s]|CAD|GBP|EUR|INR|JPY|AED|USD/gi, '');
  if (!cleaned.includes(',')) return false;

  // European format with dot thousands and comma decimal: e.g. 1.234,56
  if (/^\d{1,3}(?:\.\d{3})+,\d{1,2}$/.test(cleaned)) {
    return true;
  }

  // Standard US thousands grouping: 1,000 or 12,000.50 (allow Indian 1,20,000 too)
  const usGrouped = /^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/;
  const indianGrouped = /^\d{1,2}(?:,\d{2})*,\d{3}(?:\.\d+)?$/;
  if (usGrouped.test(cleaned) || indianGrouped.test(cleaned)) {
    return false;
  }

  // Any other comma pattern (e.g., "12,50", "1,5", "12,34") is ambiguous
  return true;
}

/**
 * Neutralizes CSV formula-injection prefixes on non-numeric strings.
 */
export function sanitizeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  const isPureNumber = /^-?\d+(?:\.\d+)?$/.test(str.trim());
  const safeStr =
    !isPureNumber && /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safeStr.replace(/"/g, '""')}"`;
}
