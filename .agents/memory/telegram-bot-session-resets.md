---
name: Telegram bot session resets ("login mulu")
description: Why in-memory Telegram logins kept wiping, and the guardrails that prevent it
---

# Login recovers automatically; input drafts are volatile

The bot caches session data in an in-memory `Map`, but `requireLogin` reloads a
user by Telegram ID from the database when that cache is empty. A restart
therefore does **not** require users to log in again. Unsubmitted generation
drafts and their locks are also in memory, so a restart clears those drafts.

**Why:** The user clarified on 2026-12-17 that the bot no longer requires login,
and the current `requireLogin` implementation confirms automatic hydration from
`users.telegram_id`. The screenshot-confirmed Seedance P2 failure also showed
that an unavailable model can leave a draft lock set unless that failure branch
explicitly releases it.

**How to apply:** Distinguish recoverable account identity from volatile
generation input. Prefer `/cancel` or `/menu` for a single user's draft; do not
claim a restart requires `/login`. Before restarting, assess any in-memory
operations separately from persisted jobs and their recovery workers.

## Release reserved draft locks when a model cannot start

The callback guard reserves `generationDraft` before dispatching a model start.
Any availability or media-host preflight that exits before entering the model's
draft mode must clear both `generationDraft` and `generationDraftKind`, and
return the session to `idle`.

**Why:** Seedance 2.6's unavailable-pool branch returned after reservation
without clearing it, so every later model selection was blocked as if an input
draft were still active.

**How to apply:** Whenever adding or changing an early return in a model-start
callback, check whether the global callback guard has already reserved the
draft lock and release it on every non-started path.

Keep the global guards (`bot.catch` and process-level rejection/exception
handlers) in place. Never interpolate user/free text into a Markdown reply
without escaping Markdown control characters (helper: `mdEscape`).

**Trigger seen in the wild:** A Markdown reply interpolated an account label
containing `_`, causing Telegram 400 "can't parse entities"; unhandled handler
errors can still crash the process if guards are removed.
- Any list reply (pool, credits) must be chunked: Telegram caps a single message
  at 4096 chars and the pool is 150+ accounts. Use `replyLong()` (packs lines
  under a safe limit, sends multiple messages) instead of one `ctx.reply`.

# A pg Pool with no 'error' listener also crashes the process

Separate from handler errors: the `pg` `Pool` emits an `'error'` event when an
**idle** pooled client's socket dies (managed DBs like Railway recycle idle TCP
connections). With **no** `db.on('error', ...)` listener, Node treats it as an
unhandled `'error'` event and crashes the process — same "login mulu" outcome.

**Why it bit us:** a Kling generation polls the DB every ~5s for up to ~15 min.
Over that window the connection gets dropped → `Connection terminated
unexpectedly` / `stream has been aborted` (both are pg connection-drop errors,
not query errors), surfacing as a generation failure.

**How to apply:**
- Always attach `db.on('error', ...)` and set `keepAlive: true` on the Pool.
- Wrap `db.query` in a retry helper that retries **only** on transient
  connection-drop signatures; rethrow real query/logic errors immediately.
- Retry is only safe for idempotent statements (SELECT / token UPDATE /
  `ON CONFLICT` upsert / DELETE-by-id). A bare `INSERT ... RETURNING` (e.g.
  `addRefreshToken`) must **bypass** the retry — a post-commit drop would
  duplicate the row. Duplicates ≠ account loss, but avoid them.
- **Never couple transient DB/network errors to account discard/dead logic.**
  Accounts are removed only on `PICSART_SUBMIT_FAILED`+credit-pattern
  (`discardAccount` DELETE) or oauth refresh HTTP 400/401/403 (mark `dead`).
  A dropped connection must never reach either gate.

# Signal handlers that call bot.stop() can crash on shutdown

`Telegraf.stop()` throws `Error: Bot is not running!` **synchronously** if
`bot.launch()` never fully completed (e.g. startup delayed by a network/DB
outage) or if it was already stopped. Called bare inside
`process.once('SIGTERM'|'SIGINT', () => bot.stop(sig))`, that throw becomes an
uncaughtException during shutdown — noisy, and the exact "crash on restart"
pattern that wipes in-memory logins.

**How to apply:** always wrap `bot.stop(sig)` in try/catch inside the signal
handler; a shutdown attempt must never throw.

# Process liveness does not establish Telegram readiness

Keep crash guards for session preservation, but do not treat them or a successful
Railway deployment as proof that Telegram polling is running.

**Why:** A live deployment logged a transient network rejection immediately
after startup while remaining online. The available logs did not establish that
polling recovered or that the reported command reached its handler.
Railway rolling releases can also briefly overlap old and new long pollers:
Telegram 409 terminates Telegraf polling, while the global rejection guard can
leave HTTP health green. Do not assume polling resumes when the old replica exits.

**How to apply:** Supervise the launch/polling lifecycle separately, report actual
connection readiness, and distinguish a polling retry from replaying a received
update or paid generation. A generic network-error guard cannot identify the
failed operation by error code alone.
