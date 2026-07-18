import {
  DEFAULT_WHEEL_STATE,
  MAX_OPTION_LENGTH,
  MAX_SHARE_OPTIONS,
  MAX_WHEEL_OPTIONS,
} from './presets';
import type { WheelMode, WheelState } from './wheel-state';

const DEFAULT_TITLE = DEFAULT_WHEEL_STATE.title;

function toBase64(value: string): string {
  if (typeof btoa === 'function') {
    return btoa(value);
  }

  if (typeof Buffer !== 'undefined') {
    return Buffer.from(value, 'binary').toString('base64');
  }

  throw new Error('Base64 encoding is not available in this environment.');
}

function fromBase64(value: string): string {
  if (typeof atob === 'function') {
    return atob(value);
  }

  if (typeof Buffer !== 'undefined') {
    return Buffer.from(value, 'base64').toString('binary');
  }

  throw new Error('Base64 decoding is not available in this environment.');
}

function toBase64Url(value: string): string {
  return value.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(value: string): string {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padding = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));

  return normalized + padding;
}

export function normalizeOption(option: string): string {
  return option.trim().slice(0, MAX_OPTION_LENGTH);
}

export function sanitizeOptions(options: unknown, maxOptions = MAX_WHEEL_OPTIONS): string[] {
  if (!Array.isArray(options)) {
    return [];
  }

  const seen = new Set<string>();
  const clean: string[] = [];

  for (const value of options) {
    if (typeof value !== 'string') {
      continue;
    }

    const option = normalizeOption(value);

    if (!option || seen.has(option)) {
      continue;
    }

    seen.add(option);
    clean.push(option);

    if (clean.length >= maxOptions) {
      break;
    }
  }

  return clean;
}

export function sanitizeTitle(title: unknown): string {
  if (typeof title !== 'string') {
    return DEFAULT_TITLE;
  }

  const clean = title.trim().slice(0, 24);

  return clean || DEFAULT_TITLE;
}

export function sanitizeMode(value: unknown): WheelMode {
  return value === 'remove' ? 'remove' : 'retain';
}

export function encodeWheelState(state: WheelState): string | null {
  const options = sanitizeOptions(state.options, MAX_WHEEL_OPTIONS);

  if (options.length !== state.options.length || options.length > MAX_SHARE_OPTIONS) {
    return null;
  }

  const json = JSON.stringify({
    title: sanitizeTitle(state.title),
    options,
    mode: sanitizeMode(state.mode),
  });

  return toBase64Url(toBase64(encodeURIComponent(json)));
}

export function decodeWheelState(value?: string | string[] | null): WheelState | null {
  const rawValue = Array.isArray(value) ? value[0] : value;

  if (!rawValue) {
    return null;
  }

  try {
    const decoded = decodeURIComponent(fromBase64(fromBase64Url(rawValue)));
    const parsed: unknown = JSON.parse(decoded);

    if (Array.isArray(parsed)) {
      const options = sanitizeOptions(parsed, MAX_SHARE_OPTIONS);

      return options.length >= 2
        ? {
            title: DEFAULT_TITLE,
            options,
            mode: 'retain',
          }
        : null;
    }

    if (parsed && typeof parsed === 'object') {
      const candidate = parsed as Partial<WheelState>;
      const options = sanitizeOptions(candidate.options, MAX_SHARE_OPTIONS);

      return options.length >= 2
        ? {
            title: sanitizeTitle(candidate.title),
            options,
            mode: sanitizeMode(candidate.mode),
          }
        : null;
    }
  } catch {
    return null;
  }

  return null;
}
