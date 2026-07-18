import { isReportReason } from '../../../../../lib/share-state';
import { reportShare } from '../../../../../lib/share-store';

type SaveReport = typeof reportShare;

export async function createReportResponse(
  request: Request,
  code: string,
  saveReport: SaveReport = reportShare,
): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: '举报数据格式错误' }, { status: 400 });
  }

  if (!body || typeof body !== 'object' || !('reason' in body) || !isReportReason(body.reason)) {
    return Response.json({ error: '请选择举报原因' }, { status: 400 });
  }

  const detail = 'detail' in body && typeof body.detail === 'string'
    ? body.detail.trim().slice(0, 200) || null
    : null;

  try {
    const saved = await saveReport(code, body.reason, detail);
    return saved
      ? Response.json({ ok: true })
      : Response.json({ error: '分享不可用' }, { status: 404 });
  } catch (error) {
    console.error('Failed to report share:', error instanceof Error ? error.message : 'unknown');
    return Response.json({ error: '举报服务暂时不可用' }, { status: 503 });
  }
}
