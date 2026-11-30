---
name: Vgenv video API
description: Official Vgenv documentation distinguishes 30-second Long Videos from ordinary 15-second video generation.
---

# Vgenv duration and API selection

Use Vgenv's **Long Videos** resource for a new 30-second, 768p video, not its
ordinary Videos resource or a client-side concatenation of two paid jobs.

**Why:** Official developer docs and the public OpenAPI specify 16–30 whole
seconds for `/v3/long-videos`; ordinary generation is limited to 15 seconds.
Both 480p and 768p are documented for Long Videos. This was documentation
verification only, not proof that a particular project key has access or that
a real output has the advertised duration/resolution.

**How to apply:** With a project API key, check Long Videos capabilities and a
30-second quote before implementation/testing against an account. Confirm
`enabled`, duration, resolutions, models, tiers, and material support. Do not
silently downgrade to 15 seconds, 480p, or a different resource if unavailable.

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
