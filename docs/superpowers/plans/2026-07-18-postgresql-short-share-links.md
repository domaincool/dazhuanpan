# PostgreSQL 短分享链接 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 用自有 PostgreSQL 为自定义转盘生成 10 位本站短链接，保持旧长链接兼容，并提供公开索引、举报、365 天过期和单机部署支持。

**Architecture:** 客户端只在用户点击分享时调用 Node.js Route Handler；服务端规范化状态、执行基础内容策略、计算 SHA-256 并在 PostgreSQL 中创建或续期短码。`/s/[code]` 直接服务端渲染分享状态，不重定向到 `?d=`；未修改场景仍分享干净 `/wheel/[slug]`。数据库功能与核心转盘解耦，PostgreSQL 不可用时编辑和转动仍正常。

**Tech Stack:** Next.js 15 App Router、React 18、TypeScript、Vitest、PostgreSQL 16、`pg`、Node Web Crypto、Nginx、Docker（本地集成测试）。

---

## 固定决策

- 自定义短码固定 10 位 URL 安全字符，路径为 `/s/[code]`。
- 分享记录从最近一次相同内容分享起保留 365 天。
- 有效分享页允许 `index, follow`，使用 self-canonical，但不加入 sitemap。
- 分享按钮附近不显示公开收录提示，也不增加确认弹窗；全站页脚提供隐私说明入口。
- 旧 `?d=` 链接继续解析，但编辑时不再自动修改地址栏。
- 未修改的 9 个场景直接分享 `/wheel/[slug]`，不写数据库。
- 最多分享 15 个选项；数据库和 API 不接受被截断的不完整状态。
- 基础个人信息策略只拦截明显模式，不声称提供完整内容审核。
- 举报只记录，不自动下架；管理员通过数据库维护命令人工禁用。
- 不添加 ORM、缓存、队列、账号、后台管理界面或第三方短链服务。
- 部署命令显式按 Ubuntu/Debian、Nginx 和 systemd 编写；若香港服务器不是该环境，执行 Task 7 前先替换对应系统命令，不直接套用。

## 文件结构

| 路径 | 责任 |
| --- | --- |
| `lib/share-state.ts` | 请求规范化、场景基线比较、内容策略、哈希、短码和存储 payload 校验。 |
| `lib/db.ts` | 延迟创建并复用唯一 PostgreSQL 连接池。 |
| `lib/share-store.ts` | 创建/续期、读取、举报和过期清理 SQL。 |
| `db/migrations/001_create_wheel_shares.sql` | 两张表、约束和索引。 |
| `app/api/shares/route.ts` | 创建短链 API。 |
| `app/api/shares/[code]/reports/route.ts` | 举报 API。 |
| `app/s/[code]/page.tsx` | 有效短链的 metadata 和服务端转盘。 |
| `app/s/[code]/not-found.tsx` | 未知、过期或禁用短链的统一 404。 |
| `components/ShareReport.tsx` | 分享页举报表单。 |
| `components/WheelApp.tsx` | 干净场景分享、短链请求、Web Share 与复制降级。 |
| `app/privacy/page.tsx` | 公开性、索引、保存期限和举报说明。 |
| `app/layout.tsx` | 全站隐私说明入口。 |
| `scripts/cleanup-shares.mjs` | 每日删除过期记录。 |
| `deploy/nginx/rate-limit-zones.conf` | Nginx `http` 级限流 zone。 |
| `deploy/nginx/share-api-locations.conf` | Nginx `server` 级创建/举报接口限流。 |
| `docs/deployment-postgresql.md` | PostgreSQL、权限、环境文件、迁移和 cron 部署命令。 |
| `tests/lib/share-state.test.ts` | 无数据库的纯函数测试。 |
| `tests/lib/share-api.test.ts` | 创建与举报 Route Handler 的依赖注入测试。 |
| `tests/integration/share-store.test.ts` | 真实 PostgreSQL 存储测试。 |

## Task 1: 建立分享状态纯函数

**Files:**
- Create: `lib/share-state.ts`
- Create: `tests/lib/share-state.test.ts`

- [ ] **Step 1: 写入会失败的规范化、策略、哈希和短码测试**

创建 `tests/lib/share-state.test.ts`：

```ts
import { describe, expect, it } from 'vitest';
import {
  createPayloadHash,
  generateShareCode,
  isScenarioBaseline,
  normalizeShareRequest,
  parseStoredWheelState,
  SHARE_CODE_PATTERN,
} from '../../lib/share-state';

describe('share state', () => {
  it('normalizes valid input and removes duplicate options', () => {
    const result = normalizeShareRequest({
      scenarioSlug: 'custom',
      state: { title: '  今晚吃什么  ', options: ['火锅', '火锅', '烧烤'], mode: 'retain' },
    });

    expect(result).toEqual({
      ok: true,
      value: {
        scenarioSlug: 'custom',
        state: { title: '今晚吃什么', options: ['火锅', '烧烤'], mode: 'retain' },
      },
    });
  });

  it('rejects invalid modes, excessive options and obvious personal data', () => {
    expect(normalizeShareRequest({
      scenarioSlug: 'custom',
      state: { title: '测试', options: ['甲', '乙'], mode: 'future' },
    })).toMatchObject({ ok: false, status: 400 });

    expect(normalizeShareRequest({
      scenarioSlug: 'custom',
      state: {
        title: '测试',
        options: Array.from({ length: 16 }, (_, index) => `选项${index}`),
        mode: 'retain',
      },
    })).toMatchObject({ ok: false, status: 400 });

    expect(normalizeShareRequest({
      scenarioSlug: 'custom',
      state: { title: '联系电话', options: ['13800138000', '其他'], mode: 'retain' },
    })).toMatchObject({ ok: false, status: 422 });
  });

  it('recognizes only exact clean scenario baselines', () => {
    expect(isScenarioBaseline({
      title: '吃什么转盘',
      options: ['沙县小吃', '麦当劳', '轻食沙拉', '隆江猪脚饭', '麻辣烫', '自己煮'],
      mode: 'retain',
    }, 'what-to-eat')).toBe(true);

    expect(isScenarioBaseline({
      title: '改过的吃什么转盘',
      options: ['沙县小吃', '麦当劳'],
      mode: 'retain',
    }, 'what-to-eat')).toBe(false);
    expect(isScenarioBaseline({ title: '测试', options: ['甲', '乙'], mode: 'retain' }, 'custom')).toBe(false);
  });

  it('creates stable hashes and ten-character random codes', async () => {
    const value = {
      scenarioSlug: 'custom',
      state: { title: '测试', options: ['甲', '乙'], mode: 'remove' as const },
    };

    expect(await createPayloadHash(value)).toBe(await createPayloadHash(value));
    expect(await createPayloadHash(value)).not.toBe(await createPayloadHash({
      ...value,
      state: { ...value.state, mode: 'retain' },
    }));

    const codes = Array.from({ length: 10 }, generateShareCode);
    expect(codes.every((code) => SHARE_CODE_PATTERN.test(code))).toBe(true);
    expect(new Set(codes).size).toBe(10);
  });

  it('accepts only complete stored wheel payloads', () => {
    expect(parseStoredWheelState({ title: '测试', options: ['甲', '乙'], mode: 'remove' }))
      .toEqual({ title: '测试', options: ['甲', '乙'], mode: 'remove' });
    expect(parseStoredWheelState({ title: '测试', options: ['甲'], mode: 'remove' })).toBeNull();
  });
});
```

- [ ] **Step 2: 运行测试并确认失败**

Run:

```powershell
npm test -- tests/lib/share-state.test.ts
```

Expected: FAIL，提示找不到 `../../lib/share-state`。

- [ ] **Step 3: 实现浏览器和 Node 共用的分享状态函数**

创建 `lib/share-state.ts`：

```ts
import { MAX_OPTION_LENGTH, MAX_SHARE_OPTIONS } from './presets';
import { getScenario, toWheelState } from './scenarios';
import { sanitizeOptions, sanitizeTitle } from './url-codec';
import type { WheelState } from './wheel-state';

export const SHARE_CODE_PATTERN = /^[A-Za-z0-9_-]{10}$/;
export const SHARE_TTL_MS = 365 * 24 * 60 * 60 * 1000;

const SHARE_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const REPORT_REASONS = ['privacy', 'abuse', 'illegal', 'other'] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

export type NormalizedShare = {
  scenarioSlug: string;
  state: WheelState;
};

export type ShareRequestResult =
  | { ok: true; value: NormalizedShare }
  | { ok: false; status: 400 | 422; message: string };

function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function hasPolicyViolation(values: string[]): boolean {
  const patterns = [
    /[\u0000-\u001f\u007f]/,
    /<[^>]+>/,
    /(?:https?:\/\/|www\.)/i,
    /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,
    /(?:^|\D)1[3-9]\d{9}(?:$|\D)/,
    /(?:^|\D)\d{17}[\dXx](?:$|\D)/,
  ];

  return values.some((value) => patterns.some((pattern) => pattern.test(value)));
}

export function normalizeShareRequest(value: unknown): ShareRequestResult {
  if (!isObject(value) || !isObject(value.state) || typeof value.scenarioSlug !== 'string') {
    return { ok: false, status: 400, message: '分享数据格式错误' };
  }

  const scenarioSlug = value.scenarioSlug;
  if (scenarioSlug !== 'custom' && !getScenario(scenarioSlug)) {
    return { ok: false, status: 400, message: '未知场景' };
  }

  const { title, options, mode } = value.state;
  if (typeof title !== 'string' || title.trim().length > 24) {
    return { ok: false, status: 400, message: '标题格式错误' };
  }
  if (!Array.isArray(options) || options.length < 2 || options.length > MAX_SHARE_OPTIONS) {
    return { ok: false, status: 400, message: '分享选项必须为 2 至 15 项' };
  }
  if (options.some((option) =>
    typeof option !== 'string' || !option.trim() || option.trim().length > MAX_OPTION_LENGTH)) {
    return { ok: false, status: 400, message: '选项格式错误' };
  }
  if (mode !== 'retain' && mode !== 'remove') {
    return { ok: false, status: 400, message: '抽取模式错误' };
  }

  const state: WheelState = {
    title: sanitizeTitle(title),
    options: sanitizeOptions(options, MAX_SHARE_OPTIONS),
    mode,
  };
  if (state.options.length < 2) {
    return { ok: false, status: 400, message: '至少需要两个不同选项' };
  }
  if (hasPolicyViolation([state.title, ...state.options])) {
    return { ok: false, status: 422, message: '当前内容无法生成公开链接' };
  }

  return { ok: true, value: { scenarioSlug, state } };
}

export function parseStoredWheelState(value: unknown): WheelState | null {
  if (!isObject(value)) return null;

  const result = normalizeShareRequest({ scenarioSlug: 'custom', state: value });
  return result.ok ? result.value.state : null;
}

export function isScenarioBaseline(state: WheelState, scenarioSlug: string): boolean {
  const scenario = getScenario(scenarioSlug);
  if (!scenario) return false;

  const baseline = toWheelState(scenario);
  return state.title === baseline.title
    && state.mode === baseline.mode
    && state.options.length === baseline.options.length
    && state.options.every((option, index) => option === baseline.options[index]);
}

export async function createPayloadHash(value: NormalizedShare): Promise<string> {
  const encoded = new TextEncoder().encode(JSON.stringify({ version: 1, ...value }));
  const digest = await crypto.subtle.digest('SHA-256', encoded);

  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function generateShareCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, (byte) => SHARE_ALPHABET[byte & 63]).join('');
}

export function isReportReason(value: unknown): value is ReportReason {
  return typeof value === 'string' && REPORT_REASONS.includes(value as ReportReason);
}
```

- [ ] **Step 4: 运行纯函数测试**

Run:

```powershell
npm test -- tests/lib/share-state.test.ts
```

Expected: PASS，5 tests passed。

- [ ] **Step 5: 提交纯函数契约**

```powershell
git add lib/share-state.ts tests/lib/share-state.test.ts
git commit -m "test: define short share state rules"
```

## Task 2: 建立 PostgreSQL 迁移和存储层

**Files:**
- Modify: `package.json`
- Modify: `package-lock.json`
- Create: `db/migrations/001_create_wheel_shares.sql`
- Create: `lib/db.ts`
- Create: `lib/share-store.ts`
- Create: `tests/integration/share-store.test.ts`

- [ ] **Step 1: 安装唯一数据库运行依赖和类型**

Run:

```powershell
npm install pg
npm install --save-dev @types/pg
```

将 `package.json` 的测试脚本改为：

```json
"test": "vitest run tests/lib",
"test:db": "vitest run tests/integration"
```

- [ ] **Step 2: 启动隔离的 PostgreSQL 16 测试容器**

Run:

```powershell
docker run --name dazhuanpan-postgres-test `
  -e POSTGRES_PASSWORD=test `
  -e POSTGRES_DB=dazhuanpan_test `
  -p 55432:5432 `
  -d postgres:16-alpine
```

Expected: 输出容器 ID。若容器已存在，运行 `docker start dazhuanpan-postgres-test`。

- [ ] **Step 3: 写入会失败的真实数据库测试**

创建 `tests/integration/share-store.test.ts`：

```ts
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
```

- [ ] **Step 4: 运行数据库测试并确认失败**

Run:

```powershell
$env:TEST_DATABASE_URL = 'postgresql://postgres:test@127.0.0.1:55432/dazhuanpan_test'
npm run test:db
```

Expected: FAIL，提示找不到 `../../lib/share-store`。

- [ ] **Step 5: 创建可重复执行的迁移**

创建 `db/migrations/001_create_wheel_shares.sql`：

```sql
CREATE TABLE IF NOT EXISTS wheel_shares (
  code varchar(10) PRIMARY KEY CHECK (code ~ '^[A-Za-z0-9_-]{10}$'),
  payload jsonb NOT NULL,
  scenario_slug varchar(40) NOT NULL,
  payload_hash char(64) UNIQUE NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  disabled_at timestamptz,
  disabled_reason varchar(200)
);

CREATE INDEX IF NOT EXISTS wheel_shares_expires_at_idx ON wheel_shares (expires_at);

CREATE TABLE IF NOT EXISTS wheel_share_reports (
  id bigserial PRIMARY KEY,
  share_code varchar(10) NOT NULL REFERENCES wheel_shares(code) ON DELETE CASCADE,
  reason varchar(20) NOT NULL CHECK (reason IN ('privacy', 'abuse', 'illegal', 'other')),
  detail varchar(200),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS wheel_share_reports_code_idx ON wheel_share_reports (share_code);
```

- [ ] **Step 6: 创建延迟连接池**

创建 `lib/db.ts`：

```ts
import { Pool } from 'pg';

let pool: Pool | null = null;

export function getPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not configured.');
  }

  pool ??= new Pool({
    connectionString,
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });
  return pool;
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
```

- [ ] **Step 7: 实现参数化 PostgreSQL 存储函数**

创建 `lib/share-store.ts`：

```ts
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
  return Boolean(error)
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
```

- [ ] **Step 8: 运行真实数据库测试**

Run:

```powershell
$env:TEST_DATABASE_URL = 'postgresql://postgres:test@127.0.0.1:55432/dazhuanpan_test'
npm run test:db
```

Expected: PASS，4 tests passed。

- [ ] **Step 9: 运行普通单元测试，确认不依赖数据库**

Run:

```powershell
Remove-Item Env:TEST_DATABASE_URL -ErrorAction SilentlyContinue
npm test
```

Expected: 现有测试和 Task 1 测试全部 PASS，不连接 PostgreSQL。

- [ ] **Step 10: 提交数据库基础**

```powershell
git add package.json package-lock.json db/migrations/001_create_wheel_shares.sql lib/db.ts lib/share-store.ts tests/integration/share-store.test.ts
git commit -m "feat: add PostgreSQL share storage"
```

## Task 3: 实现创建短链 API

**Files:**
- Create: `app/api/shares/route.ts`
- Create: `tests/lib/share-api.test.ts`

- [ ] **Step 1: 写入会失败的 Route Handler 测试**

创建 `tests/lib/share-api.test.ts`：

```ts
import { describe, expect, it, vi } from 'vitest';
import { createShareResponse } from '../../app/api/shares/route';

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
```

- [ ] **Step 2: 运行测试并确认失败**

Run:

```powershell
npm test -- tests/lib/share-api.test.ts
```

Expected: FAIL，提示找不到 `../../app/api/shares/route`。

- [ ] **Step 3: 创建可注入存储函数的 Node.js Route Handler**

创建 `app/api/shares/route.ts`：

```ts
import { createPayloadHash, normalizeShareRequest } from '../../../lib/share-state';
import { createOrRenewShare } from '../../../lib/share-store';

export const runtime = 'nodejs';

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

export function POST(request: Request): Promise<Response> {
  return createShareResponse(request);
}
```

- [ ] **Step 4: 运行 API 和纯函数测试**

Run:

```powershell
npm test -- tests/lib/share-api.test.ts tests/lib/share-state.test.ts
```

Expected: PASS，9 tests passed。

- [ ] **Step 5: 确认生产构建不要求构建期数据库**

Run:

```powershell
Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
npm run build
```

Expected: build succeeds；`getPool()` 不在模块加载或构建阶段执行。

- [ ] **Step 6: 提交创建接口**

```powershell
git add app/api/shares/route.ts tests/lib/share-api.test.ts
git commit -m "feat: add short share creation API"
```

## Task 4: 构建可索引短链页面

**Files:**
- Create: `app/s/[code]/page.tsx`
- Create: `app/s/[code]/not-found.tsx`

- [ ] **Step 1: 创建动态分享页和 self-canonical metadata**

创建 `app/s/[code]/page.tsx`：

```tsx
import type { Metadata } from 'next';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import WheelApp from '@/components/WheelApp';
import { findShareByCode } from '@/lib/share-store';

export const dynamic = 'force-dynamic';

type PageProps = { params: Promise<{ code: string }> };
const loadShare = cache(findShareByCode);

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { code } = await params;

  try {
    const share = await loadShare(code);
    if (share.status !== 'active') {
      return { title: '分享不可用', robots: { index: false, follow: false } };
    }

    return {
      title: share.state.title,
      description: '打开这个随机转盘，一起做出选择。',
      alternates: { canonical: `/s/${code}` },
      robots: { index: true, follow: true },
      openGraph: {
        title: share.state.title,
        description: '打开这个随机转盘，一起做出选择。',
        url: `/s/${code}`,
      },
    };
  } catch {
    return { title: '分享暂时不可用', robots: { index: false, follow: false } };
  }
}

export default async function SharedWheelPage({ params }: PageProps) {
  const { code } = await params;
  const share = await loadShare(code).catch(() => null);
  if (!share || share.status !== 'active') notFound();

  return (
    <main>
      <h1 className="sr-only">{share.state.title}</h1>
      <WheelApp
        initialState={share.state}
        isShared
        key={`short:${code}`}
        scenarioSlug={share.scenarioSlug}
      />
    </main>
  );
}
```

- [ ] **Step 2: 创建统一不可用页面**

创建 `app/s/[code]/not-found.tsx`：

```tsx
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
```

在 `app/globals.css` 添加：

```css
.share-unavailable {
  display: grid;
  min-height: 100dvh;
  place-content: center;
  gap: 1rem;
  padding: 1.5rem;
  text-align: center;
}

.share-unavailable h1,
.share-unavailable p {
  margin: 0;
}

.share-unavailable a {
  color: #ff6b35;
  font-weight: 700;
}
```

- [ ] **Step 3: 运行生产构建**

Run:

```powershell
npm run build
```

Expected: 路由表包含动态 `/s/[code]`；没有 `DATABASE_URL` 时构建仍成功。

- [ ] **Step 4: 提交短链页面**

```powershell
git add app/s/[code]/page.tsx app/s/[code]/not-found.tsx app/globals.css
git commit -m "feat: render indexable short share pages"
```

## Task 5: 将分享交互切换到干净 URL 和短链 API

**Files:**
- Modify: `components/WheelApp.tsx`

- [ ] **Step 1: 删除自动写入 `d` 参数的 effect 和旧分享 URL helper**

从 `components/WheelApp.tsx` 删除 `getShareUrl()`，删除调用 `encodeWheelState()` 和 `history.replaceState()` 的整个 effect。将 URL codec 导入改为：

```ts
import { normalizeOption, sanitizeOptions, sanitizeTitle } from '@/lib/url-codec';
import { isScenarioBaseline } from '@/lib/share-state';
```

保留旧链接在 `app/page.tsx` 和 `app/wheel/[slug]/page.tsx` 的 `decodeWheelState()`，不要删除 codec。

- [ ] **Step 2: 添加短链请求和分享交付状态**

将 `shareable` 改为同时要求 2 至 15 项：

```ts
const shareable = options.length >= MIN_SPIN_OPTIONS && options.length <= MAX_SHARE_OPTIONS;
```

在现有 state 区新增：

```ts
const [sharing, setSharing] = useState(false);
```

用以下函数替换 `copyShareUrl`：

```ts
const deliverShare = async (url: string) => {
  if (navigator.share) {
    try {
      await navigator.share({
        title: wheelState.title,
        text: '打开这个随机转盘，一起做出选择。',
        url,
      });
      return true;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return false;
    }
  }

  await navigator.clipboard.writeText(url);
  showToast('短链接已复制');
  return true;
};

const shareWheel = async () => {
  if (!shareable || spinning || sharing) return;

  setSharing(true);
  try {
    let url: string;

    if (isScenarioBaseline(wheelState, scenarioSlug)) {
      url = new URL(`/wheel/${scenarioSlug}`, window.location.origin).toString();
    } else {
      const response = await fetch('/api/shares', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ scenarioSlug, state: wheelState }),
      });
      const body: unknown = await response.json();
      if (!response.ok
        || !body
        || typeof body !== 'object'
        || !('path' in body)
        || typeof body.path !== 'string') {
        throw new Error('share request failed');
      }
      url = new URL(body.path, window.location.origin).toString();
    }

    if (await deliverShare(url)) {
      trackWheelEvent('wheel_share', {
        scenario_slug: scenarioSlug,
        mode,
        option_count: options.length,
      });
    }
  } catch {
    showToast('生成失败，请稍后重试');
  } finally {
    setSharing(false);
  }
};
```

- [ ] **Step 3: 更新按钮状态**

将分享按钮改为：

```tsx
<button
  className="min-h-11 w-full rounded-full bg-[#2F2A26] px-5 font-bold text-white transition active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-[#D8CEC2] disabled:text-[#8A8178] dark:bg-white dark:text-[#1a1a1a] dark:disabled:bg-[#3a3a3a] dark:disabled:text-[#8d8d8d]"
  disabled={!shareable || spinning || sharing}
  type="button"
  onClick={() => void shareWheel()}
>
  {sharing ? '生成中...' : shareable ? '分享转盘' : '选项过多，无法分享'}
</button>
```

- [ ] **Step 4: 运行全部单元测试和构建**

Run:

```powershell
npm test
npm run build
```

Expected: tests 和 build 均通过；`rg "replaceState|searchParams.set\('d'" components/WheelApp.tsx` 无输出。

- [ ] **Step 5: 提交分享交互迁移**

```powershell
git add components/WheelApp.tsx
git commit -m "feat: share wheels with clean short links"
```

## Task 6: 添加举报接口、举报表单和隐私说明

**Files:**
- Modify: `tests/lib/share-api.test.ts`
- Create: `app/api/shares/[code]/reports/route.ts`
- Create: `components/ShareReport.tsx`
- Modify: `app/s/[code]/page.tsx`
- Create: `app/privacy/page.tsx`
- Modify: `app/layout.tsx`
- Modify: `app/globals.css`

- [ ] **Step 1: 先写举报 API 的失败测试**

在 `tests/lib/share-api.test.ts` 追加：

```ts
import { createReportResponse } from '../../app/api/shares/[code]/reports/route';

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
```

- [ ] **Step 2: 运行举报测试并确认失败**

Run:

```powershell
npm test -- tests/lib/share-api.test.ts
```

Expected: FAIL，提示找不到举报 route。

- [ ] **Step 3: 实现举报 Route Handler**

创建 `app/api/shares/[code]/reports/route.ts`：

```ts
import { isReportReason } from '../../../../../lib/share-state';
import { reportShare } from '../../../../../lib/share-store';

export const runtime = 'nodejs';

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

export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> },
): Promise<Response> {
  const { code } = await context.params;
  return createReportResponse(request, code);
}
```

- [ ] **Step 4: 运行 API 测试**

Run:

```powershell
npm test -- tests/lib/share-api.test.ts
```

Expected: PASS，创建和举报 API 测试全部通过。

- [ ] **Step 5: 创建最小举报表单**

创建 `components/ShareReport.tsx`：

```tsx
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
```

在 `app/s/[code]/page.tsx` 的 `WheelApp` 后加入：

```tsx
<ShareReport code={code} />
```

并导入：

```ts
import ShareReport from '@/components/ShareReport';
```

- [ ] **Step 6: 创建隐私说明页面和全站页脚入口**

创建 `app/privacy/page.tsx`：

```tsx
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
```

在 `app/layout.tsx` 的 `{children}` 后、GA4 脚本前加入：

```tsx
<footer className="site-footer">
  <Link href="/privacy">隐私说明</Link>
</footer>
```

并在 `app/layout.tsx` 顶部加入：

```ts
import Link from 'next/link';
```

- [ ] **Step 7: 添加无嵌套的表单、页脚和隐私页样式**

在 `app/globals.css` 添加：

```css
.site-footer {
  padding: 1.5rem;
  border-top: 1px solid #e8d9c8;
  background: #fff;
  text-align: center;
}

.site-footer a,
.privacy-page a {
  color: #ff6b35;
  font-weight: 700;
}

.privacy-page,
.share-report {
  width: min(100% - 2rem, 48rem);
  margin: 0 auto;
}

.privacy-page {
  min-height: calc(100dvh - 5rem);
  padding: 4rem 0;
  line-height: 1.8;
}

.share-report {
  padding: 1.5rem 0 3rem;
}

.share-report form,
.share-report label {
  display: grid;
  gap: 0.5rem;
}

.share-report form {
  gap: 1rem;
  margin-top: 1rem;
}

.share-report select,
.share-report textarea,
.share-report button {
  min-height: 2.75rem;
  border: 1px solid #e8d9c8;
  border-radius: 8px;
  padding: 0.75rem;
  font: inherit;
}

.share-report textarea {
  min-height: 7rem;
  resize: vertical;
}

@media (prefers-color-scheme: dark) {
  .site-footer {
    border-color: rgb(255 255 255 / 10%);
    background: #202020;
  }

  .share-report select,
  .share-report textarea,
  .share-report button {
    border-color: rgb(255 255 255 / 12%);
    background: #2a2a2a;
    color: #f5f5f5;
  }
}
```

- [ ] **Step 8: 运行测试和构建**

Run:

```powershell
npm test
npm run build
```

Expected: tests 和 build 均通过，`/privacy` 出现在路由表。

- [ ] **Step 9: 提交举报和隐私边界**

```powershell
git add tests/lib/share-api.test.ts app/api/shares/[code]/reports/route.ts components/ShareReport.tsx app/s/[code]/page.tsx app/privacy/page.tsx app/layout.tsx app/globals.css
git commit -m "feat: add share reporting and privacy notice"
```

## Task 7: 添加清理脚本和自有服务器部署配置

**Files:**
- Modify: `package.json`
- Create: `scripts/cleanup-shares.mjs`
- Create: `deploy/nginx/rate-limit-zones.conf`
- Create: `deploy/nginx/share-api-locations.conf`
- Create: `docs/deployment-postgresql.md`
- Modify: `README.md`

- [ ] **Step 1: 创建过期清理脚本**

创建 `scripts/cleanup-shares.mjs`：

```js
import pg from 'pg';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL is required.');

const pool = new pg.Pool({ connectionString, max: 1 });
try {
  const result = await pool.query('DELETE FROM wheel_shares WHERE expires_at < now()');
  console.log(`Deleted ${result.rowCount ?? 0} expired share(s).`);
} finally {
  await pool.end();
}
```

在 `package.json` 加入：

```json
"db:cleanup": "node scripts/cleanup-shares.mjs"
```

- [ ] **Step 2: 创建 Nginx 限流配置**

创建 `deploy/nginx/rate-limit-zones.conf`，由 Nginx `http` 块 include：

```nginx
limit_req_zone $binary_remote_addr zone=wheel_share_create:10m rate=10r/m;
limit_req_zone $binary_remote_addr zone=wheel_share_report:10m rate=3r/m;
```

创建 `deploy/nginx/share-api-locations.conf`，由 `dazhuanpan.com` 的 `server` 块 include：

```nginx
location = /api/shares {
    limit_req zone=wheel_share_create burst=10 nodelay;
    limit_req_status 429;
    client_max_body_size 8k;
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}

location ~ ^/api/shares/[A-Za-z0-9_-]{10}/reports$ {
    limit_req zone=wheel_share_report burst=3 nodelay;
    limit_req_status 429;
    client_max_body_size 8k;
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

- [ ] **Step 3: 写入可执行部署文档**

创建 `docs/deployment-postgresql.md`，包含以下完整流程：

````markdown
# PostgreSQL 短链接部署

以下命令适用于 Ubuntu/Debian 单机，项目目录为 `/var/www/dazhuanpan`，Next.js 监听 `127.0.0.1:3000`。

## 安装和初始化

```bash
sudo apt update
sudo apt install -y postgresql postgresql-client

DB_PASSWORD="$(openssl rand -hex 24)"
sudo -u postgres psql --set=app_password="$DB_PASSWORD" <<'SQL'
CREATE ROLE dazhuanpan_app LOGIN PASSWORD :'app_password';
CREATE DATABASE dazhuanpan;
GRANT CONNECT ON DATABASE dazhuanpan TO dazhuanpan_app;
SQL

sudo -u postgres psql -d dazhuanpan -f /var/www/dazhuanpan/db/migrations/001_create_wheel_shares.sql
sudo -u postgres psql -d dazhuanpan <<'SQL'
GRANT USAGE ON SCHEMA public TO dazhuanpan_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON wheel_shares, wheel_share_reports TO dazhuanpan_app;
GRANT USAGE, SELECT ON SEQUENCE wheel_share_reports_id_seq TO dazhuanpan_app;
SQL

sudo install -m 600 /dev/null /etc/dazhuanpan.env
printf 'DATABASE_URL=postgresql://dazhuanpan_app:%s@127.0.0.1:5432/dazhuanpan\n' "$DB_PASSWORD" \
  | sudo tee /etc/dazhuanpan.env >/dev/null
unset DB_PASSWORD
```

让 Next.js 的 systemd 服务使用 `EnvironmentFile=/etc/dazhuanpan.env`，然后执行：

```bash
cd /var/www/dazhuanpan
npm ci
npm run build
sudo systemctl restart dazhuanpan
```

## Nginx 限流

在 `nginx.conf` 的 `http` 块中加入：

```nginx
include /var/www/dazhuanpan/deploy/nginx/rate-limit-zones.conf;
```

在 `dazhuanpan.com` 的 `server` 块中、通用 `location /` 之前加入：

```nginx
include /var/www/dazhuanpan/deploy/nginx/share-api-locations.conf;
```

然后验证并重载：

```bash
sudo nginx -t
sudo systemctl reload nginx
```

## 每日清理

```bash
sudo sh -c 'printf "%s\n" "17 3 * * * root cd /var/www/dazhuanpan && set -a && . /etc/dazhuanpan.env && set +a && /usr/bin/npm run db:cleanup >> /var/log/dazhuanpan-cleanup.log 2>&1" > /etc/cron.d/dazhuanpan-cleanup'
sudo chmod 644 /etc/cron.d/dazhuanpan-cleanup
```

## 人工禁用

```bash
sudo -u postgres psql -d dazhuanpan -c "UPDATE wheel_shares SET disabled_at = now(), disabled_reason = 'manual moderation' WHERE code = 'AbCdEf123_';"
```

禁用前先查看对应举报：

```bash
sudo -u postgres psql -d dazhuanpan -c "SELECT reason, detail, created_at FROM wheel_share_reports WHERE share_code = 'AbCdEf123_' ORDER BY created_at DESC;"
```
````

- [ ] **Step 4: 更新 README**

在 `README.md` 的本地运行章节后加入：

````markdown
## 短链接数据库

自定义分享使用 PostgreSQL。完整部署步骤见 [PostgreSQL 短链接部署](docs/deployment-postgresql.md)。普通开发和转盘核心功能不需要数据库；测试存储层时使用：

```powershell
docker start dazhuanpan-postgres-test
$env:TEST_DATABASE_URL = 'postgresql://postgres:test@127.0.0.1:55432/dazhuanpan_test'
npm run test:db
```
````

- [ ] **Step 5: 验证清理脚本和文档中的 Nginx 文件**

Run:

```powershell
$env:DATABASE_URL = 'postgresql://postgres:test@127.0.0.1:55432/dazhuanpan_test'
npm run db:cleanup
Get-Content deploy/nginx/rate-limit-zones.conf
Get-Content deploy/nginx/share-api-locations.conf
```

Expected: 清理脚本输出删除数量；两个 Nginx 配置分别只包含 zone 和 location 指令。

- [ ] **Step 6: 提交部署支持**

```powershell
git add package.json scripts/cleanup-shares.mjs deploy/nginx/rate-limit-zones.conf deploy/nginx/share-api-locations.conf docs/deployment-postgresql.md README.md
git commit -m "docs: add PostgreSQL share deployment"
```

## Task 8: 全量集成和浏览器验收

**Files:**
- Modify only when a verification failure requires a scoped fix.

- [ ] **Step 1: 运行单元测试、真实数据库测试、lint、构建和审计**

Run:

```powershell
docker start dazhuanpan-postgres-test
$env:TEST_DATABASE_URL = 'postgresql://postgres:test@127.0.0.1:55432/dazhuanpan_test'
npm test
npm run test:db
npm run lint
npm run build
npm audit
```

Expected: unit、integration、lint、build 全部通过，audit 无高危或严重漏洞。

- [ ] **Step 2: 用测试数据库启动生产服务**

Run:

```powershell
$env:DATABASE_URL = 'postgresql://postgres:test@127.0.0.1:55432/dazhuanpan_test'
npm run start -- --port 3100
```

Expected: `http://localhost:3100` 返回 200。

- [ ] **Step 3: 冒烟测试创建、复用和举报 API**

Run:

```powershell
$body = @{
  scenarioSlug = 'custom'
  state = @{ title = '短链测试'; options = @('甲', '乙'); mode = 'remove' }
} | ConvertTo-Json -Depth 4

$first = Invoke-RestMethod -Method Post -Uri http://localhost:3100/api/shares -ContentType application/json -Body $body
$second = Invoke-RestMethod -Method Post -Uri http://localhost:3100/api/shares -ContentType application/json -Body $body
if ($first.path -ne $second.path) { throw 'Identical content did not reuse its short code.' }

$code = Split-Path $first.path -Leaf
$report = @{ reason = 'other'; detail = '自动验收' } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "http://localhost:3100/api/shares/$code/reports" -ContentType application/json -Body $report

Invoke-WebRequest -UseBasicParsing "http://localhost:3100$($first.path)" | Select-Object StatusCode
```

Expected: 两次 path 相同；举报返回 `{ ok: true }`；短链页面状态 200。

- [ ] **Step 4: 浏览器验证干净分享流程**

在 390px 和 1280px 视口验证：

1. `/wheel/what-to-eat` 未修改时分享 `/wheel/what-to-eat`，不请求数据库。
2. 修改标题或选项后分享得到 `/s/[code]`，地址栏不出现 `d`。
3. 打开短链恢复标题、选项和 `remove`/`retain` 模式。
4. 在短链页编辑、转动、重置后 URL 保持不变。
5. 模拟无 `navigator.share` 时复制短链；支持时打开系统分享面板。
6. 旧 `?d=` 链接仍可打开，再分享时生成短链。
7. 分享按钮附近没有公开索引提示；页脚可进入 `/privacy`。
8. 分享页 H1、self-canonical、`index, follow` 正确，且不出现在 `/sitemap.xml`。
9. 举报表单成功和失败状态可读，输入不会导致布局溢出。
10. 未知、过期和禁用短码显示统一 404，且不泄露原始内容。

- [ ] **Step 5: 验证数据库故障边界**

停止测试容器：

```powershell
docker stop dazhuanpan-postgres-test
```

确认首页和 `/wheel/what-to-eat` 仍为 200，转盘可以编辑和转动；`POST /api/shares` 返回 503，`/s/[code]` 显示不可用页面。随后恢复：

```powershell
docker start dazhuanpan-postgres-test
```

- [ ] **Step 6: 检查提交边界**

Run:

```powershell
git status --short
git diff --check
git log --oneline -10
```

Expected: 工作区干净；无空白错误；短链功能按 Task 1-7 独立提交。验证阶段不创建无关提交。

## 计划自检

- 规格覆盖：Task 1 覆盖规范化、内容策略、哈希和基线；Task 2 覆盖 PostgreSQL、365 天续期、碰撞、过期、禁用和举报存储；Task 3-6 覆盖 API、短链页面、干净分享、公开索引、举报和隐私入口；Task 7 覆盖自有服务器权限、Nginx 和清理；Task 8 覆盖故障边界和浏览器回归。
- 无占位内容：路径、类型、SQL、API 状态、环境变量、Docker 命令、Nginx 指令、部署命令、测试和提交范围均已明确。
- 类型一致：短码固定 10 位；`scenarioSlug` 固定为 9 个场景或 `custom`；状态始终为完整 `WheelState`；举报原因固定为四种枚举；所有日期以 `Date` 存储并以 ISO 字符串返回。
- 极简边界：只有 `pg` 是新增运行依赖；无 ORM、缓存、队列、账号、管理前端或第三方短链。
