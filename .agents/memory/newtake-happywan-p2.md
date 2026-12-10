---
name: HappyWAN 45s P2 on Newtake
description: User-selected backend and package settings for the HappyWAN 45s P2 video product.
---

Use Newtake's base `happywan` model (not `happywan-prime`) for the HappyWAN 45s P2 product. Keep it separate from the regular Edanbot HappyWAN 45s package.

The user set the P2 customer price to Rp12,000 and wants the delivered result mandatorily finished to 1K with Renderful. Preserve 45-second source generation, up to 10 image references, and six supported aspect ratios. The verified quote was 405 power across all six ratios; use 405 as the reservation/cap and quote again at runtime before any paid submit.

If mandatory Renderful finishing fails, refund the full customer charge and do not send the native 480p source as fallback.

Available Newtake HappyWan captures show optional `imageUrls` and `generateAudio: true`; they do not show uploaded video/audio reference fields or a model-specific reference schema. Treat video-reference and audio-reference support as unverified, not as supported or definitively rejected. Generated audio is separate from an uploaded audio reference.

**Why:** The user selected Newtake as the P2 backend, explicitly changed the package price to Rp12,000, and requested 1K Renderful delivery.

**How to apply:** Keep this product's backend, price, availability control, and customer menu entry independent from Edanbot HappyWAN and any Newtake HappyWAN Prime route. Do not advertise or implement video/audio reference inputs until HappyWan-specific schema evidence confirms them.
