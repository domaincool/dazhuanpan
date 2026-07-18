import { describe, expect, it } from 'vitest';
import {
  createPayloadHash,
  generateShareCode,
  isScenarioBaseline,
  normalizeShareRequest,
  parseStoredWheelState,
  SHARE_CODE_PATTERN,
} from '../../lib/share-state';

describe('share state', () => {
  it('normalizes valid input and removes duplicate options', () => {
    const result = normalizeShareRequest({
      scenarioSlug: 'custom',
      state: { title: '  今晚吃什么  ', options: ['火锅', '火锅', '烧烤'], mode: 'retain' },
    });

    expect(result).toEqual({
      ok: true,
      value: {
        scenarioSlug: 'custom',
        state: { title: '今晚吃什么', options: ['火锅', '烧烤'], mode: 'retain' },
      },
    });
  });

  it('rejects invalid modes, excessive options and obvious personal data', () => {
    expect(normalizeShareRequest({
      scenarioSlug: 'custom',
      state: { title: '测试', options: ['甲', '乙'], mode: 'future' },
    })).toMatchObject({ ok: false, status: 400 });

    expect(normalizeShareRequest({
      scenarioSlug: 'custom',
      state: {
        title: '测试',
        options: Array.from({ length: 16 }, (_, index) => `选项${index}`),
        mode: 'retain',
      },
    })).toMatchObject({ ok: false, status: 400 });

    expect(normalizeShareRequest({
      scenarioSlug: 'custom',
      state: { title: '联系电话', options: ['13800138000', '其他'], mode: 'retain' },
    })).toMatchObject({ ok: false, status: 422 });
  });

  it('recognizes only exact clean scenario baselines', () => {
    expect(isScenarioBaseline({
      title: '吃什么转盘',
      options: ['火锅', '烧烤', '麻辣烫', '汉堡炸鸡', '兰州拉面', '饺子馄饨', '轻食沙拉', '日料寿司', '自己做饭'],
      mode: 'retain',
    }, 'what-to-eat')).toBe(true);

    expect(isScenarioBaseline({
      title: '改过的吃什么转盘',
      options: ['沙县小吃', '麦当劳'],
      mode: 'retain',
    }, 'what-to-eat')).toBe(false);
    expect(isScenarioBaseline({ title: '测试', options: ['甲', '乙'], mode: 'retain' }, 'custom')).toBe(false);
  });

  it('creates stable hashes and ten-character random codes', async () => {
    const value = {
      scenarioSlug: 'custom',
      state: { title: '测试', options: ['甲', '乙'], mode: 'remove' as const },
    };

    expect(await createPayloadHash(value)).toBe(await createPayloadHash(value));
    expect(await createPayloadHash(value)).not.toBe(await createPayloadHash({
      ...value,
      state: { ...value.state, mode: 'retain' },
    }));

    const codes = Array.from({ length: 10 }, generateShareCode);
    expect(codes.every((code) => SHARE_CODE_PATTERN.test(code))).toBe(true);
    expect(new Set(codes).size).toBe(10);
  });

  it('accepts only complete stored wheel payloads', () => {
    expect(parseStoredWheelState({ title: '测试', options: ['甲', '乙'], mode: 'remove' }))
      .toEqual({ title: '测试', options: ['甲', '乙'], mode: 'remove' });
    expect(parseStoredWheelState({ title: '测试', options: ['甲'], mode: 'remove' })).toBeNull();
  });
});
