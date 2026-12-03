---
name: Mage.space API billing and model access
description: Official Seedance API access and billing distinctions to retain when evaluating Mage for the bot.
---

# Mage.space API

Use the official API catalog and model documentation for Mage provider tests; do not treat website unlimited-plan access as API credit.

**Why:** Mage's official billing docs explicitly say API requests always spend Gems, regardless of unlimited subscription benefits. API/MCP access also requires a prior successful purchase; signup bonus alone is app-only. An account balance does not independently prove generation access.

**How to apply:** Read `https://docs.mage.space/api/billing.md`, check `/v1/account` and `/v1/architectures`, and distinguish an accepted paid job from a completed downloadable video. Seedance uses `/v1/seedance/generate` with `model_id: seedance-2.5`; Flash is separate. Preserve the request ID and idempotency key before further work; resume polling rather than resubmitting after uncertain responses. Only report resolution and duration actually verified in the output.

Refunds differ: provider moderation blocks are refunded, but Mage policy violations and user cancellation retain Gems. Auto top-up may charge the account's card; do not trigger a request exceeding available funds without authorization.

Mage CDN downloads may reject Python's default client with HTTP 403 even after generation completed successfully.

**Why:** A live Seedance result on `cdn3.mage.space` returned 403 to the default urllib request, but downloaded successfully with a browser User-Agent and `Referer: https://www.mage.space/`.

**How to apply:** Retry only the media download with those headers, without forwarding the API key to the CDN. Do not resubmit a paid generation for a download failure.
