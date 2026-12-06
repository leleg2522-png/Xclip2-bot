---
name: API Finder Seedance P3
description: Active API Finder Flat provider and compatibility limits for public Seedance 2.5 P3 I2V.
---

Use API Finder model `seedance-2.5-deal2-YH` only for public P3 I2V. Its flat provider cost is $0.85 per video, independent of duration. Keep the customer package at 30 seconds/Rp20,000 and 480p source, then require Renderful 1080p finishing. The 15-second package is disabled.

P3 I2V accepts up to 10 images and 10 audio references, including audio-only input, with 16:9 or 9:16 ratio and text/TXT prompts. Video references are disabled. Do not migrate P3 R2V (Posbot), P2 (Mage), the separate P3 Hemat product (Edanbot), P4, Flash, or other Seedance routes.

**Why:** The user selected API Finder Flat for P3 I2V only, removed video references and the 15-second tier, and did not change the current 30-second customer price. Other routes have separate provider and product decisions.

**How to apply:** Require `API_FINDER_API_KEY` and the bot's public HTTPS media host before charging. Download Telegram media locally and publish temporary public URLs on the bot domain; never send Telegram-token URLs to API Finder. Use `POST /v1/videos`, poll `GET /v1/videos/{id}`, and download `GET /v1/videos/{id}/content`. Submit once; never retry or fail over after an accepted or ambiguous paid submit. Keep temporary references until expiry if submit or polling state is ambiguous. Refund the full customer charge if generation, 1080p finishing, or delivery fails.
