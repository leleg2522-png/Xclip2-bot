---
name: Flora Kling 4.5 45-second route
description: Account-specific Flora Kling 4.5 model IDs, 45-second 480p capability, and ratio behavior
---

Flora's live account catalog can expose Kling 4.5 Preview as separate text-to-video, image-to-video, and first-last-frame-to-video models. All three support 45 seconds and 480p. The model IDs are account-specific; resolve them from `/models?type=video` by display name, capability, and supported parameter values instead of hardcoding an ID.

Text-to-video accepts an `aspect_ratio` parameter. The account's image-to-video and first/last-frame variants do not expose `aspect_ratio`; the user chose to let reference images determine output ratio.

**Why:** The authenticated catalog showed separate T2V, I2V, and F2V entries, and the user explicitly selected image-derived ratios for frame inputs.

**How to apply:** Keep 45s/480p and the model-led customer label. Do not claim a chosen ratio is honored when reference frames are used. Never replay an accepted or ambiguous Flora generation.
