---
name: Picsart account pools (p500 / p100)
description: How Picsart accounts are split into credit-tier pools and routed per model in xclip bot
---

# Picsart account pools

Accounts are split by their **current credit balance AT ADD-TIME** (owner's explicit choice: "berdasarkan pas di add itu 500 kredit atau 5-100"). The pool tag is captured once and never moves afterward as credits deplete.

- `poolFromCredits(credits)`: `credits >= POOL_500_MIN_CREDITS` (200) → `'p500'`, else → `'p100'`. The two sellers deliver ~500 vs 5-100, so an account arriving with only ~50 credits correctly lands in p100.
- **Why credit-at-add, not tier:** owner has accounts (even from the premium seller) that sometimes arrive with only ~50 usable credits; they want those treated as low-pool by their actual value at purchase, not by tierCredits.
- `tier_credits` is still stored for reference but does NOT drive the pool.
- Pool is captured **only for NEW accounts at add-time** (`categorizeAccount` after `/addpicsartkey`). Existing/legacy accounts stay `pool IS NULL`.
- **NULL pool = wildcard**: a legacy NULL account matches *every* pool request (`pool = $req OR pool IS NULL`). This is a deliberate backward-compat transition policy so routing never starves the ~259 pre-existing uncategorized accounts. Downside accepted: a legacy account that is actually tier-500 can still be consumed by p100 requests until it is (re)categorized.
- New accounts are inserted with provisional `pool='p100'` (NOT null), so a NEW account whose categorization API call fails stays scoped to p100 instead of becoming an all-pools wildcard. The wildcard exception is for legacy rows only.

## Reserve actual untouched 500-credit balances, not the p500 tag

Only accounts whose **current balance is still exactly 500 credits** are
reserved for Seedance 2.5. An account with leftover credits may be used by
other models even when its permanent pool tag is `p500`.

**Why:** After requesting “kredit 500 picsart khusus kan untuk sd 2,5 jgn di
pakai model lain”, the user corrected the interpretation: “maksud gw yg
bener bener masih 500 kredit bukan yg sisaan”.

**How to apply:** Check the actual current balance before non-Seedance-2.5
work, including sticky assignments and pre-submit failover. Do not ban the
whole p500 category, reclassify accounts by their remaining balance, or
infer that all p500 accounts still have 500 credits. Preserve accepted-job
safeguards and unrelated non-Picsart provider routes.

## Sticky assignment is per (user_id, pool)
`picsart_user_accounts` PK migrated from `user_id` to composite `(user_id, pool)`. A user can hold one sticky account per pool key (`'p100'`, `'p500'`, or `'any'`; Kling Motion Control Picsart uses `'any'`). Legacy rows default to pool `'any'`.

**Migration must be one-time & guarded**, not repeated DDL on every boot. The guard reads the live PK columns from `pg_index`/`pg_attribute` and only DROP/ADD the PK when it isn't already `user_id,pool`. Repeated DROP/ADD PRIMARY KEY on every startup takes an exclusive lock, rebuilds the unique index, and can interleave/fail across concurrent bot instances.

## Known non-fix
`acquireAccount` is select→pick→upsert without a transaction/lock — a single user firing two generations at once can momentarily double-assign. Pre-existing in the original single-pool design; harmless (both get valid accounts, no corruption), left as-is.

## Checking credits safely
`/guard/credits` (Bearer access token) returns `response.credits` (remaining) and `response.tierCredits` (tier) and does NOT rotate tokens — zero-risk. Only accounts with a still-valid access token can be checked without a refresh; checking expired ones requires `oauth2/refresh` which rotates the refresh token (owner is wary of mass-refreshing many accounts at once).

## Bulk import must preserve existing accounts

Skip duplicate token imports without refreshing, reclassifying, relabeling, or
reactivating the existing pool account. Retain only a fingerprint of imported
token history, not extra plaintext copies of old tokens.

**Why:** Picsart rotates the pool's refresh token during verification, so checking
only its current value would allow replaying the same import file to create
duplicate accounts. Existing pool health and assignments must not change merely
because the owner reuploads a file.

**How to apply:** Recognize duplicates both within an input and across later
imports, including after rotation. Do not promise account-identity deduplication:
different tokens for the same account, or tokens rotated before import history
was first recorded, cannot always be linked. Source deletion must succeed before
processing; imports remain private/admin-only and unrelated TXT generation inputs
must pass through unchanged.
