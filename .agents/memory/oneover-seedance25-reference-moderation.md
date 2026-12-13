---
name: OneOver Seedance reference moderation
description: Content moderation behavior observed for Seedance 2.5 image references on OneOver.
---

OneOver rejected a photorealistic AI-generated adult portrait with `InputImageSensitiveContentDetected.PrivacyInformation`, saying it might contain a real person. A non-human sailboat photo completed successfully. The failed status did not include a charged-credit amount, so do not assume it was refunded.

**Why:** A paid reference-image test exposed a provider-side filter that can reject synthetic-looking people and leave billing unclear.

**How to apply:** Use a non-human photo for predictable smoke tests, and check the provider's billing result before claiming a failed job was free or refunded.

As of 2026-12-13, the owner reports that Seedance 2.5 OneOver jobs with images
repeatedly fail in the bot; whether text-only jobs fail is unknown. Recent
Railway logs show one explicit failed job with the safe fallback
`provider_code=unavailable`, which does not prove the cause or image pattern.
The owner clarified that the failing requests usually use one photo of a face
or person, consistent with the earlier privacy-moderation rejection.

**Why:** The owner reported image-mode failures, while production logs suppress
the raw provider response and do not record image content.

**How to apply:** Distinguish text-only, one-image, and multi-image outcomes
before attributing failures to the payload or moderation. Do not run paid tests
without approval.
