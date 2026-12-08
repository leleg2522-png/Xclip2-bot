# Legacy Seedance 2.5 route: Venice → Renderful

This document describes the previous primary provider. The current primary menu
uses OneOver; see `ONEOVER-SEEDANCE25.md`. Venice remains in source only for
legacy compatibility and is no longer selected by the primary menu.

Only the primary `Seedance 2.5` Telegram product selects Venice. P2, P3 R2V,
Flash, Genjutsu and the other Seedance families stay separate. P3 I2V now uses
the API Finder Flat route documented in `API-FINDER-SEEDANCE25-P3.md`.

- Fixed customer charge: **Rp20,000**.
- Output generation: **30 seconds** (provider contract accepts 4–30),
  **480p**, selected 16:9 / 9:16 and output audio on/off.
- Delivery: mandatory existing **Renderful 1080p** finishing. Never deliver
  the source 480p as a fallback; generation, finishing and delivery failures
  refund the full charge.
- This is ordinary 480p generation, not Venice's separately billed draft upgrade.
- API key: `VENICE_API_KEY` in the bot hosting service's secure Variables.
  A key set in the development workspace does not configure Railway.
- The existing public HTTPS media host must be available to Venice and Renderful.
  Telegram-token URLs are downloaded locally and are never sent to Venice.

## Input differences

- Text or UTF-8 TXT: 15,000 characters, never silently truncated.
- Up to 30 images, 10 videos and 10 audio donors.
- Audio-only references are not supported; include an image or video.
- Video/audio: 2–30 seconds each, 30 seconds combined per reference type.
- Bot upload budget stays 19MB/file and 100MB aggregate; encoded audio ≤15MB.
- Images: short side ≥300px; width/height strictly between 0.4 and 2.5.
- Inputs are normalized to PNG / H.264 MP4 with AAC / MP3 before provider upload.
- `@N` image aliases are bound to Venice's `<Image N>` in original image order.
  Native `<Image N>`, `<Video N>` and `<Audio N>` syntax also addresses references.
- Public Venice Seedance models do not support person-bearing media. The bot
  displays that restriction; upstream content-policy rejections are refunded.

## Submit safety and records

The authenticated live video catalog and `/video/quote` are checked before
charging. Reference-video seconds are included in the quote. Provider costs
can exceed the fixed customer tariff; this is an owner-selected tariff, not a
USD-to-IDR cost-based price.

Startup creates `venice_seedance25_jobs` alongside existing bot schemas.
Each order records the quote, a durable `submitting` marker before the paid
request, and the accepted `queue_id`/optional `download_url` before polling.
`completed` means provider output was retrieved, not that delivery succeeded.
No prompt, reference URL or API key is stored in this table.

There is **one queue call per order**. Network timeouts, malformed acceptance,
post-submit errors and polling failures must never cause generation replay or a
fallback submit to Picsart. Read-only polling/download retries are bounded.
`VeniceSeedance25.retrieve(job)` can inspect/retrieve a recorded ID without
creating another paid job. Recovery is manual; do not automatically deliver a
recovered result after a refund. Jobs left at `submitting` without a queue ID
are ambiguous, not proof of zero provider spend.

References are hosted with ordinary media TTLs and deleted after successful
delivery. Existing ephemeral media-host limitations on redeployment still apply.
Do not run a second Telegram long-polling instance against the production token
for workspace verification. Build and mocked provider/order tests need no
Telegram or production database connection.

## Verification

`pnpm exec tsc --noEmit`

`pnpm run test:venice-seedance25`

Official docs:
- https://docs.venice.ai/models/seedance-2-5
- https://docs.venice.ai/guides/media/seedance-2-0
- https://docs.venice.ai/guides/media/video-generation
- https://docs.venice.ai/api-reference/endpoint/video/quote
