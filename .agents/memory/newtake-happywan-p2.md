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

## Live HappyWAN image-reference failure

One approved production test with one image, 45 seconds, and 16:9 completed upload and quote (405 power); create returned HTTP 200 / provider code 0, but the task later ended at status 3 with `failedCategory: UNKNOWN`. Its `failedReason` was only “Video generation failed. Credits will be refunded within 2h. Retry later”. Two earlier image orders had the same terminal outcome. The user-provided HARs with successful create calls contain image-generation and MAGI text-to-video requests, but no successful HappyWAN I2V payload. Unit tests assert our builder output; they are not proof of the upstream contract.

Two accounts whose cached pool power was above 405 returned only 100 on live wallet checks. A later candidate had enough live power for the one test. Cached `usable_power` can be stale.

**Why:** The provider accepts the request before its generic asynchronous failure, so the observed result cannot distinguish a HappyWAN image schema issue from moderation or a transient upstream failure.

**How to apply:** Do not claim HappyWAN I2V is working or repeat paid image tests based only on “Retry later”. Obtain a successful HappyWAN reference request or specific provider diagnostics first. Check live wallet power before submit; never rely only on the pool's cached balance.
