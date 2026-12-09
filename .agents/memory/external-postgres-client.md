---
name: External PostgreSQL client isolation
description: Prevent inherited Replit PostgreSQL settings from misdirecting external database checks.
---

External PostgreSQL checks must explicitly isolate all connection parameters from inherited Replit PostgreSQL settings.

**Why:** Setting only PGDATABASE to the Railway URI left psql targeting the inherited Replit host (`helium`) in this environment, producing a misleading SSL failure. Explicit host, port, user, password, and database parameters reached Railway successfully.

**How to apply:** Use the external secret without logging it, explicitly supply all connection parameters, enforce read-only sessions and timeouts for inspection, and verify the destination and SSL before reporting success. Do not start the bot to test database access.

In this workspace, Railway's PostgreSQL endpoint returned `SELF_SIGNED_CERT_IN_CHAIN` with strict certificate validation. If a one-off connection needs the same workaround, keep TLS enabled and only disable certificate verification after validating the hostname against Railway's known `*.proxy.rlwy.net` or `*.railway.internal` domains. Never use this workaround for an unrecognized host or plaintext connections.

**Why:** Strict TLS validation failed against the Railway certificate chain, while the expected Railway hostname still provided an identifiable destination.

**How to apply:** Prefer strict verification first. Use the constrained TLS workaround only for Railway endpoints in this environment, and never log the connection URL.
