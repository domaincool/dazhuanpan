import { readFile } from 'node:fs/promises';
import { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  cleanupExpiredShares,
  createOrRenewShare,
  findShareByCode,
  reportShare,
} from '../../lib/share-store';

const connectionString = process.env.TEST_DATABASE_URL;
if (!connectionString) {
  throw new Error('TEST_DATABASE_URL is required for database integration tests.');
}

const pool = new Pool({ connectionString, max: 2 });
const state = { title: '测试', options: ['甲', '乙'], mode: 'retain' as const };

describe('share store', () => {
  beforeAll(async () => {
    const migration = await readFile(
      new URL('../../db/migrations/001_create_wheel_shares.sql', import.meta.url),
      'utf8',
    );
    await pool.query(migration);
  });

  beforeEach(async () => {
    await pool.query('TRUNCATE wheel_share_reports, wheel_shares RESTART IDENTITY CASCADE');
  });

  afterAll(async () => {
    await pool.end();
  });

  it('creates and renews one code for identical content', async () => {
    const first = await createOrRenewShare({
      scenarioSlug: 'custom', state, payloadHash: 'a'.repeat(64),
    }, pool, () => 'AAAAAAAAAA', new Date('2026-07-18T00:00:00Z'));
    const second = await createOrRenewShare({
      scenarioSlug: 'custom', state, payloadHash: 'a'.repeat(64),
    }, pool, () => 'BBBBBBBBBB', new Date('2026-07-19T00:00:00Z'));

    expect(first).toMatchObject({ status: 'active', code: 'AAAAAAAAAA' });
    expect(second).toMatchObject({ status: 'active', code: 'AAAAAAAAAA' });
    expect(second.status === 'active' && second.expiresAt.toISOString())
      .toBe('2027-07-19T00:00:00.000Z');
  });

  it('reads active state and distinguishes expired and disabled records', async () => {
    await createOrRenewShare({
      scenarioSlug: 'custom', state, payloadHash: 'b'.repeat(64),
    }, pool, () => 'BBBBBBBBBB', new Date('2026-07-18T00:00:00Z'));

    expect(await findShareByCode('BBBBBBBBBB', pool, new Date('2026-07-19T00:00:00Z')))
      .toMatchObject({ status: 'active', state, scenarioSlug: 'custom' });
    expect(await findShareByCode('BBBBBBBBBB', pool, new Date('2027-07-19T00:00:00Z')))
      .toEqual({ status: 'expired' });

    await pool.query("UPDATE wheel_shares SET disabled_at = now() WHERE code = 'BBBBBBBBBB'");
    expect(await findShareByCode('BBBBBBBBBB', pool, new Date('2026-07-19T00:00:00Z')))
      .toEqual({ status: 'disabled' });
  });

  it('retries a code collision and rejects renewal of disabled content', async () => {
    await createOrRenewShare({
      scenarioSlug: 'custom', state, payloadHash: 'c'.repeat(64),
    }, pool, () => 'CCCCCCCCCC', new Date('2026-07-18T00:00:00Z'));

    const codes = ['CCCCCCCCCC', 'DDDDDDDDDD'];
    const collision = await createOrRenewShare({
      scenarioSlug: 'custom', state: { ...state, title: '另一个' }, payloadHash: 'd'.repeat(64),
    }, pool, () => codes.shift() ?? 'EEEEEEEEEE', new Date('2026-07-18T00:00:00Z'));
    expect(collision).toMatchObject({ status: 'active', code: 'DDDDDDDDDD' });

    await pool.query("UPDATE wheel_shares SET disabled_at = now() WHERE code = 'CCCCCCCCCC'");
    expect(await createOrRenewShare({
      scenarioSlug: 'custom', state, payloadHash: 'c'.repeat(64),
    }, pool, () => 'FFFFFFFFFF', new Date('2026-07-18T00:00:00Z')))
      .toEqual({ status: 'blocked' });
  });

  it('records reports only for active shares and cleans expired rows', async () => {
    await createOrRenewShare({
      scenarioSlug: 'custom', state, payloadHash: 'e'.repeat(64),
    }, pool, () => 'EEEEEEEEEE', new Date('2026-07-18T00:00:00Z'));

    expect(await reportShare('EEEEEEEEEE', 'privacy', '包含姓名', pool,
      new Date('2026-07-19T00:00:00Z'))).toBe(true);
    expect(await reportShare('MISSING000', 'privacy', null, pool,
      new Date('2026-07-19T00:00:00Z'))).toBe(false);
    expect(await cleanupExpiredShares(pool, new Date('2027-07-19T00:00:00Z'))).toBe(1);
  });
});
