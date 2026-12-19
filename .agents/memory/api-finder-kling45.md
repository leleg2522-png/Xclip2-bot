---
name: API Finder Kling 4.5
description: Verified model variant and input contract for API Finder's fixed per-video Kling 4.5 route.
---

For API Finder's fixed per-video Kling 4.5 route, use model `kling-4.5-mo-MF`; it supports up to 45 seconds at 1080p. The distinct `kling-4.5-MF` variant is billed per second and has different defaults. Optional opening and ending frames map to `first_image_url` and `last_image_url`; the ending frame requires an opening frame. API Finder's published model page is https://api-finder.com/pricing/kling-4.5-mo-MF.

**Why:** API Finder publishes similarly named Kling variants with different billing modes and defaults, so using the wrong slug changes the product contract.

**How to apply:** Keep the fixed-duration customer package on the `-mo-MF` model, verify output duration/resolution, and do not silently swap to the per-second model.
