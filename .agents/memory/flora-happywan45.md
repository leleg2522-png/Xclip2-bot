---
name: Flora HappyWAN 45-second product
description: Live Flora HappyWan account schema and the selected bot package settings
---

Use the base Flora `HappyWan` model, not `HappyWan Prime`, for the separate 45-second/480p package. The account catalog exposes text-to-video and ordinary image-to-video with selectable aspect ratios and audio enabled. Ordinary I2V has a singular `image_url`; a separate base-name `audio-image-to-video` variant exposes `image_urls` as `string[]` and includes 45s/480p. A test submit with ten URLs was accepted, but the workspace restarted before completion could be confirmed. A second submit returned HTTP 402 without a run ID. The schema does not state a maximum, and the 402 cannot be attributed to image count from the available response.

The customer price is Rp15,000 per video. Keep this package separate from the existing Newtake HappyWAN 45s P2 product.

**Why:** The user requested the Flora route and chose Rp15,000, then explicitly said the provider name must not leak. After the catalog showed no array limit and the 10-image run could not be confirmed, the user chose to keep bot input at one image.

**How to apply:** Preserve the 45s/480p package and dynamically resolve the model ID per key. Show customers only “HappyWAN”; keep Flora, internal routes, and provider errors out of customer-facing text. Keep the bot at one image unless the user requests a change and a multi-image run completes successfully. Before any paid submit, persist its run ID durably and resume polling that same run after a workspace restart; never submit again after an accepted or ambiguous request.
