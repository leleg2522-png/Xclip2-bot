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

API keys are stored **encrypted in the Railway database**, managed through
private admin commands. Adding a key takes effect immediately, without restart
or changing environment variables:

| Command | Action |
| --- | --- |
| `/addmagekey` followed by key(s) | Add one or multiple keys, one per line in the same message |
| `/magepool` | List safe IDs, enabled/health status, last known Gems and active orders |
| `/cekmage ID` | Read account Gems without generating; refresh health without enabling a disabled key |
| `/nonaktifmagekey ID` | Disable for new orders, retaining the credential for existing orders |
| `/restoremagekey ID` | Enable again and allow a fresh preflight |

Only bot admins in private chats may manage the pool. Credential messages must
be deleted before persistence, even if the sender/chat is not allowed.
Deletion failure cancels import. Keys and upstream errors are never echoed.

The existing Railway `SESSION_SECRET` encrypts keys with AES-256-GCM under a
Mage-specific namespace. Do not change it; do not request a new encryption
secret. `MAGE_API_KEY` is optional, used only as a startup bootstrap into DB.
Removing it does not remove stored keys. Duplicate imports do not reactivate
disabled or low-credit keys. A malformed optional bootstrap does not block
existing DB keys. The key available in Replit is not proof of Railway's config.
The API spends Gems; a website unlimited subscription does not cover API calls.

At startup the bot prepares `mage_key_pool` and `mage_p2_orders` in its existing
database and verifies encryption. An empty pool is valid: admin import can
activate P2 without restarting. The public wizard requires an eligible key.
This code change does not itself release or restart the Railway bot.

To prepare schema only from Replit:

```sh
pnpm run setup:mage-pool -- --apply
```

This additive Railway migration does not import keys, generate videos, or
change customer balances. Never encrypt production keys from Replit using a
possibly different SESSION_SECRET. Import using the Railway bot runtime.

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

The pool selects enabled healthy keys in least-recently-used order, checking
fresh account Gems before charging the customer. Explicit pre-submit auth,
credit or concurrency rejections can select another key, without another
customer debit. Unknown errors, moderation/content blocks, timeouts and 5xx
are not reasons to rotate. Each candidate is tried at most once per order.
Once the submission marker is written, key changes are forbidden, including
explicit rejections: refund instead of retrying a paid POST. Polling keeps
the same credential even if an admin disables it. `/cekmage` is a balance/auth
check, not proof of paid generation eligibility or a Gems reservation.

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

Mage P2 failures now log `P2 failed` with a random trace ID, exact operation
stage, known acceptance/debit/delivery flags, allowlisted error/category,
and HTTP/provider/network/database/Telegram codes when available.
Example only (not an observed production failure):

```text
[mage-p2] P2 failed {"trace":"…","stage":"poll","charged":true,"delivered":false,"providerAccepted":true,"errorCode":"MAGE_UNAVAILABLE","category":"upstream_unavailable","httpStatus":503}
```

No API keys, raw provider messages/bodies, Axios configs, prompts, customer IDs
or private/signed URLs are included. Mage wrappers retain sanitized metadata
instead of the original error object. Finishing/delivery helpers forward safe
diagnostics without changing their fallback/retry behavior; failure of the
logger cannot interrupt a refund. Old generic logs cannot be reconstructed.
New diagnostics require releasing the updated Railway bot; no paid test or
automatic generation replay is part of this change.

```sh
pnpm run build
pnpm run test:mage-p2
pnpm run test:mage-p2-diagnostic
pnpm run test:mage-p2-pg
pnpm run test:mage-pool
```

The PostgreSQL test uses a temporary schema in the development database and
refuses the Railway production database. Provider generation and Telegram sends
are mocked. Do not run paid smoke tests without separate approval.
