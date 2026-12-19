const { app, BrowserWindow, ipcMain, shell, dialog, Menu } = require("electron");
const fs = require("node:fs/promises"), path = require("node:path"), { randomUUID } = require("node:crypto");
const { pathToFileURL } = require("node:url");

const home = pathToFileURL(path.join(__dirname, "../../src/index.html")).href;
let win, folder, workspace, updateLocked = false, writes = 0, releaseSession;
const session = {};
const { openWorkspace, request } = require("../../local/desktop.cjs");
const external = (url) => {
  const target = new URL(url);
  if (target.protocol === "https:" && target.hostname === "github.com") shell.openExternal(url);
};
function guarded(name, fn) {
  ipcMain.handle(name, (event, ...args) => {
    const url = event.senderFrame.url;
    if (event.senderFrame !== win.webContents.mainFrame || event.senderFrame.url !== home) throw Error("Invalid window");
    return fn(...args);
  });
}
app.on("web-contents-created", (_, contents) => {
  contents.on("will-navigate", (event, url) => { event.preventDefault(); external(url); });
  contents.setWindowOpenHandler(({ url }) => { external(url); return { action: "deny" }; });
});
if (!app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(async () => {
  const config = path.join(app.getPath("userData"), "workspace-path.json");
  if (app.isPackaged) {
    releaseSession = require("electron").session.fromPartition("persist:aartha-mill-releases");
    const ok = await require("./updates.cjs").setup({ app, session: require("electron").session, dialog, shell, BrowserWindow, guarded, windowFor: () => win, workspace: () => folder?.dir, lock(value) { if (value && writes) throw Error("A save is in progress. Try again."); updateLocked = value; } }).catch((error) => { dialog.showErrorBox("Cannot verify update", error.message); app.quit(); return false; });
    if (!ok) return;
  } else {
    for (const action of ["check", "choose", "login", "logout", "backups", "install"]) guarded(`updates:${action}`, () => { throw Error("Updates are available in packaged desktop builds only."); });
  }
  async function openFolder(pick) {
    if (updateLocked) throw Error("Update in progress.");
    let dir;
    if (pick) {
      const result = await dialog.showOpenDialog(win, { title: "Select an AARTHA Mill data folder", properties: ["openDirectory", "createDirectory"] });
      if (result.canceled) return null;
      dir = result.filePaths[0];
    } else {
      try { dir = JSON.parse(await fs.readFile(config, "utf8")); } catch { return null; }
    }
    try { dir = await fs.realpath(dir); await fs.access(dir, 6); } catch { return null; }
    if (!pick && folder && workspace && folder.dir === dir) return { id: folder.id, name: path.basename(dir) };
    const nextWorkspace = openWorkspace(dir);
    if (workspace) workspace.close();
    workspace = nextWorkspace;
    if (pick) await fs.writeFile(config, JSON.stringify(dir), { mode: 0o600 });
    folder = { dir, id: randomUUID() };
    return { id: folder.id, name: path.basename(dir) };
  }
  guarded("folder", openFolder);
  guarded("workspace:setup-code", () => folder && workspace && !workspace.read() ? workspace.setupKey : null);
  guarded("workspace:backup", () => {
    if (!folder || !workspace) throw Error("Select a Mill workspace first");
    return request(workspace, { action: "backup" }, session);
  });
  guarded("workspace:request", async (message) => {
    if (!folder || !workspace) return { setup: true };
    return request(workspace, message, session);
  });
  guarded("record", async (id, name, data) => {
    if (!folder || folder.id !== id || name !== "mill.sqlite" || updateLocked) throw Error("Invalid workspace file");
    writes++;
    try {
      const target = path.join(folder.dir, name), stat = await fs.lstat(target).catch((error) => { if (error.code !== "ENOENT") throw error; });
      if (stat && !stat.isFile()) throw Error("Expected a regular file");
      if (data === undefined) return stat ? fs.readFile(target) : null;
      const temp = `${target}.${randomUUID()}.tmp`;
      await fs.writeFile(temp, data, { flag: "wx", mode: 0o600 });
      await fs.rename(temp, target);
    } finally { writes--; }
  });
  Menu.setApplicationMenu(Menu.buildFromTemplate([...(process.platform === "darwin" ? [{ role: "appMenu" }] : []), { role: "fileMenu" }, { role: "editMenu" }, { role: "viewMenu" }, { role: "windowMenu" }]));
  win = new BrowserWindow({ width: 1400, height: 900, webPreferences: { preload: path.join(__dirname, "preload.cjs"), sandbox: true, contextIsolation: true, nodeIntegration: false } });
  app.on("second-instance", () => win.focus());
  win.on("closed", () => app.quit());
  await openFolder(false);
  await win.loadURL(home);
}).catch((error) => {
  dialog.showErrorBox("AARTHA Mill could not open", error.message);
  app.quit();
});
