# Newtake pooled Flash video orders

## Customer option

The separate Seedance 2.5 Flash option is **Rp20,000**, **30 seconds**,
**native 480p with audio**, accepting a prompt alone or up to **10 separately
uploaded photos**. It belongs under the Seedance family. Existing Flash,
Seedance, Xclip/Vgenv, and other model prices/routes are unchanged.

The two-request provider experiment proved completed T2V outputs on one
account. Three actual image references were previously verified upstream;
the ten-photo limit and binding are covered by simulated API tests, not a
paid ten-character identity-consistency test.

## Startup and release

No credential lives in source. The existing Railway PostgreSQL pool remains
authoritative, encrypted with its existing `SESSION_SECRET`. Do not rotate
that secret without re-encrypting credentials and job payloads.

Startup creates the additive slots/jobs tables, verifies decryption of every
enabled account, restores the per-user active counts, and starts the worker.
New orders remain unavailable if storage/decryption is not ready. Recovery
runs even if an admin later hides the new menu option.

Deploy this revision before enabling any account that has an empty `webid`.
The second imported account was intentionally left disabled pending that
compatibility release. Do not auto-enable accounts disabled by an admin.
After release, an admin may use `/restorenewtakeakun 2` and then
`/ceknewtakeakun 2`.

Do not run the local bot against the live Telegram token while the Railway
instance is polling. A build or automated test is not a Railway release.

## Two independent slots per account

Every order gets its own UUID, encrypted inputs/results, account association,
upstream task ID, charge, and refund. Account row locks enforce at most two
active reservations across replicas. Legacy one-slot acquire and credential
replacement cannot bypass an active two-slot reservation.

Auth refresh remains serialized separately. A refresh lock must not exclude
an otherwise available slot: existing-job polling could otherwise repeatedly
prevent a second order from reserving its slot.

Each order reserves up to 390 power and checks the live quote and wallet
before its sole paid POST. Budget checks deliberately retain reservations
for other active jobs; this can be conservative when a provider has already
deducted a still-running job's power. Lower balances can therefore use fewer
than two slots. No automatic top-up or price overrun is allowed.

Pre-submit session/balance problems can rotate an order to another account.
An accepted or ambiguous paid POST never rotates, retries, or expires out of
its slot. Timed-out submits without a task ID remain pinned for investigation.

## Recovery and delivery guarantees

The job creation, saldo debit, and request deduplication share one PostgreSQL
transaction. Recovery uses the same stored task ID, never a new generation.
Responses saved before a crash can recover the upstream ID.

The worker checks each completed MP4 for approximately 30 seconds, native
480p, the chosen aspect ratio, and an audio stream before sending.
Telegram receives the bytes, not the provider URL. Files above the inline
limit are sent using the bot's existing temporary self-hosted download link.
Those links remain subject to the existing ephemeral-storage limitations;
they are not promised permanent across Railway redeployments.

Only explicit Telegram 429 rejections are retried. A network timeout never
causes a fallback send that could duplicate the result. Acknowledged sends
with an uncertain DB write retry only that DB acknowledgment while the
process remains alive.

There is no distributed transaction between Telegram and PostgreSQL. A
crash during the send/ack window cannot establish whether Telegram delivered
the result. Such recovered ambiguous deliveries are not resent; the user
receives a full refund instead. This is customer-protective behavior, not a
promise that every result is guaranteed to arrive.

Queued orders that cannot obtain capacity within 20 minutes are refunded.
Accepted jobs remain recoverable; unavailable/unfinished results are refunded
after 90 minutes and their known upstream tasks continue being reconciled to
free slots only on actual terminal evidence.

## Admin and verification

- `/newtakepool`: accounts and occupied slot counts.
- `/ceknewtakepool`: session/balance checks, no paid generation.
- `/newtakejobs`: recent order codes, stages, delivery/refund state.
- Existing account enable/disable/import commands remain private/admin-only.
- `/newtakemcp` is a separate historical route, not required by this feature.

Run from `telegram-bot`:

```
pnpm run build
pnpm run test:newtake-video
pnpm run test:newtake-video-pg
pnpm run test:newtake-pool --postgres
pnpm run test:video-menu
pnpm run test:model-availability
pnpm run test:telegram
```

The PostgreSQL tests create and remove unique schemas in the development
database. They do not mutate production balances, use live provider
credentials, create paid videos, or send messages to Telegram users.
