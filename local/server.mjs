import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { handle } from "../src/service.js";
const db = new DatabaseSync(process.env.MILL_DB || "mill.sqlite");
db.exec(
  "CREATE TABLE IF NOT EXISTS state(id INTEGER PRIMARY KEY, body TEXT, version INTEGER)",
);
const store = {
  read: () => db.prepare("SELECT * FROM state WHERE id=1").get(),
  write: (body, v) => {
    if (
      !(
        v
          ? db
              .prepare(
                "UPDATE state SET body=?, version=version+1 WHERE version=?",
              )
              .run(body, v)
          : db.prepare("INSERT OR IGNORE INTO state VALUES(1,?,1)").run(body)
      ).changes
    )
      throw Error("Refresh and retry");
  },
};
if (process.env.MILL_DB === ":memory:" && process.env.PREVIEW_DATA)
  store.write(process.env.PREVIEW_DATA, 0);
const key = crypto.randomUUID();
if (!store.read()) console.log("Owner setup code", key);
const port = process.env.PORT || 4176;
createServer(async (req, res) => {
  try {
    if (req.headers.host !== "127.0.0.1:" + port) {
      res.writeHead(403);
      return res.end();
    }
    if (req.url === "/api") {
      const b = [];
      for await (const chunk of req) b.push(chunk);
      const r = await handle(
        new Request("http://127.0.0.1/api", {
          method: "POST",
          body: Buffer.concat(b),
          headers: req.headers,
        }),
        store,
        key,
      );
      res.writeHead(r.status, Object.fromEntries(r.headers));
      return res.end(await r.text());
    }
    if (req.url === "/api/backup") {
      const row = store.read();
      if (!row) { res.writeHead(404); return res.end(); }
      const body = JSON.parse(row.body), token = req.headers.cookie?.match(/(?:^|; )mill=([\w-]+)/)?.[1], session = body.sessions.find((item) => item.token === token), user = body.users.find((item) => item.id === session?.user), company = body.clients.find((item) => item.id === user?.client);
      if (!company) { res.writeHead(403); return res.end(); }
      res.writeHead(200, { "Content-Type": "application/json", "Content-Disposition": "attachment; filename=aartha-mill-company.json", "Cache-Control": "no-store" });
      return res.end(JSON.stringify({ schema: "aartha-mill-backup", format: 1, company }));
    }
    if (req.url === "/api/workspace-proof") {
      const row = store.read();
      if (!row) { res.writeHead(404); return res.end(); }
      const raw = db.prepare("SELECT body FROM state WHERE id=1").get()?.body;
      const state = JSON.parse(raw), token = req.headers.cookie?.match(/(?:^|; )mill=([\w-]+)/)?.[1], session = state.sessions.find((item) => item.token === token), user = state.users.find((item) => item.id === session?.user);
      if (!user || user.role !== "Admin") { res.writeHead(403); return res.end(); }
      const proof = { name: "mill.sqlite", hash: createHash("sha256").update(raw).digest("hex") };
      res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      return res.end(JSON.stringify(proof));
    }
    const js = req.url === "/app.js",
      css = req.url === "/app.css";
    res.setHeader(
      "Content-Type",
      js ? "text/javascript" : css ? "text/css" : "text/html; charset=utf-8",
    );
    res.end(
      js || css
        ? readFileSync(new URL("." + req.url, import.meta.url))
        : '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>AARTHA Mill</title><link rel="stylesheet" href="/app.css"><div id="root"></div><script src="/app.js"></script>',
    );
  } catch {
    res.writeHead(500);
    res.end();
  }
}).listen(port, "127.0.0.1", () => console.log("http://127.0.0.1:" + port));
