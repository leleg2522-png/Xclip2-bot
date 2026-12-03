# Seedance 2.5 P2 — Mage.space

Only the separate P2 product uses this integration. P1, P3, regular OctopusX,
Flash, MAGI and the other products keep their providers and tariffs.

## Customer flow

- Image-to-video only: **1–10 JPG/PNG images**, up to 19MB each and 100MB combined.
- Images are numbered in Telegram message order, including concurrent albums.
- After uploading, choose Done and send a text prompt or UTF-8 `.txt` document.
  Both paths preserve the full prompt, up to the provider's 20,000-character
  limit after expanding image aliases; invalid/oversized prompts are rejected,
  never silently truncated.
- Customer aliases `@1`…`@10` bind to Mage's actual `@image1`…`@image10` inputs.
  Other account handles are not allowed to attach private saved entities or
  introduce unquoted reference costs.
- Video/audio input is rejected only on P2. Other products retain their input support.
- Generate regular `seedance-2.5`, **30 seconds at 480p**, using the selected
  16:9 or 9:16 ratio. Mandatory existing Renderful finishing delivers 1080p.
- Regular customer price remains **Rp20,000**; existing promotion eligibility
  and expiry logic are preserved. Failure to generate, upscale or deliver
  refunds the original charged price, not a recomputed tariff.

## Runtime configuration

Set `MAGE_API_KEY` in the Railway bot service. The key available in Replit is
not proof that the Railway service has the same configuration.
There is no additional Mage encryption secret or browser/session setup.
The API spends Gems; a website unlimited subscription does not cover API calls.

At startup the bot creates the additive `mage_p2_orders` table and index in its
existing database, then enables P2 only if the journal and key configuration
are ready. This code change does not itself release or restart the Railway bot.

The journal stores order identity, original price, key fingerprint, provider ID,
idempotency key and billing/refund stages, not API credentials, prompts, images,
Telegram file URLs or result/download URLs.

## Cost and replay safety

Images are downloaded by the bot, checked, and uploaded using Mage's upload
tickets. Neither the bot token nor Mage API key is sent to storage/CDN hosts.
Official MCP `estimate_cost` must quote the exact configuration with sufficient
available Gems and no more than 4,635 Gems before the paid POST is attempted.
A database account lock serializes this bot's quote/submit section to prevent
its own requests racing the same balance. It cannot reserve funds against
unrelated activity performed outside this bot.

The debit and order insert are atomic; duplicate callbacks cannot charge twice.
The submission marker and idempotency key are saved before a **single** paid POST.
Accepted or uncertain requests are never submitted again.
Accepted jobs are polled for up to 20 minutes, then use mandatory 1080p finishing.
Mage CDN reads use its browser User-Agent/Referer without an API authorization header.

Each live order holds a PostgreSQL advisory lock. A replacement process does not
interfere with a still-live worker during a rolling release. Once a worker dies,
recovery **refunds**, rather than replaying generation, a possibly accepted upscale
or an uncertain Telegram send. Accepted IDs remain available for investigation.
Recovery runs on startup and every 30 seconds. Refunds are idempotent and atomic.

## Verification

```sh
pnpm run build
pnpm run test:mage-p2
pnpm run test:mage-p2-pg
```

The PostgreSQL test uses a temporary schema in the development database and
refuses the Railway production database. Provider generation and Telegram sends
are mocked. Do not run paid smoke tests without separate approval.
