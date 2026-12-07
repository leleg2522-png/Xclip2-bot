# Legacy Vivareel Wan 3.0

Regular Wan generation no longer uses Vivareel. The active customer route uses
OneOver; see `ONEOVER-WAN3.md`. Do not configure Vivareel for the regular Wan
menu entry.

The old Vivareel client, crop helpers, and account-pool administration remain
in the codebase for legacy maintenance. This route is not called for regular Wan
requests. Wan 3.0 Uncensored is a separate product and remains unchanged.

To run the legacy adapter/media tests:

```sh
pnpm run test:vivareel
```
