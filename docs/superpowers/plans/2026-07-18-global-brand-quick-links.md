# Global Brand And Quick Links Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show a two-line 大转盘 brand on every wheel, show six common links under every wheel, and shorten all scenario titles without changing wheel behavior.

**Architecture:** `WheelApp` already renders homepage, scenario, and active shared-wheel surfaces, so it owns the static brand and unconditional quick links. The shared scenario catalog remains the only title source; route components, share storage, and URL behavior do not change. The mobile-only title field moves into the existing editor column so the wheel has no scene title above it.

**Tech Stack:** Next.js 15 App Router, React 18, TypeScript, Tailwind CSS, Vitest, React DOM Server, existing browser validation.

---

## File Structure

| File | Responsibility |
| --- | --- |
| `lib/scenarios.ts` | Holds the nine shortened `Scenario.title` values. |
| `components/WheelApp.tsx` | Renders the shared brand block, always renders quick links, and keeps the editable title in the editor section. |
| `app/page.tsx` | Removes the obsolete homepage-only quick-link prop. |
| `tests/lib/scenarios.test.ts` | Locks the exact short-title mapping. |
| `tests/lib/wheel-app.test.tsx` | Locks default brand/quick-link markup and title placement. |

### Task 1: Lock And Apply Short Scenario Titles

**Files:**
- Modify: `tests/lib/scenarios.test.ts`
- Modify: `lib/scenarios.ts`

- [ ] **Step 1: Add an exact title mapping test**

Add this test after the slug test in `tests/lib/scenarios.test.ts`:

```ts
  it('uses short scenario titles without the generic wheel suffix', () => {
    expect(Object.fromEntries(
      SCENARIOS.map((scenario) => [scenario.slug, scenario.title]),
    )).toEqual({
      'what-to-eat': '吃什么',
      'milk-tea': '喝什么奶茶',
      'weekend-plan': '周末做什么',
      'travel-destination': '去哪里旅行',
      'movie-picker': '看什么电影',
      'date-ideas': '约会做什么',
      'truth-or-dare': '真心话大冒险',
      icebreaker: '聚会破冰',
      'random-picker': '随机点名',
    });
  });
```

- [ ] **Step 2: Run the title test and confirm RED**

Run:

```powershell
npx vitest run tests/lib/scenarios.test.ts
```

Expected: the new test fails because the existing catalog still contains titles such as `奶茶喝什么转盘`.

- [ ] **Step 3: Replace only the nine `title` values**

In `lib/scenarios.ts`, replace the existing scenario `title` values with:

```ts
title: '吃什么',
title: '喝什么奶茶',
title: '周末做什么',
title: '去哪里旅行',
title: '看什么电影',
title: '约会做什么',
title: '真心话大冒险',
title: '聚会破冰',
title: '随机点名',
```

Keep the title order aligned with the existing `SCENARIOS` order. Do not change slugs, descriptions, FAQs, related slugs, mode, or options.

- [ ] **Step 4: Run the title test and confirm GREEN**

Run:

```powershell
npx vitest run tests/lib/scenarios.test.ts
```

Expected: all scenario catalog tests pass, including the exact title mapping.

- [ ] **Step 5: Commit the catalog change**

```powershell
git add lib/scenarios.ts tests/lib/scenarios.test.ts
git commit -m "feat: shorten wheel scenario titles"
```

### Task 2: Render The Brand And Quick Links On Every Wheel

**Files:**
- Modify: `tests/lib/wheel-app.test.tsx`
- Modify: `components/WheelApp.tsx`
- Modify: `app/page.tsx`

- [ ] **Step 1: Replace the homepage-toggle test with the shared-surface test**

Replace the existing test body in `tests/lib/wheel-app.test.tsx` with:

```tsx
  it('renders the brand and quick links while keeping the title below the wheel', () => {
    const markup = renderToStaticMarkup(<WheelApp initialState={state} />);
    const brandIndex = markup.indexOf('aria-label="大转盘"');
    const wheelIndex = markup.indexOf('aria-label="随机选择大转盘"');
    const quickLinksIndex = markup.indexOf('aria-labelledby="quick-scenario-heading"');
    const titleIndex = markup.indexOf('aria-label="转盘标题"');

    expect(markup).toContain('>大转盘</p>');
    expect(markup).toContain('>随机好运，一键开启</p>');
    expect(brandIndex).toBeGreaterThanOrEqual(0);
    expect(wheelIndex).toBeGreaterThan(brandIndex);
    expect(quickLinksIndex).toBeGreaterThan(wheelIndex);
    expect(titleIndex).toBeGreaterThan(quickLinksIndex);
  });
```

Also remove `showQuickScenarios` from the enabled render in that test, leaving a single `<WheelApp initialState={state} />` render.

- [ ] **Step 2: Run the component test and confirm RED**

Run:

```powershell
npx vitest run tests/lib/wheel-app.test.tsx
```

Expected: the test fails because `WheelApp` does not yet render the brand, and its title field is currently emitted before the wheel on mobile markup.

- [ ] **Step 3: Make `WheelApp` the shared brand surface**

In `components/WheelApp.tsx`:

1. Remove `showQuickScenarios?: boolean` from `WheelAppProps` and remove `showQuickScenarios = false` from the component parameters.
2. Replace the existing outer layout opening with a wrapper and a brand header:

```tsx
      <div className="mx-auto w-full max-w-md md:max-w-2xl lg:max-w-5xl">
        <header aria-label="大转盘" className="pb-5 text-center lg:pb-7">
          <p className="text-4xl font-black tracking-normal md:text-5xl">大转盘</p>
          <p className="mt-2 text-sm font-bold text-flame dark:text-[#FF8A5C] md:text-base">
            随机好运，一键开启
          </p>
        </header>
        <div className="flex min-h-[calc(100dvh-2rem)] w-full flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1.08fr)_minmax(22rem,0.92fr)] lg:items-center lg:gap-10">
```

3. Close the new inner `div` immediately before the existing outer `section` closes.
4. Delete the mobile-only title block beginning with `<div className="w-full text-center lg:hidden">` so no editable scene title appears above the wheel.
5. Change the editor title wrapper from `<div className="hidden lg:block">` to `<div className="w-full">`, preserving its existing input and event handlers.
6. Replace `{showQuickScenarios ? <QuickScenarioLinks /> : null}` with `<QuickScenarioLinks />` immediately after the spin/reset button branch.

Do not add an H1, route check, context, new component, or dependency.

- [ ] **Step 4: Remove the obsolete homepage prop**

In `app/page.tsx`, remove this line from the existing `WheelApp` call:

```tsx
showQuickScenarios
```

No changes are needed in `app/wheel/[slug]/page.tsx` or `app/s/[code]/page.tsx`; both already render `WheelApp` and therefore inherit the brand and quick links.

- [ ] **Step 5: Run component tests and confirm GREEN**

Run:

```powershell
npx vitest run tests/lib/wheel-app.test.tsx tests/lib/quick-scenarios.test.tsx
```

Expected: both files pass; the brand, quick-link nav, visible link labels, and decorative emoji contracts render from a default `WheelApp`.

- [ ] **Step 6: Commit the shared surface change**

```powershell
git add components/WheelApp.tsx app/page.tsx tests/lib/wheel-app.test.tsx
git commit -m "feat: brand every wheel surface"
```

### Task 3: Verify All Entry Points And Layouts

**Files:**
- Modify only if a failing check requires a test-first scoped fix.

- [ ] **Step 1: Run automated verification**

```powershell
docker start dazhuanpan-postgres-test
$env:TEST_DATABASE_URL = 'postgresql://postgres:test@127.0.0.1:55432/dazhuanpan_test'
npm test
npm run test:db
npm run lint
npm run build
npm audit
git diff --check
```

Expected: unit and integration tests pass, lint has no findings, build succeeds, audit reports 0 vulnerabilities, and diff check has no whitespace errors.

- [ ] **Step 2: Start the final production preview**

Stop only the process currently listening on port 3100, then run:

```powershell
$env:DATABASE_URL = 'postgresql://postgres:test@127.0.0.1:55432/dazhuanpan_test'
npm run start -- --port 3100
```

Expected: `http://localhost:3100/` returns HTTP 200.

- [ ] **Step 3: Validate mobile and desktop in the browser**

At 390px and 1280px, verify:

1. `大转盘` is the upper line and `随机好运，一键开启` is directly below it.
2. No editable scenario title appears above the wheel.
3. The six quick links appear directly after the primary spin/reset action and remain at least 44px high without horizontal overflow.
4. The editable title appears in the editor area below the wheel on mobile and in the right editor column on desktop.
5. The wheel and editor do not overlap.

- [ ] **Step 4: Validate page boundaries and compatibility**

Visit `/`, `/wheel/milk-tea`, and a valid `/s/[code]` page. Verify all three show the brand and six quick links; the scenario title is `喝什么奶茶` only in its editor field, not above the wheel. Open a legacy `?d=` link and verify the decoded custom title, options, and mode remain intact.

- [ ] **Step 5: Check the final worktree**

```powershell
git status --short
git diff --check
git log --oneline -8
```

Expected: clean worktree, no diff-check output, and separate commits for the title and shared-surface changes.
