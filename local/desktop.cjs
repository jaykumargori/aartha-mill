const { createServer } = require("node:http");
const { readFileSync } = require("node:fs");
const { DatabaseSync } = require("node:sqlite");
const { createHash } = require("node:crypto");
const { handle } = require("../src/service.js");

async function startMillServer(folder) {
  const db = new DatabaseSync(`${folder}/mill.sqlite`);
  db.exec("CREATE TABLE IF NOT EXISTS state(id INTEGER PRIMARY KEY, body TEXT, version INTEGER)");
  const store = {
    read: () => db.prepare("SELECT * FROM state WHERE id=1").get(),
    write: (body, version) => {
      const result = version ? db.prepare("UPDATE state SET body=?, version=version+1 WHERE id=1 AND version=?").run(body, version) : db.prepare("INSERT OR IGNORE INTO state VALUES(1,?,1)").run(body);
      if (!result.changes) throw Error("Refresh and retry");
    },
  };
  const setupKey = crypto.randomUUID();
  if (!store.read()) console.log("AARTHA Mill owner setup code", setupKey);
  let sessionCookie = "";
  const server = createServer(async (req, res) => {
    try {
      const port = server.address().port;
      if (req.headers.host !== `127.0.0.1:${port}`) { res.writeHead(403); return res.end(); }
      if (req.headers.cookie) sessionCookie = req.headers.cookie;
      if (req.url === "/api") {
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        const response = await handle(new Request("http://127.0.0.1/api", { method: "POST", body: Buffer.concat(chunks), headers: req.headers }), store, setupKey);
        const setCookie = response.headers.get("set-cookie");
        if (setCookie) sessionCookie = setCookie;
        res.writeHead(response.status, Object.fromEntries(response.headers));
        return res.end(await response.text());
      }
      if (req.url === "/api/backup") {
        const row = store.read();
        if (!row) { res.writeHead(404); return res.end(); }
        const state = JSON.parse(row.body), token = sessionCookie.match(/(?:^|; )mill=([\w-]+)/)?.[1], session = state.sessions.find((item) => item.token === token), user = state.users.find((item) => item.id === session?.user), company = state.clients.find((item) => item.id === user?.client);
        if (!company) { res.writeHead(403); return res.end(); }
        res.writeHead(200, { "Content-Type": "application/json", "Content-Disposition": "attachment; filename=aartha-mill-company.json", "Cache-Control": "no-store" });
        return res.end(JSON.stringify({ schema: "aartha-mill-backup", format: 1, company }));
      }
      if (req.url === "/api/workspace-proof") {
        const row = store.read();
        if (!row) { res.writeHead(404); return res.end(); }
        const state = JSON.parse(row.body), token = sessionCookie.match(/(?:^|; )mill=([\w-]+)/)?.[1], session = state.sessions.find((item) => item.token === token), user = state.users.find((item) => item.id === session?.user);
        if (!user || user.role !== "Admin") { res.writeHead(403); return res.end(); }
        res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
        return res.end(JSON.stringify({ name: "mill.sqlite", hash: createHash("sha256").update(row.body).digest("hex") }));
      }
      const js = req.url === "/app.js", css = req.url === "/app.css";
      res.setHeader("Content-Type", js ? "text/javascript" : css ? "text/css" : "text/html; charset=utf-8");
      res.end(js || css ? readFileSync(`${__dirname}/.${req.url}`) : '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>AARTHA Mill</title><link rel="stylesheet" href="/app.css"><div id="root"></div><script src="/app.js"></script>');
    } catch { res.writeHead(500); res.end(); }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { server, url: `http://127.0.0.1:${server.address().port}/`, close: () => new Promise((resolve) => server.close(resolve)) };
}
module.exports = { startMillServer };
