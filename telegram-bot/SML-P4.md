# SD 2,5 P4

Separate product backed by SML `seedance-2.5-vip`. No changes to P1, P2, P3,
Flash, MAGI, existing provider selection, or their prices.

## Customer contract

- Label **SD 2,5 P4**, fixed **Rp18.000** per delivered video.
- **30 seconds**, **720p**, no additional upscale.
- Text-to-video or **1–30 JPG/PNG reference images**, preserving upload order.
- Plain-text and UTF-8 `.txt` prompts, **3–14,000 characters**, never truncated.
- Seven ratios: 16:9, 9:16, 1:1, 3:4, 4:3, 21:9, 4:5.
- 19 MB per image, 100 MB total; video/audio input is intentionally not exposed.
- Menu: Video → Seedance → SD 2,5 P4. Included in price list and admin model controls.
- Customer-facing prompts/captions/status/refunds do not expose the supplier.

## Runtime and release

`SML_API_KEY` must exist as a **secret on the Railway Xclip2-bot service**.
A Replit Secret alone does not configure Railway. Never put its value in code,
tracked configuration, logs, documentation, or chat.

Keep the existing Railway `RAILWAY_DATABASE_URL`, `TELEGRAM_BOT_TOKEN`,
`SESSION_SECRET`, and public domain. Do not run another bot process on Replit.
The public domain hosts reference images through the bot's existing `/dl/`
links, so Telegram-token URLs and other providers are not used for inputs.

On the next approved Railway release the bot prepares its additive
`sml_p4_orders` table in the existing external database. This change has not
manually migrated, restarted, or released production.

Availability requires configured key, working order journal, and HTTPS public
media host. The admin model switch can disable new orders without cancelling
accepted jobs or refund recovery.

## Billing and recovery

Read `/balance` and `/prices` before charging. Require the exact VIP 720p model
with a positive provider price no greater than the tested Rp10,000 ceiling,
and sufficient provider balance. Never log `/balance` raw: it echoes the key.

Charge the customer atomically with insertion of the order journal, preserving
the original Rp18,000 price. Duplicate drafts and duplicate order identities
must not debit twice. The global user in-flight limit remains in force.

Use the database account lock around the final price/balance check, submission
marker, and exactly one paid render POST. Persist the idempotency key before
that POST and the provider ID immediately after acceptance. Poll that ID every
30 seconds, retrying only safe transient status reads; never replay generation.

Download without forwarding API credentials, validate the actual video
duration and dimensions, then send through the existing own-domain fallback.
Charge only on acknowledged delivery. Every failure to generate, validate or
deliver refunds the full original customer charge.

Live workers hold a database advisory lock. After an interrupted worker exits,
startup/periodic recovery refunds an unfinished order atomically and
idempotently; it never resubmits a generation or Telegram send. Refund recovery
runs independently of provider key readiness. No prompts, input/result URLs,
images, or API secrets are persisted in the journal.

## Verification without paid calls

From `telegram-bot`:

```sh
pnpm install --ignore-workspace --frozen-lockfile
pnpm run build
pnpm run test:sml-p4
pnpm run test:video-menu
pnpm run test:model-availability
```

Provider, wizard and runner tests use mocks. PostgreSQL checks create a temporary
schema in the local development database and refuse the Railway production URL
and non-local database hosts. Do not substitute production credentials.

No new live generation is needed for code verification. The prior owner-approved
SML smoke test produced a downloaded 1280×720 video with audio of 30.08 seconds.
