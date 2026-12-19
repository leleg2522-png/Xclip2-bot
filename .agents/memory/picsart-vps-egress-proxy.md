---
name: Picsart Decodo ISP egress
description: Rules for hiding Railway behind static Decodo ISP proxy endpoints
---

# Picsart Decodo ISP egress

**Latest user decision (2026-12-19):** Direct Railway egress is now the default for Picsart (`PICSART_PROXY_MODE` defaults to `direct`; `auto` keeps ISP-to-direct fallback).

**Why:** On 2026-12-19, all 10 shared Decodo ISP IPs (DE/HK/SG) and 3 newly purchased dedicated Decodo ISP IPs (DE/SG/US) received Cloudflare 403 `cf-mitigated: challenge` on `/oauth2/refresh`, while direct Railway egress completed 3 Picsart jobs (03:13–03:46 UTC). The user explicitly approved switching to direct Railway.

**How to apply:** Keep `direct` as the default mode for Picsart unless the user asks to re-enable proxy routing (`auto` or `isp`). Never bypass Cloudflare or replay ambiguous paid `/submit` calls.

**Historical Decodo ISP rules (when proxy mode is re-enabled):** Keep Decodo ISP primary. The user's selected rotating ISP
gateway uses the same `isp.decodo.com:10000` endpoint for requests; the user
has ten ISP IPs intended to rotate provider-side, with varying egress
countries. `pool=1` means one configured gateway endpoint, not one ISP egress
IP. Keep the separate datacenter pool as backup, then direct egress only when
both proxy paths fail; recover ISP automatically.

**Critical distinction:** The user means provider-side IP rotation through the
rotating gateway, not bot-side round-robin across distinct static ISP ports.
Do not ask for a list of different ports or replace port `10000` with static
ports unless the user explicitly requests static endpoints.

**Why:** The user clarified that the rotating endpoint uses the same port for
all requests; the earlier interpretation of `pool=1` as a single ISP IP was
wrong.

**How to apply:** Preserve `isp.decodo.com:10000` as the ISP rotating gateway
and do not quarantine this whole endpoint for a single Cloudflare challenge.
Country usage reports show aggregate past traffic only; they do not identify
the current egress IP, prove all ten IPs were used, or identify which IP was
challenged.

**Country preference:** The user selected Hong Kong, Singapore, and Germany
for intentional per-request egress-country rotation; omit the US from that
rotation.

**Why:** The Decodo country report showed 99.64% US traffic while the user
requested that the ten purchased ISP IPs and their varied countries be used.

**How to apply:** Use Decodo's `user-<base>-country-<xx>` username parameter for each target
country (always ensuring the `user-` prefix even when the stored secret omits it; missing `user-` makes Decodo return an empty-body HTTP 400 that must never mark credentials dead), round-robin new requests among the selected countries, and never retry
the same Cloudflare-challenged request through another country. Direct Railway
egress remains disabled.

**Datacenter routing:** The user asked to fully disable Decodo datacenter
proxies for Picsart; stored credentials should remain untouched but unused.

**Why:** The datacenter routes repeatedly received Cloudflare 403 challenges,
and the user wants Picsart traffic to use only the ISP proxy routes.

**How to apply:** Do not instantiate or select datacenter agents in the Picsart
client. When all ISP routes fail, stop the request rather than falling back to
datacenter or direct Railway egress.

Do not disable ISP globally as the outage workaround.

**Why:** After being told Picsart would see Railway's IP during fallback, the
user requested a temporary workaround and corrected the implementation:
“jangan nonaktifkan tapi kaya buat agar mereka bisa beralih”.
They subsequently requested: “itu kan kita ada 10 ip ya bergantian saja”.
After an authorized datacenter generation succeeded, the user requested
“tambahkan jalur ke request nya”. Add datacenter as a backup, not a replacement
for ISP. This supersedes always-ISP/no-direct-fallback and single-endpoint-only
rules. Rotation is failover on errors, not random IP changes on every request.

**How to apply:** Switch transport, never rerun paid generation orchestration.
Retry safe reads/free requests through direct egress, preserve the same accepted
job ID for polling, and never replay an ambiguous paid submit. Explicit proxy
407 rejection precedes upstream acceptance; multipart bodies must be rebuilt
before retry. Keep a healthy ISP endpoint stable, check alternatives with free
connectivity probes, and use direct only if neither proxy pool is available. Return to ISP
only after a successful connectivity probe, not merely because a cooldown
expired. Preserve existing country targeting and credentials.

**Normal ISP rule (when restored):** Route every Picsart refresh, upload, submit,
and poll through the selected Decodo ISP proxy. In ISP mode fail closed when
credentials are missing; do not silently fall back to direct egress.

**Why:** Self-hosted VPS CONNECT tunnels were intermittently reset, while direct Railway egress exposed the hosting IP. Decodo's ISP endpoints provide managed intermediary IPs without the VPS tunnel dependency.

**How to apply:** Keep the selected healthy endpoint stable until it fails,
then rotate within the user's ISP pool under the current rule above. Never
resubmit because a poll failed. Credentials belong only in runtime secrets.

**Rule:** When the user asks to change only the Decodo network, limit the change to the proxy endpoint; do not bundle polling or model changes.

**Why:** The user requested “ganti jaringan decodo saja” after timeouts affected multiple Picsart models.

**How to apply:** Verify that the replacement has a different egress IP and can reach Picsart without submitting a paid generation, then preserve the existing model and polling behavior.

**Rule:** A successful unauthenticated connectivity check from Replit does not establish that authenticated generation or polling from Railway is healthy.

**Why:** Picsart timeouts continued in Railway after the user confirmed redeployment to an endpoint that responded quickly during Replit connectivity checks.

**How to apply:** Report these checks as basic connectivity only, not proof of a fix. Confirm the effective endpoint using credential-free startup diagnostics; investigate the Railway path if timeouts persist instead of indefinitely changing proxy ports.

**Rule:** Decodo ISP country selection uses the documented username parameters, not the static session port. Verify the actual country before claiming that a location change worked.

**Why:** Changing ports selected different egress IPs without specifying a country. A read-only test with country-sg returned SG; country availability depends on the purchased IP list.

**How to apply:** Use the documented user-username-country-XX format while keeping credentials private, and confirm the country through Decodo's geolocation endpoint. A Countries usage export shows past traffic, not current IP entitlement. Do not treat an unauthenticated Picsart response as proof that a generation will succeed.

**Rule:** Ten different static ports do not by themselves prove ten distinct
usable IPs when country or direct-IP targeting is applied.

**Why:** Decodo documents that static ports iterate over purchased IPs, and
country targeting restricts the eligible IPs. The user's total purchased IP
count is not proof that all ten belong to the selected country.

**How to apply:** Preserve targeting, verify distinct egress IPs with free
geolocation checks when connectivity permits, and distinguish proxy rejection
(407) from geographic/provider outage. Never claim a Replit check establishes
Railway's effective configuration or connectivity.

**Rule:** Treat `dc.decodo.com` datacenter proxy credentials and
`isp.decodo.com` ISP credentials as separate product configurations. The user
authorized adding the datacenter pool to the request routing, not replacing
the production ISP configuration.

**Why:** Proxy authentication failed with the previously saved credentials,
while separately supplied datacenter credentials worked. That difference does
not establish a provider outage or prove the production ISP password is wrong.

**How to apply:** Test the exact product endpoint with its securely supplied
credentials. Distinguish basic IP-check success from authenticated Picsart
generation. Keep ISP first, datacenter second, direct last; do not overwrite
ISP credentials with the new datacenter credentials.

**Rule:** Treat proxy-originated HAProxy 503 responses (`No server is available to handle this request`, without a Cloudflare `cf-ray` header) as proxy transport failures that rotate endpoints, while still refusing to replay paid `/submit` requests.

**Why:** Individual Decodo ISP ports can return HAProxy HTML 503 after ~20s instead of a socket error or 407, leaving the bot stuck on one dead port even while other ISP ports are healthy.

**How to apply:** Only classify 503 as a proxy failure when `cf-ray` is absent and the HAProxy body matches; leave Cloudflare-backed 503s untouched as upstream errors, and keep `mayReplay` restricted to safe free requests (`/oauth2/refresh`, `/options`, `GET`).

**Rule:** Treat a Picsart 403 HTML Cloudflare challenge as a transient request-path challenge, not proof that a refresh token is invalid. In automatic mode, try another route only for safe reads and free refreshes; preserve the credential, and never replay a paid submit.

**Why:** Multiple different Picsart credentials received the same Cloudflare challenge within minutes, while the refresh handler had treated every 403 as a dead token.

**How to apply:** Match Cloudflare's challenge markers specifically, keep ordinary JSON credential rejections on the existing dead-token path, and continue polling an accepted job without submitting it again.