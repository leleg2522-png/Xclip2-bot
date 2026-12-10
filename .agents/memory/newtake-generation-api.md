---
name: Newtake browser generation API
description: Verified browser generation, refresh/device proof, power checks, and a separate official OAuth MCP route.
---

# Newtake generation

## Historical regular Seedance 2.5 product

New regular Seedance 2.5 orders now use OctopusX at Rp18,000/30 seconds/480p,
as chosen by the user. See [OctopusX](octopusx-api.md). The Newtake configuration
below is retained only for historical orders and must not be reactivated as the
new-order route. Flash and MAGI remain on their existing Newtake routes.

The original instruction added regular Seedance 2.5 as its own pooled option, not a replacement for
Flash, MAGI, or the existing P1/P2/P3 products. Its customer price is
**Rp23,000 per 30-second video**, with a maximum of **10 reference images**.
Use the existing browser-session pool rather than the separate OAuth route.

**Why:** The user requested “tambahkan seedance 2,5 biasa yg dari newtake dan
maks ref image 10”, then answered `23000` to the proposed 30-second package.

**How to apply:** Keep this product's price, model identity, recovery, and
power budget independent while sharing the established two-job account cap.
The public canvas schema identifies regular Seedance as `star-video2.5`,
supports 480p and 30 seconds, and permits mixed image references. Read-only
calculator preflights for text-only, 480p/30s/audio returned 600 power for
16:9, 9:16, and 1:1. These quotes do not verify ten uploaded references,
completed generation, or delivered output. Check live quotes and refuse unexpected
increases before submission; do not silently substitute Flash.

## MAGI output choice

The user now wants MAGI-2 from Newtake at **15 seconds only** with a final 480p result,
chose generating at native 1080p then downscaling to 480p, and set the
customer price to **Rp4,000 per video**. Keep Flash's Rp20,000 price separate.

**Why:** The user changed the duration from 30 to 15 seconds and the selling price to 4000. Newtake's live canvas schema offered MAGI-2 only at 1080p, with a
4–30-second duration range. The user selected “Turunkan hasil ke 480p”
after being told that provider billing still follows native 1080p generation,
then later lowered MAGI's selling price from Rp15,000 to Rp4,000.

**How to apply:** Do not send an unsupported 480p generation parameter or
substitute Seedance Flash for MAGI. Preserve 30-second duration for already-stored legacy orders; the new duration applies to new orders only. Retrieve current quotes separately from
generation. One text-to-video quote for `magi-2` / `SandAI`, 30s, 1080p,
16:9 returned 360 power; this is observed pricing, not a universal guarantee.

## Current integration choice

For Flash, MAGI, and historical regular jobs, continue Newtake through the
browser-session account pool, not OAuth/MCP. New regular orders use OctopusX.

**Why:** The user explicitly corrected the route: “Kita ga pake MCP kita pake yg satu lagi yg pake pool.”

**How to apply:** Resume pool-based integration. Do not direct the user to
`/newtakemcp` or require MCP login to continue this work. Historical MCP
research below is separate and is not the selected implementation route.

## Bot reference configuration

The user set this Newtake workflow's customer price to **Rp20,000 per video**
and approved integrating **two independent jobs per account**, recovery, and
Telegram delivery. Keep it separate from the existing Flash route.

**Why:** The user entered `20000` when asked the per-video price for the
separate Flash 30-second/480p option; the existing model prices were explicitly
left unchanged.

**How to apply:** Preserve the separate price and route. An implementation
approval is not an approval for a new production release or paid live test.

The user selected **Seedance 2.5 Flash, 30 seconds, 480p** as the reference
configuration for the bot.

**Why:** The user said, “yg flash dan tes 30 detik 480 p itu yg nanti jadikan
patokan bot,” correcting a proposed short test on regular Seedance 2.5.

**How to apply:** Use this configuration for the Newtake reference test. A
shorter test or regular non-Flash generation is not a substitute for proving
this configuration. This choice alone does not authorize changing public bot
prices or unrelated model routes.

The user also requested image-to-video with a maximum of **10 character
reference uploads** for this bot workflow.

**Why:** The user said, “Bisa image to video ga tes dan maks upload karakter
nya 10.”

**How to apply:** Cap this Newtake workflow at ten separately bound reference
images. Distinguish that upload limit from verified generation quality or
identity consistency with ten characters.

## Official MCP is a separate access route

The intended MCP connection is **the Telegram bot itself**, not a Replit Agent
connector.

**Why:** The user clarified, “Lah bukannya kita ingin menyambungkan ke bot gimana
caranya?” after being directed to Agent integrations.

**How to apply:** Use a bot-owned OAuth flow and runtime MCP client. Do not
substitute connecting Newtake to the development assistant for connecting the
running Telegram service.

Newtake's official plugin page and its `newtake-ai/marketplace` repository
document a remote MCP server at `https://mcp.newtake.ai/mcp`. Users authorize
their own Newtake account through OAuth. Documented capabilities include
project/canvas access, model discovery, and image/video generation.

**Why:** The browser API's verified refresh requirement for `fpRequestId`
does not establish that every Newtake integration requires exporting browser
tokens or FP metadata. The official MCP instructions instead describe account
authorization.

**How to apply:** Consider the official OAuth MCP route separately before
requesting another HAR or manual FP export. Documentation does not prove
unattended refresh, a particular account's model access, or working generation
through the bot; verify those before migrating. Do not replay paid browser
jobs through MCP or run new paid tests without permission.

Sources: https://www.newtake.ai/plugin and
https://github.com/newtake-ai/marketplace .

### MCP authentication and execution boundaries

Public gateway discovery advertised OAuth 2.1 authorization-code with S256
PKCE and the `refresh_token` grant. Its readiness endpoint returned ready;
unauthenticated MCP `initialize` returned 401 with the protected-resource
metadata URL. This is an authentication boundary, not evidence the service is
broken. Actual OAuth login, refresh rotation/expiry, and account tools remain
unverified. Do not assume browser API access tokens are MCP OAuth credentials.

The official `newtake-use` documentation names `doctor`, `search_models`,
`get_model`, `generation_submit`, `generate_video`, and `task_status`, but
instructs clients to obey the deployment's `doctor.executionAdmission`.
Some deployments permit reference-connected canvas nodes only with
`run=false`, requiring the user to start them in the browser canvas.

**Why:** OAuth refresh being advertised does not prove unattended operation,
and documented generation tools do not guarantee reference-video execution
is enabled on the connected deployment.

**How to apply:** After explicit OAuth authorization, inspect readiness/model
contracts without generating. Verify execution admission and refresh behavior
before committing the Telegram bot to MCP. Never remove image/video references
or fall back to text-only to evade a canvas execution restriction.

Discovery sources: https://mcp.newtake.ai/.well-known/oauth-authorization-server ,
https://mcp.newtake.ai/.well-known/oauth-protected-resource ,
https://mcp.newtake.ai/docs , and the official marketplace's `newtake-use` skill.

## Newtake image generation is not verified through the browser pool

The official Newtake plugin advertises image and video generation through its
OAuth MCP connection. The bot's Newtake browser-session pool and verified
`/api/task/generation/create` contract currently cover video only; no pool-based
image-generation endpoint or quote schema has been established.

**Why:** The user chose to keep Newtake on the account pool rather than MCP.
The existing pool code and verified browser requests provide no evidence that
the video creation route accepts image-generation models.

**How to apply:** Do not route Nano Banana through a guessed video endpoint or
silently switch to MCP. Require a confirmed pool request/response contract for
image generation, or explicit approval to use the separate MCP OAuth route.

### Browser policy and OAuth form compatibility

Keep the connection form's HTTP and meta referrer policies aligned at
`same-origin`, while retaining `no-referrer` on callback/error pages. Keep strict
Origin, browser-cookie, and CSRF checks; never accept `Origin: null` as a shortcut.
Allow the pinned Newtake authorization origin in the form navigation policy.

**Why:** Native form submissions under `no-referrer` can have an opaque Origin,
conflicting with strict same-origin validation. Chromium can also apply CSP
`form-action` to redirects, so a self-only policy can block the OAuth redirect.
Manually setting Origin in HTTP tests does not exercise either browser behavior.

**How to apply:** Cover both browser-generated request headers and server-side
rejection checks when changing OAuth page security headers. Synthetic-provider
tests are not evidence that actual Newtake login completed.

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

### Two simultaneous requests on one pooled account

A user-authorized test submitted two Flash text-to-video requests on the same
pooled account about 8 ms apart: each 30 seconds, 480p, with audio. Both were
accepted, appeared as processing in overlapping polls, completed, and yielded
independently probed 854×480 MP4s of approximately 30.08 seconds. The observed
combined wallet decrease matched the 780-power combined quote.

**Why:** The user asked whether two simultaneous generations on one account
were safe and explicitly authorized a test using the first account.

**How to apply:** This establishes two successful outstanding requests for
this configuration, not a universal concurrency limit, simultaneous GPU
execution, or guaranteed Telegram delivery. The experiment held one aggregate
pool lease until both jobs ended; it did not convert the production pool into
a per-job, two-slot scheduler. Verify bot submission, recovery, and Telegram
delivery separately before claiming customers receive these results.

Keep slot reservation independent from the account's refresh mutex.

**Why:** During concurrency testing, polling an existing job could repeatedly
hold the refresh flag just as queued orders tried to reserve capacity. That
made an otherwise free second slot starve despite no provider rejection.

**How to apply:** Serialize credential rotation, not the entire account's job
capacity. Test a second queued order while the first is actively polling,
not only two reservations made before polling begins.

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

**How to apply:** Do not send a refresh token as the generation header.
Refreshing is now live-verified, but **refreshToken plus webid alone was not
sufficient**: the server also required a legitimate `fpRequestId` from the
account's browser verification. Preserve this distinction when advising users
which credentials/metadata a pool needs.

### Pool ownership after importing a verified session

Once a tested browser session is imported into the account pool, the pool
database is the authoritative credential store. HAR files and workspace
checkpoints are diagnostic snapshots, not independent refresh-token sources.

**Why:** Refresh-token rotation makes copied sessions diverge. A direct helper
can also bypass the pool's account locks and paid-submit protections.

**How to apply:** Use the pool's session and lease methods for subsequent
operations. Do not refresh or submit paid jobs from a pre-import snapshot.
Preserve any already accepted task ID and account association during handoff.

### Refresh device-verification requirement

`webid` is not required by every browser session. A later user-supplied
account HAR omitted it from both login and wallet requests; live wallet
access and pool-managed refresh both succeeded without the header. Represent
its absence as an empty string in pool storage and omit the HTTP header.

**Why:** The original captured account included webid, but requiring a
fabricated value would misrepresent the second account's actual contract.

**How to apply:** Preserve real webid values when present; do not borrow
another account's value. Missing webid does not waive the legitimate
fingerprint proof requirement. Check runtime compatibility before enabling
a no-webid account on an older deployed bot.

POST `https://api2.newtake.tv/api/www/tv/login/v2/token/refresh` takes JSON
`{refreshToken}`. The tested working request included
`X-LVT-FP-REQUEST-ID` from the matching captured browser login.

**Why:** Omitting that header returned HTTP 200 with application code
`1500000400`, message `token refresh error: fpRequestId is empty`.
Using the genuine captured verification ID returned code 0, new access and
refresh tokens, and expiry fields. Reading the wallet with the refreshed access
token also succeeded, without paid generation. The refresh token rotated.

**How to apply:** Cache the access token and persist the replacement refresh
token securely before further operations. Treat missing/rejected device proof
as requiring browser verification, not as a supported two-field automatic
refresh or a reason to fabricate fingerprint data. The verification ID's
lifetime and automatic renewal via the official browser flow remain unknown.

**Capture advice:** Do not say a HAR must be recorded during login. Inspect
its actual request headers first: a file exported during generation can retain
earlier login traffic or include session refresh traffic.
**Why:** The working FP came from authentication requests retained in the fuller
HAR, while generation-only captures lacked that header. Export timing alone
does not establish which requests the file contains.

The captured `X-LVT-FP-REQUEST-ID` matched the fingerprint service's `event_id`,
not its separate `visitor_id`.

**Why:** Searching only JSON fields named `fpRequestId` misses the proof when it
is supplied as an HTTP header.

**How to apply:** Inspect header names case-insensitively and compare proof
values only in memory, without printing them. This match does not establish
proof lifetime or automatic renewal.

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

### Flash input modes and schema discovery

Use `text2video` for a prompt without reference media. Flash's `mixed2video`
mode requires at least one actual reference; emptying the reference arrays of
a captured mixed-mode request does not convert it into text-to-video.

**Why:** The captured canvas schema gives `mixed2video` a reference range of
1–20 and exposes separate `text2video` settings and prompt-only validation.
Its ordinary duration range is 4–30 seconds, with 480p and 720p options.
The frontend disables mixed mode when its reference count is below the
schema minimum. Prompt-only Flash generation has also been live-verified
at 30 seconds and 480p, producing an approximately 30.08-second 854×480
H.264 video with an AAC audio stream.

**How to apply:** Read model-specific schemas from the canvas's server-rendered
React payload (`schema.videoModels`); the supported-model catalog is not the
full parameter schema. Respect the selected mode's media requirements.
The browser request builder supplies `node_id` and `project_id` metadata,
but verified prompt-only and three-image mixed-mode requests succeeded with
`metadata: {}`. Canvas project/node creation is therefore not a demonstrated
prerequisite for these headless Flash contracts. This does not establish
metadata requirements for every model or mode; do not invent or reuse
cross-account project/asset IDs.

### Acceptance versus completed generation

Job acceptance is not parameter validation: a successful quote and
`generation/create` response can still end at status `3` with
`failedCategory: INVALID_PARAMS`.

**Why:** Newtake performs some generation validation asynchronously, after
issuing the task ID.

**How to apply:** Require completed media before calling a configuration proven.
Do not infer text-only support from a successful reference-image capture or
price quote. On failure, inspect the reason and wallet without automatically
resubmitting; `power: 0` alone is not proof of the final balance.

The small completion capture starts after upload; its GETs under
`/upload-images/` are previews, not upload evidence. Browser verification renewal
remains unverified. Never replay an accepted paid submission solely because
polling or parsing fails.

## New image uploads and separate character assets

Three different new JPEGs were successfully uploaded and registered as three
distinct assets from the workspace under the active account's own namespace.
Downloaded CDN bytes matched each source SHA-1. Flash generation with all
three assets is live-verified at 30 seconds, 480p, with audio and empty canvas
metadata. This establishes three separately bound character references, not
ten simultaneously consistent characters or perfect face fidelity.

**Quality boundary:** A camera push-in can crop side characters near the end,
and background cafe patrons can appear despite explicit instructions to keep
all three visible and include no extras. Distinguish successful asset binding
from exact framing, identity consistency, and prompt adherence.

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
alone; verify the actual result for the exact duration and reference count.
