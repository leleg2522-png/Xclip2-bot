---
name: Kling 2.1 P2 Newtake backend
description: Product contract and verification boundaries for the public Kling 2.1 P2 route.
---

The public Kling 2.1 P2 remains a 10-second, single-image I2V product, currently priced at Rp1,500. The user asked to replace its previous Alriz backend with Newtake while keeping the public model label.

**Why:** The user supplied a successful Newtake HAR for Kling 2.5 Turbo Pro. It used `singleImage2video`, `quality: high`, `ratio: auto`, 10 seconds, one image, and a 50-power quote. Its completed H.264 output was 1088×1904 for 10.04 seconds.

**How to apply:** Use the existing encrypted Newtake account pool and restart-safe job queue. Keep the bot's customer copy model-led and preserve the current user-set price. Never copy access tokens or a user's canvas project/node IDs from HAR files.

The sample HAR included non-empty canvas `node_id` and `project_id` metadata. Empty metadata is verified for other headless Newtake routes, but not yet for this Kling I2V variant.

**Why:** Canvas IDs belong to the captured project and cannot safely be reused across bot users.

**How to apply:** Before claiming the deployed route works, run one explicitly authorized paid Kling P2 job through the bot. Keep the quote ceiling at the observed 50 power; do not auto-retry a paid submit, and fully refund failed or undelivered orders.
