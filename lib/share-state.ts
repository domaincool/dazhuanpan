import { MAX_OPTION_LENGTH, MAX_SHARE_OPTIONS } from './presets';
import { getScenario, toWheelState } from './scenarios';
import { sanitizeOptions, sanitizeTitle } from './url-codec';
import type { WheelState } from './wheel-state';

export const SHARE_CODE_PATTERN = /^[A-Za-z0-9_-]{10}$/;
export const SHARE_TTL_MS = 365 * 24 * 60 * 60 * 1000;

const SHARE_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const REPORT_REASONS = ['privacy', 'abuse', 'illegal', 'other'] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

export type NormalizedShare = {
  scenarioSlug: string;
  state: WheelState;
};

export type ShareRequestResult =
  | { ok: true; value: NormalizedShare }
  | { ok: false; status: 400 | 422; message: string };

function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function hasPolicyViolation(values: string[]): boolean {
  const patterns = [
    /[\u0000-\u001f\u007f]/,
    /<[^>]+>/,
    /(?:https?:\/\/|www\.)/i,
    /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,
    /(?:^|\D)1[3-9]\d{9}(?:$|\D)/,
    /(?:^|\D)\d{17}[\dXx](?:$|\D)/,
  ];

  return values.some((value) => patterns.some((pattern) => pattern.test(value)));
}

export function normalizeShareRequest(value: unknown): ShareRequestResult {
  if (!isObject(value) || !isObject(value.state) || typeof value.scenarioSlug !== 'string') {
    return { ok: false, status: 400, message: '分享数据格式错误' };
  }

  const scenarioSlug = value.scenarioSlug;
  if (scenarioSlug !== 'custom' && !getScenario(scenarioSlug)) {
    return { ok: false, status: 400, message: '未知场景' };
  }

  const { title, options, mode } = value.state;
  if (typeof title !== 'string' || title.trim().length > 24) {
    return { ok: false, status: 400, message: '标题格式错误' };
  }
  if (!Array.isArray(options) || options.length < 2 || options.length > MAX_SHARE_OPTIONS) {
    return { ok: false, status: 400, message: '分享选项必须为 2 至 15 项' };
  }
  if (options.some((option) =>
    typeof option !== 'string' || !option.trim() || option.trim().length > MAX_OPTION_LENGTH)) {
    return { ok: false, status: 400, message: '选项格式错误' };
  }
  if (mode !== 'retain' && mode !== 'remove') {
    return { ok: false, status: 400, message: '抽取模式错误' };
  }

  const state: WheelState = {
    title: sanitizeTitle(title),
    options: sanitizeOptions(options, MAX_SHARE_OPTIONS),
    mode,
  };
  if (state.options.length < 2) {
    return { ok: false, status: 400, message: '至少需要两个不同选项' };
  }
  if (hasPolicyViolation([state.title, ...state.options])) {
    return { ok: false, status: 422, message: '当前内容无法生成公开链接' };
  }

  return { ok: true, value: { scenarioSlug, state } };
}

export function parseStoredWheelState(value: unknown): WheelState | null {
  if (!isObject(value)) return null;

  const result = normalizeShareRequest({ scenarioSlug: 'custom', state: value });
  return result.ok ? result.value.state : null;
}

export function isScenarioBaseline(state: WheelState, scenarioSlug: string): boolean {
  const scenario = getScenario(scenarioSlug);
  if (!scenario) return false;

  const baseline = toWheelState(scenario);
  return state.title === baseline.title
    && state.mode === baseline.mode
    && state.options.length === baseline.options.length
    && state.options.every((option, index) => option === baseline.options[index]);
}

export async function createPayloadHash(value: NormalizedShare): Promise<string> {
  const encoded = new TextEncoder().encode(JSON.stringify({ version: 1, ...value }));
  const digest = await crypto.subtle.digest('SHA-256', encoded);

  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function generateShareCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, (byte) => SHARE_ALPHABET[byte & 63]).join('');
}

export function isReportReason(value: unknown): value is ReportReason {
  return typeof value === 'string' && REPORT_REASONS.includes(value as ReportReason);
}
