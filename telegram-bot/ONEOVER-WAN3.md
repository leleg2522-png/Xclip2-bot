# Wan 3.0 regular on OneOver

The regular Wan 3.0 menu option uses OneOver's public REST API. It is a
text-to-video route only: no image or video references are accepted.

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

Set `ONEOVER_API_KEY` on the bot's runtime to the OneOver REST key
(`oo_live_...`). Replit secrets do not automatically configure Railway. No
database migration or new database table is required.

Never put the key in source, docs, commits, or logs. The old Vivareel pool
management remains available but is not used by this customer-facing route.
