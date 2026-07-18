import type { MetadataRoute } from 'next';
import { SCENARIOS } from '@/lib/scenarios';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = 'https://dazhuanpan.com';

  return [
    { url: baseUrl, changeFrequency: 'weekly', priority: 1 },
    ...SCENARIOS.map((scenario) => ({
      url: `${baseUrl}/wheel/${scenario.slug}`,
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    })),
  ];
}
