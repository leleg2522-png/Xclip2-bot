---
name: API Finder Kling 4.5
description: Verified model variant and input contract for API Finder's fixed per-video Kling 4.5 route.
---

API Finder's `kling-4.5-mo-MF` is the fixed-per-video route, but its published page currently lists **480p only**, 4–45 seconds. The separate `kling-4.5-MF` route is billed per second and offers 480p drafts or 1080p output. Both list text-to-video, first-frame, and first+last-frame inputs, plus ratios 16:9, 9:16, 1:1, 4:3, 3:4, and 21:9. Optional frames map to `first_image_url` and `last_image_url`; the ending frame requires an opening frame.

The user chose the fixed-per-video 480p package at Rp16.000 for the bot. Live test POSTs to the fixed-price model with both 1080p and 480p payloads returned HTTP 400 before a task ID was accepted; the exact request-body contract remains unverified.

**Why:** API Finder publishes similarly named Kling variants with different billing modes and resolution limits. The user chose the lower-resolution fixed-price variant; an unaccepted live test does not prove the current request shape is valid.

**How to apply:** Do not advertise the fixed-per-video route as 1080p. Keep the agreed fixed-price 480p package separate from the per-second 1080p model, and confirm the request contract before another paid submit.
