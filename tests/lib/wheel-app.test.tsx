import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import WheelApp from '../../components/WheelApp';

const state = {
  title: '测试转盘',
  options: ['甲', '乙'],
  mode: 'retain' as const,
};

describe('WheelApp', () => {
  it('renders quick scenario links only when explicitly enabled', () => {
    const enabledMarkup = renderToStaticMarkup(
      <WheelApp initialState={state} showQuickScenarios />,
    );
    const disabledMarkup = renderToStaticMarkup(<WheelApp initialState={state} />);

    expect(enabledMarkup).toContain('aria-labelledby="quick-scenario-heading"');
    expect(disabledMarkup).not.toContain('aria-labelledby="quick-scenario-heading"');
  });
});
