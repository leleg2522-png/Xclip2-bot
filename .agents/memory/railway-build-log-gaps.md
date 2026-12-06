---
name: Railway image-build log gaps
description: How to handle Railway image-build failures when the MCP tools return no build logs.
---

When a Railway deployment fails at `BUILD_IMAGE` but Railway's MCP returns an empty build-log list and no generated diagnosis, treat the root cause as unknown. Do not infer that the latest code change broke the build solely from the generic failure status.

**Why:** In a recent deployment, the local bot build passed, while Railway reported an image-build failure with no logs and recommended retrying the same commit.

**How to apply:** Check the relevant service and build configuration, run the same local build command, and request the Railway dashboard's Build Logs when the MCP result is empty. If Railway also says it cannot pinpoint the cause, retry the same commit through the dashboard; if it fails again without logs, provide the deployment ID to Railway support. Do not alter service configuration or trigger another production deployment without the user's approval.
