---
name: OctopusX model contracts and pricing
description: Prefer current model-specific OctopusX contracts over older Doubao docs; distinguish token rates from clip prices.
---

# OctopusX

Use the current model-detail page and live model catalog for Seedance 2.5, not the older Doubao guide.

**Why:** The Doubao documentation still describes Seedance 1.0/1.5 using `/v1/videos`, while the Seedance 2.5 model page uses `/v1/video/generations` with a `content` array and `metadata` settings. Generic snippets in the public model-detail JSON can also be chat-completion placeholders, not working video contracts.

**How to apply:** Authenticate with the `OCTOPUSX_API_KEY` secret. Check `/v1/models`. For Seedance 2.5, use the dedicated model-page example with `model: seedance-2.5`, text in `content`, and duration, resolution, ratio, and generate_audio in `metadata`. Save the returned task_id before polling GET `/v1/video/generations/{task_id}`. Never replay an ambiguous paid submit.

Do not read the headline dollar figures as a fixed video price.

**Why:** The public model-detail JSON identifies the billing unit as one million tokens, which the rendered table omits. Applicable discounts can differ from the anonymous public quote.

**How to apply:** The site's own public API `/app/public/models/22` exposes Seedance 2.5 pricing selectors and units. `/app/public/pricing/estimate` accepts `model_name`, `selection` (resolution and has_video_input), and `inputs.tokens`; its result quotes the supplied token quantity, not a verified video duration. Any dimensions/FPS-derived token count remains an estimate until actual usage and account charges are available. Some OctopusX routes reject Python's default User-Agent with 403 but work with `User-Agent: Mozilla/5.0`.
