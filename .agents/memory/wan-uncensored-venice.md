---
name: Wan Uncensored provider choice
description: User-selected Venice backend for the separate Wan 3.0 Uncensored product.
---

Wan 3.0 Uncensored uses Venice instead of Flora. Keep it distinct from regular
Wan 3.0, whose separately chosen Vivareel route and finishing policy are unchanged.

**Why:** After reviewing the successful Venice Wan test and its cost, the user
requested: “Oke berarti kita ganti saja yg WAN uncecored dari flora ke Venice ai”.
The request changed the provider, not the customer price or other products.

**How to apply:** Preserve the existing photo-reference experience rather than
substituting the text-only owner test. Do not route public Uncensored requests
back to Flora as an automatic recovery path after Venice accepts a job or a
submit response is uncertain; preserve IDs and apply the refund policy instead.
Do not change customer prices as part of this provider-only migration without
the user's instruction.

Manage Venice credentials for this route as a reusable pool in the existing
Railway bot database, not as manually replaced one-off keys.

**Why:** Following the Venice migration, the user explicitly requested
“buat pool api nya”. Pool rotation must not override the existing protection
against duplicate paid jobs.

**How to apply:** Keep the chosen key attached to its accepted job. Funding or
spend-limit rejections do not prove a permanently invalid key; temporarily skip
them rather than permanently deleting credentials. An empty or unavailable pool
must fail explicitly, not bypass the pool through a hardcoded environment key.
