import Link from 'next/link';
import { SCENARIOS } from '@/lib/scenarios';

const GROUPS = [
  {
    id: 'daily',
    title: '日常决策',
    slugs: ['what-to-eat', 'milk-tea', 'weekend-plan', 'travel-destination', 'movie-picker'],
  },
  {
    id: 'social',
    title: '情侣朋友',
    slugs: ['date-ideas', 'truth-or-dare', 'icebreaker'],
  },
  { id: 'group', title: '团体活动', slugs: ['random-picker'] },
];

export default function ScenarioGrid() {
  return (
    <section aria-labelledby="scenario-heading" className="scenario-library">
      <div className="scenario-library-inner">
        <h2 id="scenario-heading">热门转盘玩法</h2>
        {GROUPS.map((group) => (
          <section aria-labelledby={`${group.id}-heading`} className="scenario-group" key={group.id}>
            <h3 id={`${group.id}-heading`}>{group.title}</h3>
            <div className="scenario-grid">
              {group.slugs.map((slug) => {
                const scenario = SCENARIOS.find((item) => item.slug === slug);

                return scenario ? (
                  <Link className="scenario-card" href={`/wheel/${scenario.slug}`} key={scenario.slug}>
                    <strong>{scenario.title}</strong>
                    <span>{scenario.description}</span>
                  </Link>
                ) : null;
              })}
            </div>
          </section>
        ))}
      </div>
    </section>
  );
}
