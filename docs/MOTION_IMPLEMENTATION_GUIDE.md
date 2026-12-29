# Motion implementation guide

## Current state

The React/Vite homepage is the production root. The Prescription Maker is available inside the same app shell and currently hosts the established clinical runtime from `legacy.html` to preserve clinical behavior during the staged migration. Motion is applied to non-clinical homepage content only; clinical data and actions remain immediate.

## Design guardrails

- Preserve Silver Oak's existing brand palette, Open Sans / Spectral typography, icon language, and established component styling.
- Do not introduce glassmorphism, decorative gradients, unrelated visual assets, or a second animation framework.
- Use Motion for React (`motion/react`) for React transitions and variants. Use CSS transitions for simple hover/focus feedback. Add GSAP only after documenting a concrete interaction that cannot be expressed cleanly with Motion.
- Keep patient identifiers, clinical notes, medicine details, validation, consent, and prescription preview immediately available. Never gate clinical content behind a scroll reveal.
- Motion is progressive enhancement: the interface must remain complete and usable without animation.

## Tokens

The source of truth is `src/motion/tokens.ts` and `src/styles/motion.css`.

| Token | Duration | Intended use |
| --- | ---: | --- |
| fast | 160 ms | Press / hover feedback |
| standard | 240 ms | Small state transitions |
| section | 560 ms | Non-critical section entrance |
| editorial | 760 ms | One-off editorial reveal |

Use the shared easing `cubic-bezier(0.22, 1, 0.36, 1)`. Prefer opacity and transform. Avoid animating layout properties, large filters, or continuous scroll handlers.

## React usage pattern

1. Wrap the React root with `MotionProvider` (wired in `src/main.tsx`).
2. Import shared variants from `src/motion/presets.ts`.
3. Use viewport-triggered animation only for non-essential content and set `once: true`.
4. Respect `prefers-reduced-motion`; `MotionConfig reducedMotion="user"` is enabled centrally.
5. Keep interaction feedback immediate. Do not delay buttons, form submission, focus, or route changes for decorative motion.

## Device policy

- Desktop: allow restrained image and editorial reveals.
- Tablet: reduce stagger counts and parallax depth.
- Mobile: avoid parallax and large simultaneous animation groups.
- Reduced motion: remove decorative movement and clipping; retain visible content and essential state feedback.

## Validation workflow

```bash
npm install
npx playwright install chromium
npm run lint
npm run typecheck
npm run test
npm run test:visual
npm run test:a11y
npm run build
```

The visual suite captures both the homepage and legacy prescription workspace at 320, 375, 390, 430, 768, 1024, 1280, 1440, 1920, and 2560 px and checks horizontal overflow. Playwright output is written to `test-results/` and `playwright-report/`.

The axe test currently records an accessibility baseline as a CI artifact; it is deliberately report-only until existing violations are triaged. Do not describe the application as WCAG 2.2 AA compliant until serious and critical findings are fixed and a gating audit passes.

## Safe migration sequence

1. Keep the React homepage as the production root and retain the legacy clinical runtime as a compatibility feature.
2. Add React feature boundaries and typed domain contracts without changing persisted data.
3. Migrate one workflow at a time, with synthetic-data parity tests.
4. Add motion only after the corresponding feature's non-animated behavior and keyboard flow pass.
5. Verify PDF, WhatsApp, offline, Supabase/RLS, local storage, lock/unlock, and backup/restore behavior.
6. Replace the compatibility-hosted prescription maker only after complete workflow parity and release approval.

No schema, RLS, storage-key, or clinical business-logic changes are part of motion work.
