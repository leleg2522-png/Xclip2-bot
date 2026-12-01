# Vgenv API-key pool for Xclip

The customer-facing option stays **Xclip · 30 seconds · native 768p · Rp4,000**.
The upstream resource remains Vgenv Long Videos (`base`, `fast`); this does not
change other MiniMax, Seedance, or Newtake routes.

## Keys and setup

- Credentials are encrypted in the bot's existing Railway database, using
  `SESSION_SECRET`. The setup environment and deployed bot must use the same,
  stable secret.
- The existing `VGENV_API_KEY` is imported idempotently on startup. This is
  bootstrap only, not a bypass when keys in the pool are disabled or busy.
- For multiple keys, set `VGENV_API_KEYS_JSON` through Secrets to a JSON array
  of key strings. Never send real key values in Telegram messages.
- From `telegram-bot`, run `pnpm run setup:vgenv-pool --apply --verify` to
  create the pool/journal column and import the existing single key. Add
  `--import` to also import the configured JSON array. Verification calls
  capabilities, quote, and credits only; it does not generate a video.

## Private admin commands

| Command | Purpose |
| --- | --- |
| `/vgenvpool` | Show IDs, status, last checked credits, and busy state; no key values |
| `/importvgenvkeys` | Import the array from `VGENV_API_KEYS_JSON`, without inline credentials |
| `/cekvgenvkey ID` | Check Long Videos capabilities, the 30s/768p quote, and CNY credits |
| `/nonaktifvgenvkey ID` | Disable new selection without interrupting an accepted job |
| `/restorevgenvkey ID` | Enable selection; never clear an in-flight job lock |
| `/pulihkanvgenvkey ID` | Check the same accepted job and release its key only after a terminal outcome |

Commands require the existing administrator authorization and a private chat.
New commands become available when the updated bot code is deployed.

## Selection, billing, and recovery

Selection uses a database lease and round-robin order across enabled keys.
Known authorization, credit, rate-limit, or capability failures can select a
different key **during preflight only**. A photo must be uploaded again under
the newly selected project; another project's asset ID must never be reused.

The exact body, price limit, selected pool-key ID and stable request key are
journaled before the paid POST. The selected key remains fixed for creation
and polling. There is no automatic second paid POST for the same order, even
after an explicit create rejection.

An accepted job ID is pinned in the pool. Accepted and ambiguous submits do
not become available when the ordinary lease expires. A known terminal
failure or success can release the key; transient polling/auth failures and
unknown submit outcomes cannot. An ambiguous submit without a provider job
ID needs manual provider/journal reconciliation; enabling the key is not a
safe way to release its lock.

The existing customer charge, delivery, and full-refund behavior is unchanged.
Key recovery does not replay customer delivery or charge/refund again.

## Tests

Run from `telegram-bot`:

```sh
pnpm run test:vgenv-pool
pnpm run test:vgenv-pool --postgres
pnpm run test:vgenv
pnpm run build
```

The PostgreSQL tests use a disposable schema in `DATABASE_URL`, reject the
known production target, and never send upstream requests. Generation tests
use simulated API responses rather than paid videos.
