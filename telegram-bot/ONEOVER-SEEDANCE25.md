# Primary Seedance 2.5 on OneOver

Only the main `Seedance 2.5` menu product uses this route. P2, P3 I2V/R2V,
Flash, Genjutsu, Uncensored, and the legacy OneOver I2V product remain separate.

- OneOver model ID: `seedance-2.5`; model ID was verified through the account's
  read-only model catalog.
- Provider generation: 30 seconds at 480p, 16:9 or 9:16, with output audio
  selectable on or off.
- Inputs: text-to-video, or text plus exactly one character/style reference
  image. The public model catalog permits more references, but this bot product
  intentionally accepts only one. Video and audio references stay disabled.
- Delivery: every generated video must pass through the existing Renderful
  1080p finishing step. Never deliver native 480p as a fallback. Generation,
  finishing, and delivery failures refund the full customer charge.
- Customer price remains **Rp20,000 per 30-second video**, as the user chose
  despite the provider cost. The published rate is 27 credits/second (810
  credits for 30 seconds), before Renderful. Do not change this tariff without
  the user's approval.

## Keys and order records

The primary route uses the encrypted `oneover_wan3_key_pool` shared with regular
Wan 3.0. Manage keys with `/addoneoverkey`, `/oneoverpool`,
`/nonaktifoneoverkey ID`, and `/restoreoneoverkey ID` in the admin bot's private
chat. The Replit `ONEOVER_API_KEY` does not configure Railway.

The bot records the charge stage, accepted `request_id`, provider credit
estimate/charge, and final delivery/refund stage in `oneover_seedance25_jobs`.
It does not store prompts, image bytes, or API keys in this table. A separate
model-specific 402/403 can try another key before acceptance, but never disables
that key globally because Wan 3.0 uses the same pool. A 401 marks the credential
invalid; a 429 applies the pool cooldown.

Every submit uses an idempotency key. A transport timeout or malformed accepted
response is ambiguous: do not submit again or switch credentials. Once OneOver
returns `request_id`, keep that same key for polling. Poll/download errors,
finishing failures, and delivery failures refund the customer rather than
starting another generation.

## Verification

Mocked contract/order tests and TypeScript checks do not generate a paid video.
Do not run a live Seedance job without explicit user approval. Do not release
the bot to Railway without approval.

Official OneOver sources:

- https://oneover.com/models.md
- https://oneover.com/openapi.json
- https://oneover.com/llms-full.txt
