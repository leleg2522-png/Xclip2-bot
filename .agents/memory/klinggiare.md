---
name: Klinggiare Kling routes
description: Backend for public Kling 2.1 P2, Kling 4.5 16s and Motion Control P6; audio, key and verification constraints.
---

Public Kling 2.1 P2 (user asked to replace its Newtake backend), Kling 4.5 16s I2V and Kling Motion Control P6
use klinggiare.com's public API (docs at /docs, prices at /api/v1/prices).

**Why:** The user supplied the docs URL and asked for these three products.

**How to apply:** Keys live encrypted in the Railway DB, added by bot admin (/addgiarekey), never as env vars.
2.1 is sold only with free audio while the user wants no audio, so audio is removed before delivery.
Never name the provider to customers. Not yet verified with a real key or paid job; Motion Control request
fields come from docs only. Retail prices for 4.5 16s and P6 were agent-proposed until the user confirms.
