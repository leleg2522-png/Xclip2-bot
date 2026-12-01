---
name: Vgenv video API
description: Official Vgenv documentation distinguishes 30-second Long Videos from ordinary 15-second video generation.
---

# Vgenv duration and API selection

## Pool migration and safety

Use the database pool as the runtime key source. The old single-key secret is
only an idempotent bootstrap source, not a fallback around disabled, invalid,
or exhausted pool entries.

**Why:** Falling back to the environment key would bypass deliberate operator
controls and request-level paid-job tracking.

**How to apply:** Keep one project key for uploading reference assets, creating
the job, and polling it. Preflight can select another eligible key, but must
upload reference material under that new project. This route deliberately
does not send a second paid POST after any create attempt. Keep ambiguous
submits recorded separately until reconciled; enabling a key must not clear
those records, and one unresolved job must not block other jobs on that key.
The setup process and deployed bot must share the same stable encryption
secret; do not rotate it without a credential re-encryption plan.

## Concurrent paid jobs

Allow multiple paid Xclip jobs using one Vgenv API key rather than serializing
the entire key. Keep the shared limit of three active generations per user.

**Why:** The user explicitly requested applying Vgenv's multiple-job support
to the bot after discovering the bot imposed a one-job-per-key restriction.
Vgenv's official `developers/docs#limits` says paid generation has no fixed
concurrency cap and supports multiple jobs on one account/key. GPU capacity
can still cause queues, and request rate limits remain separate.

**How to apply:** Track submission safety per order, not as exclusive ownership
of a credential. A job finishing or being reconciled must not release another
job's record. Recovery may poll an existing provider job but must never repeat
a paid submit or an uncertain Telegram send. Do not describe synthetic
parallel tests as verified real-provider throughput.

## Public naming

Call this new 30-second option **Xclip**, not MiniMax, in customer menus,
pricing, progress, and results. Keep it under Xclip rather than the MiniMax
menu family. This does not rename the existing MiniMax variants.

**Why:** The user explicitly said, “Namanya di bot jangan minimax tapi xclip.”

**How to apply:** Preserve backend model IDs and existing control identifiers;
the requested change is public branding, not a different model or provider.

Use Vgenv's **Long Videos** resource for a new 30-second, 768p video, not its
ordinary Videos resource or a client-side concatenation of two paid jobs.

**Why:** Official developer docs and the public OpenAPI specify 16–30 whole
seconds for `/v3/long-videos`; ordinary generation is limited to 15 seconds.
Both 480p and 768p are documented for Long Videos. Capabilities and quotes
still need checking against the current project key.

**How to apply:** With a project API key, check Long Videos capabilities and a
30-second quote before implementation/testing against an account. Confirm
`enabled`, duration, resolutions, models, tiers, and material support. Do not
silently downgrade to 15 seconds, 480p, or a different resource if unavailable.

## Verified output boundary

A Base/Fast Long Videos text-to-video request completed; ffprobe confirmed
1344×768, exactly 30 seconds, with an audio stream. Photo upload and a
first-frame Long Videos quote also worked, but a paid image-to-video execution
was not part of that verification.

**Why:** This distinguishes a real 30-second MP4 from accepting a quote or
merely trusting response metadata, without overstating image-guidance quality.

**How to apply:** Reuse this evidence rather than repeating paid tests without
authorization; keep checking actual MP4 duration/resolution before delivery.

## Authentication, inputs, and costs

- Vgenv provides a Bearer project API key flow; this is independent of Newtake
  and does not use Newtake's HAR or fingerprint metadata.
- V3 model names are `base`, `cinematic`, and `origin`; the latter needs extra
  authorization. Long Videos tiers are `fast`, `standard`, `enhanced`, `quality`,
  not the ordinary endpoint's `swift` tier.
- Material inputs require uploaded project asset IDs and role/position objects
  when `materialsEnabled` is true. Ordinary `image_url` request examples cannot
  simply be copied to Long Videos.
- Quote price/currency is authoritative; marketing USD tables and converted
  CNY reference prices differ. Compare quote micros and available project
  credits in the same currency. A quote does not reserve money or create work.
- Creation reserves money. Save a stable idempotency key, exact request, and
  returned ID; poll the same Long Videos resource to a terminal outcome.
  Success is `succeeded` with `output.url`, not HTTP 200 alone.

References:
- https://vgenv.com/developers/docs
- https://api.vgenv.com/docs
- https://api.vgenv.com/docs-json
- https://vgenv.com/api-keys
