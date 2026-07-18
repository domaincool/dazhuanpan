import { describe, expect, it } from 'vitest';
import { decodeWheelState, encodeWheelState } from '../../lib/url-codec';

function encodeLegacy(value: unknown): string {
  return Buffer.from(encodeURIComponent(JSON.stringify(value)), 'binary').toString('base64url');
}

describe('wheel URL codec', () => {
  it('defaults legacy object links to retain mode', () => {
    const state = decodeWheelState(encodeLegacy({ title: '老链接', options: ['甲', '乙'] }));

    expect(state).toEqual({ title: '老链接', options: ['甲', '乙'], mode: 'retain' });
  });

  it('continues to decode legacy array links', () => {
    const state = decodeWheelState(encodeLegacy(['甲', '乙']));

    expect(state).toEqual({ title: '今天吃什么？', options: ['甲', '乙'], mode: 'retain' });
  });

  it('round-trips remove mode', () => {
    const encoded = encodeWheelState({ title: '点名', options: ['甲', '乙'], mode: 'remove' });

    expect(encoded).not.toBeNull();
    expect(decodeWheelState(encoded)).toEqual({ title: '点名', options: ['甲', '乙'], mode: 'remove' });
  });

  it('defaults unknown modes to retain', () => {
    const state = decodeWheelState(encodeLegacy({ title: '未知模式', options: ['甲', '乙'], mode: 'future' }));

    expect(state?.mode).toBe('retain');
  });

  it('refuses to encode more than fifteen share options', () => {
    const options = Array.from({ length: 16 }, (_, index) => `选项 ${index}`);

    expect(encodeWheelState({ title: '太多', options, mode: 'retain' })).toBeNull();
  });
});
