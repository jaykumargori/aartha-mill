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
const NOW = Date.parse("2026-12-19T07:00:00Z");
const sampleTime = (offsetMs = 0) =>
  new Date(NOW + 19800000 + offsetMs).toISOString();
const post = (k, x, days = 0) =>
  apply(
    d,
    k,
    x.action,
    x,
    crypto.randomUUID(),
    sampleTime(-days * 86400000).slice(0, 10),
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
const offset = (n) => sampleTime(-n * 36e5).slice(0, 16);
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
// Phase 2 sample records: business profile, GST masters, quotations, payroll, maintenance, payables.
post("Business", {
  gstin: "24ABCDE1234F1Z5",
  state: "Gujarat",
  address: "Plot 12, GIDC, Kutch",
  fssai: "10024031000001",
  invoicePrefix: "KD",
});
post("Masters", { id: customer, gstin: "24AAACS1234F1Z5", state: "Gujarat", creditDays: 15, creditLimit: 100000 });
post("Masters", { id: supplier, paymentDays: 15 });
post("Masters", { id: "7", gst: 5, hsn: "11010010", shelfLife: 30, reorder: 100 });
post("Masters", { id: "8", gst: 5, hsn: "23099010", shelfLife: 45, reorder: 50 });
post("Masters", { id: "0", reorder: 5000 });
post("Expenses", { type: "EMI", name: "Mill loan", category: "Other", amount: 92000, paidStatus: "Unpaid" }, 14);
post("Expenses", { type: "Fixed", name: "Rent", category: "Rent", amount: 60000, paidStatus: "Paid" }, 14);
post("Employees", { name: "Sample worker", job: "Miller", phone: "0000000000", amount: 24000 }, 14);
post("Employees", { name: "Former worker", job: "Helper", phone: "0000000001", amount: 18000 }, 40);
post("Employees", { id: d.Employees[0].id, action: "Record exit", exit: sampleTime(-30 * 86400000).slice(0, 10), exitReason: "Seasonal" });
post("Employees", { action: "Pay salary", employee: d.Employees[1].id, month: sampleTime().slice(0, 7), amount: 24000, note: "December salary" });
post("Purchase", { id: d.Purchase[0].id, action: "Pay supplier", payAmount: 100000, mode: "NEFT", ref: "NEFT-001" });
post("Dispatch", { sale: d.Sales[0].id, vehicle: d.Masters[0].id, driver: "Demo driver", phone: "0000000000", reference: "DEMO-CHALLAN", shipTo: "Sample destination" });
post("Quotations", { customer, lines: [{ item: "7", count: 20, rate: 42, discount: 0 }], validUntil: sampleTime(7 * 86400000).slice(0, 10), notes: "Delivery within 7 days" }, 2);
post("Quotations", { id: d.Quotations[0].id, action: "Convert to order", advance: 2000, mode: "UPI", ref: "ADV-001" }, 1);
post("Quotations", { customer, lines: [{ item: "7", count: 15, rate: 42, discount: 0 }], validUntil: sampleTime(10 * 86400000).slice(0, 10), notes: "Bulk enquiry" }, 0);
post("Maintenance", { asset: "GJ-01-DEMO", type: "Service", dueDate: sampleTime(3 * 86400000).slice(0, 10), cost: 3500, vendor: "Kutch Motors", note: "Routine service" }, 3);
post("Maintenance", { id: d.Maintenance[0].id, action: "Complete", cost: 3600, completed: sampleTime(-2 * 86400000).slice(0, 10), note: "Oil and filters" });
post("Maintenance", { asset: "Mill roller", type: "Inspection", dueDate: sampleTime(5 * 86400000).slice(0, 10), cost: 1200, vendor: "Mill Works", note: "Check belt tension" }, 1);
s.sessions = [];
process.env.PREVIEW_DATA = JSON.stringify(s);
await import("./local/server.mjs");
