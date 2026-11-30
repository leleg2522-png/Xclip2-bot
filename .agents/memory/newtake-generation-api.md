---
name: Newtake browser generation API
description: Completed Seedance Flash generation, verified new uploads/asset registration, and power checks.
---

# Newtake generation

The browser flow uses HTTP against `https://api.newtake.tv`, with origin
`https://www.newtake.ai` and `token`/`webid` session headers. Its UI labels
`star-video2.5-flash` as Seedance 2.5 Flash, not Kling 4 or a Picsart route.

**Why:** A supplied HAR includes an accepted job and completed MP4. Inspection
of that existing output verified 854×480 video, audio, and about 30.08 seconds.
That initial inspection required no new paid generation; a later authorized
live test is documented below.

**How to apply:** These are observed internal browser contracts, not evidence
of a supported public API or that every stored session works from the bot host.

## Live HTTP verification

An authorized new generation completed directly from the workspace over HTTP,
without browser automation: one captured image asset, 16:9, 30 seconds, 480p,
and sound enabled. The downloaded output was independently verified as
854×480 H.264, about 30.08 seconds, with an AAC audio stream. The new request
reported 390 power. This verifies submission/polling/download, not new uploads.

**Why:** Reusing the old result would only verify download access; this test
confirmed that a distinct new task could actually be submitted and completed.

**How to apply:** Keep the completed evidence narrow. The captured session
worked while the credentials in Secrets returned HTTP 200 with application
`code: 10001` (`Unauthorized`). Check the application code, not HTTP status
alone; do not assume all stored sessions are valid or copy HAR secrets into
code. An interrupted workspace monitor does not cancel the accepted upstream
job: resuming its persisted task ID recovered this same result without
resubmission, even after background monitors were lost.

## Request and polling contract

### Access token versus refresh token

The email-code login response contains `accessToken`, `refreshToken`,
`accessTokenExpireAt`, and `refreshTokenExpireAt`. Comparing values internally
without displaying them established that the successful generation header
`token` matches the login **accessToken**, not its refreshToken.

**Why:** Calling every token a session token obscures what a multi-account pool
needs to retain and what the API actually accepts.

**How to apply:** A pool can target refreshToken plus webid as its primary
onboarding credentials, with access tokens obtained/cached by session renewal.
Do not send a refresh token directly as the generation header or claim the
renewal flow is verified: login response and access-token generation are
observed, but refreshing an access token from refreshToken remains untested.

- Submit: `POST /api/task/generation/create`, with `params`, `metadata`,
  `provider: "star-video2.5"`, `model: "star-video2.5-flash"`,
  `taskType: "video"`, and `requestId`.
- Captured params use `modeType: "mixed2video"`, one image, 30 seconds, 480p,
  16:9, `enableSound: "on"`, and `count: 1`.
- `imageListV2` carries the image URL, dimensions, and an `assetId`;
  `mixedList` binds that asset reference, `type: "image"`, and `actualUrl`.
  Do not invent asset IDs or assume arbitrary external URLs work.
- Success uses `code: 0` and `data.taskId`; persist the accepted ID.
- Poll: `POST /api/task/generation/progress` with `taskIds: [taskId]`.
  Observed statuses: 0, 1, then 2 with `progressPercent: 100`.
- Completion is in `data.progresses[]`; parse its `taskResult` JSON string
  to read `videos[].previewPath`, the downloadable MP4.
- This example reports 390 power, not rupiah or a universal tariff.

The small completion capture starts after upload; its GETs under
`/upload-images/` are previews, not upload evidence. Login/refresh and whether
project/node metadata is mandatory remain unverified. Never replay an accepted
paid submission solely because polling or parsing fails.

## New image uploads and separate character assets

Three different new JPEGs were successfully uploaded and registered as three
distinct assets from the workspace, using the fuller browser capture's flow.
Downloaded CDN bytes matched each source SHA-1. A separately authorized
ten-second Flash generation with all three assets also completed: the MP4
was 854×480, 10.08 seconds, with AAC audio, and reported 130 power.
Samples near the beginning, middle, and end show all three principal adults
together in the requested left/center/right order with their distinct cream,
white, and grey outfits. This establishes that specific three-character
workflow, not perfect face fidelity, exact gesture timing, or a guarantee for
every photo. Background cafe patrons were present despite the no-extras prompt.

**Why:** Simply reusing an old image URL, creating an image collage, or adding
character labels does not establish real multi-reference support. This test
used three independently uploaded, registered, and bound source photos.

**How to apply:** Preserve separate uploads and actual asset bindings:

1. POST `https://bridge.newtake.tv/gateway/oss-server-api/oss-service/api/oss/pre-sign/4`
   with session authentication and `{path, contentType}`. The observed path
   convention is `upload-images/<account-namespace>/<sha1>.jpg`.
2. PUT the JPEG bytes to returned `data.ossUrl`, sending only the matching
   content type, never the Newtake session headers. Keep `data.cdnUrl`.
   Signed upload URLs are temporary credentials: do not log or persist them.
3. POST `/api/third_asset/create` with
   `{assetUrl: cdnUrl, assetType: "image", force: false, version: 1}`.
4. Poll `/api/third_asset/check` using `{uuids: [...]}`. A ready record has
   `status: 1` and an `assetId`.
5. Bind each real ID as `asset://<assetId>` in both `imageListV2[].assetId`
   and `mixedList[].url`, with `actualUrl` pointing to that image's CDN URL.
   Keep width/height and the same ordered references in both arrays.

## Power quotes versus wallet balance

A successful quote does not check available power. Check the wallet separately
before any paid submission.

**Why:** A three-image 30-second Flash quote returned 390 power, but creation
failed with `1200000136`; the captured frontend maps that code to
`canvas_low_balance`. A shorter ten-second quote was 130 power. These are
observed quotes, not a permanent pricing promise.

**How to apply:** Read `GET https://api2.newtake.tv/api/www/member/account`
with the same authenticated session; available power is
`data.attr.usablePower`, not total historical power. Treat application code
`1200000136` as insufficient balance, not unsupported multi-image input.
Do not claim multi-character generation succeeded from uploads and a quote
alone; distinguish the completed ten-second example above from uncompleted
30-second multi-character requests.
