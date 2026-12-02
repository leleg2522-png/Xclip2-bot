# Seedance 2.5 — 12 seconds, native 480p

Separate Picsart ordinary Seedance 2.5 package, **Rp4,499 per video**. It does
not replace the primary Seedance route, P2/P3, Flash, or Flash Duo.

- Menu: Video → Seedance → Seedance 2.5 · 12 detik.
- Choose 16:9 or 9:16; upload 1–10 JPG/PNG/WebP images, separately or as an album.
- Maximum 19MB per file, 100MB combined; rejected over-limit input requires a
  fresh draft so a reference is never silently omitted.
- Finish image intake, then submit a text prompt up to 20,000 characters.
- The existing Picsart credential pool receives ordinary `seedance_2_5`,
  `duration: 12`, `resolution: "480p"` and ordered `reference_image` items.
  Output audio is enabled. There is no start/end-frame mode, video/audio input,
  generation chain, upscale or paid final-render step.
- The actual result must be about 12 seconds, have a 480px short edge and match
  the selected ratio. Invalid output is refunded rather than delivered as a
  different package. A 15-second generation is not trimmed to impersonate 12s.
- Charge Rp4,499 once. Generation, output-check and delivery failures refund
  the full price; accepted jobs and ambiguous submit responses are not replayed.
- Admin model availability includes this package separately. Disabled entries
  disappear from the menu and tariff list; stale/duplicate callbacks cannot
  start another purchase.

The Picsart parameter documentation lists integer durations 4–30, including 12,
and 480p for the ordinary model:
https://picsart.com/api-platform/models/seedance-2.5/advanced
The authenticated gateway is the bot's existing Seedance workflow.

## Verification boundary

Local tests cover request serialization with all ten images, real orchestrator
arguments, image intake/album limits, both ratios, stale and duplicate updates,
native output checks, charge/refund behavior, menu navigation and availability.
They mock provider/Telegram calls and do not spend credits or alter live saldo.

```sh
cd telegram-bot
pnpm exec tsc --noEmit
pnpm run test:seedance12
pnpm exec tsx tests/seedance25-picsart.test.ts
pnpm run test:model-availability
pnpm run test:video-menu
```

Local checks do not perform paid generation, change live saldo, or start a
second Telegram poller. Deployment is managed separately. A paid 12-second
gateway result and signed-in Telegram interaction still require live verification.
