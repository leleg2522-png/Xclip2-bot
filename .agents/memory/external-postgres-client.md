---
name: External PostgreSQL client isolation
description: Prevent inherited Replit PostgreSQL settings from misdirecting external database checks.
---

External PostgreSQL checks must explicitly isolate all connection parameters from inherited Replit PostgreSQL settings.

**Why:** Setting only PGDATABASE to the Railway URI left psql targeting the inherited Replit host (`helium`) in this environment, producing a misleading SSL failure. Explicit host, port, user, password, and database parameters reached Railway successfully.

**How to apply:** Use the external secret without logging it, explicitly supply all connection parameters, enforce read-only sessions and timeouts for inspection, and verify the destination and SSL before reporting success. Do not start the bot to test database access.
