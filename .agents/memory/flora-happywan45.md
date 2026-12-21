---
name: Flora HappyWAN 45-second product
description: Live Flora HappyWan account schema and the selected bot package settings
---

Use the base Flora `HappyWan` model, not `HappyWan Prime`, for the separate 45-second/480p package. The account catalog exposes text-to-video and image-to-video with selectable aspect ratios and audio enabled. Its I2V schema has a singular `image_url` field, but that field alone does not prove the upstream maximum number of references. The current bot implementation sends one image; do not present this as a confirmed Flora limit without checking the exact model documentation or multi-reference model schema.

The customer price is Rp15,000 per video. Keep this package separate from the existing Newtake HappyWAN 45s P2 product.

**Why:** The user requested the Flora route and chose Rp15,000; the live account catalog confirms the base model's 45s/480p and an image input field, but not a reference-image count.

**How to apply:** Preserve the 45s/480p package and dynamically resolve the model ID per key. Verify any multi-image variant and its maximum before changing the bot input limit. Do not route this package through HappyWan Prime or Newtake, and never retry after an accepted or ambiguous paid submit.
