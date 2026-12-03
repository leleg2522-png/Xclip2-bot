---
name: SML Seedance API
description: Verified SML VIP access, per-key prices, media requirements and resolution caveats.
---

SML's showcase documentation exposes separate `seedance-25` and `seedance-2.5-vip` products. Discover the key's allowed products and prices with `/prices`, and check `/balance` before a paid test; banners and examples are not authoritative for a particular key.

**Why:** The public page displayed multiple conflicting prices and advertised regular Seedance, while the supplied key's live prices listed only VIP and WAN. A VIP 30-second I2V request completed and delivered a real 1280×720 video with audio.

**How to apply:** Docs: `https://smlgen1.biz.id/showcase/`. API base: `https://api.smlgen1.biz.id/sml-api/v1`; authenticate with `X-SML-Key` from the selected DB pool credential, without printing it. `SML_API_KEY` is an optional secure source for an explicitly authorized initial import, not the production runtime configuration. Read-only `/balance` responses echo a key, so always allowlist safe output fields instead of logging the response.

Render through `POST /render` with a unique `Idempotency-Key`, persist the submission marker before sending, then save `job_id` and poll `GET /status/{job_id}` every 30–60 seconds. Observed sequence: submitted → processing → done; download `output_url` without forwarding the API key. Never resubmit an accepted or ambiguous paid request.

VIP supports optional publicly downloadable reference media. A Mage-hosted upload of the user's reference image was successfully fetched by SML; uploading to Mage did not generate a paid Mage job.

**Why:** SML's documented render contract takes public URLs, not inline image data or the showcase's authenticated web upload IDs.

**How to apply:** Use an existing approved media-hosting path for reference images; do not assume browser-login upload routes accept API keys. Avoid exposing private media URLs in logs.

Docs describe VIP as native 720p; a 1080p request can still deliver 720p unless that key has upscale enabled.

**Why:** Requested quality is not proof of delivered quality.

**How to apply:** Inspect the downloaded video's actual dimensions and duration before reporting success. Provider testing alone does not authorize changing the bot's production routes or deploying.

## Owner's credential-management choice

Keep SML credentials under the bot's existing database-based key management
rather than requiring a separate provider environment secret on Railway.

**Why:** The owner explicitly chose “Itu key sml buatin pool nya di DB lalu masukin”
after being told a separate Railway secret was needed. This also preserves their
ability to add keys without a new release.

**How to apply:** Reuse the verified Railway runtime secret for encryption, not
Replit's potentially different session secret. Importing the authorized key into
the DB is not approval to redeploy or restart the running bot.
