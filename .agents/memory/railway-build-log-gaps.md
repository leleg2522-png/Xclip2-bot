---
name: Railway image-build log gaps
description: How to handle Railway image-build failures when the MCP tools return no build logs.
---

When a Railway deployment fails at `BUILD_IMAGE` but Railway's MCP returns an empty build-log list and no generated diagnosis, treat the root cause as unknown. Do not infer that the latest code change broke the build solely from the generic failure status.

For Config as Code, use the documented builder enum `DOCKERFILE` when selecting a Dockerfile build. Do not assume a lowercase spelling was applied; check the live service config if Railway still reports Railpack.

**Why:** In a recent deployment, the local bot build passed, Railway reported an image-build failure with no logs, and the live service remained on Railpack while the repository requested `dockerfile` in lowercase. Railway's documentation specifies `DOCKERFILE`.

**How to apply:** Check the relevant service and build configuration, run the same local build command, and request the Railway dashboard's Build Logs when the MCP result is empty. Correct the builder enum and verify the live config. If Railway still cannot pinpoint the cause after a retry, provide the deployment ID to Railway support. Do not alter service configuration or trigger another production deployment without the user's approval.
