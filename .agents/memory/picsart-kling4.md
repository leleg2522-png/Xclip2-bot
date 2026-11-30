---
name: Picsart Kling 4 API evidence
description: Captured Kling 4 T2V completion, I2V quote acceptance, native settings, and verification limits.
---

# Kling 4 contracts

## Current Flash migration scope

The user chose Picsart Flash backends for non-Pro Kling 4: text-only uses
`kling-v4-flash`; the image/video-reference product uses
`kling-v4-flash-omni`. Offer **10/15 seconds only**, at the existing
Rp5,000/Rp7,000 prices. Deliver native 720p directly, without any upscaler,
and fully refund failed generation or delivery.
Kling 4 Pro/start–end stays on regular `kling-v4` with its 10/15/30-second packages.

**Why:** The user requested “Ganti kling 4 Omni dan kling 4 backend nya jadi
kling 4 flash dan kling 4 Omni flash cek doc picsart”. After being told that
Flash supports at most 20 seconds and lacks end frames, they chose
“Hanya 10/15 detik” rather than replacing the old 30-second package with 20.
The clarification explicitly kept Pro/start–end separate.

**How to apply:** Treat this scope as superseding the historical non-Pro
30-second policy below. Reject old 30-second callbacks/drafts before charging
or acquiring provider accounts. Quote each Flash request using its actual
workflow and model rather than the old 90-credit estimate. Do not restore the
removed standalone legacy Omni menu just to change its underlying builder.
Public documentation and mocked tests do not prove live Playground completion.

Sources: https://picsart.com/api-platform/models/kling-v4-flash/llms.txt and
https://picsart.com/api-platform/models/kling-v4-flash-omni/llms.txt .

## Reference-video pixel aspect ratio

Normalize reference-video sample/pixel aspect ratio to 1:1 before upload; checking
only frame dimensions is insufficient. Full-input options quotes can succeed
before the accepted run fails normalization with HTTP 422 and “non-square pixels
detected. PAR (Pixel Aspect Ratio) should be 1:1”.

**Why:** Scaling a source with slightly nonstandard display aspect to 1280×720
preserved a non-square SAR and caused the authorized fight-reference test to
fail before content generation. This was not evidence of a violence-filter block.

**How to apply:** Use `setsar=1` when preparing reference clips and verify with
ffprobe before upload. Fixing the file does not authorize replaying the accepted
paid job; request separate authorization for a new generation.

The separately authorized square-pixel follow-up completed with a ten-second
fantasy-duel reference and a still of both adult characters. Native output was
approximately 10.04 seconds at 1280×720 and used 30 credits. Sampled frames show
both combatants exchanging attacks with ice/energy effects. This establishes
acceptance of that non-graphic fantasy-fight example, not unrestricted violence
support or frame-exact choreography transfer.

## Completed combined-reference test

The non-regular `kling-v4-omni` route has completed a real request with one
original blue-robot image and one three-second dance-reference MP4, using
`image_list` plus `video_list` with `refer_type: feature`. The requested
ten-second portrait output completed at 720×1280, approximately 10.04 seconds;
the full-input quote was 30 credits. Sampled frames preserve the robot and
show dancing, but do not establish exact choreography transfer.

**Why:** Earlier HAR-only evidence did not establish a completed request with
an actual video reference. This authorized live experiment resolves that narrow
gap, not the maximum image count, longer reference limits, or base-edit mode.

An additional authorized test completed with one generated adult-woman portrait
and a 14.899978-second dance-challenge reference video. Output was approximately
10.04 seconds at 720×1280, with a 30-credit full-input quote. Sampled frames
preserve the cream blouse and dark trousers and show dance hand gestures.
This verifies that specific near-15-second reference, not a maximum input limit
or guaranteed acceptance of all female subjects, outfits, and dances.

**How to apply:** Treat the single-image plus short-video feature-reference
combination as live-verified. Older “video references blocked” notes below are
historical; do not generalize this result to every input combination. Keep
the current native-delivery policy and never replay an accepted paid job.

## Non-regular reference contract

The user requested video references and the documented maximum image count for
the existing non-regular Kling 4 product, not a change to Kling 4 Pro/regular.
Use up to eight reference images and one reference video; offer feature
reference versus base edit and permit video-only input.

**Why:** The official Picsart Omni playground schema explicitly sets
`imageUrls.array.max` to 8 and exposes singular `videoUrl`. Marketing's broader
"15 references" claim aggregates other asset types and must not override this
image-field limit. The compatibility API maps these to `image_list` and
`video_list` with `refer_type: feature|base`.

**How to apply:** Keep regular start/end routes and T2V reference-free behavior
separate. Docs do not specify a reference-video byte/duration limit; label the
19MB MP4 restriction as the bot's operational limit, never as a Picsart limit.
Do not confuse the output duration cap with an input-video duration limit.
Video orders need an actual full-input credit quote rather than the historical
image-only 90-credit assumption. Preserve direct native delivery and refunds.
Documentation and local contract tests alone are not evidence of a completed
live Playground video-reference generation; see the narrow completed test above.

Sources: https://picsart.com/api-platform/models/kling-v4-omni/advanced and
https://picsart.com/api-platform/models/kling-v4-omni/api .

## Regular Kling 4 is an additional product

The public bot name for this new product is **Kling 4 Pro**, not Kling 4 Reguler.

**Why:** The user explicitly requested “namanya kling 4 pro di bot”, confirmed
that the rename applies only to the regular product, and requested TXT prompt
input for that product.

**How to apply:** Use Kling 4 Pro in customer-facing menus, prices, progress,
and result captions. This is branding, not a request to change provider mode,
backend model, prices, or the existing Omni-backed Kling 4 product.
TXT input is an alternative way to provide the generation prompt after the
required frames, not a text-only video mode or a request to change legacy Omni.

Keep the newer regular `kling-v4` product separate from the existing public
Kling 4 routes, whose backend was originally `kling-v4-omni` and is now covered
by the Flash migration above. The regular product
offers only single-start-image I2V and mandatory start–end frames, not T2V,
middle frames, or video references.

**Why:** The user clarified that the old bot route uses Omni, then explicitly
asked to make a new regular Kling 4 product rather than replace the old one.

**How to apply:** Use `kling-image-to-video`, model `kling-v4`, `image` for the
start frame, and `image_tail` for the end frame. The official unified docs name
these `startFrame` and `endFrame`; the official SDK vendor types confirm the
compatibility-field mapping. Do not copy the existing Omni `image_list` format.
Authenticated, non-billable gateway quotes accepted both new modes for
10/15/30 seconds at 720p, quoting 50/75/150 credits; this is not proof of
completed generation. Quote each actual order rather than borrowing Omni's
credit thresholds. Deliver native 720p without external finishing and fully
refund failed generation or delivery.

Sources: https://picsart.com/api-platform/models/kling-v4/api and
https://picsart.com/api-platform/models/kling-v4/advanced .

## Public duration selection

The original public Kling 4 modes offered 10, 15, or 30 seconds.
The current non-Pro Flash migration supersedes this with 10/15 only;
Pro/start–end retains all three packages.

**Why:** The user requested “tambahkan pilihan durasi untuk kling 4 jadi kasih
opsi durasi 10 detik 15 detik atau 30 detik”.

**How to apply:** Preserve the duration selection across reference collection,
submission, and result captions. Short-duration credit quotes are not proof
of a completed generation. In addition to the captured 30-second completion,
an authorized 10-second text-only Flash test completed through the separately
supplied Decodo datacenter pool: 30 quoted/used credits and a verified native
720p video. This does not verify I2V uploads, 15-second completion, Railway
runtime configuration, or 1080p finishing. The current customer-delivery policy
is native 720p with no upscale at any duration.

The user requested both image-to-video and text-to-video as new bot features,
separate from Kling Motion Control P5.

**Why:** The request was “tambahkan kling 4 dari har ini image to video dan juga
teks to video”.

**How to apply:** Keep these workflows separate from the Alriz-backed public
Kling MC V3 Pro P5 package.

## Approved public price

Kling 4 costs **Rp5.000 for 10 seconds**, **Rp7.000 for 15 seconds**.
The **Rp15.000 for 30 seconds** package now applies only to Pro/start–end,
not the migrated Flash products.

**Why:** The user superseded the earlier tariffs with “naikan harg akling 4
10 detik jadi 5k ,15 detik 7k 30 detik 15 k”.

**How to apply:** Keep the same duration-based prices for image-to-video and
text-to-video; charge and fully refund the selected duration's price when
generation or delivery fails.

## Evidence and limits

The supplied browser capture contains a completed text-to-video job using
`/gw-v2/workflows/kling-text-to-video`, model_name `kling-v4`, duration `"30"`,
resolution `"720p"`, and aspect_ratio `"16:9"`. Completion has
`response.result.url`; actual reported duration is about 30 seconds and usage
is 90 credits. Drive metadata uses model `kling-v4` and its JSON SDK payload
uses numeric duration `30`.

Read-only, authenticated `/options` checks accepted both the text-to-video and
image-to-video workflows with the same model/settings, quoting 90 credits
(3 credits per second). The image-to-video quote accepts an `image` URL field.
This is not evidence of a completed image-to-video generation or upload flow.

**Why:** Quote acceptance and completed generation are different levels of
evidence; conflating them previously hid reference-hosting compatibility issues.

**How to apply:** Preserve the distinction when reporting verification. Do not
submit paid jobs solely to test an integration without the user's authorization.

## Quote request headers

Quote checks must use the normal Picsart browser headers, not authorization alone.

**Why:** Minimal-header requests returned HTTP 400 for both workflows; requests
with deviceid, platform, and AI Playground touchpoint headers succeeded.

**How to apply:** Reuse the existing authenticated Picsart request conventions
and required Decodo ISP egress; do not interpret a minimal-header HTTP 400 as
proof that the model or workflow is unsupported.

## Kling 4 Omni public package

Kling 4 Omni is a separate product from both regular Kling 4 and the existing
Kling Omni v3. Its approved selling price is **Rp8.500 per video**.

**Why:** The user requested “tambahkan kling 4 omni” and explicitly set the
price to `8500`. The supplied Omni capture shows 30-second, 720p requests with
a photo reference, but omits all gateway response bodies. HTTP 200 polling
alone does not establish a completed video or its actual credit usage.

**How to apply:** Preserve the separate model and price. Do not describe Omni
generation as live-verified from this capture, infer its credit cost from
regular Kling 4, or assume the v3 audio and multi-shot controls apply to v4.
Use the provider's options quote for credit preflight, and never submit paid
test jobs without authorization.

The later capture supplied to inspect combined video/image references still
submits only one `image_list` item and image-only Drive metadata. A GET of an
MP4 appears separately, but that MP4 is not referenced by the generation
request. Uploaded project history also records image references only.

**Why:** A video preview being loaded in the browser does not prove that the
model receives it as a reference.

**How to apply:** Do not claim video-reference support is unsupported globally,
but require a submitted request that actually includes the reference video
before implementing that mode. Do not invent video payload fields.

## Flash naming and reference evidence

A later completed text-only capture identifies the UI's Kling 4 Flash as
`kling-v4-omni` on the Omni workflow, native 720p, 30 seconds, and 90 credits.
It does not submit any reference images or videos. Do not infer a separate
Flash model ID from the UI name.

**Why:** Multiple uploads under different filenames were byte-identical copies
of that same text-only capture; re-uploading it did not add reference evidence.
The user wants the public name “Kling 4 1080p”, removal of the separate Omni
choice, and support for up to five images plus video references.

**How to apply:** Obtain an actual reference-bearing submit payload before
implementing video fields. If another upload appears unchanged,
compare its content first and request just the submit Request Payload as an
alternative; do not ask repeatedly for the same HAR.

A distinct later capture completed image-to-video using the same Flash backend
with one `image_list` entry and matching metadata `imageUrls`. This verifies
single-image generation, not a completed five-image or video-reference run.

**Why:** The user's requested public replacement is Flash under the label
“Kling 4 1080p”, without a separate Omni offering. The bot can collect up to
five images using the evidenced list field, but video-reference fields remain
unknown and must not be invented.

**How to apply:** Preserve the Flash backend and duration-based prices for both public
Kling 4 modes and the current reference limits. The later native-delivery
instruction supersedes this section's former 1080p finishing requirement.
Keep the separate Omni choice inaccessible, including from old menu buttons.
Treat video references as blocked pending a submitted payload containing them;
do not mistake additional uploads or an MP4 preview for a reference in submit.

## Native delivery without upscale for all Kling 4 packages

All Kling 4 packages, including Flash, Flash Omni, Pro, and start–end frames,
must deliver the native provider video directly without Renderful or another
upscaler. Native generation is currently 720p. Prices and duration choices
are unchanged by this delivery-policy change.

**Why:** The user superseded the earlier mandatory 1080p policy with
“Dan ga perlu di upscale itu semua kling 4”.

**How to apply:** Bypass upscale calls for every Kling 4 route, update menus and
captions to native 720p, and do not advertise 1080p delivery. Generation or
delivery failures still receive a full refund without resubmitting paid jobs.
Do not change other models' upscale policies, including Wan and Seedance.
