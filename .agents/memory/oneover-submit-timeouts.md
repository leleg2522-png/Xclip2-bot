---
name: OneOver submit timeouts
description: Production timeout behavior for Seedance 2.5 submission from Railway.
---

The old browser-function contract is legacy-only. The primary Seedance 2.5 bot
route now uses OneOver's public REST API described below.

Treat a submit request that ends in a transport timeout as **ambiguous**: the upstream may have received the request even if it did not return a prediction reference.

**Why:** A Railway production job exceeded the former 120-second client timeout after image conversion. The successful browser capture contains `Origin`, `Referer`, browser `User-Agent`, and related context headers that a bare server request omitted; the edge can hold such a request until it times out. Resubmitting automatically could create and bill for duplicate videos.

**How to apply:** For legacy browser-function routes, mirror non-secret browser context headers on submit and poll, keep a longer dedicated submit timeout than polling, show waiting progress while it is in flight, and refund on an unresolved submit timeout rather than retrying or failing over to another account.

For the video function routes, successful browser polling and a safe balance check prove that the static `apikey` is sufficient; do not send short-lived user bearer tokens or cookies to these routes.

**Why:** The stored user bearer token expired in roughly one hour. The endpoint continued to return the same account balance when called with `apikey` alone, and HAR polling likewise had no cookie or `Authorization` header.

**How to apply:** Keep provider-account identity only for pool bookkeeping; authenticate video submit/poll requests with the pool account's stable `apikey` plus browser-context headers.

## Current public REST API

OneOver's public developer API uses `https://api.oneover.com/functions/v1/api-v1-video` for submit and GET polling with `request_id`. It requires a Bearer `oo_live_` key with the `video` scope and an `Idempotency-Key` on POSTs. Submit returns `request_id` and `credits_estimate`; polling returns `status`, `video_url`, and `credits_charged`. This is a distinct contract from the legacy Supabase `video-generate` / `video-poll` routes above.

**Why:** OneOver's current developer docs publish the public REST API separately from the legacy app functions used by the bot. Replacing only the base URL would mismatch authentication, submit identifiers, and response fields.

**How to apply:** Treat any move to the public API as a deliberate adapter migration. Map Bearer auth and idempotency, persist `request_id`, handle `processing` / `complete` / `failed`, and preserve the legacy timeout safeguards for already accepted jobs.

## Safe generation-failure diagnostics

When polling returns `status: failed`, log only a structured provider error code from an allowlisted field. If no safe code exists, log `unavailable`. Never log the full failure body, message, prompt, media URL, or credentials.

**Why:** The user approved future diagnostics only if they do not expose prompts, media, or tokens.

**How to apply:** Keep provider error-code extraction strict and bounded; do not widen it to arbitrary `message` or `reason` fields, which may echo user content.