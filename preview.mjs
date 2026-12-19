import { DatabaseSync } from "node:sqlite";
import { init, apply } from "./src/model.js";
import { handle } from "./src/service.js";
process.env.MILL_DB = ":memory:";
process.env.PORT = "4177";
let row;
const store = {
  read: () => row,
  write(body, version) { row = { body, version: version + 1 }; },
};
let cookie;
async function send(action, x, k) {
  const r = await handle(
    new Request("http://localhost/api", {
      method: "POST",
      headers: { "X-Mill": "1", cookie: cookie || "" },
      body: JSON.stringify({ action, x, k, version: row?.version }),
    }),
    store,
    "demo",
  );
  cookie = r.headers.get("set-cookie")?.split(";")[0] || cookie;
  if ((await r.json()).error) throw Error("Sample setup failed");
}
await send("setup", {
  key: "demo",
  login: "owner",
  password: "sample-owner-1",
});
await send(
  "post",
  {
    name: "KachchhDhara · Sample mill",
    city: "Sample town", phone: "Sample contact",
    mode: "Local",
    login: "mill",
    password: "sample-mill-1",
  },
  "Clients",
);
const s = JSON.parse(row.body),
  d = s.clients[0].data;
const post = (k, x, days = 0) =>
  apply(
    d,
    k,
    x.action,
    x,
    crypto.randomUUID(),
    new Date(Date.now() + 19800000 - days * 86400000)
      .toISOString()
      .slice(0, 10),
  );
post("Masters", { type: "Supplier", name: "Sample Grain Co", amount: 0 });
const supplier = d.Masters[0].id;
post("Masters", { type: "Customer", name: "Sample Mart", amount: 0 });
const customer = d.Masters[0].id;
for (let id of ["10", "11", "12", "13"])
  post("Masters", { id, qty: 2000, amount: 8 });
post("Masters", { type: "Vehicle", name: "GJ-01-DEMO", amount: 0 });
post(
  "Purchase",
  {
    supplier,
    item: "0",
    source: "Gujarat",
    rate: 22,
    tons: 10,
    commission: 5000,
    hamali: 1200,
    freight: 2800,
  },
  14,
);
post(
  "Purchase",
  { id: d.Purchase[0].id, action: "Receive", tons: 10, extra: 1000 },
  14,
);
post("Quality", { lot: d.Lots[0].id, result: "PASS", moisture: 11, foreignMatter: 0.2, damaged: 1, actor: "Lab", reviewer: "Quality" });
const offset = (n) =>
  new Date(Date.now() + 19800000 - n * 36e5).toISOString().slice(0, 16);
for (let i = 14; i > 0; i--) {
  post(
    "Mill",
    {
      name: "Wheat · " + (15 - i),
      start: offset(24 * i + 5),
      item: "0",
      kg: 500,
      workers: 2,
    },
    i,
  );
  post(
    "Mill",
    {
      action: "Complete",
      id: d.Mill[0].id,
      end: offset(24 * i),
      units: 40,
      diesel: 0,
      extra: 0,
      lines: [
        { product: "7", bag: "10", count: 80 },
        { product: "8", bag: "12", count: 3 },
      ],
    },
    i,
  );
  post(
    "Sales",
    {
      customer,
      item: "7",
      rate: 38,
      count: 22 + ((i * 17) % 51),
      paid: 1500,
      mode: "UPI",
      discount: 0,
    },
    i - 1,
  );
}
post("Expenses", { type: "EMI", name: "Mill loan", amount: 92000 }, 14);
post("Expenses", { type: "Fixed", name: "Rent", amount: 60000 }, 14);
post("Employees", { name: "Sample worker", amount: 24000 }, 14);
post("Dispatch", { sale: d.Sales[0].id, vehicle: d.Masters[0].id, driver: "Demo driver", phone: "0000000000", reference: "DEMO-CHALLAN", shipTo: "Sample destination" });
s.sessions = [];
process.env.PREVIEW_DATA = JSON.stringify(s);
await import("./local/server.mjs");
