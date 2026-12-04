---
name: OctopusX model contracts and pricing
description: Prefer current model-specific OctopusX contracts over older Doubao docs; distinguish token rates from clip prices.
---

# OctopusX

## Selected bot product

For new orders, replace only the regular Seedance 2.5 route previously supplied by
Newtake with OctopusX. Customer price is **Rp15,000 per 30 seconds at 480p**, with
plain-text or UTF-8 **TXT prompts**, with up to **10 reference images**. Keep Flash, MAGI, and unrelated Seedance
products unchanged. Historical Newtake jobs must retain their original provider
and stored charge/refund amounts.

**Why:** The user said “buatkan gw pool key nya dan siapkan project ke bot”,
specified “ganti yg dari newtake ai”, entered `18000`, and selected text and
reference images. They later explicitly changed only the regular package:
“Sama harga SD 2,5 biasa jadi 15k”, superseding the unreleased Rp8,000 change. Preserve original recorded charges and
refunds for older orders; P2/P3/P4 and Flash/MAGI prices are not part of this change.
This authorizes preparing the integration, not releasing
Railway changes or running a second bot.

The owner additionally requested “SD 2,5 yg dari octopus GE bisa pake txt file
dan juga bisa input 10 gambar maks nya”.

**Why:** TXT input is an explicit requirement for this regular route, not an
instruction to change Flash, MAGI, or other packages.

**How to apply:** Preserve provider separation for old-order recovery and never
silently reroute accepted jobs.

## Simple API-key pool without an additional encryption secret

The user still wants a **pool of multiple API keys**. Do not interpret “API saja”
as a request to remove the pool or reduce it to a single key.
Do not require `OCTOPUSX_POOL_SECRET`, change the existing bot `SESSION_SECRET`,
or make database preparation depend on matching encryption secrets between
Replit and Railway. Preserve job persistence and idempotent saldo/refund safeguards.

**Why:** The user said “kita integrasi pake api saja jangan di buat ribet”, then
asked whether the pool had been made and explicitly selected “Buat pool API key”.
The correction concerns extra setup complexity, not removal of pooled keys.

The pool must store **actual API keys in Railway's database**, encrypted, and
let the user add keys through admin commands in the bot without restarting.
An environment-only pool or a database containing only fingerprints/status is
not what the user requested.

**Why:** The user clarified: “maksud gw buat pool key nya di db agar gw mudah
masukin lewat bot”. Earlier attempts incorrectly substituted environment
configuration for database-backed credential entry.

**How to apply:** Reuse the existing Railway bot secret for encryption; do not
ask for a new encryption secret. Let private bot admin commands add and manage
stored keys immediately. Optional environment import is only a bootstrap, not
the required way to add keys. From Replit, prepare schema only rather than
encrypt production credentials with a possibly different local session secret.
Rotate only after explicit pre-acceptance rejection; accepted or ambiguous paid
jobs must never fail over to a new submission.

## Single-use keys after one successful video

The owner requested “Buat agar key nya 1 x Pakai ke buang” and explicitly chose
“Setelah satu video berhasil”. Apply this only to the OctopusX pool.

**Why:** This is a one-success-per-key policy, not deletion after an attempt or
submission. Failed or uncertain jobs must not be mistaken for a successful video.

**How to apply:** Retire a key from new submissions after successful video
generation, serialize use while a job is unresolved, and retain credentials
only while existing jobs still require them. Prevent restart, re-import, or
admin restore from reviving consumed keys. Do not change other provider pools
or release Railway changes without approval.

## Contracts and billing

Use the current model-detail page and live model catalog for Seedance 2.5, not the older Doubao guide.

**Why:** The Doubao documentation still describes Seedance 1.0/1.5 using `/v1/videos`, while the Seedance 2.5 model page uses `/v1/video/generations` with a `content` array and `metadata` settings. Generic snippets in the public model-detail JSON can also be chat-completion placeholders, not working video contracts.

**How to apply:** Authenticate with the `OCTOPUSX_API_KEY` secret. Check `/v1/models`. For Seedance 2.5, use the dedicated model-page example with `model: seedance-2.5`, text in `content`, and duration, resolution, ratio, and generate_audio in `metadata`. Save the returned task_id before polling GET `/v1/video/generations/{task_id}`. Never replay an ambiguous paid submit.

Do not read the headline dollar figures as a fixed video price.

**Why:** The public model-detail JSON identifies the billing unit as one million tokens, which the rendered table omits. Applicable discounts can differ from the anonymous public quote.

**How to apply:** The site's own public API `/app/public/models/22` exposes Seedance 2.5 pricing selectors and units. `/app/public/pricing/estimate` accepts `model_name`, `selection` (resolution and has_video_input), and `inputs.tokens`; its result quotes the supplied token quantity, not a verified video duration. Any dimensions/FPS-derived token count remains an estimate until actual usage and account charges are available. Some OctopusX routes reject Python's default User-Agent with 403 but work with `User-Agent: Mozilla/5.0`.

## Disabled upstream accounts are not Cloudflare challenges

An HTTP 403 from `/v1/models` can be a JSON provider error explicitly saying the
upstream user/account is disabled. Cloudflare response headers alone do not
establish that a WAF, geography restriction, image, or content policy caused it.

**Why:** Pool checks found disabled-account JSON responses alongside another
stored credential that could see Seedance and accept a generation. A local
pool entry marked available is not proof that its upstream account is active.

**How to apply:** Classify only allowlisted provider error reasons, without
printing responses or credentials. Explicit disabled-account rejection may
justify skipping that credential before submission; a generic 403 alone does
not. Never switch credentials or replay after an accepted or uncertain POST.
