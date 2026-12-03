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

Use uploaded media URLs rather than large inline data URLs when requesting cost estimates.

**Why:** A 3.2 MB PNG encoded inline caused Mage's MCP cost-estimate endpoint to return HTTP 413. The same image uploaded through the official upload ticket produced a valid quote.

**How to apply:** Upload the image using Mage's signed storage ticket and pass the returned Mage URL to both quote and generation. Keep authorization headers off the storage request; an estimate failure is not an accepted paid generation.

Use Mage's MCP `estimate_cost` for a no-charge quote before any future paid test; REST's default catalog price is not a configuration-specific quote.

**Why:** The official MCP at `https://mcp.mage.space/mcp` accepts the same API key as a Bearer token and exposes `estimate_cost` with `architecture` and `config`. This returned exact configuration-specific pricing without generation, including when the balance was insufficient.

**How to apply:** Discover tool schemas with JSON-RPC `tools/list`, then call `tools/call`. Requests accept `application/json, text/event-stream`. Media duration can be measured for Mage-hosted results, uploads, or data URLs. External-host media may require upload. Magejutsu strictly rejects a 30.08-second result as exceeding its 30-second input limit: trim and verify an exact in-range source first, even when the original generation was requested at 30 seconds.

## P2 migration is image-to-video with TXT prompts

Seedance 2.5 P2 uses Mage.space regular image-to-video with 1–10 images.
Prompts must remain available as ordinary text or a UTF-8 TXT document.
Do not add reference-free T2V, video editing, video or audio inputs to P2.

**Why:** The user's final clarification was “buat image to video saja bisa
input 10 gambar dan ttp bisa pake txt file”, superseding “adakan semua”.

**How to apply:** Keep the separate P2 product, original price, 30-second
generation and mandatory 480p-to-1080p finishing. Preserve upload order and
real image binding when translating numbered aliases to Mage's image handles.
Do not change P1/P3, Flash or MAGI while replacing P2.
Mage's video path is an edit that ignores requested duration/ratio, not the
old multimodal reference flow. Audio uses saved handles, shares three slots,
and is trimmed to 15 seconds per clip; direct `audio_references` is forbidden.
These capabilities are not authorization to restore removed public Video Edit.

## Key management through the bot

Store actual Mage API keys encrypted in the Railway database and let the owner
add/manage them through private admin commands, without editing environment
variables or restarting for each new key.

**Why:** The user requested “buat pool mage api agar gw mudah masukin ke bot”.

**How to apply:** Reuse the existing Railway bot secret, without asking for a
new secret. Optional environment import is bootstrap only, not the primary
pool. Prepare schema from Replit without importing encrypted credentials:
Replit's session secret can differ from the Railway runtime's. Keep a job's
credential fixed after the submission marker; a disabled key must not make an
accepted job switch keys or resubmit. Rotate only on explicit pre-submit
credential/credit rejection, never to bypass moderation or recover an uncertain
paid response.

## Privacy while diagnosing failures

Keep Mage P2 troubleshooting limited to safe operation stages, error categories
and technical status codes. Never enable raw provider-response, request-config,
prompt, credential or private-media-URL logging to obtain more detail.

**Why:** The user approved “Tambahkan rincian error” specifically after the
proposal to expose stages/categories/HTTP status without those private fields.
The earlier all-purpose failure message concealed where the failure occurred.

**How to apply:** Preserve useful status metadata at the boundary that catches
an error, before discarding its sensitive details. Logging must never block
refunds or authorize retrying an accepted or ambiguous paid generation.
