---
name: OneOver Seedance reference moderation
description: Content moderation behavior observed for Seedance 2.5 image references on OneOver.
---

OneOver rejected a photorealistic AI-generated adult portrait with `InputImageSensitiveContentDetected.PrivacyInformation`, saying it might contain a real person. A non-human sailboat photo completed successfully. The failed status did not include a charged-credit amount, so do not assume it was refunded.

**Why:** A paid reference-image test exposed a provider-side filter that can reject synthetic-looking people and leave billing unclear.

**How to apply:** Use a non-human photo for predictable smoke tests, and check the provider's billing result before claiming a failed job was free or refunded.
