---
name: API Finder Kling 4.5
description: Verified model variant and input contract for API Finder's fixed per-video Kling 4.5 route.
---

API Finder's `kling-4.5-mo-MF` is the fixed-per-video route, but its published page currently lists **480p only**, 4–45 seconds. The separate `kling-4.5-MF` route is billed per second and offers 480p drafts or 1080p output. Both list text-to-video, first-frame, and first+last-frame inputs, plus ratios 16:9, 9:16, 1:1, 4:3, 3:4, and 21:9. Optional frames map to `first_image_url` and `last_image_url`; the ending frame requires an opening frame.

The user chose the fixed-per-video 480p package at Rp16.000 for the bot. API Finder's own generator includes `count: 1`; a 45-second, 480p request with `count: 1` and `first_image_url` was accepted. The bot request builder now includes `count: 1`. Earlier HTTP 400 response bodies were not retained, so the missing count is the likely cause, not a proven explanation.

API Finder's documented video API and completed-job status response do not expose wallet balance. Its signed-in `/wallet` page calls a separate user endpoint; bearer API-key authentication there returned 401.

**Why:** API Finder publishes similarly named Kling variants with different billing modes and resolution limits, and its public API examples omit some fields its own generator emits. The successful acceptance confirms the fixed-price request shape includes `count: 1`, but the API key only exposed video-generation endpoints during the balance check.

**How to apply:** Do not advertise the fixed-per-video route as 1080p. Keep the agreed fixed-price 480p package separate from the per-second 1080p model, always send `count: 1` for one generated video, and use the signed-in Wallet page to check account balance.
