import { Router, type IRouter } from "express";
import path from "path";
import fs from "fs";

const router: IRouter = Router();

const DOWNLOADS_DIR = path.join(process.cwd(), "downloads");
// Temporary owner QA asset, not a general filesystem download endpoint.
const WAN_QA_NATIVE = "venice-wan3-qa-a682fa082e02ad8c530ea78faa8fda53.mp4";
const ALLOWED = new Set([
  WAN_QA_NATIVE,
  "proof-login.zip",
  "picsart-local-runner.zip",
  "proof-login.js",
  "run.bat",
  "cio-dracin-menit-01.mp4",
  "cio-dracin-menit-02.mp4",
  "posbot-i2v-test-7694481da421c076f156d18f8ff2bff1-character.jpg",
]);

router.get("/download/:name", (req, res) => {
  const name = req.params.name;
  if (!ALLOWED.has(name)) {
    res.status(404).json({ error: "not found" });
    return;
  }
  const file = name === WAN_QA_NATIVE
    ? path.resolve(process.cwd(), "../../generated-artifacts/venice-wan3-owner-once/native-480p.mp4")
    : path.join(DOWNLOADS_DIR, name);
  if (!fs.existsSync(file)) {
    res.status(404).json({ error: "missing" });
    return;
  }
  if (name === WAN_QA_NATIVE && Date.now() - fs.statSync(file).mtimeMs > 4 * 60 * 60 * 1000) {
    res.status(404).json({ error: "expired" });
    return;
  }
  const type = name.endsWith(".mp4")
    ? "video/mp4"
    : name.endsWith(".jpg")
      ? "image/jpeg"
    : name.endsWith(".zip")
    ? "application/zip"
    : name.endsWith(".js")
      ? "application/javascript"
      : "text/plain";
  res.setHeader("Content-Disposition", `attachment; filename="${name}"`);
  res.setHeader("Content-Type", type);
  res.setHeader("Cache-Control", "no-store");
  fs.createReadStream(file).pipe(res);
});

export default router;
