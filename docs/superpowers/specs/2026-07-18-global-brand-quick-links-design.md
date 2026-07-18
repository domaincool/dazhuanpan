# Global Brand And Quick Links Design

## Goal

Give every wheel view a consistent site identity, keep six common game links directly below each wheel, and shorten scenario titles so the wheel itself stays visually focused.

## Scope

The homepage, every `/wheel/[slug]` scenario page, and every active `/s/[code]` shared-wheel page use the same `WheelApp` surface. The change therefore belongs in `WheelApp`; route-level duplication is out of scope.

## Visual Structure

At the top of every wheel surface, render a static brand block with two separate lines:

1. `大转盘`
2. `随机好运，一键开启`

The brand block is visual site identity, not the document H1. Scenario and shared pages retain their existing page-specific H1 and metadata behavior.

The left wheel column becomes:

1. Brand block
2. Result status
3. Wheel
4. Primary spin or reset button
5. `常用玩法` with the existing six quick links

No scenario title is rendered above the wheel. The editable title field moves into the editor section at every breakpoint, so mobile users can still edit it below the wheel instead of seeing it above the wheel.

## Quick Links

`QuickScenarioLinks` remains the single source of markup and uses the existing six `QUICK_SCENARIOS` entries. `WheelApp` renders it unconditionally, so homepage, scenario, and active shared-wheel pages all show the same links.

Remove the homepage-only `showQuickScenarios` prop and its caller configuration. No route detection, new context, dependency, or duplicate component is needed.

## Scenario Titles

Update only `Scenario.title`; preserve slugs, options, descriptions, FAQs, related slugs, and modes.

| Slug | New title |
| --- | --- |
| `what-to-eat` | `吃什么` |
| `milk-tea` | `喝什么奶茶` |
| `weekend-plan` | `周末做什么` |
| `travel-destination` | `去哪里旅行` |
| `movie-picker` | `看什么电影` |
| `date-ideas` | `约会做什么` |
| `truth-or-dare` | `真心话大冒险` |
| `icebreaker` | `聚会破冰` |
| `random-picker` | `随机点名` |

The homepage default title remains `今天吃什么？`.

## Accessibility And Responsive Behavior

The brand block uses a labelled `header` with ordinary text rather than another H1. `QuickScenarioLinks` keeps its visible heading, link text, accessible names, and decorative hidden emoji.

At 390px, brand text, wheel, primary action, and six 44px-or-larger quick links must not overflow horizontally. At desktop widths, the brand spans the surface above the two-column wheel/editor content; quick links remain under the left-column primary action.

## Tests

- Update `wheel-app.test.tsx` to assert brand markup and quick links render with default `WheelApp` props; remove the obsolete homepage-only toggle assertion.
- Update `scenarios.test.ts` to lock the exact short scenario-title mapping while retaining existing nine-option checks.
- Keep `quick-scenarios.test.tsx` as the rendering and accessibility contract for the six links.
- Run the full unit suite, lint, production build, and browser checks for homepage, scenario, shared, and legacy `?d=` views.

## Boundaries

Do not change share storage, sharing URLs, API behavior, scenario slugs, SEO copy beyond title values, default options, or analytics payloads.
