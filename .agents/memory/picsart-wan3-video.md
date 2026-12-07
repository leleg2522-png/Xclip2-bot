---
name: Regular Wan 3.0 OneOver route
description: Regular Wan uses OneOver text-to-video with mandatory Renderful finishing; keep Uncensored separate.
---

Use OneOver's public REST API (`wan-3.0`) for regular Wan 3.0. The route is text-to-video only: no image or video references, 30 seconds, 480p source, and audio disabled. The delivered result must pass through mandatory Renderful 1080p finishing. Do not apply Vivareel logo cropping to this provider's output.

**Why:** The user chose to replace the regular Wan backend with OneOver and accepted its text-only limitation after a successful 30-second test. The test charged 360 credits (12 credits/second); the user knowingly confirmed a Rp4,500 customer price despite the provider and finishing costs exceeding it.

**How to apply:** Keep regular Wan distinct from Wan 3.0 Uncensored. Do not restore Vivareel or Picsart reference-input behavior, do not send native 480p when Renderful fails, and refund if generation, finishing, or delivery fails.