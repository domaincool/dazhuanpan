import WheelApp from '@/components/WheelApp';
import { DEFAULT_WHEEL_STATE } from '@/lib/presets';
import { decodeWheelState } from '@/lib/url-codec';

type HomePageProps = {
  searchParams?: Promise<{
    d?: string | string[];
  }>;
};

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const initialState = decodeWheelState(params?.d) ?? DEFAULT_WHEEL_STATE;

  return <WheelApp initialState={initialState} />;
}
