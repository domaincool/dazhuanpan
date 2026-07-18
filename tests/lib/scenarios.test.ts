import { describe, expect, it } from 'vitest';
import { getScenario, SCENARIOS } from '../../lib/scenarios';

describe('scenario catalog', () => {
  it('publishes exactly nine unique scenario slugs', () => {
    expect(SCENARIOS).toHaveLength(9);
    expect(new Set(SCENARIOS.map((scenario) => scenario.slug)).size).toBe(9);
  });

  it('returns the meal scenario and rejects unknown slugs', () => {
    expect(getScenario('what-to-eat')?.mode).toBe('retain');
    expect(getScenario('missing')).toBeNull();
  });

  it('keeps every scenario independently indexable', () => {
    for (const scenario of SCENARIOS) {
      expect(scenario.options.length).toBeGreaterThanOrEqual(2);
      expect(scenario.description.length).toBeGreaterThanOrEqual(60);
      expect(scenario.faqs).toHaveLength(3);
      expect(scenario.relatedSlugs.length).toBeGreaterThanOrEqual(2);
      for (const relatedSlug of scenario.relatedSlugs) {
        expect(getScenario(relatedSlug)).not.toBeNull();
      }
    }
  });
});
