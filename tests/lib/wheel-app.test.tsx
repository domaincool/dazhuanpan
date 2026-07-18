import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import WheelApp from '../../components/WheelApp';

const state = {
  title: '测试转盘',
  options: ['甲', '乙'],
  mode: 'retain' as const,
};

const terminalState = {
  title: '最后一个',
  options: ['甲'],
  mode: 'remove' as const,
};

describe('WheelApp', () => {
  it('renders the brand, wheel, quick links, and editor in order', () => {
    const markup = renderToStaticMarkup(<WheelApp initialState={state} />);

    expect(markup).toContain('aria-label="大转盘"');
    expect(markup).toContain('class="pb-5 text-center lg:pb-5"');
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
    expect(markup.indexOf('aria-labelledby="quick-scenario-heading"')).toBeGreaterThan(
      markup.indexOf('>开始旋转</button>'),
    );
  });

  it('renders quick links after the terminal reset action', () => {
    const markup = renderToStaticMarkup(<WheelApp initialState={terminalState} />);

    expect(markup.indexOf('aria-labelledby="quick-scenario-heading"')).toBeGreaterThan(
      markup.indexOf('>重新开始</button>'),
    );
  });

  it('uses a flex-height layout beneath the brand', () => {
    const markup = renderToStaticMarkup(<WheelApp initialState={state} />);

    expect(markup).toContain(
      'class="mx-auto flex min-h-[calc(100dvh-2rem)] w-full max-w-5xl flex-col"',
    );
    expect(markup).toContain(
      'class="mx-auto flex w-full flex-1 flex-col gap-6 md:max-w-2xl lg:grid lg:max-w-none lg:grid-cols-[minmax(0,1.08fr)_minmax(22rem,0.92fr)] lg:items-center lg:gap-10"',
    );
    expect(markup).toContain('class="flex flex-col items-center gap-5 lg:gap-4"');
  });
});
