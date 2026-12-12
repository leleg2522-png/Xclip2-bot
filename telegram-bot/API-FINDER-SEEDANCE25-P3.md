# Legacy Seedance 2.5 P3 I2V: API Finder Flat

This document describes a retired P3 I2V route. New P3 I2V requests now use
the existing Edanbot cookie pool and the captured `seedance-2.5-480p` request
shape. Current limits are one image, 16:9, 30 seconds, and mandatory Renderful
1080p finishing at Rp20,000. See the Edanbot route in `src/seedance25-edan-480.ts`
and the current request handler in `src/index.ts`.

The old API Finder details below remain only as migration/history context.

- Model: `seedance-2.5-deal2-YH`; flat provider charge is **$0.85 per video**.
- Output generation: fixed **30 seconds**, native **480p**, 16:9 or 9:16.
- Customer price stays **Rp20,000**; the 15-second tier is disabled.
- Delivery requires the existing **Renderful 1080p** finish. Never fall back to
  the 480p source; generation, finishing and delivery failures refund the full
  saldo charge.
- Inputs: up to 10 images and 10 audio references; audio-only is allowed.
  Video references are not supported. The existing 19MB/file and 100MB combined
  limits remain, with a 30-second aggregate audio limit.
- Text messages and UTF-8 TXT prompts remain supported, with a maximum of 5,000
  Unicode characters per prompt. The bot rejects longer prompts before charging.
- P3 R2V stays on Posbot. P2, Flash, the separate P3 Hemat product, P4 and other
  Seedance routes are not moved by this change.

## Hosting and submit safety

Configure `API_FINDER_API_KEY` in the bot's hosting service. A key in Replit
Secrets does not configure the production Railway service. The P3 route also
requires the bot's HTTPS media host (`RAILWAY_PUBLIC_DOMAIN` or
`PUBLIC_BASE_URL`); Telegram-token URLs must never be sent to API Finder.
Reference files are uploaded to the bot's temporary public media store and
removed after a terminal job. If submission or polling is ambiguous, keep those
temporary files until their normal expiration so a possibly accepted job can
still fetch them.

Use one `POST /v1/videos` per customer job. Never replay an ambiguous or
accepted submit. Poll `GET /v1/videos/{id}` and download completed output from
`GET /v1/videos/{id}/content`. Do not automatically fall back to another
provider after submit.

## Verification

`pnpm exec tsc --noEmit`

`pnpm run test:seedance25-edan`

The test uses mocked requests; do not run a paid generation as part of routine
verification.
