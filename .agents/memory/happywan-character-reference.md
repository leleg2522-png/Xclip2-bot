---
name: HappyWAN character reference
description: Observed limits of character consistency for Picsart HappyWAN image-to-video
---

# HappyWAN character reference

**Rule:** Treat HappyWAN's image input as visual conditioning, not an exact identity lock. Picsart's public API Platform documentation names `imageUrls` for frames or references for subject, style, or composition; it does not promise exact identity preservation. A successful AI Playground HAR confirms the same reference field. In one test, the output retained broad character features but changed pose and smaller appearance details despite an explicit preservation prompt.

**Why:** The first generated clip used the old route-specific implementation. The later HAR established the current model-v1 gateway contract, now reflected in the bot; exact identity retention remains a separate model capability.

**How to apply:** Describe results as approximate reference preservation, not exact character consistency. Ask for user review after a generation using the corrected gateway route before claiming the wiring fix restored the reference.

**Operational safety:** If a workspace restart interrupts a paid preflight, inspect the run state and active process before retrying. This test harness records `submitAttempted` before the provider submit; an absent state means the submit stage was not reached, while an attempted submit without a job ID must never be replayed automatically.

**Why:** The corrected-route retest was interrupted repeatedly before the harness created its pre-submit state; no provider job or credit use was recorded.

**How to apply:** Verify the run-specific state and process first, clear only a stale lock after confirming no process remains, and never retry an ambiguous accepted submit.
