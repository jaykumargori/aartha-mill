const fs = require("node:fs");
const { execFileSync } = require("node:child_process");
const { version } = require("../package.json");
const app = "dist/mac-arm64/AARTHA Mill.app", output = `dist/AARTHA-Mill-${version}-arm64.dmg`, stage = fs.mkdtempSync("dist/mill-image-");
try {
  execFileSync("codesign", ["--force", "--deep", "--sign", "-", app]);
  execFileSync("codesign", ["--verify", "--deep", "--strict", app]);
  execFileSync("ditto", [app, stage + "/AARTHA Mill.app"]);
  fs.symlinkSync("/Applications", stage + "/Applications");
  execFileSync("hdiutil", ["create", "-ov", "-volname", "AARTHA Mill", "-srcfolder", stage, "-format", "UDZO", output], { stdio: "inherit" });
  execFileSync("hdiutil", ["verify", output], { stdio: "inherit" });
} finally { fs.rmSync(stage, { recursive: true }); }
