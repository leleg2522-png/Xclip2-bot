---
name: Picsart Seedance 2.5 Flash references
description: Official Flash fields, live edit evidence, and a provider-credit billing caveat.
---

The official Picsart Seedance 2.5 Flash API documentation supports output duration up to 30 seconds and lists `imageUrls` (up to 10), `videoUrls` (up to 5), and `audioUrls` (up to 5), with a per-reference video/audio ceiling of 30.2 seconds. The documented task type values are `auto`, `reference`, `edit`, and `extend`.

The customer-facing Picsart Seedance 2.5 Flash maximum is **15 seconds**, superseding the user's earlier 30-second choice. The price remains Rp6,000.

**Why:** The user requested: “Itu seedance 2,5 flash yg dari PicsArt jadikan durasi maks 15 detik”.

**How to apply:** Limit ordinary Flash text/reference generation to 15 seconds. Edit still follows the source duration and ratio, so reject sources and aggregate video/audio references over 15 seconds before charging or submitting. Update menu and instructions consistently. Do not apply this limit to Seedance 2.5 P2/P3, Venice, or the separate Genjutsu 15/30-second packages.

A live Playground edit with a 15-second source and an image reference accepted `omniReferenceTaskType=edit`, `duration=-1`, and `aspectRatio=adaptive`; it returned a 14.72-second 480×854 H.264 video with AAC audio. The quote and completed job both reported 90 provider credits at 3 credits per unit with `usageAmount=30`, so provider billing units did not match the roughly 15-second rendered duration.

A second live edit with a 10.042-second solo clip and the same image reference returned a 9.728-second 480×854 H.264/AAC video. Its quote and completed job reported 63 provider credits at 3 credits per unit with `usageAmount=21`. The selected source shows mostly hand gestures rather than a full-body dance.

An exact-face identity prompt with audio generation enabled was accepted for polling but failed with `422 bytedance_output_audio_sensitive`; the provider returned no usage amount. A subsequent audio-off job was accepted, but the workspace lost the local polling process before a result or provider task ID was saved. Each attempt was capped at 63 credits, but actual deductions are unknown.

The ordinary Genjutsu character-swap prompt has also produced `422 bytedance_output_audio_sensitive` after successful quote and submit with the documented edit parameters. This is a generated-audio moderation failure, not evidence of a ratio/duration mismatch. A 63-credit quote is an estimate, not proof of the amount ultimately deducted.

**Why:** A live test reproduced this failure even without the older exact-face prompt; changing valid edit parameters or automatically replaying the job would not be a justified fix.

**How to apply:** Inspect the original provider reason before interpreting HTTP 422. Preserve the single-attempt authorization boundary, and ask before another paid test or changing audio behavior. Do not claim a final 1080p result when generation failed before finishing.

The captured AI Playground model-v1 HAR confirms only the original 5-second, 15-credit text-to-video contract and one `imageUrls` reference; it does not contain Flash video/audio requests. The live test confirms image+video edit mode, but not standalone video-only or audio-only references or regular 30-second text-to-video.

**Why:** The public API and Playground gateway are distinct request surfaces, and edit quotes reported more billing units than rendered seconds. Losing the local poller after provider acceptance leaves the result and credit usage unknown, so an automatic replay could double-spend.

**How to apply:** Keep the model-v1 options quote before any submit and use its actual credit amount for account preflight and approval caps; do not estimate edit cost from output duration. Persist accepted provider job IDs before polling and provide a resume path after process restarts; never replay an ambiguous accepted job. Keep customer price at Rp6,000 unless the user changes it. Never claim video/audio Playground support is live-verified unless a real quote or authorized completed job confirms it. Preserve the bot's stricter aggregate reference-duration limits separately from the documented per-file ceiling.

The [official Flash model documentation](https://picsart.com/api-platform/models/seedance-2.5-flash) explains that `auto` can infer a subtask whose constraints fail asynchronously after job creation. Prefer an explicit `reference` hint for new-video reference requests, and `edit` for the bot's image-plus-video character replacement flow; reserve automatic inference for text-only requests. Edit requires at least one 4–30-second video, `adaptive` ratio, and `-1` duration. These edit settings are valid; do not replace them with a fixed 30-second/16:9 request merely because a generic public input error was reported.

**Why:** The user requested alignment with official Picsart parameters after a live rejection. A public input-error message alone does not identify the original provider error, so documentation alignment must not be claimed as a confirmed diagnosis or a successful live fix.

**How to apply:** Retain the Picsart Playground authentication/route rather than copying public API-key authentication into it. Keep free quote checks and no-replay protections, and distinguish mocked contract tests from live generation evidence.

Flash customer delivery must now be 1080p through automatic Renderful AI finishing. Its native generation remains 480p; customer copy should describe 1080p delivery without claiming native 1080p.

The customer flow accepts optional image, video, and audio references (including mixed references) or no references for text-to-video. Never expose upscale, Renderful, or source resolution in Flash's customer-facing messages; say only 1080p.

**Why:** The user clarified “gambar ref video reff dan audio tapi itu opsional bisa juga text to video” and “jgn sampai user tau itu upscale”.

**Why:** The user explicitly requested “hasil nya di upscale ke renderfull ai dan tulisan di bot jadi 1080p”. This supersedes Flash's earlier direct-native-delivery requirement, not its provider, duration rules, or Rp6,000 price.

**How to apply:** Require a successful finishing pass before sending any Flash result. Do not deliver native 480p as a fallback; refund the full price if finishing or delivery fails. Reuse the existing Renderful key pool and never repeat the original generation after a finishing failure.

The bot should request generated audio by default for ordinary Seedance 2.5 Flash text-to-video and reference-to-video jobs, including image-only I2V. Genjutsu remains separate: it disables generated audio and restores the source video's audio.

**Why:** The user clarified that the missing audio is in the generated video output, including text-to-video and image-to-video, rather than the ability to upload audio references.

**How to apply:** Keep `generateAudio` enabled by default for ordinary Flash generation and describe the result as audio-enabled. Do not change Genjutsu's source-audio restoration behavior. A request flag is not proof that the delivered video contains audible sound; verify with an authorized live result before claiming that.
