---
name: SnapGen MUSE product requirements
description: Requested image/video packages, selling price, and documentation identity safeguards.
---

The user wants both MUSE AI Image and MUSE AI Video in the existing Telegram
bot. MUSE Image costs Rp500 per generated image; MUSE Video costs Rp500
per generated video.

**Why:** The user selected “Gambar dan video” and supplied “1000” when asked for
the selling price per result, then revised the image price with “untuk muse
gambar harga 500” and the video price with “harga 500 per video”.

**How to apply:** Keep image and video choices distinct and use the existing
saldo and failed-delivery refund rules. This selling-price decision does not
authorize owner-funded live generation tests or establish video durations.

MUSE 2 Video is a separate package from the existing ten-second MUSE AI Video.
The user selected 30 seconds at 720p for Rp3,000 per video. The official
SnapGen documentation supports 3–30 seconds, up to 10 images, or up to 5
reference videos, and estimates six credits for a 26–30 second request.
Reference videos cannot be mixed with reference images and should total no
more than 30 seconds. Keep the older MUSE AI package and price unchanged.

**Why:** The user requested MUSE 2 at 30 seconds and explicitly set its sale
price to Rp3,000; official documentation identifies the separate endpoint,
fixed 720p output, and reference-media limits.

**How to apply:** Use the MUSE 2-specific route and response name, omit the
legacy MUSE `model` form field, and do not infer provider credits as the
customer selling price. SnapGen accepts video references up to 50 MB, but
Telegram's hosted Bot API `getFile` download limit is 20 MB, so cap the bot at
20 MB per video. References: https://docs.snapgen.ai/resources/video-generation-muse-2
and https://core.telegram.org/bots/api#getfile

Vela AI Video also sells for Rp500 per video.

**Why:** The user explicitly answered 500 when asked the selling price for Vela.

**How to apply:** Keep Vela's five-second package separate from MUSE's
ten-second package. Do not change unrelated models' prices.

Do not treat a public model-status listing as an API request contract. Verify
that any documentation actually describes the existing api.snapgen.ai service.

**Why:** Official snapgen.ai status lists MUSE image and video, while searches
also return docs.snapgen.org using a different API format. The official
docs.snapgen.ai introduction identifies api.snapgen.ai and x-api-key auth;
the similarly named documentation host must not be assumed interchangeable.

**How to apply:** Require provider-specific endpoint and payload evidence before
adding paid submits; do not guess a MUSE endpoint from other model families.

Do not substitute Vela Image for MUSE Image based on legacy "Meta AI" naming.

**Why:** Inspection of SnapGen's public frontend found an image helper named
Meta AI that explicitly labels its result `vela-ai-image` and posts to
`/vela/generate`. A separate Muse video helper uses the browser's
`/video-gen/meta` route. These names do not establish a MUSE image UAPI contract.

**How to apply:** Verify both the actual model identity and API-key endpoint
before spending credits. Browser-session forms are not proof that an equivalent
UAPI route accepts the same fields.

Use the official documentation download when individual documentation pages
cannot be read: `https://docs.snapgen.ai/downloads/docs-content.zip`.

**Why:** The documentation is client-rendered; its own header exposes this
archive of original Markdown. It supplied the actual MUSE UAPI contract after
ordinary page fetching and public application bundles did not.

**How to apply:** Read the archive's MUSE video resource. It specifies
`POST /uapi/v1/video-gen/muse`, multipart form fields `prompt`,
`model=muse-ai-video`, `duration=10`, and `orientation`. Optional reference
fields accept up to ten images combined; output resolution is not selectable.
Do not copy the illustrative 20-credit response into pricing assumptions:
the live accepted test returned an estimate of 1 credit. Always use actual API
billing fields. The archive documents Vela Image separately, not MUSE Image.

SnapGen validates an uploaded reference's filename extension, not just its
MIME type or actual image content.

**Why:** A controlled MUSE upload of a valid JPEG named `frame-1` returned
HTTP 400 `UNSUPPORTED_IMAGE_FORMAT`, explicitly requiring `.png`, `.jpg`,
`.jpeg`, or `.webp`. The same image with a `.jpg` filename was accepted.

**How to apply:** Preserve a MIME-appropriate extension on every multipart
reference, including Vela end frames. Read nested `detail.error_code` for
diagnostics without logging raw provider messages, credentials, or file URLs.

## MUSE quality constraints

Put negative constraints inside the documented `prompt` field; do not assume
that a separate `negative_prompt` multipart field is recognized.

**Why:** The official downloadable MUSE resource documents prompt and reference
inputs but no dedicated negative-prompt parameter. Silently sending an
unverified field would falsely imply that the model is applying those controls.

**How to apply:** Pair concise exclusions with achievable staging: stable cast,
simple hand movements, persistent props and one speaking character at a time.
Treat these as generation guidance, not a guarantee of anatomy or lip-sync.
An end-frame reference can carry existing defects into the next clip; improving
all scenes can require a fresh first scene rather than reusing a flawed one.
Matching clip-boundary frames does not establish consistency throughout a clip.
A completed six-scene trial with longer negative constraints and simplified
blocking still introduced an unrequested background man in later scenes.
Do not claim that stronger negative wording alone fixes cast continuity or
that still-frame inspection verifies speech or lip-sync.

Even explicit no-text and no-logo instructions may produce visible brand-like
text on clothing or props, and wardrobe can drift between cuts.

**Why:** A six-clip Cio MUSE video displayed unsolicited lettering on the
courier's helmet/jacket and visible wardrobe variation in extracted scene frames.

**How to apply:** Inspect generated clips before delivery and report these as
observed quality issues, not guaranteed prompt fixes. Do not spend credits on
regeneration without explicit user approval.

An uploaded MUSE reference image may guide a clip without preserving its exact composition as the first frame.

**Why:** In a minute-to-minute drama continuation, the first MUSE clip received the prior minute's final frame as an image reference, but its first decoded frame reversed the two leads' screen positions while keeping the same terrace and cast.

**How to apply:** Treat references as guidance, not guaranteed start-frame locks. Inspect the opening frame against the source before delivery, and do not regenerate a paid clip without the user's approval.

## Vela image-to-video

The official Vela UAPI is `POST /uapi/v1/video-gen/vela`, multipart with
`model=vela-ai-video`, `duration=5`, `resolution=480p|720p`, `orientation`,
`prompt`, and repeated `files`. The first uploaded image is the start frame;
the second is the optional end frame. Keep Vela separate from MUSE.

**Why:** The user requested Vela I2V, then explicitly requested a live test.
One 720p, five-second, single-image test was accepted with an estimate of one
credit, but failed with `HIGH_TRAFFIC_ERROR` and `used_credit=0`. This proves
request acceptance, not completed Vela output. The provider advised retrying
after 30 minutes; that is not authorization to resubmit.

**How to apply:** Do not promise successful Vela generation from this test or
assume the illustrative 40-credit documentation response is the actual charge.
SnapGen account balance is nested in `user_credit.available_credit` and
`user_credit.locked_credit`, not a numeric `user_credit` value.
