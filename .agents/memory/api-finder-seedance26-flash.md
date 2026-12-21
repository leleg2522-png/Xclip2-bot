---
name: Seedance 2.6 package
description: User-selected customer label, package settings, and provider constraints for Seedance 2.6.
---

Seedance 2.6 is the customer-facing name for the separate API Finder package at Rp15,000, native 720p, 30 seconds, default ratio 9:16. The underlying model ID remains `seedance-2.6-flash`. The user enabled text-only, image references, and video/audio references.

One approved 30-second text-to-video submit returned HTTP 403 with provider code `balance_insufficient_detail`: the key was recognized, but the API Finder wallet was below the request's quoted requirement. No job was accepted. This is a balance refusal, not evidence that the model is unavailable or the key is invalid.

**Why:** The user selected those input modes and price after confirming the API Finder model ID `seedance-2.6-flash` and the 720p/30-second configuration.

**How to apply:** API Finder documents up to 10 images, 5 videos, and 5 audio references, all on directly downloadable public HTTPS URLs. Reference video duration is billed in addition to the output duration; do not promise a fixed upstream cost. When a submit returns `balance_insufficient_detail`, report the provider's available and required balances and do not retry until the wallet is topped up. Keep the customer label model-led and do not expose provider implementation details.
