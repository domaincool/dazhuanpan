import type { Metadata } from 'next';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import ShareReport from '@/components/ShareReport';
import WheelApp from '@/components/WheelApp';
import { findShareByCode } from '@/lib/share-store';

export const dynamic = 'force-dynamic';

type PageProps = { params: Promise<{ code: string }> };
const loadShare = cache(findShareByCode);

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { code } = await params;

  try {
    const share = await loadShare(code);
    if (share.status !== 'active') {
      return { title: '分享不可用', robots: { index: false, follow: false } };
    }

    return {
      title: share.state.title,
      description: '打开这个随机转盘，一起做出选择。',
      alternates: { canonical: `/s/${code}` },
      robots: { index: true, follow: true },
      openGraph: {
        title: share.state.title,
        description: '打开这个随机转盘，一起做出选择。',
        url: `/s/${code}`,
      },
    };
  } catch {
    return { title: '分享暂时不可用', robots: { index: false, follow: false } };
  }
}

export default async function SharedWheelPage({ params }: PageProps) {
  const { code } = await params;
  const share = await loadShare(code).catch(() => null);
  if (!share || share.status !== 'active') notFound();

  return (
    <main>
      <h1 className="sr-only">{share.state.title}</h1>
      <WheelApp
        initialState={share.state}
        isShared
        key={`short:${code}`}
        scenarioSlug={share.scenarioSlug}
      />
      <ShareReport code={code} />
    </main>
  );
}
