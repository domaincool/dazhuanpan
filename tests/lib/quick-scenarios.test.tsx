import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import QuickScenarioLinks from '../../components/QuickScenarioLinks';
import { getScenario, QUICK_SCENARIOS } from '../../lib/scenarios';

describe('quick scenario links', () => {
  it('publishes six unique links to valid scenarios', () => {
    expect(QUICK_SCENARIOS).toHaveLength(6);
    expect(new Set(QUICK_SCENARIOS.map((item) => item.slug)).size).toBe(6);

    for (const item of QUICK_SCENARIOS) {
      expect(getScenario(item.slug)).not.toBeNull();
      expect(item.label).not.toBe('');
      expect(item.emoji).not.toBe('');
    }
  });

  it('renders each link with a text name and hidden decorative emoji', () => {
    const html = renderToStaticMarkup(<QuickScenarioLinks />);

    expect(html).toContain('<nav aria-labelledby="quick-scenario-heading"');
    expect(html).toMatch(/<h2[^>]*id="quick-scenario-heading"[^>]*>常用玩法<\/h2>/);

    for (const item of QUICK_SCENARIOS) {
      expect(html).toContain(`href="/wheel/${item.slug}"`);
      expect(html).toContain(`aria-label="${item.label}"`);
      expect(html).toContain(`>${item.label}</span>`);
      expect(html).toContain(`aria-hidden="true" class="text-2xl leading-none">${item.emoji}</span>`);
    }
    expect(html.match(/aria-hidden="true"/g)).toHaveLength(6);
  });
});
