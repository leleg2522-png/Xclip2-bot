---
name: Venice authentication and billing diagnostics
description: Use inference-compatible balance checks and distinguish 402 causes without replaying paid video requests.
---

Use authenticated `GET /api_keys/rate_limits` to inspect an inference key's
`data.accessPermitted` and `data.balances`. Do not use a successful model catalog
or quote as proof of paid generation access. `/models` may work without a key.

**Why:** Venice's official key-management docs distinguish inference keys from
Admin keys. `/billing/*` requires Admin access and can return 401 for a valid
inference key; the rate-limits endpoint accepts both types. Treating billing
401 as an invalid key or zero balance misdiagnoses access.

**How to apply:** Read only allowlisted balance/permission fields, never print
key values or raw credential-bearing transport objects. Do not request broader
Admin credentials just to inspect balances.

HTTP 402 alone does not establish zero funds. Venice documents both missing-auth
payment challenges and account/per-key spending failures under 402. Per-key
USD caps include USD, bundled and earned credits; a zero USD cap can block
generation despite funded account balances. Avoid assuming that different
displayed credit units are interchangeable or that independent payment-source
balances necessarily combine for a particular job.

**Why:** The same HTTP code can describe distinct causes, and a generic
`Payment Required` diagnostic loses that distinction.

**How to apply:** Preserve only allowlisted error categories from a paid
request's original response. Inspect read-only key permissions/balances and
official docs; never resubmit a video merely to recover its error body.
Sources: https://docs.venice.ai/guides/getting-started/generating-api-key ,
https://docs.venice.ai/guides/getting-started/managing-api-keys ,
https://docs.venice.ai/api-reference/error-codes .
