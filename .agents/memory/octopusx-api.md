---
name: OctopusX model contracts and pricing
description: Prefer current model-specific OctopusX contracts over older Doubao docs; distinguish token rates from clip prices.
---

# OctopusX

## Selected bot product

For new orders, replace only the regular Seedance 2.5 route previously supplied by
Newtake with OctopusX. Customer price is **Rp18,000 per 30 seconds at 480p**, with
text or up to **10 reference images**. Keep Flash, MAGI, and unrelated Seedance
products unchanged. Historical Newtake jobs must retain their original provider
and stored charge/refund amounts.

**Why:** The user said “buatkan gw pool key nya dan siapkan project ke bot”,
specified “ganti yg dari newtake ai”, entered `18000`, and selected text and
reference images. This authorizes preparing the pool/integration, not releasing
Railway changes or running a second bot.

**How to apply:** Preserve provider separation for old-order recovery and never
silently reroute accepted jobs. Use a dedicated pool encryption secret rather
than changing the existing bot `SESSION_SECRET`: compatibility with the existing
Railway pool encryption could not be established, and changing it could disable
unrelated credentials.

## Contracts and billing

Use the current model-detail page and live model catalog for Seedance 2.5, not the older Doubao guide.

**Why:** The Doubao documentation still describes Seedance 1.0/1.5 using `/v1/videos`, while the Seedance 2.5 model page uses `/v1/video/generations` with a `content` array and `metadata` settings. Generic snippets in the public model-detail JSON can also be chat-completion placeholders, not working video contracts.

**How to apply:** Authenticate with the `OCTOPUSX_API_KEY` secret. Check `/v1/models`. For Seedance 2.5, use the dedicated model-page example with `model: seedance-2.5`, text in `content`, and duration, resolution, ratio, and generate_audio in `metadata`. Save the returned task_id before polling GET `/v1/video/generations/{task_id}`. Never replay an ambiguous paid submit.

Do not read the headline dollar figures as a fixed video price.

**Why:** The public model-detail JSON identifies the billing unit as one million tokens, which the rendered table omits. Applicable discounts can differ from the anonymous public quote.

**How to apply:** The site's own public API `/app/public/models/22` exposes Seedance 2.5 pricing selectors and units. `/app/public/pricing/estimate` accepts `model_name`, `selection` (resolution and has_video_input), and `inputs.tokens`; its result quotes the supplied token quantity, not a verified video duration. Any dimensions/FPS-derived token count remains an estimate until actual usage and account charges are available. Some OctopusX routes reject Python's default User-Agent with 403 but work with `User-Agent: Mozilla/5.0`.
