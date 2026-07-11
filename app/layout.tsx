import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://dazhuanpan.com'),
  title: '大转盘 - 随机选择工具',
  description: '一个无需登录、无需后端、可通过链接分享的通用随机选择大转盘。',
  applicationName: '大转盘',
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
      <body>{children}</body>
    </html>
  );
}
