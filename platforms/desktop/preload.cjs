const { ipcRenderer, contextBridge } = require("electron");
contextBridge.exposeInMainWorld("millDesktop", {
  updates: {
    onProgress: (fn) => ipcRenderer.on("updates:progress", (_event, message) => fn(message)),
    check: () => ipcRenderer.invoke("updates:check"),
    choose: () => ipcRenderer.invoke("updates:choose"),
    login: () => ipcRenderer.invoke("updates:login"),
    logout: () => ipcRenderer.invoke("updates:logout"),
    backups: () => ipcRenderer.invoke("updates:backups"),
    install: (version, active) => ipcRenderer.invoke("updates:install", version, active),
  },
  folder: (pick) => ipcRenderer.invoke("folder", pick),
  setupCode: () => ipcRenderer.invoke("workspace:setup-code"),
  backup: () => ipcRenderer.invoke("workspace:backup"),
  request: (request) => ipcRenderer.invoke("workspace:request", request),
  record: (id, name, data) => ipcRenderer.invoke("record", id, name, data),
});
