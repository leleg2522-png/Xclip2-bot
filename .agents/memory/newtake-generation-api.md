---
name: Newtake browser generation API
description: Completed Seedance 2.5 Flash evidence and unverified upload/session flows.
---

# Newtake generation

The browser flow uses HTTP against `https://api.newtake.tv`, with origin
`https://www.newtake.ai` and `token`/`webid` session headers. Its UI labels
`star-video2.5-flash` as Seedance 2.5 Flash, not Kling 4 or a Picsart route.

**Why:** A supplied HAR includes an accepted job and completed MP4. Inspection
of that existing output verified 854×480 video, audio, and about 30.08 seconds.
No new paid generation was run.

**How to apply:** These are observed internal browser contracts, not evidence
of a supported public API or that saved sessions work from the bot host.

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

The capture starts after the image upload. GETs under `/upload-images/`
are previews, not upload evidence. Upload/asset registration, login/refresh,
whether project/node metadata is mandatory, and error status mappings remain
unverified. Establish these before claiming a full bot integration; never
replay an accepted paid submission solely because polling or parsing fails.
