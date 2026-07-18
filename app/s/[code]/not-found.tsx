import Link from 'next/link';

export default function ShareNotFound() {
  return (
    <main className="share-unavailable">
      <h1>分享不可用或已过期</h1>
      <p>这个转盘可能已超过保存期限、被发布者重新整理，或因举报被停用。</p>
      <Link href="/">创建新的转盘</Link>
    </main>
  );
}
