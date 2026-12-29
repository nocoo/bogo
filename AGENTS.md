# Bogo

Personal knowledge base for people, documents, and workspaces: Hono Cloudflare Worker + D1 (`bogo`), Vite React SPA (`@nocoo/basalt`), and `clip`-generated CLI (`@nocoo/bogo`).
Docs: [README](README.md) · [Architecture](docs/architecture/03-system-architecture.md) · [CLI design](docs/features/02-cli.md) · [Sidebar acceptance](docs/verification/basalt-3.3.4.md) · [Retrospective](Retrospective.md)

## Commands & Pitfalls

- Local dev: `bun run seed:local && bun run dev` serves UI on `https://bogo.dev.hexly.ai` (`127.0.0.1:7036`) proxying `/api` to local Worker `37036` (`cf dev`, local D1 state in `packages/worker/.cloudflare/state`).
- Cloudflare CLI (`cf@1.0.0`, `packages/worker/cloudflare.config.ts` + `vite.config.mts`):
  - Build order: `bun run build` builds `@bogo/shared` (`bun build --library`), `@bogo/ui` into `packages/worker/static`, then runs `cf build` emitting Build Output v1 into `packages/worker/.cloudflare/output`; run before HTTP, browser, or CLI integration suites.
  - Types & deploy check: `bun run --cwd packages/worker cf:typegen` (`cf workers types` → `.cloudflare/types/index.d.ts`), `bun run typecheck` (`bun check --no-script`), `bun run deploy:check` (`cf deploy --prebuilt --dry-run`), and D1 migrations by UUID (`cf d1 migrations apply 128a2c4f-1819-4747-9704-e296b905a8ef --dir packages/worker/migrations`, add `--local` for local dev).
- Native Bun 1.5 tooling (`bunfig.toml`, `.githooks/`): `bun run format` / `format:write` (`bun fmt --no-script`), `bun run lint` / `lint:fix` (`bun lint --no-script --max-warnings=0`), `bun run check` (fmt + lint + typecheck), `bun run test:unit:coverage` (`scripts/check-coverage.sh` merging per-package LCOV).
- Worker API E2E: `bun run test:e2e:worker` (via `packages/worker/test/e2e/run.ts`) refuses inherited `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, or `CF_API_TOKEN`.
- CLI E2E: `bun run test:cli-e2e` needs `clip` on `PATH` or sibling `../clip`; CI sets `BOGO_REQUIRE_CLI_E2E=1` (never bypass via `BOGO_SKIP_CLI_E2E`).
- Structural gates: `bun run gate:routes`, `bun run gate:pages`, `bun run gate:clip-yaml`, `bun run gate:security`; `bun run test:e2e:pw` needs Chromium.

## Invariants

- `bogo.hexly.ai` stays Access-protected (including `/api/auth/cli`); `api.bogo.hexly.ai` has no Access app and requires hashed `Bearer bogo_*` tokens.
- Never restore an Authorization-header Access bypass; localhost/dev-domain Access bypass must never expand to production hosts.
- `clip.yaml` keeps `loginUrl` on Access host and `baseUrl` on API host (`CLIP_BASE_URL` overrides API only); edit `clip.yaml`/templates, not generated CLI.
- Root `package.json` owns version; run `bun scripts/bump-version.ts <patch|minor|major>` to sync workspace manifests, `BOGO_VERSION`, and `clip.yaml`.
- Keep local secrets in ignored `packages/worker/.dev.vars`; seeds and E2E must never use `--remote` or prod data, and must check `_test_marker` before cleanup.
- Keep viewmodels DOM-free and routes thin; UI uses `@nocoo/basalt` per `system1-design-basalt` and [basalt-3.3.4](docs/verification/basalt-3.3.4.md).
- Worker CD via [pipeline.yml](.github/workflows/pipeline.yml) (reuses `B1` bundle, migrates D1, checks `/api/live`); never run `bun run deploy` concurrently. For `/api/live` and monitoring setup, use `system1-live`.
- `@nocoo/bogo` npm publication is separate from Worker CD (npm may lag git); publish steps live in [CLI design](docs/features/02-cli.md).

## Quality Exceptions

Follows `system1-quality` ([quality-slots.yml](.github/workflows/quality-slots.yml), called by [pipeline.yml](.github/workflows/pipeline.yml); `quality / Z1: Gate` required on `main`, including `L4: E2E (CLI)`).

- `L2 Runtime`: `N/A` (verified via `L3` Worker API suite); `P1 Package`: `N/A` (Worker deploys to Cloudflare, not npm).
- `L1 Unit`: `shared`, `worker`, and `ui` run `bun test --coverage` and merge LCOV into `coverage/lcov.info`; `base-ci` `bun-test` (`lcov_gate.ts`) enforces aggregate `>= 90%` lines and `>= 90%` functions (Bun LCOV omits `BRF/BRH` branch metrics, so branch thresholds are `N/A`; `ui` excludes View/context `.tsx` shells and `src/lib/access.ts`, covered by `L4`).
- Lint parity gaps vs Biome: `bun lint` has no `css/*`, `html/*`, `performance/noDelete`, or `security/noSecrets` rules (`packages/ui/src/index.css` stays excluded from `[fmt]`; secrets are covered by `G1` `gitleaks`).
- `L3`, `L4`, and `L4: E2E (CLI)` reuse `B1` artifacts (`packages/shared/dist`, `packages/worker/static`), while `deploy` reuses `packages/worker/.cloudflare/output`; `.githooks/pre-commit` enforces staged `bun fmt`/`bun lint`/`gitleaks` plus index-snapshot checks, and `pre-push` stdin ref checks are `planned`.

## Resources & Isolation

| Lane         | Endpoint / State                                          | Boundary                                                                     |
| ------------ | --------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Daily dev    | UI `127.0.0.1:7036` (`bogo.dev.hexly.ai`), Worker `37036` | Local dev D1 + `bun run seed:local`; never reused by automated tests         |
| Worker / CLI | Allocated loopback ports; per-run temp stores             | Isolated `cf dev --mode test` + temp `BOGO_PERSIST_STATE`, `_test_marker` D1 |
| Browser (PW) | `127.0.0.1:27036`; per-run temp store                     | Fresh owned server (`reuseExistingServer: false`), `SIGTERM` cleanup         |
| Prod         | `https://bogo.hexly.ai`, `https://api.bogo.hexly.ai`      | Read-only checks unless release/deploy is authorized                         |
