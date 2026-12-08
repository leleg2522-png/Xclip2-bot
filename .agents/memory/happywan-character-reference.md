---
name: HappyWAN character reference
description: Observed limits of character consistency for Picsart HappyWAN image-to-video
---

# HappyWAN character reference

**Rule:** Treat HappyWAN's image input as visual conditioning, not an exact identity lock. Picsart's public API Platform documentation names `imageUrls` as image URL inputs for frames or references for subject, style, or composition; it does not promise exact identity preservation. In a one-image test, the output retained the broad black-haired, blindfolded character design and red/black clothing, but changed pose and smaller appearance details despite an explicit preservation prompt.

**Why:** The tested internal AI Playground route is `/gw-v2/workflows/happywan/v1/video`, while the public documentation describes the separate `/workflows/v1/models/*` API. The public field name matches the bot payload, but that documentation alone does not fully verify the internal gateway contract.

**How to apply:** Describe results as approximate reference preservation, not exact character consistency. Treat a public API contract match as useful evidence, not proof of the internal gateway's behavior. Ask for user review before claiming a character-preservation fix.
