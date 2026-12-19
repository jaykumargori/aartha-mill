import { registerHooks } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new DatabaseSync(":memory:");
db.exec(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
globalThis.testEnv = {
  SETUP_KEY: "sample",
  DB: {
    prepare(sql) {
      const statement = db.prepare(sql);
      return {
        bind(...params) {
          return {
            run: async () => ({
              meta: { changes: statement.run(...params).changes },
            }),
            raw: async () => {
              statement.setReturnArrays(true);
              return statement.all(...params);
            },
            all: async () => ({ results: statement.all(...params) }),
          };
        },
      };
    },
  },
};
registerHooks({
  resolve(name, context, next) {
    if (name === "cloudflare:workers")
      return {
        url: "data:text/javascript,export const env=globalThis.testEnv",
        shortCircuit: true,
      };
    return next(name, context);
  },
});
const worker = (await import("./dist/server/server.js")).default;
const home = await worker.fetch(
  new Request("https://sample.test/", { headers: { accept: "text/html" } }),
);
assert.equal(home.status, 200);
const html = await home.text();
assert(html.includes("Opening AARTHA"), "Cloud HTML entry did not render the application shell");
assert(html.includes("/assets/"), "Cloud HTML entry is missing its client bundle");
console.log("Cloud HTML entry includes the React client bundle");
let cookie = "";
async function send(action, x = {}, version, k) {
  const r = await worker.fetch(
    new Request("https://sample.test/api", {
      method: "POST",
      headers: {
        "X-Mill": "1",
        cookie,
        "Content-Type": "application/json",
        origin: "https://sample.test",
        "sec-fetch-site": "same-origin",
      },
      body: JSON.stringify({ action, x, version, k }),
    }),
  );
  cookie = r.headers.get("set-cookie")?.split(";")[0] || cookie;
  assert.equal(r.status, 200);
  const result = await r.json();
  assert(!result.error, result.error);
  return result;
}
assert((await send("read")).setup);
const owner = await send("setup", {
  key: "sample",
  login: "operator",
  password: "dummy-password",
});
assert.equal(owner.user.role, "Owner");
await send(
  "post",
  { mode: "Cloud", name: "Test", login: "sample", password: "dummy-password" },
  owner.version,
  "Clients",
);
assert.equal((await send("read")).Clients.length, 1);
console.log("Worker entry and Drizzle flow passed with SQLite D1 test double");
