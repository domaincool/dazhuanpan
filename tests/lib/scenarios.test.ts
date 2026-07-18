import { describe, expect, it } from 'vitest';
import {
  DEFAULT_WHEEL_STATE,
  MAX_OPTION_LENGTH,
} from '../../lib/presets';
import { getScenario, SCENARIOS } from '../../lib/scenarios';

describe('scenario catalog', () => {
  it('publishes exactly nine unique scenario slugs', () => {
    expect(SCENARIOS).toHaveLength(9);
    expect(new Set(SCENARIOS.map((scenario) => scenario.slug)).size).toBe(9);
  });

  it('uses the locked short scenario titles', () => {
    expect(Object.fromEntries(SCENARIOS.map(({ slug, title }) => [slug, title]))).toEqual({
      'what-to-eat': '吃什么',
      'milk-tea': '喝什么奶茶',
      'weekend-plan': '周末做什么',
      'travel-destination': '去哪里旅行',
      'movie-picker': '看什么电影',
      'date-ideas': '约会做什么',
      'truth-or-dare': '真心话大冒险',
      icebreaker: '聚会破冰',
      'random-picker': '随机点名',
    });
  });

  it('returns the meal scenario and rejects unknown slugs', () => {
    expect(getScenario('what-to-eat')?.mode).toBe('retain');
    expect(getScenario('missing')).toBeNull();
  });

  it('gives every scenario exactly nine valid unique options', () => {
    for (const scenario of SCENARIOS) {
      expect(scenario.options).toHaveLength(9);
      expect(new Set(scenario.options).size).toBe(9);
      for (const option of scenario.options) {
        expect(option.trim()).toBe(option);
        expect(option.length).toBeGreaterThan(0);
        expect(option.length).toBeLessThanOrEqual(MAX_OPTION_LENGTH);
      }
    }
  });

  it('keeps every scenario independently indexable', () => {
    for (const scenario of SCENARIOS) {
      expect(scenario.description.length).toBeGreaterThanOrEqual(60);
      expect(scenario.faqs).toHaveLength(3);
      expect(scenario.relatedSlugs.length).toBeGreaterThanOrEqual(2);
      for (const relatedSlug of scenario.relatedSlugs) {
        expect(getScenario(relatedSlug)).not.toBeNull();
      }
    }
  });

  it('uses the meal scenario options on the homepage', () => {
    expect(DEFAULT_WHEEL_STATE).toMatchObject({
      title: '今天吃什么？',
      mode: 'retain',
    });
    expect(DEFAULT_WHEEL_STATE.options).toHaveLength(9);
    expect(DEFAULT_WHEEL_STATE.options).toEqual(getScenario('what-to-eat')?.options);
  });
});
