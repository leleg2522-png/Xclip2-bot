---
name: API Finder Kling 4.5
description: Verified model variant and input contract for API Finder's fixed per-video Kling 4.5 route.
---

API Finder's `kling-4.5-mo-MF` is the fixed-per-video route, but its published page currently lists **480p only**, 4–45 seconds. The separate `kling-4.5-MF` route is billed per second and offers 480p drafts or 1080p output. Both list text-to-video, first-frame, and first+last-frame inputs, plus ratios 16:9, 9:16, 1:1, 4:3, 3:4, and 21:9. Optional frames map to `first_image_url` and `last_image_url`; the ending frame requires an opening frame.

**Why:** API Finder publishes similarly named Kling variants with different billing modes and resolution limits; a live request to the fixed-price route rejected a 1080p request, and the published page confirms 480p only.

**How to apply:** Do not advertise the fixed-per-video route as 1080p. If 1080p is required, price and implement the per-second route explicitly; never silently switch billing models.
