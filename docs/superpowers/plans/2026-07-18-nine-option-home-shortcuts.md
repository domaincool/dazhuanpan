# 九选项转盘与首页快捷玩法 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将首页和 9 个场景转盘的默认选项全部重做为 9 项，并在首页首屏加入 6 个 Emoji 常用玩法入口。

**Architecture:** 场景默认数据和快捷入口元数据集中在 `lib/scenarios.ts`，首页默认转盘从“吃什么”场景派生，避免两份美食选项漂移。新增无状态 `QuickScenarioLinks` 组件，由 `WheelApp` 的可选属性控制显示，只有首页开启；场景页和分享页不变。

**Tech Stack:** Next.js 15 App Router、React 18、TypeScript、Tailwind CSS、Vitest、React DOM Server、现有浏览器验收工具。

---

## 文件结构

| 路径 | 责任 |
| --- | --- |
| `lib/scenarios.ts` | 保存 9 个场景的新默认选项和 6 个快捷入口元数据。 |
| `lib/presets.ts` | 从“吃什么”场景派生首页默认选项，保留首页标题。 |
| `components/QuickScenarioLinks.tsx` | 渲染首页首屏的 6 个 Emoji + 短文字链接。 |
| `components/WheelApp.tsx` | 接收首页专用开关，并在主旋转按钮后插入快捷栏。 |
| `app/page.tsx` | 仅首页开启快捷栏。 |
| `tests/lib/scenarios.test.ts` | 约束每个场景恰好 9 项、首页默认一致性和内容边界。 |
| `tests/lib/share-state.test.ts` | 更新干净场景基线为新的 9 项数据。 |
| `tests/lib/quick-scenarios.test.tsx` | 验证 6 个入口的数据有效性、href 和无障碍名称。 |
| `tests/lib/wheel-app.test.tsx` | 验证快捷栏只在显式开启时渲染。 |

## Task 1: 重做全部默认选项并锁定 9 项规则

**Files:**
- Modify: `tests/lib/scenarios.test.ts`
- Modify: `tests/lib/share-state.test.ts`
- Modify: `lib/scenarios.ts`
- Modify: `lib/presets.ts`

- [ ] **Step 1: 写入会失败的 9 项数据测试**

将 `tests/lib/scenarios.test.ts` 改为：

```ts
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_WHEEL_STATE,
  MAX_OPTION_LENGTH,
} from '../../lib/presets';
import { getScenario, SCENARIOS } from '../../lib/scenarios';

describe('scenario catalog', () => {
  it('publishes exactly nine unique scenario slugs', () => {
    expect(SCENARIOS).toHaveLength(9);
    expect(new Set(SCENARIOS.map((scenario) => scenario.slug)).size).toBe(9);
  });

  it('returns the meal scenario and rejects unknown slugs', () => {
    expect(getScenario('what-to-eat')?.mode).toBe('retain');
    expect(getScenario('missing')).toBeNull();
  });

  it('gives every scenario exactly nine valid unique options', () => {
    for (const scenario of SCENARIOS) {
      expect(scenario.options).toHaveLength(9);
      expect(new Set(scenario.options).size).toBe(9);
      for (const option of scenario.options) {
        expect(option.trim()).toBe(option);
        expect(option.length).toBeGreaterThan(0);
        expect(option.length).toBeLessThanOrEqual(MAX_OPTION_LENGTH);
      }
    }
  });

  it('keeps every scenario independently indexable', () => {
    for (const scenario of SCENARIOS) {
      expect(scenario.description.length).toBeGreaterThanOrEqual(60);
      expect(scenario.faqs).toHaveLength(3);
      expect(scenario.relatedSlugs.length).toBeGreaterThanOrEqual(2);
      for (const relatedSlug of scenario.relatedSlugs) {
        expect(getScenario(relatedSlug)).not.toBeNull();
      }
    }
  });

  it('uses the meal scenario options on the homepage', () => {
    expect(DEFAULT_WHEEL_STATE).toMatchObject({
      title: '今天吃什么？',
      mode: 'retain',
    });
    expect(DEFAULT_WHEEL_STATE.options).toHaveLength(9);
    expect(DEFAULT_WHEEL_STATE.options).toEqual(getScenario('what-to-eat')?.options);
  });
});
```

在 `tests/lib/share-state.test.ts` 的“recognizes only exact clean scenario baselines”测试中，将第一个状态改为：

```ts
expect(isScenarioBaseline({
  title: '吃什么转盘',
  options: [
    '火锅',
    '烧烤',
    '麻辣烫',
    '汉堡炸鸡',
    '兰州拉面',
    '饺子馄饨',
    '轻食沙拉',
    '日料寿司',
    '自己做饭',
  ],
  mode: 'retain',
}, 'what-to-eat')).toBe(true);
```

- [ ] **Step 2: 运行测试并确认 RED**

Run:

```powershell
npm test -- tests/lib/scenarios.test.ts tests/lib/share-state.test.ts
```

Expected: FAIL；场景仍只有 6 项，首页默认仍只有 6 项，新的“吃什么”基线尚未匹配。

- [ ] **Step 3: 替换 9 个场景的全部默认选项**

在 `lib/scenarios.ts` 中将每个场景的 `options` 精确替换为：

```ts
// what-to-eat
options: [
  '火锅',
  '烧烤',
  '麻辣烫',
  '汉堡炸鸡',
  '兰州拉面',
  '饺子馄饨',
  '轻食沙拉',
  '日料寿司',
  '自己做饭',
],

// milk-tea
options: [
  '珍珠奶茶',
  '杨枝甘露',
  '生椰拿铁',
  '芋泥波波',
  '柠檬茶',
  '乌龙奶茶',
  '抹茶拿铁',
  '葡萄冰茶',
  '店员推荐',
],

// weekend-plan
options: [
  '公园散步',
  '看电影',
  '逛博物馆',
  '爬山徒步',
  '骑行',
  '探店',
  '桌游聚会',
  '近郊露营',
  '宅家充电',
],

// travel-destination
options: ['北京', '上海', '成都', '杭州', '重庆', '西安', '厦门', '长沙', '青岛'],

// movie-picker
options: [
  '喜剧片',
  '动作片',
  '悬疑片',
  '科幻片',
  '爱情片',
  '动画片',
  '恐怖片',
  '剧情片',
  '纪录片',
],

// date-ideas
options: [
  '一起做饭',
  '看电影',
  '咖啡馆聊天',
  '公园散步',
  '逛书店',
  '看日落',
  '手作体验',
  '密室逃脱',
  '去游乐园',
],

// truth-or-dare
options: [
  '分享最近的小确幸',
  '说出一个小秘密',
  '讲一次尴尬经历',
  '真诚赞美在场一人',
  '模仿一种动物',
  '用方言说一句话',
  '唱一段喜欢的歌',
  '做十个开合跳',
  '展示常用表情包',
],

// icebreaker
options: [
  '30 秒自我介绍',
  '两个真相一个谎言',
  '说出最近的快乐事',
  '推荐一首歌',
  '分享一个童年爱好',
  '找出三个人的共同点',
  '用三个词描述自己',
  '比划猜一个词',
  '分享一件想尝试的事',
],

// random-picker
options: [
  '参与者 1',
  '参与者 2',
  '参与者 3',
  '参与者 4',
  '参与者 5',
  '参与者 6',
  '参与者 7',
  '参与者 8',
  '参与者 9',
],
```

只替换 `options`；保留每个场景现有的 `slug`、标题、描述、模式、FAQ 和关联场景。

- [ ] **Step 4: 让首页默认转盘复用“吃什么”选项**

将 `lib/presets.ts` 改为：

```ts
import { getScenario, toWheelState } from './scenarios';
import type { WheelState } from './wheel-state';

export const MAX_SHARE_OPTIONS = 15;
export const MAX_WHEEL_OPTIONS = 30;
export const MAX_OPTION_LENGTH = 20;
export const MIN_SPIN_OPTIONS = 2;

const mealScenario = getScenario('what-to-eat');
if (!mealScenario) {
  throw new Error('The what-to-eat scenario is required.');
}

export const DEFAULT_WHEEL_STATE: WheelState = {
  ...toWheelState(mealScenario),
  title: '今天吃什么？',
};
```

- [ ] **Step 5: 运行数据与分享基线测试并确认 GREEN**

Run:

```powershell
npm test -- tests/lib/scenarios.test.ts tests/lib/share-state.test.ts
```

Expected: PASS；2 个测试文件共 10 个测试通过。

- [ ] **Step 6: 运行全部单元测试**

Run:

```powershell
npm test
```

Expected: PASS；现有 URL 编解码、分享 API 和转盘会话测试不受影响。

- [ ] **Step 7: 提交默认数据改动**

```powershell
git add lib/scenarios.ts lib/presets.ts tests/lib/scenarios.test.ts tests/lib/share-state.test.ts
git commit -m "feat: redesign wheel default options"
```

## Task 2: 建立 6 个快捷入口数据和展示组件

**Files:**
- Modify: `lib/scenarios.ts`
- Create: `components/QuickScenarioLinks.tsx`
- Create: `tests/lib/quick-scenarios.test.tsx`

- [ ] **Step 1: 写入快捷入口数据和真实标记测试**

创建 `tests/lib/quick-scenarios.test.tsx`：

```tsx
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import QuickScenarioLinks from '../../components/QuickScenarioLinks';
import { getScenario, QUICK_SCENARIOS } from '../../lib/scenarios';

describe('quick scenario links', () => {
  it('publishes six unique links to valid scenarios', () => {
    expect(QUICK_SCENARIOS).toHaveLength(6);
    expect(new Set(QUICK_SCENARIOS.map((item) => item.slug)).size).toBe(6);

    for (const item of QUICK_SCENARIOS) {
      expect(getScenario(item.slug)).not.toBeNull();
      expect(item.label).not.toBe('');
      expect(item.emoji).not.toBe('');
    }
  });

  it('renders each link with a text name and hidden decorative emoji', () => {
    const html = renderToStaticMarkup(<QuickScenarioLinks />);

    for (const item of QUICK_SCENARIOS) {
      expect(html).toContain(`href="/wheel/${item.slug}"`);
      expect(html).toContain(`aria-label="${item.label}"`);
    }
    expect(html.match(/aria-hidden="true"/g)).toHaveLength(6);
  });
});
```

- [ ] **Step 2: 运行组件测试并确认 RED**

Run:

```powershell
npm test -- tests/lib/quick-scenarios.test.tsx
```

Expected: FAIL；`QuickScenarioLinks` 和 `QUICK_SCENARIOS` 尚不存在。

- [ ] **Step 3: 添加 6 个快捷入口元数据**

在 `lib/scenarios.ts` 的 `SCENARIOS` 定义之后、`getScenario` 之前加入：

```ts
export const QUICK_SCENARIOS = [
  { slug: 'what-to-eat', label: '吃什么', emoji: '🍜' },
  { slug: 'milk-tea', label: '奶茶', emoji: '🧋' },
  { slug: 'weekend-plan', label: '周末', emoji: '🎡' },
  { slug: 'travel-destination', label: '旅行', emoji: '✈️' },
  { slug: 'movie-picker', label: '电影', emoji: '🎬' },
  { slug: 'random-picker', label: '点名', emoji: '🎯' },
] as const;
```

- [ ] **Step 4: 创建无状态快捷入口组件**

创建 `components/QuickScenarioLinks.tsx`：

```tsx
import Link from 'next/link';
import { QUICK_SCENARIOS } from '@/lib/scenarios';

export default function QuickScenarioLinks() {
  return (
    <nav aria-labelledby="quick-scenario-heading" className="w-full md:max-w-sm">
      <h2
        className="mb-2 text-left text-xs font-bold text-[#76695F] dark:text-white/58"
        id="quick-scenario-heading"
      >
        常用玩法
      </h2>
      <div className="grid grid-cols-6 gap-1 sm:gap-2">
        {QUICK_SCENARIOS.map((item) => (
          <Link
            aria-label={item.label}
            className="flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 rounded-lg border border-[#E8D9C8] bg-white/60 px-1 py-2 text-ink transition hover:border-flame hover:text-flame dark:border-white/12 dark:bg-white/5 dark:text-[#F5F5F5] dark:hover:border-[#FF8A5C] dark:hover:text-[#FF8A5C]"
            href={`/wheel/${item.slug}`}
            key={item.slug}
          >
            <span aria-hidden="true" className="text-2xl leading-none">
              {item.emoji}
            </span>
            <span className="whitespace-nowrap text-center text-[11px] font-bold sm:text-xs">
              {item.label}
            </span>
          </Link>
        ))}
      </div>
    </nav>
  );
}
```

- [ ] **Step 5: 运行快捷入口测试并确认 GREEN**

Run:

```powershell
npm test -- tests/lib/quick-scenarios.test.tsx
```

Expected: PASS；2 个测试通过，服务端标记包含 6 个有效链接和 6 个隐藏 Emoji。

- [ ] **Step 6: 运行 lint**

Run:

```powershell
npm run lint
```

Expected: PASS；无 ESLint 错误。

- [ ] **Step 7: 提交快捷入口组件**

```powershell
git add lib/scenarios.ts components/QuickScenarioLinks.tsx tests/lib/quick-scenarios.test.tsx
git commit -m "feat: add quick wheel links"
```

## Task 3: 仅在首页首屏接入快捷栏

**Files:**
- Create: `tests/lib/wheel-app.test.tsx`
- Modify: `components/WheelApp.tsx`
- Modify: `app/page.tsx`

- [ ] **Step 1: 写入会失败的首页开关测试**

创建 `tests/lib/wheel-app.test.tsx`：

```tsx
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import WheelApp from '../../components/WheelApp';

const state = {
  title: '测试转盘',
  options: ['甲', '乙'],
  mode: 'retain' as const,
};

describe('wheel app quick scenarios', () => {
  it('renders quick scenarios only when explicitly enabled', () => {
    const enabled = renderToStaticMarkup(
      <WheelApp initialState={state} showQuickScenarios />,
    );
    const disabled = renderToStaticMarkup(
      <WheelApp initialState={state} />,
    );

    expect(enabled).toContain('aria-labelledby="quick-scenario-heading"');
    expect(disabled).not.toContain('aria-labelledby="quick-scenario-heading"');
  });
});
```

- [ ] **Step 2: 运行开关测试并确认 RED**

Run:

```powershell
npm test -- tests/lib/wheel-app.test.tsx
```

Expected: FAIL；`WheelApp` 尚未渲染快捷栏，启用版本的 HTML 中找不到 `quick-scenario-heading`。

- [ ] **Step 3: 给 WheelApp 增加首页专用开关**

在 `components/WheelApp.tsx` 顶部导入：

```ts
import QuickScenarioLinks from './QuickScenarioLinks';
```

将属性类型改为：

```ts
type WheelAppProps = {
  initialState: WheelState;
  scenarioSlug?: string;
  isShared?: boolean;
  showQuickScenarios?: boolean;
};
```

将参数解构改为：

```ts
export default function WheelApp({
  initialState,
  scenarioSlug = 'custom',
  isShared = false,
  showQuickScenarios = false,
}: WheelAppProps) {
```

在主旋转按钮的条件分支之后、左侧 `section` 结束之前加入：

```tsx
{showQuickScenarios ? <QuickScenarioLinks /> : null}
```

- [ ] **Step 4: 仅在首页开启快捷栏**

在 `app/page.tsx` 的 `WheelApp` 上加入：

```tsx
<WheelApp
  initialState={initialState}
  isShared={Boolean(sharedState)}
  key={`custom:${rawShare ?? 'default'}`}
  scenarioSlug="custom"
  showQuickScenarios
/>
```

不要修改 `app/wheel/[slug]/page.tsx` 或 `app/s/[code]/page.tsx`，它们依赖默认值 `false`。

- [ ] **Step 5: 运行开关与快捷入口测试并确认 GREEN**

Run:

```powershell
npm test -- tests/lib/wheel-app.test.tsx tests/lib/quick-scenarios.test.tsx
```

Expected: PASS；3 个测试通过。

- [ ] **Step 6: 运行全部单元测试和生产构建**

Run:

```powershell
npm test
npm run build
```

Expected: PASS；构建路由保持 `/`、9 个 `/wheel/[slug]`、`/s/[code]` 和现有 API。

- [ ] **Step 7: 提交首页接入**

```powershell
git add app/page.tsx components/WheelApp.tsx tests/lib/wheel-app.test.tsx
git commit -m "feat: show quick wheels on homepage"
```

## Task 4: 全量验证与双视口验收

**Files:**
- Modify only when a verification failure requires a scoped, test-first fix.

- [ ] **Step 1: 运行完整自动验证**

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

Expected:

- 单元测试和数据库测试全部通过。
- lint 无错误。
- build 成功并生成现有路由。
- audit 为 0 个漏洞。

- [ ] **Step 2: 用最终构建启动本地生产服务**

先停止占用 3100 端口的旧预览进程，再运行：

```powershell
$env:DATABASE_URL = 'postgresql://postgres:test@127.0.0.1:55432/dazhuanpan_test'
npm run start -- --port 3100
```

Expected: `http://localhost:3100/` 返回 200。

- [ ] **Step 3: 在 390px 验收首页首屏**

浏览器检查：

1. 首页默认标题仍为“今天吃什么？”。
2. 转盘显示 9 个全新美食选项。
3. “开始旋转”之后立即出现“常用玩法”。
4. 6 个入口全部可见，Emoji 和短文字不换行、不裁切。
5. `document.documentElement.scrollWidth === document.documentElement.clientWidth`。
6. 快捷入口位于第一屏，单项高度不少于 44px。

- [ ] **Step 4: 在 1280px 验收桌面布局**

浏览器检查：

1. 快捷栏位于转盘左栏、主按钮下方。
2. 快捷栏宽度不超过左栏和转盘区域。
3. 转盘、标题和编辑区仍为清晰双栏，无重叠或横向溢出。
4. 首页下方完整玩法区保持原样。

- [ ] **Step 5: 验证全部入口和页面边界**

逐一点击或直接检查 6 个入口：

```text
/wheel/what-to-eat
/wheel/milk-tea
/wheel/weekend-plan
/wheel/travel-destination
/wheel/movie-picker
/wheel/random-picker
```

Expected:

- 每个 URL 返回 200，并恢复对应的 9 个默认选项。
- 具体场景页不显示“常用玩法”快捷栏。
- `/s/[code]` 分享页不显示快捷栏。
- 旧 `?d=` 链接仍恢复链接中保存的旧选项，编辑和旋转正常。

- [ ] **Step 6: 检查最终提交边界**

Run:

```powershell
git status --short
git diff --check
git log --oneline -8
```

Expected: 工作树干净、无空白错误，Task 1-3 各有独立提交；验收阶段无无关提交。

## 计划自检

- 规格覆盖：Task 1 覆盖首页和 9 个场景的全新 9 项数据及旧分享基线；Task 2 覆盖 6 个 Emoji 入口；Task 3 覆盖首页专用显示与位置；Task 4 覆盖自动测试、双视口、链接和兼容性。
- 无新增依赖：使用 React DOM Server 做标记测试，使用 Emoji 做视觉图标。
- 类型一致：快捷入口统一使用 `QUICK_SCENARIOS`，字段固定为 `slug`、`label`、`emoji`；显示开关固定为 `showQuickScenarios`。
- 范围边界：不修改数据库、分享 API、场景 URL、完整玩法区或 SEO 路由。
