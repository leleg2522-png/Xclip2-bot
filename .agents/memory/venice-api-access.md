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

Venice's consumer display and API use different credit scales: the consumer
FAQ lists Pro's monthly allowance as 100 credits, while API pricing lists the
same allowance as $1 bundled credit. Premium credits cover app features and API
usage; a consumer credit number alone does not prove a separate wallet.

**Why:** Mistaking display credits for dollar-denominated API balance units
can turn an apparent discrepancy into an incorrect claim that the user's
credits are unusable for API requests.

**How to apply:** Compare the actual balance sources and corresponding plan
allowances before suggesting a top-up. API pricing values each API balance unit
at one dollar and documents consumption priority as DIEM, earned, bundled, USD.
This priority does not by itself establish how a single video preauthorization
combines partially sufficient sources. A live video queue has returned
`INSUFFICIENT_BALANCE` even when the read-only USD-plus-bundled total exceeded
its fresh quote, with balances unchanged after rejection. This confirms a
video funding-check discrepancy, not a proven rule that balances never combine.
Do not present a top-up or currency conversion as a guaranteed fix without
further evidence.
In a separately authorized Wan 3.0 test, queue acceptance reduced USD by the
full quoted price while bundled credits stayed unchanged. This is direct
evidence of USD-funded video billing for that request, not proof that every
Venice endpoint excludes bundled credits or that balances can never combine.
Sources: https://venice.ai/faqs/all ,
https://docs.venice.ai/pricing#paying-for-usage .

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
The error-code table's names are usually documentation labels, not actual
response `code` fields; many failures carry only an `error` string. Its wording
can vary, so any text-based diagnostic classification must retain an unknown
fallback and must not decide whether a paid request can be replayed.
Sources: https://docs.venice.ai/guides/getting-started/generating-api-key ,
https://docs.venice.ai/guides/getting-started/managing-api-keys ,
https://docs.venice.ai/api-reference/error-codes .
