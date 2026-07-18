import { describe, expect, it } from 'vitest';
import { getTerminalOption, removeSelectedOption } from '../../lib/wheel-session';

describe('wheel session', () => {
  it('removes only the selected option when continuing', () => {
    expect(removeSelectedOption(['甲', '乙', '丙'], '乙')).toEqual(['甲', '丙']);
  });

  it('returns the last option only when one option remains', () => {
    expect(getTerminalOption(['甲', '乙'])).toBeNull();
    expect(getTerminalOption(['甲'])).toBe('甲');
  });
});
