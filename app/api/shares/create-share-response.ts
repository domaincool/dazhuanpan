import { createPayloadHash, normalizeShareRequest } from '../../../lib/share-state';
import { createOrRenewShare } from '../../../lib/share-store';

type SaveShare = typeof createOrRenewShare;

export async function createShareResponse(
  request: Request,
  saveShare: SaveShare = createOrRenewShare,
): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: '分享数据格式错误' }, { status: 400 });
  }

  const normalized = normalizeShareRequest(body);
  if (!normalized.ok) {
    return Response.json({ error: normalized.message }, { status: normalized.status });
  }

  try {
    const payloadHash = await createPayloadHash(normalized.value);
    const result = await saveShare({ ...normalized.value, payloadHash });
    if (result.status === 'blocked') {
      return Response.json({ error: '当前内容无法生成公开链接' }, { status: 422 });
    }

    return Response.json({
      path: `/s/${result.code}`,
      expiresAt: result.expiresAt.toISOString(),
    });
  } catch (error) {
    console.error('Failed to create share link:', error instanceof Error ? error.message : 'unknown');
    return Response.json({ error: '短链接服务暂时不可用' }, { status: 503 });
  }
}
