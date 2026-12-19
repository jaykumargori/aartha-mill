const fs = require("node:fs"), assert = require("node:assert/strict"), path = require("node:path"), asar = require("@electron/asar");
const { version, main } = require("../package.json");
for (const [target, file] of [["mac", "dist/mac-arm64/AARTHA Mill.app/Contents/Resources/app.asar"], ["windows", "dist/win-unpacked/resources/app.asar"]]) {
  if (!fs.existsSync(file)) continue;
  const pkg = JSON.parse(asar.extractFile(file, "package.json"));
  assert.equal(pkg.main, main);
  assert.equal(pkg.version, version);
  for (const name of [main, "platforms/desktop/preload.cjs", "platforms/desktop/updates.cjs", "platforms/desktop/update-public.pub", "local/app.js", "local/app.css", "local/server.mjs", "local/desktop.cjs", "src/index.html", "src/model.js", "src/service.js"])
    assert.deepEqual(asar.extractFile(file, name.split("/").join(path.sep)), fs.readFileSync(name), name);
  console.log(target, "matches Mill desktop source and updater");
}
