# Regular Wan 3.0 on Newtake

The regular Wan 3.0 customer option uses the existing Newtake account pool and
video queue with provider `Wan` and model `wanx3.0`. The separate Wan 3.0
Uncensored product remains on Venice.

## Generation and delivery

- Text-to-video only; no image or video references.
- 30 seconds, 480P source, generated audio disabled, and 9:16 or 16:9.
- Customer price remains Rp4,500 per video.
- The Newtake quote is checked before a paid submit. The configured per-job
  power ceiling is 2,100; a higher quote is rejected before submission.
- Every successful Newtake result must pass through Renderful finishing to
  1080p. Never deliver the native 480P source if finishing fails.
- Generation, finishing, or delivery failure triggers the existing full refund
  path. An ambiguous paid submit is never replayed.

The model schema was captured from Newtake, but its live Wan3 quote and a paid
generation have not been verified. Do not raise the power ceiling based on
another model's quote.

## Pool and release

This route uses the existing Newtake account pool; it does not use the OneOver
Wan3 key pool. OneOver's separate Seedance 2.5 route still uses that pool, so do
not delete it as part of this migration.

Do not release or restart the Railway bot without the user's approval.
