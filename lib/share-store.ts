import type { Pool, QueryResultRow } from 'pg';
import { getPool } from './db';
import {
  generateShareCode,
  parseStoredWheelState,
  SHARE_CODE_PATTERN,
  SHARE_TTL_MS,
  type ReportReason,
} from './share-state';
import type { WheelState } from './wheel-state';

type StoredShareInput = {
  scenarioSlug: string;
  state: WheelState;
  payloadHash: string;
};

type ShareRow = QueryResultRow & {
  code: string;
  payload: unknown;
  scenario_slug: string;
  expires_at: Date;
  disabled_at: Date | null;
};

export type CreateShareResult =
  | { status: 'active'; code: string; expiresAt: Date }
  | { status: 'blocked' };

export type FindShareResult =
  | { status: 'active'; state: WheelState; scenarioSlug: string; expiresAt: Date }
  | { status: 'missing' | 'expired' | 'disabled' };

function isPrimaryCodeCollision(error: unknown): boolean {
  return error !== null
    && typeof error === 'object'
    && 'code' in error
    && 'constraint' in error
    && error.code === '23505'
    && error.constraint === 'wheel_shares_pkey';
}

export async function createOrRenewShare(
  input: StoredShareInput,
  db: Pool = getPool(),
  codeFactory: () => string = generateShareCode,
  now = new Date(),
): Promise<CreateShareResult> {
  const expiresAt = new Date(now.getTime() + SHARE_TTL_MS);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const result = await db.query<ShareRow>(
        `INSERT INTO wheel_shares (code, payload, scenario_slug, payload_hash, expires_at)
         VALUES ($1, $2::jsonb, $3, $4, $5)
         ON CONFLICT (payload_hash) DO UPDATE
         SET expires_at = EXCLUDED.expires_at
         WHERE wheel_shares.disabled_at IS NULL
         RETURNING code, payload, scenario_slug, expires_at, disabled_at`,
        [codeFactory(), JSON.stringify(input.state), input.scenarioSlug, input.payloadHash, expiresAt],
      );

      const row = result.rows[0];
      return row ? { status: 'active', code: row.code, expiresAt: row.expires_at } : { status: 'blocked' };
    } catch (error) {
      if (!isPrimaryCodeCollision(error)) throw error;
    }
  }

  throw new Error('Unable to allocate a unique share code.');
}

export async function findShareByCode(
  code: string,
  db: Pool = getPool(),
  now = new Date(),
): Promise<FindShareResult> {
  if (!SHARE_CODE_PATTERN.test(code)) return { status: 'missing' };

  const result = await db.query<ShareRow>(
    `SELECT code, payload, scenario_slug, expires_at, disabled_at
     FROM wheel_shares WHERE code = $1`,
    [code],
  );
  const row = result.rows[0];
  if (!row) return { status: 'missing' };
  if (row.disabled_at) return { status: 'disabled' };
  if (row.expires_at <= now) return { status: 'expired' };

  const state = parseStoredWheelState(row.payload);
  return state
    ? { status: 'active', state, scenarioSlug: row.scenario_slug, expiresAt: row.expires_at }
    : { status: 'disabled' };
}

export async function reportShare(
  code: string,
  reason: ReportReason,
  detail: string | null,
  db: Pool = getPool(),
  now = new Date(),
): Promise<boolean> {
  const result = await db.query(
    `INSERT INTO wheel_share_reports (share_code, reason, detail)
     SELECT code, $2, $3 FROM wheel_shares
     WHERE code = $1 AND expires_at > $4 AND disabled_at IS NULL
     RETURNING id`,
    [code, reason, detail, now],
  );
  return result.rowCount === 1;
}

export async function cleanupExpiredShares(db: Pool = getPool(), now = new Date()): Promise<number> {
  const result = await db.query('DELETE FROM wheel_shares WHERE expires_at < $1', [now]);
  return result.rowCount ?? 0;
}
