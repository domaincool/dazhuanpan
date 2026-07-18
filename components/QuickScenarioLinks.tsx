import Link from 'next/link';
import { QUICK_SCENARIOS } from '@/lib/scenarios';

export default function QuickScenarioLinks() {
  return (
    <nav aria-labelledby="quick-scenario-heading" className="w-full md:max-w-sm">
      <h2
        className="mb-2 text-left text-xs font-bold text-[#76695F] dark:text-white/60"
        id="quick-scenario-heading"
      >
        常用玩法
      </h2>
      <div className="grid grid-cols-6 gap-1 sm:gap-2">
        {QUICK_SCENARIOS.map((item) => (
          <Link
            aria-label={item.label}
            className="flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 rounded-lg border border-[#E8D9C8] bg-white/60 px-1 py-2 text-ink transition hover:border-flame hover:text-flame dark:border-white/10 dark:bg-white/5 dark:text-[#F5F5F5] dark:hover:border-[#FF8A5C] dark:hover:text-[#FF8A5C]"
            href={`/wheel/${item.slug}`}
            key={item.slug}
          >
            <span aria-hidden="true" className="text-2xl leading-none">
              {item.emoji}
            </span>
            <span className="whitespace-nowrap text-center text-[11px] font-bold sm:text-xs">
              {item.label}
            </span>
          </Link>
        ))}
      </div>
    </nav>
  );
}
