# XclipAI (xclip2bot)

Telegram bot ecosystem for AI video/image generation (Kling, Picsart, Flora, Freepik, Leonardo) with saldo billing via KlikQRIS, plus Picsart invite panel and media downloader web apps.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string
- Secret `RAILWAY_DATABASE_URL` — connection string ke Postgres Railway (database produksi bot yang sudah jalan di Railway; berisi semua tabel bot: users, payments, key pools, dll)
- Bot produksi tetap berjalan di Railway. Jangan menjalankan instance bot kedua di Replit untuk sekadar mengakses database.
- Untuk pemeriksaan database Railway dari Replit, gunakan secret `RAILWAY_DATABASE_URL` dan transaksi read-only; jangan menjalankan inisialisasi tabel atau migrasi tanpa permintaan pengguna.

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

_Populate as you build — short repo map plus pointers to the source-of-truth file for DB schema, API contracts, theme files, etc._

## Architecture decisions

_Populate as you build — non-obvious choices a reader couldn't infer from the code (3-5 bullets)._

## Product

_Describe the high-level user-facing capabilities of this app once they exist._

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Telegram product **SD 2,5 P4** uses SML Seedance 2.5 VIP, costs customers **Rp18.000** for 30s/720p, and stays separate from P1–P3. See `telegram-bot/SML-P4.md`.
- Kling Motion Control P2 and P3 both use Edanbot `kling-motion-26-pro` (shared `edanbot_cookie_pool`); P4/P5 use Alriz MC (`mc-kling-2.6-pro`). Keep customer labels and prices separate.
- Kling 2.1 P2, Kling 4.5 16s and Kling MC P6 use klinggiare.com (`telegram-bot/src/klinggiare.ts`); keys are added via `/addgiarekey`, orders persist in `klinggiare_orders`.
- Wan 3.0 Uncensored uses Flora's existing key pool at Rp15.000 for 30s/480p with optional finishing up to 1K; keep regular Wan 3.0 separate and do not expose the provider name to customers.
- Seedance 2.5 P4 reads encrypted keys from **Railway DB `sml_key_pool`**, using the existing Railway `SESSION_SECRET`; no separate SML runtime secret is required. Do not release/restart Railway without approval.

_Populate as you build — sharp edges, "always run X before Y" rules._

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
