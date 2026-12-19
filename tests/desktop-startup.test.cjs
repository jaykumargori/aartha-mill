const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { startMillServer, assetPath, workspacePath } = require("../local/desktop.cjs");

test("desktop local files stay inside the selected workspace", () => {
  assert.equal(assetPath("app.js"), path.join(__dirname, "../local/app.js"));
  const root = path.join("C:\\", "Users", "Mill", "Documents", "AARTHA Mill");
  assert.equal(workspacePath(root, "mill.sqlite"), path.resolve(root, "mill.sqlite"));
  assert.throws(() => workspacePath(root, "../other.sqlite"), /Invalid/);
  const winRoot = "C:\\Program Files\\AARTHA Mill\\resources\\app.asar\\local";
  assert.equal(assetPath("app.js", path.win32), path.win32.join(winRoot, "app.js"));
});

test("fresh desktop workspace serves assets and only its one-time setup key", async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "mill-startup-"));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const { url, close } = await startMillServer(root, true);
  t.after(close);
  for (const asset of ["app.js", "app.css"]) {
    const response = await fetch(new URL("/" + asset, url));
    assert.equal(response.status, 200, asset);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), await fs.readFile(path.join(__dirname, "../local", asset)));
  }
  const workspace = await (await fetch(new URL("/api/workspace", url))).json();
  assert.match(workspace.setupKey, /^[a-f0-9-]{36}$/);
  const request = (body, cookie) => fetch(new URL("/api", url), {
    method: "POST",
    headers: { "X-Mill": "1", "Content-Type": "application/json", ...(cookie ? { cookie } : {}) },
    body: JSON.stringify(body),
  });
  const setup = await request({ action: "setup", x: { key: workspace.setupKey, login: "owner", password: "example-password" } });
  const session = setup.headers.get("set-cookie").split(";")[0];
  assert.equal((await setup.json()).error, undefined);
  assert.equal((await (await fetch(new URL("/api/workspace", url))).json()).setupKey, null);
  const logout = await request({ action: "logout" }, session);
  assert.equal((await logout.json()).error, undefined);
  const login = await request({ action: "login", x: { login: "owner", password: "example-password" } });
  assert.equal((await login.json()).user.login, "owner");
});
