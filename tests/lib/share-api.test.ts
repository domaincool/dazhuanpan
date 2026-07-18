import { describe, expect, it, vi } from 'vitest';
import { createShareResponse } from '../../app/api/shares/create-share-response';
import { createReportResponse } from '../../app/api/shares/[code]/reports/create-report-response';

function request(body: unknown): Request {
  return new Request('http://localhost/api/shares', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

const validBody = {
  scenarioSlug: 'custom',
  state: { title: '测试', options: ['甲', '乙'], mode: 'retain' },
};

describe('create share API', () => {
  it('returns a short path for valid content', async () => {
    const save = vi.fn().mockResolvedValue({
      status: 'active', code: 'AbCdEf123_', expiresAt: new Date('2027-07-18T00:00:00Z'),
    });
    const response = await createShareResponse(request(validBody), save);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      path: '/s/AbCdEf123_', expiresAt: '2027-07-18T00:00:00.000Z',
    });
    expect(save).toHaveBeenCalledOnce();
  });

  it('returns 400 or 422 without calling storage for rejected content', async () => {
    const save = vi.fn();
    const invalid = await createShareResponse(request({ ...validBody, scenarioSlug: 'missing' }), save);
    const policy = await createShareResponse(request({
      ...validBody,
      state: { ...validBody.state, options: ['13800138000', '其他'] },
    }), save);

    expect(invalid.status).toBe(400);
    expect(policy.status).toBe(422);
    expect(save).not.toHaveBeenCalled();
  });

  it('returns 422 for disabled content and 503 for database failures', async () => {
    const blocked = await createShareResponse(
      request(validBody),
      vi.fn().mockResolvedValue({ status: 'blocked' }),
    );
    const unavailable = await createShareResponse(
      request(validBody),
      vi.fn().mockRejectedValue(new Error('database offline')),
    );

    expect(blocked.status).toBe(422);
    expect(unavailable.status).toBe(503);
  });

  it('returns 400 for malformed JSON', async () => {
    const malformed = new Request('http://localhost/api/shares', { method: 'POST', body: '{' });
    expect((await createShareResponse(malformed, vi.fn())).status).toBe(400);
  });
});

describe('share report API', () => {
  it('records a valid report', async () => {
    const save = vi.fn().mockResolvedValue(true);
    const response = await createReportResponse(
      request({ reason: 'privacy', detail: '包含个人信息' }),
      'AbCdEf123_',
      save,
    );

    expect(response.status).toBe(200);
    expect(save).toHaveBeenCalledWith('AbCdEf123_', 'privacy', '包含个人信息');
  });

  it('rejects invalid reasons and unavailable shares', async () => {
    expect((await createReportResponse(
      request({ reason: 'future', detail: '' }),
      'AbCdEf123_',
      vi.fn(),
    )).status).toBe(400);

    expect((await createReportResponse(
      request({ reason: 'abuse', detail: '' }),
      'AbCdEf123_',
      vi.fn().mockResolvedValue(false),
    )).status).toBe(404);
  });
});
