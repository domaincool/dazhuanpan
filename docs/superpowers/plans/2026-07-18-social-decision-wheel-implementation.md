# 日常社交决策转盘 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将现有随机转盘升级为支持 9 个可索引场景页、两种抽取模式、批量编辑、可靠分享和基础 SEO/测量的日常社交决策玩法库。

**Architecture:** 以静态场景配置作为唯一内容来源，`/wheel/[slug]` 在服务端生成 SEO 内容和 metadata，现有客户端转盘只接收完整的 `WheelState`。将无重复抽取和分享编码抽到纯函数中，通过 Vitest 验证；GA4 仅作为可选的非阻塞测量脚本，核心体验不依赖外部服务。

**Tech Stack:** Next.js 15 App Router、React 18、TypeScript、Tailwind CSS、Vitest（开发期单元测试）、Google Search Console、可选 GA4。

---

## 固定约束

- 保留已有 `components/LuckyWheel.tsx` 的浮点坐标修复；执行前先确认它仍是独立的未提交改动，不能被本计划的提交意外包含。
- 场景 URL 固定为 `/wheel/[slug]`；首批只生成 9 个场景。
- 单个转盘最多 30 个唯一选项；只有不超过 15 项的状态允许生成分享链接。
- 旧分享链接没有 `mode` 时默认 `retain`；旧数组格式也必须继续可解析。
- 不添加数据库、登录、用户投稿或运行时第三方依赖。Vitest 是唯一新增的开发依赖。

## 文件结构

| 路径 | 责任 |
| --- | --- |
| `lib/wheel-state.ts` | `WheelMode`、`WheelState` 和状态常量类型。 |
| `lib/presets.ts` | 选项数量限制和首页默认转盘。 |
| `lib/scenarios.ts` | 9 个场景的静态内容、SEO 数据、FAQ 和查询函数。 |
| `lib/url-codec.ts` | 分享状态的编码、旧链接兼容和选项限制。 |
| `lib/wheel-session.ts` | 无重复抽取的删除和终局判定纯函数。 |
| `lib/analytics.ts` | 无用户文本的 GA4 事件发送。 |
| `components/WheelApp.tsx` | 编辑、批量编辑、重置、快捷键、分享、抽取模式 UI。 |
| `components/ScenarioGrid.tsx` | 首页三组场景卡片。 |
| `app/page.tsx` | 首页默认/分享状态和场景入口。 |
| `app/wheel/[slug]/page.tsx` | 场景页、静态参数、metadata、canonical 与服务端正文。 |
| `app/layout.tsx` | 默认 metadata 和可选 GA4 脚本。 |
| `app/sitemap.ts` / `app/robots.ts` | 可索引 URL 和抓取规则。 |
| `tests/lib/*.test.ts` | 状态、编码和静态场景配置的单元测试。 |

## 场景内容基线

`lib/scenarios.ts` 中的 9 个配置必须使用以下 slug、模式和默认选项。每项同时提供 `description`、3 条 FAQ 和关联 slug；描述面向真实使用场景，不复用相同段落。

| Slug | 模式 | 默认选项 |
| --- | --- | --- |
| `what-to-eat` | `retain` | 沙县小吃、麦当劳、轻食沙拉、隆江猪脚饭、麻辣烫、自己煮 |
| `milk-tea` | `retain` | 珍珠奶茶、杨枝甘露、生椰拿铁、芋泥波波、柠檬茶、乌龙奶茶 |
| `weekend-plan` | `retain` | 公园散步、看电影、逛展览、桌游、骑行、探店 |
| `travel-destination` | `retain` | 北京、上海、成都、杭州、厦门、重庆 |
| `movie-picker` | `retain` | 喜剧片、动作片、悬疑片、爱情片、动画片、纪录片 |
| `date-ideas` | `retain` | 一起做饭、逛公园、看电影、咖啡馆聊天、手作体验、夜间散步 |
| `truth-or-dare` | `remove` | 分享一个小秘密、模仿一种动物、给朋友一个真诚赞美、讲一次尴尬经历、用方言说一句话、做十个开合跳 |
| `icebreaker` | `remove` | 两个真相一个谎言、30 秒自我介绍、说出最近的快乐事、推荐一首歌、猜一个童年爱好、分享一张手机里的照片故事 |
| `random-picker` | `remove` | 同学 1、同学 2、同学 3、同学 4、同学 5、同学 6 |

## Task 1: 建立测试入口与会话纯函数

**Files:**
- Modify: `package.json`
- Modify: `package-lock.json`
- Create: `lib/wheel-session.ts`
- Create: `tests/lib/wheel-session.test.ts`

- [ ] **Step 1: 添加 Vitest 开发依赖与测试脚本**

Run:

```powershell
npm install --save-dev vitest
```

在 `package.json` 的 `scripts` 中加入：

```json
"test": "vitest run"
```

保留原有 `dev`、`build` 和 `lint` 脚本。Vitest 只用于纯 TypeScript 逻辑测试，不加入生产依赖。

- [ ] **Step 2: 写入会失败的终局测试**

创建 `tests/lib/wheel-session.test.ts`：

```ts
import { describe, expect, it } from 'vitest';
import { getTerminalOption, removeSelectedOption } from '../../lib/wheel-session';

describe('wheel session', () => {
  it('removes only the selected option when continuing', () => {
    expect(removeSelectedOption(['甲', '乙', '丙'], '乙')).toEqual(['甲', '丙']);
  });

  it('returns the last option only when one option remains', () => {
    expect(getTerminalOption(['甲', '乙'])).toBeNull();
    expect(getTerminalOption(['甲'])).toBe('甲');
  });
});
```

- [ ] **Step 3: 运行测试并确认失败**

Run:

```powershell
npm test -- tests/lib/wheel-session.test.ts
```

Expected: FAIL，提示找不到 `../../lib/wheel-session`。

- [ ] **Step 4: 实现会话纯函数**

创建 `lib/wheel-session.ts`：

```ts
export function removeSelectedOption(options: string[], selected: string): string[] {
  return options.filter((option) => option !== selected);
}

export function getTerminalOption(options: string[]): string | null {
  return options.length === 1 ? options[0] : null;
}
```

- [ ] **Step 5: 运行测试并确认通过**

Run:

```powershell
npm test -- tests/lib/wheel-session.test.ts
```

Expected: PASS，2 tests passed。

- [ ] **Step 6: 提交测试入口和会话函数**

```powershell
git add package.json package-lock.json lib/wheel-session.ts tests/lib/wheel-session.test.ts
git commit -m "test: add wheel session coverage"
```

## Task 2: 加固分享编码与旧链接兼容

**Files:**
- Modify: `lib/wheel-state.ts`
- Modify: `lib/presets.ts`
- Modify: `lib/url-codec.ts`
- Modify: `components/WheelApp.tsx`
- Create: `tests/lib/url-codec.test.ts`

- [ ] **Step 1: 写入会失败的编码测试**

创建 `tests/lib/url-codec.test.ts`：

```ts
import { describe, expect, it } from 'vitest';
import { decodeWheelState, encodeWheelState } from '../../lib/url-codec';

function encodeLegacy(value: unknown): string {
  return Buffer.from(encodeURIComponent(JSON.stringify(value)), 'binary').toString('base64url');
}

describe('wheel URL codec', () => {
  it('defaults legacy object links to retain mode', () => {
    const state = decodeWheelState(encodeLegacy({ title: '老链接', options: ['甲', '乙'] }));

    expect(state).toEqual({ title: '老链接', options: ['甲', '乙'], mode: 'retain' });
  });

  it('continues to decode legacy array links', () => {
    const state = decodeWheelState(encodeLegacy(['甲', '乙']));

    expect(state).toEqual({ title: '今天吃什么？', options: ['甲', '乙'], mode: 'retain' });
  });

  it('round-trips remove mode', () => {
    const encoded = encodeWheelState({ title: '点名', options: ['甲', '乙'], mode: 'remove' });

    expect(encoded).not.toBeNull();
    expect(decodeWheelState(encoded)).toEqual({ title: '点名', options: ['甲', '乙'], mode: 'remove' });
  });

  it('defaults unknown modes to retain', () => {
    const state = decodeWheelState(encodeLegacy({ title: '未知模式', options: ['甲', '乙'], mode: 'future' }));

    expect(state?.mode).toBe('retain');
  });

  it('refuses to encode more than fifteen share options', () => {
    const options = Array.from({ length: 16 }, (_, index) => `选项 ${index}`);

    expect(encodeWheelState({ title: '太多', options, mode: 'retain' })).toBeNull();
  });
});
```

- [ ] **Step 2: 运行测试并确认失败**

Run:

```powershell
npm test -- tests/lib/url-codec.test.ts
```

Expected: FAIL，`WheelState` 尚未携带模式且编码器尚未返回 `null`。

- [ ] **Step 3: 在同一任务中完成状态类型、预设和编码迁移**

将 `lib/wheel-state.ts` 改为：

```ts
export const WHEEL_MODES = ['retain', 'remove'] as const;

export type WheelMode = (typeof WHEEL_MODES)[number];

export type WheelState = {
  title: string;
  options: string[];
  mode: WheelMode;
};
```

在 `lib/presets.ts` 中保留 `MAX_SHARE_OPTIONS = 15`，新增 `MAX_WHEEL_OPTIONS = 30`，并让 `DEFAULT_WHEEL_STATE` 包含 `mode: 'retain'`。删除没有调用方且会被场景目录取代的 `PRESETS` 导出，避免保留第二套预设来源。

在 `lib/url-codec.ts` 中：

```ts
export function sanitizeMode(value: unknown): WheelMode {
  return value === 'remove' ? 'remove' : 'retain';
}

export function encodeWheelState(state: WheelState): string | null {
  const options = sanitizeOptions(state.options, MAX_WHEEL_OPTIONS);

  if (options.length !== state.options.length || options.length > MAX_SHARE_OPTIONS) {
    return null;
  }

  const json = JSON.stringify({
    title: sanitizeTitle(state.title),
    options,
    mode: sanitizeMode(state.mode),
  });

  return toBase64Url(toBase64(encodeURIComponent(json)));
}
```

让 `sanitizeOptions` 默认使用 `MAX_WHEEL_OPTIONS`，而 `decodeWheelState` 始终以 `MAX_SHARE_OPTIONS` 清洗外部 URL。数组和对象分支都返回 `mode: 'retain'` 或 `sanitizeMode(candidate.mode)`；少于两项仍返回 `null`。

为了让本任务结束时项目仍可构建，在 `components/WheelApp.tsx` 中先加入最小兼容：

```ts
const mode = initialState.mode;

const wheelState = useMemo<WheelState>(
  () => ({ title: sanitizeTitle(title), options, mode }),
  [mode, options, title],
);
```

本任务只让现有分享状态携带模式，不增加模式 UI；Task 4 再把 `mode` 改成可重置的本地状态并实现对应操作。

- [ ] **Step 4: 运行编码与状态测试**

Run:

```powershell
npm test -- tests/lib/url-codec.test.ts tests/lib/wheel-session.test.ts
```

Expected: PASS，7 tests passed。

- [ ] **Step 5: 确认类型迁移后仍可生产构建**

Run:

```powershell
npm run build
```

Expected: build succeeds，不出现缺少 `mode` 的 TypeScript 错误。

- [ ] **Step 6: 提交编码契约**

```powershell
git add lib/wheel-state.ts lib/presets.ts lib/url-codec.ts components/WheelApp.tsx tests/lib/url-codec.test.ts
git commit -m "feat: encode wheel mode in shared links"
```

## Task 3: 定义静态场景内容

**Files:**
- Create: `lib/scenarios.ts`
- Create: `tests/lib/scenarios.test.ts`

- [ ] **Step 1: 写入会失败的场景目录测试**

创建 `tests/lib/scenarios.test.ts`：

```ts
import { describe, expect, it } from 'vitest';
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

  it('keeps every scenario independently indexable', () => {
    for (const scenario of SCENARIOS) {
      expect(scenario.options.length).toBeGreaterThanOrEqual(2);
      expect(scenario.description.length).toBeGreaterThanOrEqual(60);
      expect(scenario.faqs).toHaveLength(3);
      expect(scenario.relatedSlugs.length).toBeGreaterThanOrEqual(2);
      for (const relatedSlug of scenario.relatedSlugs) {
        expect(getScenario(relatedSlug)).not.toBeNull();
      }
    }
  });
});
```

- [ ] **Step 2: 运行测试并确认失败**

Run:

```powershell
npm test -- tests/lib/scenarios.test.ts
```

Expected: FAIL，提示找不到 `../../lib/scenarios`。

- [ ] **Step 3: 创建场景配置目录**

创建 `lib/scenarios.ts`，使用以下接口：

```ts
import type { WheelMode, WheelState } from './wheel-state';

export type ScenarioFaq = { question: string; answer: string };

export type WheelScenario = {
  slug: string;
  title: string;
  description: string;
  options: string[];
  mode: WheelMode;
  faqs: ScenarioFaq[];
  relatedSlugs: string[];
};

export const SCENARIOS: WheelScenario[] = [
  {
    slug: 'what-to-eat',
    title: '吃什么转盘',
    description: '午餐、晚餐或和朋友聚餐时不知道吃什么，就转一次快速决定。默认选项覆盖快餐、轻食和在家做饭，也能按附近店铺、预算和人数批量修改。',
    options: ['沙县小吃', '麦当劳', '轻食沙拉', '隆江猪脚饭', '麻辣烫', '自己煮'],
    mode: 'retain',
    faqs: [
      { question: '吃什么转盘适合什么时候用？', answer: '适合午餐、晚餐、聚餐前需要快速做决定的时候。' },
      { question: '可以改成附近餐厅吗？', answer: '可以，直接删除默认选项并添加附近餐厅即可。' },
      { question: '会不会连续抽到同一个结果？', answer: '点击再转一次会排除刚刚抽中的结果。' },
    ],
    relatedSlugs: ['milk-tea', 'weekend-plan'],
  },
  {
    slug: 'milk-tea',
    title: '奶茶喝什么转盘',
    description: '点奶茶时总在口味之间犹豫，可以用转盘从常见奶茶、果茶和咖啡饮品中随机选一个。默认选项可替换为附近门店菜单，适合和朋友一起下单。',
    options: ['珍珠奶茶', '杨枝甘露', '生椰拿铁', '芋泥波波', '柠檬茶', '乌龙奶茶'],
    mode: 'retain',
    faqs: [
      { question: '奶茶转盘能加入具体品牌吗？', answer: '可以，把默认口味改成门店实际出售的饮品即可。' },
      { question: '可以多人一起决定吗？', answer: '可以，复制分享链接后，朋友打开同一组饮品即可继续玩。' },
      { question: '抽中后还能再转吗？', answer: '可以，再转一次会避免立刻抽到相同饮品。' },
    ],
    relatedSlugs: ['what-to-eat', 'date-ideas'],
  },
  {
    slug: 'weekend-plan',
    title: '周末去哪玩转盘',
    description: '周末不知道安排什么时，用转盘在户外、文化和轻松社交活动中选一个。默认内容适合朋友或情侣，也可以按天气、城市和预算改成自己的待办清单。',
    options: ['公园散步', '看电影', '逛展览', '桌游', '骑行', '探店'],
    mode: 'retain',
    faqs: [
      { question: '下雨天能用这个转盘吗？', answer: '可以，把户外项目替换成室内活动后再转动。' },
      { question: '能否按预算筛选？', answer: '可以，只保留符合预算的选项即可。' },
      { question: '适合几个人一起玩？', answer: '两个人约会或多人朋友聚会都可以使用。' },
    ],
    relatedSlugs: ['date-ideas', 'travel-destination'],
  },
  {
    slug: 'travel-destination',
    title: '旅行目的地转盘',
    description: '准备旅行却难以决定去哪里时，用转盘从城市目的地中选出下一站。默认城市覆盖不同风格的短途旅行，你也可以按季节、交通时间和预算换成候选地点。',
    options: ['北京', '上海', '成都', '杭州', '厦门', '重庆'],
    mode: 'retain',
    faqs: [
      { question: '旅行目的地可以加入国外城市吗？', answer: '可以，转盘不限制城市或国家名称。' },
      { question: '适合最终订票前使用吗？', answer: '适合在预算和出行日期已确定后做最后选择。' },
      { question: '可以排除已经去过的城市吗？', answer: '可以，先删除已去过的城市再开始转动。' },
    ],
    relatedSlugs: ['weekend-plan', 'what-to-eat'],
  },
  {
    slug: 'movie-picker',
    title: '看什么电影转盘',
    description: '想看电影却在类型之间摇摆时，用转盘挑选今晚的观影方向。默认提供常见电影类型，适合先决定氛围，再根据流媒体或影院片单继续缩小选项。',
    options: ['喜剧片', '动作片', '悬疑片', '爱情片', '动画片', '纪录片'],
    mode: 'retain',
    faqs: [
      { question: '能否放入具体电影名称？', answer: '可以，把类型替换为想看的具体片名即可。' },
      { question: '两个人口味不同怎么办？', answer: '各自加入候选电影后一起转动即可。' },
      { question: '再转一次会避开刚才的类型吗？', answer: '会，保留模式的再转一次会排除上一次结果。' },
    ],
    relatedSlugs: ['date-ideas', 'weekend-plan'],
  },
  {
    slug: 'date-ideas',
    title: '情侣约会做什么转盘',
    description: '约会前不想把时间耗在反复讨论上，就让转盘决定今天的活动。默认项目覆盖轻松聊天、散步和手作体验，双方都可以先删掉不想做的选择。',
    options: ['一起做饭', '逛公园', '看电影', '咖啡馆聊天', '手作体验', '夜间散步'],
    mode: 'retain',
    faqs: [
      { question: '情侣约会转盘适合临时计划吗？', answer: '适合，默认活动不需要复杂准备。' },
      { question: '可以加纪念日活动吗？', answer: '可以，直接加入双方想做的特别安排。' },
      { question: '抽中活动后能换一个吗？', answer: '可以，点击再转一次即可得到不同结果。' },
    ],
    relatedSlugs: ['weekend-plan', 'movie-picker'],
  },
  {
    slug: 'truth-or-dare',
    title: '真心话大冒险转盘',
    description: '朋友聚会时用安全、轻松的真心话大冒险题目快速开始互动。每次确认后可移除已抽项目，直到所有人都完成一轮；也可以替换成只适合当前朋友的题目。',
    options: ['分享一个小秘密', '模仿一种动物', '给朋友一个真诚赞美', '讲一次尴尬经历', '用方言说一句话', '做十个开合跳'],
    mode: 'remove',
    faqs: [
      { question: '题目会重复吗？', answer: '点击移除并继续后，已抽题目不会再次出现。' },
      { question: '可以删除不适合的挑战吗？', answer: '可以，在开始前删除或批量修改任何题目。' },
      { question: '默认题目安全吗？', answer: '默认题目避免危险、羞辱、违法和成人暗示内容。' },
    ],
    relatedSlugs: ['icebreaker', 'date-ideas'],
  },
  {
    slug: 'icebreaker',
    title: '聚会破冰游戏转盘',
    description: '陌生朋友或新团队聚在一起时，用转盘抽取简单的破冰活动，让每个人都有参与机会。抽中后移除项目并继续，能自然推进整场聚会而不重复内容。',
    options: ['两个真相一个谎言', '30 秒自我介绍', '说出最近的快乐事', '推荐一首歌', '猜一个童年爱好', '分享一张手机里的照片故事'],
    mode: 'remove',
    faqs: [
      { question: '破冰游戏适合新同事吗？', answer: '适合，默认题目不要求熟人之间的隐私信息。' },
      { question: '如何让每个人轮流参与？', answer: '先用随机点名转盘选择参与者，再使用本页抽活动。' },
      { question: '活动抽完后怎么办？', answer: '剩最后一项后页面会提示重新开始。' },
    ],
    relatedSlugs: ['truth-or-dare', 'random-picker'],
  },
  {
    slug: 'random-picker',
    title: '随机点名转盘',
    description: '课堂、会议或团体分工时，把参与者名字放进转盘后依次抽取。点击移除并继续会保留抽取进度，避免重复点名；默认姓名仅用于展示，可立即批量替换。',
    options: ['同学 1', '同学 2', '同学 3', '同学 4', '同学 5', '同学 6'],
    mode: 'remove',
    faqs: [
      { question: '随机点名会重复抽到同一个人吗？', answer: '选择移除并继续后，该名字不会再次出现。' },
      { question: '能否一次导入全班名单？', answer: '可以，在批量编辑中每行填写一个名字。' },
      { question: '名单超过十五人能分享吗？', answer: '可以继续点名，但超过十五人时不会生成分享链接。' },
    ],
    relatedSlugs: ['icebreaker', 'truth-or-dare'],
  },
];

export function getScenario(slug: string): WheelScenario | null {
  return SCENARIOS.find((scenario) => scenario.slug === slug) ?? null;
}

export function toWheelState(scenario: WheelScenario): WheelState {
  return { title: scenario.title, options: scenario.options, mode: scenario.mode };
}
```

以上数组是首批发布的完整内容基线。每条描述均保持 60 至 120 字，FAQ 只回答当前场景的真实使用问题；`truth-or-dare` 和 `icebreaker` 的题目维持适龄、安全边界，关联 slug 只引用同一数组中的场景。

- [ ] **Step 4: 运行场景目录测试**

Run:

```powershell
npm test -- tests/lib/scenarios.test.ts
```

Expected: PASS，3 tests passed。

- [ ] **Step 5: 提交静态内容目录**

```powershell
git add lib/scenarios.ts tests/lib/scenarios.test.ts
git commit -m "feat: add social decision wheel scenarios"
```

## Task 4: 实现编辑、抽取模式和分享 UI

**Files:**
- Modify: `components/WheelApp.tsx`
- Modify: `app/globals.css`

- [ ] **Step 1: 在 `WheelApp` 中定义最小 props 与基线状态**

将 props 扩展为：

```ts
type WheelAppProps = {
  initialState: WheelState;
  scenarioSlug?: string;
  isShared?: boolean;
};
```

使用 `const baselineRef = useRef(initialState);` 保存打开页面时的重置基线。调用方必须通过包含 slug 和原始 `d` 参数的 React `key` 在场景或分享状态变化时重建组件。保持 `title`、`options`、`mode`、`result`、`lastResult`、`spinning` 和 `toast` 为组件本地状态；不要为此增加全局 store。

- [ ] **Step 2: 实现批量编辑和 30 项限制**

在现有逐条编辑区新增“批量编辑”按钮和条件渲染的 textarea。初始化 textarea 文本为 `options.join('\n')`；保存时按换行拆分并调用：

```ts
const nextOptions = sanitizeOptions(batchInput.split(/\r?\n/), MAX_WHEEL_OPTIONS);

if (nextOptions.length < MIN_SPIN_OPTIONS) {
  showToast('至少保留 2 个选项');
  return;
}

setOptions(nextOptions);
setBatchOpen(false);
```

逐条添加时同样拒绝第 31 个选项，并显示“最多添加 30 个选项”。保留现有重复项拒绝逻辑。

- [ ] **Step 3: 实现两种结果操作和终局**

转盘完成后只设置 `result`，不要自动删项。结果操作按照下列逻辑实现：

```ts
const continueWithoutRepeat = () => {
  if (!result) return;

  const nextOptions = removeSelectedOption(options, result);
  setOptions(nextOptions);
  setResult('');
  setLastResult('');
};

const terminalOption = mode === 'remove' ? getTerminalOption(options) : null;
```

`retain` 模式只显示“确认”和“再转一次”；`remove` 模式显示“确认”和“移除并继续”。`terminalOption` 非空时必须使 `canSpin` 为 false，忽略快捷键转动，并单独渲染“最后一个：{terminalOption}”和“重新开始”，不能把终局值传给普通 `getResultText`。重新开始使用 `baselineRef.current` 恢复 title、options 和 mode。

- [ ] **Step 4: 实现分享状态和重置**

构建分享状态时包含模式：

```ts
const wheelState = useMemo<WheelState>(
  () => ({ title: sanitizeTitle(title), options, mode }),
  [mode, options, title],
);
```

仅当 `options.length <= MAX_SHARE_OPTIONS` 时调用 `encodeWheelState`。当选项超过 15 项时，使用 `new URL(window.location.href)` 删除 `d` 参数并通过 `window.history.replaceState` 写回干净 URL；不复制链接，并保留“选项过多，无法分享”提示。重置时恢复 `baselineRef.current`，因此带 `?d=` 的页面会恢复分享者提供的初始状态。

- [ ] **Step 5: 实现全屏和快捷键**

给工具最外层元素添加 `toolRef`。全屏按钮调用：

```ts
const toggleFullscreen = async () => {
  if (document.fullscreenElement) {
    await document.exitFullscreen();
  } else {
    await toolRef.current?.requestFullscreen();
  }
};
```

添加一个 `useEffect` 注册 `keydown`，处理器使用以下前置保护：

```ts
if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;

const target = event.target as HTMLElement | null;
if (target?.matches('input, textarea, [contenteditable="true"]')) return;

if (event.code === 'Space') {
  event.preventDefault();
  void spin();
}
```

无修饰键的 `R` 调用 reset，`F` 调用 `toggleFullscreen()`，`E` 打开批量编辑。监听器清理函数必须调用 `removeEventListener`，`Ctrl+R`、`Cmd+R` 等浏览器快捷键不得触发转盘操作。

- [ ] **Step 6: 保持可访问性与布局稳定**

textarea 使用明确 `aria-label="批量编辑选项"`，结果区继续使用 `aria-live="polite"`。为批量编辑区域、模式提示、重置/全屏工具按钮增加固定最小高度；不要改变既有转盘 SVG 动画和颜色。只有在所需按钮没有等价文字时使用图标按钮，并补充 tooltip 或 `aria-label`。

- [ ] **Step 7: 手动浏览器验收 UI**

Run:

```powershell
npm run dev
```

验证：

1. 首页编辑 30 项后仍可转动，第 31 项被拒绝。
2. 批量编辑 1 项时提示至少 2 项；输入重复项和空行后得到唯一选项。
3. `retain` 模式“再转一次”不立即重复上次结果。
4. `remove` 模式在点击“移除并继续”前不改变候选项；剩 1 项时显示终局并可重新开始。
5. 输入框聚焦时按 Space、R、F、E 不触发快捷键；非输入状态下四个快捷键有效；`Ctrl+R` 或 `Cmd+R` 只执行浏览器刷新，不重置转盘。
6. 16 项时地址栏不含 `d` 参数，分享按钮禁用。

- [ ] **Step 8: 提交交互升级**

```powershell
git add components/WheelApp.tsx app/globals.css
git commit -m "feat: add wheel editing and draw modes"
```

不要在本任务中暂存 `components/LuckyWheel.tsx`；它的已有浮点修复保持为独立改动。

## Task 5: 构建场景路由与首页入口

**Files:**
- Create: `components/ScenarioGrid.tsx`
- Modify: `app/page.tsx`
- Create: `app/wheel/[slug]/page.tsx`
- Modify: `app/globals.css`

- [ ] **Step 1: 创建首页场景卡片**

创建服务器组件 `components/ScenarioGrid.tsx`：

```tsx
import Link from 'next/link';
import { SCENARIOS } from '@/lib/scenarios';

const GROUPS = [
  { title: '日常决策', slugs: ['what-to-eat', 'milk-tea', 'weekend-plan', 'travel-destination', 'movie-picker'] },
  { title: '情侣朋友', slugs: ['date-ideas', 'truth-or-dare', 'icebreaker'] },
  { title: '团体活动', slugs: ['random-picker'] },
];

export default function ScenarioGrid() {
  return (
    <section aria-labelledby="scenario-heading">
      <h2 id="scenario-heading">热门转盘玩法</h2>
      {GROUPS.map((group) => (
        <section key={group.title} aria-labelledby={`${group.title}-heading`}>
          <h3 id={`${group.title}-heading`}>{group.title}</h3>
          <div>{group.slugs.map((slug) => {
            const scenario = SCENARIOS.find((item) => item.slug === slug);
            return scenario ? <Link href={`/wheel/${scenario.slug}`} key={scenario.slug}>{scenario.title}</Link> : null;
          })}</div>
        </section>
      ))}
    </section>
  );
}
```

将卡片样式放在 `app/globals.css`，作为转盘工具下方的无嵌套卡片网格；手机端单列，宽屏端 2 至 3 列。不要增加营销式 hero 区域。

- [ ] **Step 2: 更新首页服务端状态**

将 `app/page.tsx` 改为在服务端解析 `d`，并让根页面拥有语义 `main`：

```tsx
import WheelApp from '@/components/WheelApp';
import ScenarioGrid from '@/components/ScenarioGrid';
import { DEFAULT_WHEEL_STATE } from '@/lib/presets';
import { decodeWheelState } from '@/lib/url-codec';

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const rawShare = Array.isArray(params?.d) ? params.d[0] : params?.d;
  const sharedState = decodeWheelState(rawShare);
  const initialState = sharedState ?? DEFAULT_WHEEL_STATE;

  return (
    <main>
      <WheelApp
        initialState={initialState}
        isShared={Boolean(sharedState)}
        key={`custom:${rawShare ?? 'default'}`}
        scenarioSlug="custom"
      />
      <ScenarioGrid />
    </main>
  );
}
```

将 `WheelApp` 的外层 `main` 改为 `section`，避免嵌套或重复 main。

- [ ] **Step 3: 创建场景页和静态参数**

创建 `app/wheel/[slug]/page.tsx`：

```tsx
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import WheelApp from '@/components/WheelApp';
import { getScenario, SCENARIOS, toWheelState } from '@/lib/scenarios';
import { decodeWheelState } from '@/lib/url-codec';

type PageProps = {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ d?: string | string[] }>;
};

export function generateStaticParams() {
  return SCENARIOS.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Pick<PageProps, 'params'>): Promise<Metadata> {
  const { slug } = await params;
  const scenario = getScenario(slug);
  if (!scenario) return {};

  return {
    title: scenario.title,
    description: scenario.description,
    alternates: { canonical: `/wheel/${scenario.slug}` },
    openGraph: { title: scenario.title, description: scenario.description, url: `/wheel/${scenario.slug}` },
  };
}

export default async function ScenarioPage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const scenario = getScenario(slug);
  if (!scenario) notFound();

  const query = await searchParams;
  const rawShare = Array.isArray(query?.d) ? query.d[0] : query?.d;
  const sharedState = decodeWheelState(rawShare);
  const initialState = sharedState ?? toWheelState(scenario);

  return (
    <main>
      <h1 className="sr-only">{scenario.title}</h1>
      <WheelApp
        initialState={initialState}
        isShared={Boolean(sharedState)}
        key={`${scenario.slug}:${rawShare ?? 'default'}`}
        scenarioSlug={scenario.slug}
      />
      <section aria-label={`${scenario.title}说明`}>
        <p>{scenario.description}</p>
        <h2>常见问题</h2>
        {scenario.faqs.map((faq) => <details key={faq.question}><summary>{faq.question}</summary><p>{faq.answer}</p></details>)}
      </section>
      <nav aria-labelledby="related-scenarios-heading">
        <h2 id="related-scenarios-heading">相关转盘玩法</h2>
        {scenario.relatedSlugs.map((relatedSlug) => {
          const related = getScenario(relatedSlug);
          return related ? <Link href={`/wheel/${related.slug}`} key={related.slug}>{related.title}</Link> : null;
        })}
        <Link href="/">自定义转盘</Link>
      </nav>
    </main>
  );
}
```

在页面底部按 `relatedSlugs` 渲染相关场景链接，并加入返回首页链接。`app/globals.css` 增加 `.sr-only` 工具类，确保服务端 H1 可被读屏和抓取但不与可编辑标题重复显示。

- [ ] **Step 4: 验证静态路由和响应式入口**

Run:

```powershell
npm run build
```

Expected: build succeeds，路由表包含 `/wheel/[slug]`。

在浏览器访问 `/wheel/what-to-eat`、`/wheel/truth-or-dare`、`/wheel/missing`。确认前两个显示不同内容和模式，最后一个显示 404；以 390px 和 1280px 宽度确认首页场景卡片在转盘工具下方且文字不溢出。

- [ ] **Step 5: 提交场景路由与入口**

```powershell
git add components/ScenarioGrid.tsx app/page.tsx app/wheel/[slug]/page.tsx app/globals.css
git commit -m "feat: add searchable wheel scenario pages"
```

## Task 6: 添加 metadata、抓取规则与可选测量

**Files:**
- Modify: `app/layout.tsx`
- Create: `app/sitemap.ts`
- Create: `app/robots.ts`
- Create: `lib/analytics.ts`
- Modify: `components/WheelApp.tsx`
- Modify: `README.md`

- [ ] **Step 1: 创建最小 GA4 事件发送器**

创建 `lib/analytics.ts`：

```ts
export type WheelEventName =
  | 'wheel_spin'
  | 'wheel_edit'
  | 'wheel_share'
  | 'shared_wheel_spin'
  | 'remove_and_continue';

type WheelEventParams = Record<string, string | number>;

declare global {
  interface Window {
    gtag?: (command: 'event', name: string, params: WheelEventParams) => void;
  }
}

export function trackWheelEvent(name: WheelEventName, params: WheelEventParams): void {
  if (typeof window !== 'undefined') {
    window.gtag?.('event', name, params);
  }
}
```

从 `WheelApp` 调用它时只传 `scenario_slug`、`mode`、`option_count`、`edit_method` 和 `remaining_count`，绝不传标题、选项文字或分享 URL。使用以下 ref 保证分享页只在本次页面生命周期的第一次成功转动时发送 `shared_wheel_spin`：

```ts
const sharedSpinTrackedRef = useRef(false);

if (selected && isShared && !sharedSpinTrackedRef.current) {
  trackWheelEvent('shared_wheel_spin', { scenario_slug: scenarioSlug ?? 'custom', mode });
  sharedSpinTrackedRef.current = true;
}
```

`wheel_edit` 只在单项添加成功或批量保存成功后发送，不在每次输入按键时发送。

- [ ] **Step 2: 在 layout 中按环境变量加载 GA4**

在 `app/layout.tsx` 中使用 `next/script`，先将测量 ID 限定到生产环境：

```ts
const analyticsId =
  process.env.NODE_ENV === 'production' ? process.env.NEXT_PUBLIC_GA_ID : undefined;
```

仅在 `analyticsId` 存在时渲染以下两个脚本：

```tsx
<Script src={`https://www.googletagmanager.com/gtag/js?id=${analyticsId}`} strategy="afterInteractive" />
<Script id="ga4-config" strategy="afterInteractive">
  {`window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', '${analyticsId}');`}
</Script>
```

保留现有 `metadataBase` 和默认 metadata，并给首页默认 metadata 添加 `alternates: { canonical: '/' }`。开发环境即使设置了测量 ID 也不得加载 GA4；生产环境没有测量 ID 时页面 HTML 同样不包含 GA4 脚本。

- [ ] **Step 3: 创建 sitemap 和 robots**

创建 `app/sitemap.ts`：

```ts
import type { MetadataRoute } from 'next';
import { SCENARIOS } from '@/lib/scenarios';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = 'https://dazhuanpan.com';
  return [
    { url: baseUrl, changeFrequency: 'weekly', priority: 1 },
    ...SCENARIOS.map((scenario) => ({
      url: `${baseUrl}/wheel/${scenario.slug}`,
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    })),
  ];
}
```

创建 `app/robots.ts`：

```ts
import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/' },
    sitemap: 'https://dazhuanpan.com/sitemap.xml',
  };
}
```

- [ ] **Step 4: 记录部署变量和验证步骤**

在 `README.md` 添加“可选数据测量”小节：

```text
NEXT_PUBLIC_GA_ID=G-XXXXXXXXXX
```

说明不配置时所有转盘功能正常，只是不发送 GA4 事件；上线后在 Google Search Console 验证 `https://dazhuanpan.com` 并提交 `/sitemap.xml`。

- [ ] **Step 5: 验证 metadata、SEO 文件和测量降级**

Run:

```powershell
npm run build
npm run start
```

检查：

1. `/sitemap.xml` 只有首页和 9 个 `/wheel/` URL。
2. `/robots.txt` 包含 sitemap 地址。
3. `/wheel/what-to-eat?d=...` 的 canonical 仍为 `/wheel/what-to-eat`。
4. 没有 `NEXT_PUBLIC_GA_ID` 时浏览器控制台无错误，转动、编辑和分享仍可用。
5. 配置测试 GA ID 时，网络请求仅在生产构建中加载，事件参数不包含用户文本。

- [ ] **Step 6: 提交 SEO 与测量支持**

```powershell
git add app/layout.tsx app/sitemap.ts app/robots.ts lib/analytics.ts components/WheelApp.tsx README.md
git commit -m "feat: add wheel SEO and analytics support"
```

## Task 7: 全量验证与发布前检查

**Files:**
- Modify only when a verification failure requires a scoped fix.

- [ ] **Step 1: 运行单元测试**

Run:

```powershell
npm test
```

Expected: URL codec、session 和 scenarios 三个测试文件全部 PASS。

- [ ] **Step 2: 运行代码质量与生产构建**

Run:

```powershell
npm run lint
npm run build
npm audit
```

Expected: lint 和 build 成功，audit 无高危或严重漏洞；若 `next lint` 在 Next 15 中不可用，以 `npx eslint .` 替代并在 `package.json` 修正脚本。

- [ ] **Step 3: 浏览器验收首批 9 页**

逐个访问：

```text
/wheel/what-to-eat
/wheel/milk-tea
/wheel/weekend-plan
/wheel/travel-destination
/wheel/movie-picker
/wheel/date-ideas
/wheel/truth-or-dare
/wheel/icebreaker
/wheel/random-picker
```

确认每页 H1、描述、FAQ、相关链接和默认选项不同；`retain` 与 `remove` 流程都可完成一次抽取；首页卡片可进入对应 URL；分享链接恢复模式；`/wheel/missing` 为 404。

- [ ] **Step 4: 检查提交边界**

Run:

```powershell
git status --short
git diff --check
```

确认没有误暂存既有的 `components/LuckyWheel.tsx` 改动。验证阶段不进行无关提交；若发现失败，回到对应任务执行其明确的修复和提交步骤，再从本任务重新验证。

## 计划自检

- 规格覆盖：Task 1-2 覆盖状态、数量限制和旧链接；Task 3 覆盖 9 个独立场景；Task 4 覆盖批量编辑、快捷键、两种模式、终局和分享；Task 5-6 覆盖首页、场景路由、metadata、canonical、sitemap、robots 和测量；Task 7 覆盖构建与浏览器验收。
- 无占位内容：场景 slug、默认选项、状态字段、函数名、测试文件、命令和提交范围均已明确。
- 类型一致：`WheelMode` 仅使用 `retain` 或 `remove`；`WheelState` 始终包含 `title`、`options`、`mode`；所有场景和 URL 解码输出该完整状态。
