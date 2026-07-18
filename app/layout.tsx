import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import Script from 'next/script';
import './globals.css';

const analyticsId =
  process.env.NODE_ENV === 'production' ? process.env.NEXT_PUBLIC_GA_ID : undefined;

export const metadata: Metadata = {
  metadataBase: new URL('https://dazhuanpan.com'),
  title: '大转盘 - 随机选择工具',
  description: '一个无需登录、无需后端、可通过链接分享的通用随机选择大转盘。',
  applicationName: '大转盘',
  alternates: { canonical: '/' },
  openGraph: {
    title: '大转盘',
    description: '把选项丢进转盘，让选择变轻松。',
    url: 'https://dazhuanpan.com',
    siteName: '大转盘',
    locale: 'zh_CN',
    type: 'website',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FFFBF0' },
    { media: '(prefers-color-scheme: dark)', color: '#1a1a1a' },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>
        {children}
        <footer className="site-footer">
          <Link href="/privacy">隐私说明</Link>
        </footer>
        {analyticsId ? (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${analyticsId}`}
              strategy="afterInteractive"
            />
            <Script id="ga4-config" strategy="afterInteractive">
              {`window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', '${analyticsId}');`}
            </Script>
          </>
        ) : null}
      </body>
    </html>
  );
}
