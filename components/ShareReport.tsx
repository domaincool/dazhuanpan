'use client';

import { FormEvent, useState } from 'react';

export default function ShareReport({ code }: { code: string }) {
  const [reason, setReason] = useState('privacy');
  const [detail, setDetail] = useState('');
  const [status, setStatus] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setStatus('');

    try {
      const response = await fetch(`/api/shares/${code}/reports`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ reason, detail }),
      });
      setStatus(response.ok ? '举报已提交' : '提交失败，请稍后重试');
    } catch {
      setStatus('提交失败，请稍后重试');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <details className="share-report">
      <summary>举报此分享</summary>
      <form onSubmit={submit}>
        <label>
          举报原因
          <select value={reason} onChange={(event) => setReason(event.target.value)}>
            <option value="privacy">包含个人信息</option>
            <option value="abuse">骚扰或滥用</option>
            <option value="illegal">违法内容</option>
            <option value="other">其他</option>
          </select>
        </label>
        <label>
          补充说明
          <textarea maxLength={200} value={detail} onChange={(event) => setDetail(event.target.value)} />
        </label>
        <button disabled={submitting} type="submit">{submitting ? '提交中...' : '提交举报'}</button>
        <p role="status">{status}</p>
      </form>
    </details>
  );
}
