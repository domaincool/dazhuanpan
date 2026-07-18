import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import WheelApp from '@/components/WheelApp';
import { getScenario, SCENARIOS, toWheelState } from '@/lib/scenarios';
import { decodeWheelState } from '@/lib/url-codec';

type PageProps = {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ d?: string | string[] }>;
};

export function generateStaticParams() {
  return SCENARIOS.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Pick<PageProps, 'params'>): Promise<Metadata> {
  const { slug } = await params;
  const scenario = getScenario(slug);

  if (!scenario) {
    return {};
  }

  return {
    title: scenario.title,
    description: scenario.description,
    alternates: { canonical: `/wheel/${scenario.slug}` },
    openGraph: {
      title: scenario.title,
      description: scenario.description,
      url: `/wheel/${scenario.slug}`,
    },
  };
}

export default async function ScenarioPage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const scenario = getScenario(slug);

  if (!scenario) {
    notFound();
  }

  const query = await searchParams;
  const rawShare = Array.isArray(query?.d) ? query.d[0] : query?.d;
  const sharedState = decodeWheelState(rawShare);
  const initialState = sharedState ?? toWheelState(scenario);

  return (
    <main>
      <h1 className="sr-only">{scenario.title}</h1>
      <WheelApp
        initialState={initialState}
        isShared={Boolean(sharedState)}
        key={`${scenario.slug}:${rawShare ?? 'default'}`}
        scenarioSlug={scenario.slug}
      />
      <section aria-label={`${scenario.title}说明`} className="scenario-copy">
        <div className="scenario-copy-inner">
          <p className="scenario-description">{scenario.description}</p>
          <h2>常见问题</h2>
          <div className="scenario-faqs">
            {scenario.faqs.map((faq) => (
              <details key={faq.question}>
                <summary>{faq.question}</summary>
                <p>{faq.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
      <nav aria-labelledby="related-scenarios-heading" className="related-scenarios">
        <div className="related-scenarios-inner">
          <h2 id="related-scenarios-heading">相关转盘玩法</h2>
          <div className="related-scenario-links">
            {scenario.relatedSlugs.map((relatedSlug) => {
              const related = getScenario(relatedSlug);

              return related ? (
                <Link href={`/wheel/${related.slug}`} key={related.slug}>
                  {related.title}
                </Link>
              ) : null;
            })}
            <Link href="/">自定义转盘</Link>
          </div>
        </div>
      </nav>
    </main>
  );
}
