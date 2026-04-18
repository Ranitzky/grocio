# Repository Guidelines

## Project Structure & Module Organization
`src/` contains the application. `src/App.tsx` holds the main UI flow, `src/lib/grocio.ts` contains shopping-list and persistence logic, `src/data/catalog.ts` stores seeded catalog data, and `src/test/setup.ts` configures Vitest helpers. Keep new reusable types in `src/types.ts` or a nearby module instead of embedding large inline shapes. End-to-end coverage lives in `e2e/`, while build output goes to `dist/` and Playwright artifacts to `test-results/`; treat both as generated files.

## Build, Test, and Development Commands
Use `npm run dev` to start the Vite dev server. Use `npm run build` before merging; it runs both TypeScript project checks and the production Vite build. Use `npm test` for the Vitest suite in `jsdom`. Use `npm run test:e2e` for Playwright browser flows against the local app. Example: `npm run dev -- --host 127.0.0.1 --port 4173`.

## Coding Style & Naming Conventions
Match the existing TypeScript + React style: 2-space indentation, semicolons, and double-quoted imports. Use `PascalCase` for components (`GrocioLogo.tsx`), `camelCase` for functions and helpers (`loadStoredTheme`), and descriptive type names (`ProductFormState`). Keep tests close to the feature when practical, and prefer small pure helpers in `src/lib/` over growing `App.tsx`. User-facing copy is currently German; keep wording and accessibility labels consistent unless the feature intentionally changes language.

## Testing Guidelines
Write unit and interaction tests with Vitest and Testing Library in `*.test.tsx` files under `src/`. Name Playwright specs `*.spec.ts` under `e2e/`. There is no explicit coverage gate, so cover the behavior you change: logic in Vitest, cross-screen or browser-state flows in Playwright. Clear or seed `localStorage` in tests when state persistence matters.

## Commit & Pull Request Guidelines
Recent commits use short, imperative subjects such as `Add Playwright e2e tests with deterministic seed data` and `Refine dark mode and category header styles`. Follow that format, keep each commit focused, and avoid mixing refactors with behavior changes. Pull requests should summarize the user-visible change, note test coverage, link the relevant issue when applicable, and include screenshots or short recordings for UI updates.
