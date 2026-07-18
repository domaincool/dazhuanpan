import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: '隐私说明',
  description: '大转盘公开分享链接的数据保存和搜索收录说明。',
  alternates: { canonical: '/privacy' },
};

export default function PrivacyPage() {
  return (
    <main className="privacy-page">
      <h1>隐私说明</h1>
      <p>短链接是公开链接，获得链接的任何人都可以访问，搜索引擎也可能收录。</p>
      <p>分享内容自最近一次分享起保存 365 天，之后自动删除。请勿填写姓名、电话、邮箱、证件号码或其他不希望公开的信息。</p>
      <p>系统会拦截部分明显的个人信息格式，但不能识别所有敏感内容。发现问题可使用分享页底部的举报入口。</p>
      <Link href="/">返回大转盘</Link>
    </main>
  );
}
