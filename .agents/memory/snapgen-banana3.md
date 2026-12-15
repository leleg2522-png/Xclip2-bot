---
name: SnapGen Nano Banana 3 package
description: User's backend and price decision for the existing Nano Banana 3 image option.
---

Replace the Mage backend for the existing Nano Banana 3 package with SnapGen's UAPI `nano-banana-3` model, and sell it for Rp500 per image. The official SnapGen image-generation documentation supports 8K only for this model and accepts image references through `files` or `file_urls`; it does not state a maximum reference count.

**Why:** The user explicitly chose “Ganti backend Mage” and set the SnapGen price to Rp500.

**How to apply:** Keep the package distinct from other image models, use the documented model identifier and 8K setting, and do not claim a reference-image limit beyond verified SnapGen support. Do not run paid generation tests or deploy without separate approval.

Source: https://docs.snapgen.ai/resources/image-generation
