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

Production uses the encrypted **`sml_key_pool` in the existing Railway database**,
not a required `SML_API_KEY` environment variable on Railway. Each job selects its
credential from the pool, verifies its balance/access, and pins that credential
before the single paid POST. Disabling a key affects new selection only.

Encryption uses the bot's **existing Railway `SESSION_SECRET`**, scoped separately
for SML. Replit's `SESSION_SECRET` may differ; do not use it to provision Railway
credentials. Never put keys in code, tracked configuration, logs, documentation,
or chat.

The authorized initial key was imported from the existing Replit `SML_API_KEY`
secret using `RAILWAY_BOT_SESSION_SECRET`, after verifying that secret against an
existing encrypted Railway credential. The setup script verifies the external
target and TLS, checks provider balance/access without rendering, and writes the
pool entry transactionally. It is safe to repeat without duplicating a key:

```sh
pnpm run setup:sml-pool -- --apply --import-key
```

Run that command only with authorization to import the configured key into the
explicit Railway target. It must not run automatically on startup or deployment.
No production runtime import from environment variables is required.

After the approved release, private admin commands are:

- `/smlpool` — IDs, enabled state, status and last known balance, never key values.
- `/addsmlkey` — add one or more keys; delete the sensitive message before saving.
- `/ceksml ID` — read-only provider checks, without generation.
- `/nonaktifsmlkey ID` and `/restoresmlkey ID` — control new-order selection.

New keys are read directly from the DB, without restarting the bot. Only rotate
on explicit key/balance/access rejection **before** a submission marker; never
switch credentials or replay an accepted, ambiguous, or failed-generation job.

Keep the existing Railway `RAILWAY_DATABASE_URL`, `TELEGRAM_BOT_TOKEN`,
`SESSION_SECRET`, and public domain. Do not run another bot process on Replit.
The public domain hosts reference images through the bot's existing `/dl/`
links, so Telegram-token URLs and other providers are not used for inputs.

The requested key pool has been provisioned in the existing Railway database.
On the next approved Railway release the bot prepares its additive
`sml_p4_orders` journal (including the pinned key hash). No bot release or
Railway restart was performed by the pool setup.

Availability requires an eligible DB key, working order journal, and HTTPS public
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
pnpm run test:sml-pool
pnpm run test:video-menu
pnpm run test:model-availability
```

Provider, wizard and runner tests use mocks. PostgreSQL checks create a temporary
schema in the local development database and refuse the Railway production URL
and non-local database hosts. Do not substitute production credentials.

No new live generation is needed for code verification. The prior owner-approved
SML smoke test produced a downloaded 1280×720 video with audio of 30.08 seconds.
