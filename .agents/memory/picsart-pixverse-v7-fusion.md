---
name: Picsart PixVerse V7 Fusion
description: Authentication, documented package limits, and pricing caveat for Picsart API Platform Fusion.
---

PixVerse V7 Fusion uses Picsart's API Platform bearer-key authentication, separate from the legacy AI Playground refresh-token pool used by PixVerse v6. The official model docs support 480p and a 25-second duration; they do not publish live provider pricing. The bot package was selected at Rp3,500 and currently supports image references only.

**Why:** These routes use different authentication and billing surfaces; reusing v6 credentials or assuming provider cost could expose a broken or unprofitable package.

**How to apply:** Keep Fusion separate from PixVerse v6, require `PICSART_API_KEY` in Railway before exposing it, and confirm provider cost before live use or deployment.
