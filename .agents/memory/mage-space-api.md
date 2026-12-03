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

Use Mage's MCP `estimate_cost` for a no-charge quote before any future paid test; REST's default catalog price is not a configuration-specific quote.

**Why:** The official MCP at `https://mcp.mage.space/mcp` accepts the same API key as a Bearer token and exposes `estimate_cost` with `architecture` and `config`. This returned exact configuration-specific pricing without generation, including when the balance was insufficient.

**How to apply:** Discover tool schemas with JSON-RPC `tools/list`, then call `tools/call`. Requests accept `application/json, text/event-stream`. Media duration can be measured for Mage-hosted results, uploads, or data URLs. External-host media may require upload. Magejutsu strictly rejects a 30.08-second result as exceeding its 30-second input limit: trim and verify an exact in-range source first, even when the original generation was requested at 30 seconds.

## P2 migration must retain all input kinds

When replacing Seedance 2.5 P2's backend with Mage.space, preserve support for
text, images, video, and audio rather than silently reducing P2 to text/images.

**Why:** After being offered a text/image-only Mage P2, the user explicitly
answered “adakan semua”.

**How to apply:** Distinguish Mage video editing from the old P2's reference
generation. Mage's documented Seedance video path accepts one 4–30-second
source and follows its duration/aspect ratio, ignoring requested output values.
Saved audio references use prompt handles, share three slots, and are trimmed
by Mage to 15 seconds per clip. Direct `audio_references` config is forbidden.
Do not promise old multimodal reference behavior or preserve its advertised
limits on a pure Mage path without verification and an explicit scope decision.
