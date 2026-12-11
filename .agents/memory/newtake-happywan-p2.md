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

One approved production test with one image, 45 seconds, and 16:9 quoted 405 power and received HTTP 200 / provider code 0, but the task later ended at status 3 with `failedCategory: UNKNOWN`. Two earlier image orders had the same terminal outcome. The provider returned no actionable failure reason, so image-reference support is still unverified; acceptance is not evidence that HappyWAN accepts the submitted mixed2video image schema.

Two accounts whose cached pool power was above 405 returned only 100 on live wallet checks. A later candidate had enough live power for the one test. Cached `usable_power` can be stale.

**Why:** The actual provider test failed asynchronously after accepting the request; the generic failure text does not prove whether the cause was the model-specific image schema, moderation, or an upstream fault.

**How to apply:** Do not claim HappyWAN I2V is working or repeat paid image tests until its model-specific reference contract is verified. Check live wallet power before submit; never rely only on the pool's cached balance.
