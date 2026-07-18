import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import WheelApp from '../../components/WheelApp';

const state = {
  title: '测试转盘',
  options: ['甲', '乙'],
  mode: 'retain' as const,
};

describe('WheelApp', () => {
  it('renders the brand, wheel, quick links, and editor in order', () => {
    const markup = renderToStaticMarkup(<WheelApp initialState={state} />);

    expect(markup).toContain('aria-label="大转盘"');
    expect(markup).toContain('>大转盘</p>');
    expect(markup).toContain('>随机好运，一键开启</p>');
    expect(markup.indexOf('aria-label="大转盘"')).toBeLessThan(
      markup.indexOf('aria-label="随机选择大转盘"'),
    );
    expect(markup.indexOf('aria-labelledby="quick-scenario-heading"')).toBeGreaterThan(
      markup.indexOf('aria-label="随机选择大转盘"'),
    );
    expect(markup.indexOf('aria-label="转盘标题"')).toBeGreaterThan(
      markup.indexOf('aria-labelledby="quick-scenario-heading"'),
    );
  });
});
