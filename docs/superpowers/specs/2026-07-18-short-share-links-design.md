# PostgreSQL 短分享链接设计

## 设计状态

本规格扩展《日常社交决策转盘设计》，替代其中“编辑时自动把完整状态写入 `?d=`”的分享方案。旧 `?d=` 链接继续兼容，但新分享统一使用干净场景 URL 或 PostgreSQL 短码。

已确认的部署条件：自有香港服务器、PostgreSQL、匿名分享、分享记录自最近一次分享起保留 365 天。分享页允许搜索引擎收录。

## 目标与边界

目标：

- 自定义转盘生成本站短链接，例如 `/s/A7k3Qx9B2m`；
- 打开、编辑、转动和重置时，地址栏始终保留短链接；
- 未修改的公开场景直接分享 `/wheel/[slug]`，不创建数据库记录；
- 相同内容重复分享时复用短码，并将有效期延长至最新分享后的 365 天；
- 兼容现有首页或场景页上的 `?d=` 链接；
- 允许有效分享页被搜索引擎自然发现和收录。

本期不做账号、私人分享、短码自定义、分享记录管理、公开模板列表、站内搜索或后台管理界面。人工下架通过数据库维护命令完成。

## 分享流程

```text
用户点击“分享转盘”
  -> 当前状态等于场景基线：直接分享 /wheel/[slug]
  -> 自定义或已修改：POST /api/shares
      -> 服务端清洗、校验和内容策略检查
      -> 计算规范化内容 SHA-256
      -> 复用已有短码或生成 10 位随机短码
      -> 写入 PostgreSQL，expires_at = now() + 365 days
      -> 返回 /s/[code]
  -> 支持 Web Share API：打开系统分享面板
  -> 其他浏览器：复制短链接
```

访问 `/s/[code]` 时，服务器读取未过期且未禁用的记录，并直接把完整 `WheelState` 交给 `WheelApp`。页面不跳转到 `?d=`，因此接收者看到的始终是短网址。

现有 `WheelApp` 不再在状态变化时调用 `history.replaceState` 写入 `d`。旧链接仍由首页和场景页服务端解码；从旧链接再次分享时走短码接口。编辑中的草稿只存在当前页面内，刷新会恢复页面打开时的基线状态。

## 数据模型

使用两张表，不引入 ORM，数据库访问使用成熟的 `pg` 驱动。

```sql
CREATE TABLE wheel_shares (
  code varchar(10) PRIMARY KEY,
  payload jsonb NOT NULL,
  scenario_slug varchar(40) NOT NULL,
  payload_hash char(64) UNIQUE NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  disabled_at timestamptz,
  disabled_reason varchar(200)
);

CREATE INDEX wheel_shares_expires_at_idx ON wheel_shares (expires_at);

CREATE TABLE wheel_share_reports (
  id bigserial PRIMARY KEY,
  share_code varchar(10) NOT NULL REFERENCES wheel_shares(code) ON DELETE CASCADE,
  reason varchar(20) NOT NULL,
  detail varchar(200),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX wheel_share_reports_code_idx ON wheel_share_reports (share_code);
```

`payload` 只保存规范化后的 `{ title, options, mode }`。`scenario_slug` 只允许 9 个已知 slug 或 `custom`。内容哈希覆盖版本号、场景 slug 和规范化 payload，避免不同场景错误复用同一短码。

短码使用 Node `crypto.randomBytes` 生成 10 位 URL 安全字符，提供约 60 位随机空间。数据库主键处理极低概率的短码碰撞；发生碰撞时最多重试三次。`payload_hash` 唯一约束处理并发重复分享。重复分享已禁用内容时返回内容策略错误，不创建绕过下架的新短码。

## 接口契约

### `POST /api/shares`

请求：

```json
{
  "scenarioSlug": "what-to-eat",
  "state": {
    "title": "今晚吃什么",
    "options": ["火锅", "烧烤"],
    "mode": "retain"
  }
}
```

服务端规则：

- 标题最多 24 个字符；
- 选项清洗后必须为 2 至 15 个唯一值；
- 每个选项最多 20 个字符；
- 模式只允许 `retain` 或 `remove`；
- 场景只允许现有 9 个 slug 或 `custom`；
- 拒绝控制字符、HTML 标签、网址、邮箱、明显电话号码和身份证号码；
- 客户端提交的数据始终重新清洗，不信任前端校验结果。

成功统一返回 HTTP 200：

```json
{
  "path": "/s/A7k3Qx9B2m",
  "expiresAt": "2027-07-18T00:00:00.000Z"
}
```

错误使用稳定状态码：请求格式错误为 400，内容策略拒绝为 422，限流为 429，数据库不可用为 503。响应不包含 SQL、连接信息、内容哈希或内部堆栈。

### `POST /api/shares/[code]/reports`

接受 `privacy`、`abuse`、`illegal`、`other` 四种原因，补充说明最多 200 字。接口只记录举报，不自动下架，避免匿名举报被用来攻击正常链接。管理员通过受限数据库命令设置 `disabled_at` 和 `disabled_reason`。

### `/s/[code]`

有效记录直接服务端渲染分享转盘。不存在、过期或禁用的记录统一显示“分享不可用或已过期”和返回首页入口，不区分具体原因。Next.js App Router 页面采用 404 状态；不为 410 单独增加 middleware 或自定义服务器，因为两者都会引入第二次数据库查询和额外路由复杂度，搜索引擎同样会移除持续返回 404 的过期 URL。

## 用户体验

- 分享按钮文字改为“分享转盘”；
- 请求期间显示“生成中…”并禁用按钮；
- Web Share API 可用时分享标题、简短文案和短链接；
- 不支持系统分享时复制短链接并提示“短链接已复制”；
- 失败时提示“生成失败，请稍后重试”，不自动退回长链接；
- 分享按钮附近不显示公开收录提示，也不增加首次分享确认弹窗；
- 全站页脚提供低干扰的“隐私说明”入口，隐私页说明短链公开、可能被搜索引擎收录并保存 365 天；
- 分享页提供“举报”入口，使用最小表单提交原因；
- 过期或下架页面不展示原始标题和选项。

## SEO 与隐私

有效短链页允许 `index, follow`，metadata title 使用经过清洗的转盘标题，description 使用不包含选项全文的固定文案，canonical 指向当前 `/s/[code]`。

短链不主动加入 sitemap，搜索引擎只通过用户公开发布的外部链接自然发现，避免数据库记录批量污染索引。过期、禁用和不存在页面返回 404，并使用 `noindex` 的错误页。

公开索引意味着转盘标题可能出现在搜索结果中。分享流程不增加常驻提示或确认步骤，公开性和保存期限改由全站页脚的隐私说明明确披露；服务端执行基础个人信息模式拦截，但不承诺识别所有敏感信息。产品不得在其他文案中暗示短链接是私密或不可猜测的存储空间。

## 安全与运维

- PostgreSQL 仅监听本机或内网，应用通过 `DATABASE_URL` 连接；
- 应用数据库账号只授予两张表所需权限；
- `pg` 使用进程级连接池，连接数上限保持较小，适配单机 Next.js；
- Nginx 对 `POST /api/shares` 限制每 IP 每分钟 10 次并允许小幅突发；
- 举报接口限制更严格，每 IP 每分钟 3 次；
- 所有页面依靠 React 默认转义，数据库内容不得通过 `dangerouslySetInnerHTML` 输出；
- 每日 cron 执行 `DELETE FROM wheel_shares WHERE expires_at < now()`，外键级联清理举报；
- PostgreSQL 纳入服务器现有备份策略，但短链数据不要求永久归档；
- 日志记录状态码、耗时和短码，不记录完整 payload、数据库密码或用户输入。

## 代码边界

- `lib/share-state.ts`：规范化、比较场景基线、内容策略、哈希和短码纯函数；
- `lib/db.ts`：唯一 PostgreSQL 连接池；
- `lib/share-store.ts`：创建、读取、举报和过期判断；
- `app/api/shares/route.ts`：创建短链接口；
- `app/api/shares/[code]/reports/route.ts`：举报接口；
- `app/s/[code]/page.tsx`：分享页与 metadata；
- `app/s/[code]/not-found.tsx`：过期、禁用和不存在状态；
- `app/privacy/page.tsx`：公开分享、搜索收录、保存期限和举报规则；
- `app/layout.tsx`：在全站页脚提供“隐私说明”链接；
- `components/WheelApp.tsx`：调用短链接口、Web Share/复制降级，不直接访问数据库；
- `db/migrations/001_create_wheel_shares.sql`：可重复审阅的建表迁移。

不增加仓储接口、ORM、缓存层、消息队列或后台管理前端。单机 PostgreSQL 已覆盖当前规模。

## 验证标准

自动验证：

- 状态规范化、基线比较、内容策略、哈希稳定性和短码格式单元测试；
- 创建、重复创建、续期、碰撞重试、过期、禁用和举报的数据库集成测试；
- API 对非法模式、超过 15 项、个人信息模式和数据库不可用返回正确状态；
- 旧 `?d=` codec 测试继续通过；
- lint、生产构建和依赖审计通过。

浏览器验证：

- 未修改场景分享干净 `/wheel/[slug]`；
- 修改后得到 `/s/[code]`，地址栏不出现 `d`；
- 短链打开后恢复标题、选项和模式；
- 在短链页编辑、转动和重置不改变 URL；
- Web Share 可用时调用系统面板，不可用时复制；
- 旧长链接可打开并可重新生成短链；
- 隐私说明入口、举报入口、公开 canonical 和 robots metadata 正确；
- 过期、禁用和未知短码不泄露内容；
- PostgreSQL 停止时现有转盘仍可编辑和转动，仅短链创建/读取失败。

## 部署与回滚

部署顺序为：安装 PostgreSQL、创建受限账号和数据库、执行 SQL 迁移、设置 `DATABASE_URL`、配置 Nginx 限流、构建并重启 Next.js、配置每日清理任务，最后执行短链创建和读取冒烟测试。

回滚时先恢复旧应用版本。数据库表可以保留，不影响旧版运行；旧 `?d=` 链接继续可用。若短链功能暂时停用，`/s/[code]` 返回维护状态，但首页、场景页和转盘核心功能不依赖 PostgreSQL。
