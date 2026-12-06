---
name: Picsart Seedance 2.5 API
description: Reverse-engineered submit/poll shape for the Picsart AI Playground Seedance 2.5 video model
---

# Picsart Seedance 2.5 (ByteDance) video API

The primary public product's newer Venice provider/price decision is recorded
in [Seedance provider choice](alriz-seedance-route.md). The active public P2
route is Mage and P3 I2V is API Finder Flat; the Picsart contract here is
relevant to legacy jobs and other explicitly Picsart-backed routes.

## Official documentation versus historical capture

The public compatibility documentation now specifies up to **30 images,
10 videos, and 10 audios** for Seedance 2.5, including audio-only input.
The earlier ten-image limit was a bot restriction, not the model maximum.
The unified API uses `imageUrls`, `videoUrls`, and `audioUrls`; the compatibility
API uses `content` items with `image_url` / `video_url` / `audio_url` and roles
`reference_image` / `reference_video` / `reference_audio`.
`generate_audio` controls output audio, not uploading reference audio.
Unified docs label reference video and audio with a 30-second maximum but
do not clarify whether this is per file or cumulative. Compatibility docs
state input video duration is billed in addition to output duration.

**Why:** Official parameter documentation is broader than the historical HAR
and the public bot's deliberately restricted inputs. Do not mistake tested
inputs or bot limits for the provider's full capabilities.

**How to apply:** Consult
https://picsart.com/api-platform/models/seedance-2.5/advanced and
https://picsart.com/api-platform/models/seedance-2.5/api .
These public API-key docs do not prove that every feature works unchanged
on the bot's authenticated Playground gateway. Verify that gateway's behavior
before enabling new input modalities, and account for input-video costs.
Keep the user's selected 480p → external 1080p finishing route unless asked
to change it; documented draft-to-final rendering is a different paid flow.

## Multimodal reference scope

The user asked to adopt the documented image/video/audio references for public
Seedance 2.5. Treat videos as references for generating a new video, not as
authorization to restore the removed Video Edit or Extend products.
Keep the selected ratio for reference generation rather than letting automatic
task inference turn a reference video into an edit or extension.

**Why:** The user's request is multimodal reference generation; their earlier
removal of Seedance Video Edit still applies. Docs warn that automatic task
inference can select a different task and fail after a paid submit.

**How to apply:** Use explicit `omni_reference_task_type: reference` for
reference inputs. Until actual gateway limits are verified, apply conservative
aggregate 30-second video and 30-second audio budgets separately, and a 100MB
combined upload budget (19MB/file). Keep these conservative application limits
distinct from claims about the upstream model. Do not change the Rp6,000 tariff
automatically when accounting for upstream input-video costs.

## Draft versus text-file prompts

Picsart's documented `draft: true` is a paid 480p video preview, followed
optionally by a separately billed 1080p render using `draft_task` within
seven days. It is not a TXT document input or an increased prompt allowance.
The parameter pages document text strings (`prompt` or `content[].text`),
not `text_url`/TXT attachments, and do not state a maximum prompt length.

**Why:** “Draft” can be confused with a script document. The prompting blog
mentions scripts, but this does not establish a TXT upload API contract.
The user approved reading TXT files into the normal prompt flow, not enabling
Picsart's paid draft-to-final video feature.

**How to apply:** To support TXT documents in Telegram, read the document
locally and send its decoded contents through the existing text parameter.
Do not claim a file bypasses the model's text limit, or that the bot's
20,000-character validation is an officially verified Picsart limit.

## Playground storage limit for long prompts

A real paid Playground test with exactly 20,000 ASCII prompt characters was
accepted, then failed during result polling with `save_to_drive_failed_bad_request`:
`'attributes' Attribute value must not exceed 20000 characters`.
The original request duplicated the prompt inside Drive `aiSDKPayload`, alongside
other metadata. Acceptance therefore does not establish successful long-prompt
generation or delivery.

A subsequent real paid T2V test completed with the same full 20,000-character
ASCII prompt in `content[].text` after removing the duplicate `prompt` from
Drive `aiSDKPayload`. The result was a native 30-second video with audio,
and mandatory external 1080p finishing also completed while preserving audio.
This verifies that contract, not a universal model prompt maximum or every
reference modality.

**Why:** The storage failure occurs after paid submission. Treating the bot's
20,000-character input limit as an end-to-end verified allowance can consume
provider credits without producing a deliverable.

**How to apply:** Keep the full generation prompt in `content[].text`, not a
duplicate inside Drive metadata, and validate serialized attributes before
paid submission. Do not silently truncate prompts or replay accepted jobs.
Verify finishing separately before claiming delivered 1080p.

## Legacy Seedance price-quote response

The authenticated `/gw-v2/workflows/seedance/options` endpoint returns a free
quote with numeric `credits` and fields such as `estimated`, `price`, and
`usageAmount`, but may omit `chargeCredits`. Do not apply Flash's requirement
for `chargeCredits: false` to this legacy endpoint.

**Why:** A valid HTTP 201 price response was initially rejected by a preflight
that incorrectly reused the model-v1 Flash response assumptions.

**How to apply:** Verify the documented options route, successful HTTP status,
and positive finite credits; reject an explicit charging flag if present.
Keep Flash's separate model-v1 checks unchanged, and distinguish the quote
from a completed job's actual deduction.

## P2 route and historical Edan evidence

### Active public P2 route

Keep **Seedance 2.5 P2** as a separate menu product, using Mage.space regular
image-to-video with 1–10 images and text/TXT prompts.
P2 is **30 seconds and Rp20,000**; its final output is 1080p via upscale.

**Why:** The user replaced P2's backend with Mage.space and clarified “buat
image to video saja bisa input 10 gambar dan ttp bisa pake txt file”.
This supersedes the earlier Picsart and multimodal P2 decisions. The accepted
Rp20,000 price and 1080p delivery were not changed.

**How to apply:** Keep P2's separate image-only wizard, text/TXT methods and
tariff. Use Mage native 480p with mandatory 1080p finishing and full refunds on
generation, finishing, or delivery failure. Do not route new public P2 jobs
to Picsart or legacy Edan. See [Mage scope](mage-space-api.md).

### P3 I2V route

Public P3 I2V uses API Finder Flat model `seedance-2.5-deal2-YH`, at $0.85
per accepted video, 30 seconds and native 480p, followed by mandatory Renderful
1080p finishing. The customer price remains Rp20,000; the 15-second tier is
disabled. It accepts up to 10 images and 10 audio references (including audio
only), but no video references; both ratios and text/TXT prompts remain.
P3 R2V stays on Posbot at Rp20,000/30 seconds.

**Why:** The user chose API Finder for P3 I2V only, explicitly removed video
references and the 15-second package, and retained the existing 30-second price.
P3 R2V was not included in the migration.

**How to apply:** Keep P3 I2V separate from P3 R2V, P2, Flash, the separate P3
Hemat product and P4. Require the public HTTPS media host and API Finder key;
never send Telegram-token URLs to the provider. Submit once only and do not
retry an ambiguous/accepted job or fail over after submit. Require successful
1080p finishing and refund on any generation, finishing or delivery failure.
See [API Finder P3 route](api-finder-seedance-p3.md).

For P2, “dua jalur” means two prompt-input methods after reference uploads:
an ordinary text message or a UTF-8 TXT file. Both still require references;
it is not approval for reference-free text-to-video.

**Why:** When explicitly asked whether TXT meant without image/video references,
the user selected “Tetap memakai referensi”.

**How to apply:** Keep the same reference inputs, price and delivery settings
for both prompt-input methods; do not add a reference-free route on this basis.

The former Picsart P3 allowance of image/video/audio references is historical
for P3 I2V; the active API Finder route allows images/audio only. Keep the
separate P3 R2V video-reference workflow unchanged.

### Historical Edan capture and limits

A separate Edan Bot capture shows a completed legacy Seedance 2.5 job submitted
with one uploaded image and one uploaded video reference. The request selected
30 seconds, 720p and 16:9. This documents the retired P2 provider contract, not
the active public route or proof of the output file's measured resolution.

Edan uses `/api/uploads` for images, `/api/reference-uploads/media` for videos
(multipart `file`, `model`, `duration`), then `/api/generate` with
`model: seedance-2.5` and `fields.reference_images` / `fields.reference_videos`,
alongside `prompt`, `aspect_ratio`, `duration`, and `resolution`.
Polling is `/api/jobs/{job_id}`; the capture reaches `completed` with result
and download URLs. Some earlier reference uploads returned HTTP 500; a later,
different video succeeded. This does not establish a universally reliable
upload flow.

**Why:** Edan's browser API, internal credit amounts and reference-field names
are different from the Picsart gateway used by the original bot route.

**How to apply:** Do not put Edan `reference_images` / `reference_videos` into
Picsart's payload, infer Edan's upstream provider, or swap the existing
Picsart route merely because this capture was supplied. The user has approved
the separate P2 option above, not a replacement.

## Historical Playground contract

Reverse-engineered from an AI Playground HAR. Follows the same access-token / `commonHeaders()` pattern as the other Picsart workflow models.

- **Submit:** `POST api.picsart.com/gw-v2/workflows/seedance/submit` → `{response:{id}}`
  - Body: `{"params":{ "model":"seedance_2_5", "content":[ optional {"type":"video_url","video_url":{"url":...},"role":"reference_video"}, {"type":"image_url","image_url":{"url":...},"role":"reference_image"} × up to 10, {"type":"text","text":<prompt>} ], "ratio":"9:16"|"16:9"|..., "duration":15|30, "resolution":"480p"|"720p", "generate_audio":true, "output_format":"mp4", "options":{"drive":{name, attributes:{model:"seedance-2.5", aiSDKPayload:<stringified>, appId:"com.picsart.ai-playground", appType:"miniapp"}, folder:{path:"AI Playground"}}}}}`
  - Note the underscore in the model id (`seedance_2_5`) vs the hyphen in `attributes.model` (`seedance-2.5`).
- **Poll:** `GET api.picsart.com/gw-v2/workflows/seedance/{id}/result`
  - Statuses seen: `ACCEPTED` → `IN_PROGRESS` (with `progress.percent`) → `COMPLETED`.
  - On COMPLETED, video is at `response.result.video_url` (NOT `.url` or `.videoUrl` — differs from Kling/Runway/Sora/Gemini).
  - Options probe reports 120 credits for 30s 480p with audio and 210 credits for 30s 720p with audio.
- **Reference upload:** images and video use `POST upload.picsart.com/v2/files` (multipart, `type=editing-temp`).
- **Options probe:** `POST /gw-v2/workflows/seedance/options`; the HAR verifies both 480p and 720p with 30s audio.

**How to apply:** The user explicitly requested returning public Seedance 2.5
from Alriz to Picsart. Use this verified Picsart contract without importing
Alriz-specific 1080p or start/end-frame assumptions. Keep already accepted jobs
on their original provider. The historical Picsart HAR verifies image references
but not a submitted reference video. The separate completed Edan capture above
does not establish a live direct-Picsart video-reference test.
