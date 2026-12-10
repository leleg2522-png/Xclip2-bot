# Retired regular Wan 3.0 route on OneOver

The regular Wan 3.0 customer route has moved to Newtake. See `NEWTAKE-WAN3.md`
for the active provider, queue, price, and delivery requirements.

This document is retained only as historical context for the former OneOver
route. Its OneOver key pool is still used by the separate OneOver Seedance 2.5
product; do not remove that pool as part of the Wan 3.0 migration.

## Generation and delivery

- OneOver model: `wan-3.0`; duration 30 seconds; source 480p; 9:16 or 16:9;
  generated audio disabled.
- The accepted live test used 360 credits for a 30-second job (12 credits per
  second). The bot does not repeat a submit if its outcome is ambiguous.
- Every successful provider result must pass through the existing Renderful
  1080p finishing step. Do not send the native 480p video if finishing fails.
- Customer price is Rp4,500 per video by the user's explicit choice, although
  provider and finishing costs exceed that price. Failure to generate, finish,
  or deliver triggers the existing full refund path.
- Wan 3.0 Uncensored remains separate and is not changed by this route.

## Configuration

Keys are stored encrypted in the Railway `oneover_wan3_key_pool` table using
the bot's existing Railway `SESSION_SECRET`. The same pool now serves regular
Wan 3.0 and the primary Seedance 2.5 route; see `ONEOVER-SEEDANCE25.md` for
model-specific behavior. Replit's secret is not copied into Railway and must
not be used to encrypt production credentials.

After an approved Railway release, add keys using the admin bot in private chat:

- `/addoneoverkey` followed by one or more `oo_live_` keys, one per line.
- `/oneoverpool` lists IDs and status only; it never displays key material.
- `/nonaktifoneoverkey ID` and `/restoreoneoverkey ID` control selection for new
  generations.

The add-key command deletes the sensitive message before attempting to store
the key; if Telegram cannot delete it, the key is not saved. No non-billable
balance or key-check endpoint is assumed. Authentication, access, and rate-limit
rejections can rotate to another key only before OneOver accepts the submit;
ambiguous submits and accepted jobs are never retried with another key.
The pool tries at most five distinct keys before returning a no-key error.

Never put keys in source, docs, commits, or logs. The old Vivareel pool
management remains available but is not used by this customer-facing route.
