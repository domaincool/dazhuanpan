import WheelApp from '@/components/WheelApp';
import ScenarioGrid from '@/components/ScenarioGrid';
import { DEFAULT_WHEEL_STATE } from '@/lib/presets';
import { decodeWheelState } from '@/lib/url-codec';

type HomePageProps = {
  searchParams?: Promise<{
    d?: string | string[];
  }>;
};

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const rawShare = Array.isArray(params?.d) ? params.d[0] : params?.d;
  const sharedState = decodeWheelState(rawShare);
  const initialState = sharedState ?? DEFAULT_WHEEL_STATE;

  return (
    <main>
      <WheelApp
        initialState={initialState}
        isShared={Boolean(sharedState)}
        key={`custom:${rawShare ?? 'default'}`}
        scenarioSlug="custom"
        showQuickScenarios
      />
      <ScenarioGrid />
    </main>
  );
}
