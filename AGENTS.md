# Repository Guidelines

## Local development

Run commands from the repository root. Builds require Go 1.26+, CGO, and a C compiler. Playwright also requires Node.js and npm. Set it up with `npm ci` and `npx playwright install chromium webkit`.

| Task | Command |
| --- | --- |
| Start the app at `http://127.0.0.1:8070` | `npm run dev` |
| Use a separate port and database directory | `PORT=8071 GROCIO_DATA=./data/dev-8071 npm run dev` |
| Build `bin/grocio` | `npm run build` |
| Run vet, Go tests, and build | `npm run check` |
| Run Go tests | `npm test` |
| Run one Go test | `go test -run '^TestLocaleCoverage$' ./...` |
| Run the Go race detector | `go test -race ./...` |
| Run all Playwright projects | `npm run test:e2e` |
| Run one Playwright spec in Chromium | `npm run test:e2e -- --project=desktop-chromium e2e/app/shopping-list.spec.ts` |
| Run only the performance test | `npm run test:perf -- --no-deps` |
| Start the published Docker image locally | `docker compose up -d` |

The dev server stores data in `./data` by default. Restart it after editing embedded web assets. If an updated service worker is waiting, close all app tabs before reopening. `npm run test:e2e` builds the binary before Playwright starts isolated servers and SQLite databases. See the [README](README.md#run-with-docker) for Docker, HTTPS, and deployment configuration.

## Source entry points

- Go startup and routes in [server.go](server.go), SQLite persistence in [store.go](store.go), and domain types in [model.go](model.go).
- Browser UI in [web/app.js](web/app.js) and [web/settings.js](web/settings.js), offline sync in [web/sync.js](web/sync.js) and [web/sw.js](web/sw.js).
- Starter data in [catalog.json](catalog.json), translations in [web/locales/](web/locales/), and browser specs in [e2e/](e2e/).

## Coding and testing

- Match the surrounding Go and JavaScript style. Use English for source comments and documentation, and keep localized copy and accessibility labels consistent.
- Cover server logic in Go tests and browser flows in Playwright. Keep test state isolated.
- Run `npm test` and `npm run test:e2e` before pushing. Run `npm run build` before merging.
- Update the English README for relevant feature changes.

## Commit & Pull Request Guidelines
Recent commits use short, imperative subjects such as `Add Playwright e2e tests with deterministic seed data` and `Refine dark mode and category header styles`. Follow that format, keep each commit focused, and avoid mixing refactors with behavior changes. Pull requests should summarize the user-visible change, note test coverage, link the relevant issue when applicable, and include screenshots or short recordings for UI updates.
