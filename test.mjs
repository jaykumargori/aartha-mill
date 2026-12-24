import { handle } from "./src/service.js";
import {
  position,
  price,
  removeLegacyBajra,
  periodRange,
  profitAndLoss,
  stockValue,
  vehicleReport,
  vehicleType,
} from "./src/model.js";
import assert from "node:assert/strict";
let row,
  cookie = "",
  d = {};
const store = {
  read: () => row,
  write(body, version) { row = { body, version: version + 1 }; },
};
async function call(action, k, x, fail = false) {
  const res = await handle(
    new Request("http://localhost/api", {
      method: "POST",
      headers: { cookie, "X-Mill": "1" },
      body: JSON.stringify({ action, k, x, version: d.version }),
    }),
    store,
    "setup",
  );
  cookie = res.headers.get("set-cookie")?.split(";")[0] || cookie;
  const result = await res.json();
  if (fail) {
    assert.ok(result.error);
    return result;
  }
  assert.equal(result.error, undefined);
  d = result;
}
const post = (k, x, f) => call("post", k, x, f),
  user = (login) => ({ login, password: "example-password" });
await call("setup", "", { key: "setup", ...user("owner") });
await post("Clients", { name: "Test", mode: "Local", ...user("mill") });
await call("login", "", user("mill"));
assert.equal(d.Masters.some((m) => m.name === "Bajra"), false);
await post("Users", { ...user("reader"), rights: { Stock: "Read" } });
await post("Masters", { type: "Supplier", name: "Supplier", amount: 0 });
const supplier = d.Masters[0].id;
await post("Masters", { type: "Customer", name: "Client", amount: 0 });
const customer = d.Masters[0].id;
await post("Masters", { id: "10", qty: 200, amount: 5 });
await post("Masters", { id: "12", qty: 10, amount: 10 });
await post("Purchase", {
  supplier,
  item: "0",
  rate: 20,
  tons: 1,
  commission: 200,
  freight: 500,
  hamali: 200,
});
const receipt = {
  action: "Receive",
  id: d.Purchase[0].id,
  tons: 1,
  extra: 100,
};
await post("Purchase", receipt);
await post("Purchase", receipt, true);
assert.equal(d.Stock.find((s) => s.id === "0").cost, 21);
await post("Mill", { item: "0", name: "Held", workers: 1, kg: 10, start: "2026-12-16T16:00" }, true);
await post("Quality", { lot: d.Lots[0].id, result: "PASS", moisture: 11, foreignMatter: 0.2, damaged: 1, actor: "Lab", reviewer: "Quality" });
assert.equal(d.Lots[0].status, "Released");
await post("Mill", {
  item: "0",
  name: "Run",
  workers: 2,
  kg: 1000,
  start: "2026-12-16T16:00",
});
const end = {
  action: "Complete",
  id: d.Mill[0].id,
  end: "2026-12-18T16:00",
  units: 100,
  diesel: 200,
  extra: 50,
  lines: [
    { product: "7", bag: "10", count: 160 },
    { product: "8", bag: "12", count: 5 },
  ],
};
await post(
  "Mill",
  { ...end, lines: [{ product: "7", bag: "10", count: 201 }] },
  true,
);
await post("Mill", end);
assert.equal(d.Mill[0].total, 30580);
assert.equal(d.Mill[0].waste, 50);
assert.equal(d.Stock.find((s) => s.id === "10").qty, 40);
await post("Sales", {
  customer,
  item: "7",
  rate: 50,
  count: 10,
  paid: 500,
  discount: 100,
  mode: "Cash",
});
await post("Sales", {
  action: "Collect",
  id: d.Sales[0].id,
  paid: 1900,
  mode: "UPI",
});
assert.equal(d.Sales[0].paid, 2400);
await call("login", "", user("reader"));
assert.ok(d.Stock && !d.Employees && !d.Mill);
await post("Mill", {}, true);
assert.equal(price(80, 20), 100);
const date = "2026-12-18";
assert.equal(
  position(
    {
      Employees: [{ date, amount: 150000 }],
      Vehicles: [],
      Expenses: [],
      Sales: [{ date, total: 100000 }],
    },
    date,
  ).target,
  3846.16,
);
console.log("Mill workflow passed");
await call("login", "", user("owner"));
const record = JSON.stringify({
  id: crypto.randomUUID(),
  name: "Local",
  city: "Rajkot",
  phone: "Sample",
  created: date,
  mode: "Local",
  users: 3,
});
await post("Clients", { action: "Register offline mill", record });
await post("Clients", { action: "Register offline mill", record });
assert.equal(d.Clients.length, 2);
assert.equal(d.Clients[1].users, 3);
assert(!d.Clients[0].data);
await post("Clients", { name: "Other", mode: "Cloud", ...user("other") });
await call("login", "", user("other"));
assert.equal(d.Stock.length, 0);
assert.equal(d.Sales.length, 0);
console.log("Directory update and company separation passed");
await call('login','',user('mill'));
await post('Purchase',{supplier,item:'0',rate:20,tons:1,commission:200,freight:500,hamali:200});
const partialId=d.Purchase[0].id;
await post('Purchase',{action:'Receive',id:partialId,tons:0.4,extra:40});
assert.equal(d.Purchase[0].kg,400);
assert.equal(d.Purchase[0].received,null);
await post('Purchase',{action:'Receive',id:partialId,tons:0.7,extra:0},true);
await post('Purchase',{action:'Receive',id:partialId,tons:0.6,extra:60});
assert.equal(d.Purchase[0].kg,1000);
assert.equal(d.Purchase[0].receipts.length,2);
assert.equal(d.Purchase[0].total,21000);
assert.equal(d.Purchase[0].actual,21);
console.log('Partial purchase receipts and landed cost passed');
await post('Quality',{lot:d.Lots.find(lot=>lot.remaining===400).id,result:'DEVIATION',moisture:12.5,foreignMatter:0.2,damaged:1,actor:'Lab',reviewer:'Quality',reviewResult:'RELEASE',remarks:'Independent reviewer accepted the deviation'});
assert.equal(d.Lots[0].status,'Released');
await post('Masters',{type:'Vehicle',name:'Demo truck',amount:0});
const vehicle=d.Masters.find(m=>m.type==='Vehicle').id;
await post('Masters',{type:'Raw',name:'Maize'});
const maize=d.Masters.find(m=>m.name==='Maize').id;
assert.equal(d.Masters.find(m=>m.id===maize).amount,0);
await post('Masters',{id:'10',qty:200,amount:5});
await post('Purchase',{supplier,item:maize,rate:18,tons:1,commission:0,freight:0,hamali:0});
await post('Purchase',{action:'Receive',id:d.Purchase[0].id,tons:1,extra:0});
await post('Quality',{lot:d.Lots.find(lot=>lot.item===maize).id,result:'PASS',moisture:11,foreignMatter:0.2,damaged:1,actor:'Lab',reviewer:'Quality'});
await post('Mill',{item:maize,lot:d.Lots.find(lot=>lot.item===maize).id,name:'Multi-product run',workers:1,kg:1000,start:'2026-12-18T08:00'});
await post('Mill',{action:'Complete',id:d.Mill[0].id,end:'2026-12-18T12:00',units:0,diesel:0,extra:0,lines:[{product:'7',bag:'10',count:160},{product:'8',bag:'12',count:5}]});
assert.equal(d.Mill[0].raw,18000);
assert.equal(d.Mill[0].inputs[0].cost,18);
const beforeSale=d.Stock.find(s=>s.id==='7').qty;
const feedBeforeSale=d.Stock.find(s=>s.id==='8').qty;
await post('Sales',{customer,lines:[{item:'7',count:2,rate:50,discount:10},{item:'8',count:1,rate:25,discount:0}],paid:100,mode:'Cash',discount:0});
assert.equal(d.Sales[0].lines.length,2);
assert.equal(d.Sales[0].total,1240);
assert.equal(d.Sales[0].kg,40);
assert.equal(d.Stock.find(s=>s.id==='7').qty,beforeSale-10);
assert.equal(d.Stock.find(s=>s.id==='8').qty,feedBeforeSale-30);
await post('Dispatch',{sale:d.Sales[0].id,vehicle,driver:'Driver',phone:'9999999999',reference:'DEMO-001',shipTo:'Customer warehouse'});
await post('Dispatch',{sale:d.Sales[0].id,vehicle,driver:'Duplicate',phone:'9999999999',shipTo:'Duplicate'},true);
await post('Dispatch',{action:'Deliver',id:d.Dispatch[0].id});
await post('Dispatch',{action:'Deliver',id:d.Dispatch[0].id},true);
assert.equal(d.Dispatch[0].status,'Delivered');
console.log('Multi-product invoice and one-time dispatch passed');
await call('login','',user('mill'));
await post('Users',{...user('dispatcher'),rights:{Dispatch:'Write'}});
await call('login','',user('dispatcher'));
assert.ok(d.Dispatch&&d.Sales&&!d.Mill&&!d.Employees);
await post('Mill',{},true);
console.log('Dispatch permissions and company data isolation passed');
await call('login','',user('mill'));
await post('Purchase',{supplier,item:maize,rate:18,tons:1,commission:0,freight:0,hamali:0});
await post('Purchase',{action:'Receive',id:d.Purchase[0].id,tons:1,extra:0});
const failedLot=d.Lots.find(lot=>lot.remaining===1000&&lot.item===maize).id;
await post('Quality',{lot:failedLot,result:'FAIL',moisture:18,foreignMatter:1,damaged:4,actor:'Lab',reviewer:'Quality',remarks:'Failed acceptance test'});
await post('Mill',{item:maize,lot:failedLot,name:'Rejected lot cannot run',workers:1,kg:10,start:'2026-12-18T08:00'},true);
assert.equal(d.Lots.find(lot=>lot.id===failedLot).status,'Failed');
console.log('Quality release, independent deviation review and failed-lot hold passed');
await post('Users',{...user('lab'),rights:{Quality:'Write'}});
await call('login','',user('lab'));
assert.ok(d.Quality&&d.Lots&&d.Masters&&!d.Sales&&!d.Employees&&!d.Mill);
await post('Mill',{},true);
await post('Quality',{lot:d.Lots.find(lot=>lot.status==='Failed').id,result:'DEVIATION',moisture:14,foreignMatter:1,damaged:3,actor:'Lab',reviewer:'Lab',remarks:'Self review must not be allowed'},true);
console.log('Quality permissions and independent review enforcement passed');
await call('login','',user('mill'));
await post('Quality',{lot:failedLot,result:'PASS',moisture:10,foreignMatter:0.1,damaged:0,actor:'Lab',reviewer:'Quality'},true);
await post('Purchase',{supplier,item:'0',rate:20,tons:1,commission:0,freight:0,hamali:0});
await post('Purchase',{action:'Receive',id:d.Purchase[0].id,tons:1,extra:0});
await post('Quality',{lot:d.Lots[0].id,result:'DEVIATION',moisture:12.5,foreignMatter:0.1,damaged:1,actor:'Lab',reviewer:'Quality',remarks:'Decision required'},true);
await post('Quality',{lot:d.Lots[0].id,result:'PASS',moisture:13,foreignMatter:0.1,damaged:1,actor:'Lab',reviewer:'Quality'},true);
console.log('Failed-lot history and deviation decision safeguards passed');
await call('login','',user('mill'));
const backupResponse=await handle(new Request('http://localhost/api',{method:'POST',headers:{cookie,'X-Mill':'1'},body:JSON.stringify({action:'backup',version:d.version})}),store,'setup');
const backup=await backupResponse.json();
assert.equal(backup.schema,'aartha-mill-backup');
assert.equal(backup.company.name,'Test');
assert.equal(backup.company.data.Dispatch.length,1);
const originalMasterCount=d.Masters.length;
await post('Masters',{type:'Customer',name:'Before restore',amount:0});
await call('restore','',backup);
await call('read');
assert.equal(d.Masters.length,originalMasterCount);
assert.equal(d.Dispatch.length,1);
console.log('Company backup and restore passed');

// Per-lot landed costing, lot selection, completion timing and legacy Bajra cleanup.
const legacy = { Masters: [{ id: "0", type: "Raw", name: "Wheat", amount: 0 }, { id: "1", type: "Raw", name: "Bajra", amount: 0 }], Stock: [], Purchase: [], Lots: [], Mill: [] };
assert.equal(removeLegacyBajra(legacy), true);
assert.equal(legacy.Masters.some((m) => m.name === "Bajra"), false);
const usedLegacy = { Masters: [{ id: "0", type: "Raw", name: "Wheat", amount: 0 }, { id: "1", type: "Raw", name: "Bajra", amount: 0 }], Stock: [], Purchase: [], Lots: [{ item: "1" }], Mill: [] };
assert.equal(removeLegacyBajra(usedLegacy), false);
row = undefined; cookie = ""; d = {};
await call("setup", "", { key: "setup", ...user("owner") });
await post("Clients", { name: "Lot Mill", mode: "Local", ...user("mill-admin") });
await call("login", "", user("mill-admin"));
await post("Masters", { type: "Supplier", name: "Lot Supplier", amount: 0 });
const lotSupplier = d.Masters.find((m) => m.type === "Supplier").id;
await post("Purchase", { supplier: lotSupplier, item: "0", rate: 20, tons: 1, commission: 100, freight: 0, hamali: 0 });
await post("Purchase", { action: "Receive", id: d.Purchase[0].id, tons: 1, extra: 0 });
const firstLot = d.Lots.find((lot) => lot.remaining === 1000).id;
await post("Quality", { lot: firstLot, result: "PASS", moisture: 11, foreignMatter: 0.2, damaged: 1, actor: "Lab", reviewer: "QA" });
await post("Purchase", { supplier: lotSupplier, item: "0", rate: 30, tons: 1, commission: 100, freight: 0, hamali: 0 });
await post("Purchase", { action: "Receive", id: d.Purchase[0].id, tons: 1, extra: 0 });
const secondLot = d.Lots.find((lot) => lot.item === "0" && lot.id !== firstLot).id;
await post("Quality", { lot: secondLot, result: "PASS", moisture: 11, foreignMatter: 0.2, damaged: 1, actor: "Lab", reviewer: "QA" });
assert.equal(d.Lots.find((lot) => lot.id === firstLot).cost, 20.1);
assert.equal(d.Lots.find((lot) => lot.id === secondLot).cost, 30.1);
await post("Mill", { item: "0", lot: firstLot, name: "Selected first lot", workers: 1, kg: 500, start: "2026-12-18T08:00" });
assert.equal(d.Mill[0].raw, 10050);
assert.equal(d.Mill[0].inputs.length, 1);
await post("Mill", { item: "0", lot: "auto", name: "Auto two lots", workers: 1, kg: 700, start: "2026-12-18T08:00" });
assert.equal(d.Mill[0].raw, roundTo(500 * 20.1 + 200 * 30.1));
assert.equal(d.Mill[0].inputs.length, 2);
await post("Mill", { item: "0", lot: secondLot, name: "Selected second lot", workers: 1, kg: 100, start: "2026-12-18T08:00" });
assert.equal(d.Mill[0].raw, 3010);
await post("Masters", { id: "12", qty: 100, amount: 5 });
const run = await post("Mill", { item: "0", lot: "auto", name: "Timed batch", workers: 1, kg: 300, start: "2026-12-18T08:00" });
const sameTime = await post("Mill", { action: "Complete", id: d.Mill[0].id, end: "2026-12-18T08:00", units: 0, diesel: 0, extra: 0, lines: [{ product: "5", bag: "12", count: 1 }] }, true);
assert.match(sameTime.error, /Finished must be later than Started/);
const badIdle = await post("Mill", { action: "Complete", id: d.Mill[0].id, end: "2026-12-18T10:00", pause: 2, units: 0, diesel: 0, extra: 0, lines: [{ product: "5", bag: "12", count: 1 }] }, true);
assert.match(badIdle.error, /Finished must be later than Started/);
await post("Mill", { action: "Complete", id: d.Mill[0].id, end: "2026-12-18T12:00", pause: 0, units: 0, diesel: 0, extra: 0, lines: [{ product: "5", bag: "12", count: 1 }] });
assert.equal(d.Mill[0].hours, 4);
assert.equal(d.Mill[0].kgOut, 30);
console.log('Per-lot costing, completion timing and Bajra cleanup passed');

// Master creation/deletion permissions and clear validation messages.
row = undefined; cookie = ""; d = {};
await call("setup", "", { key: "setup", ...user("owner") });
await post("Clients", { name: "Master Mill", mode: "Local", ...user("master-admin") });
await call("login", "", user("master-admin"));
await post("Masters", { type: "Supplier", name: "Master Supplier", amount: 0 });
const masterSupplier = d.Masters.find((m) => m.name === "Master Supplier").id;
await post("Masters", { type: "Customer", name: "Master Customer", amount: 0 });
const masterCustomer = d.Masters.find((m) => m.name === "Master Customer").id;
await post("Users", { ...user("master-writer"), rights: { Masters: "Write" } });
await post("Users", { ...user("master-reader"), rights: { Masters: "Read" } });
await call("login", "", user("master-writer"));
await post("Masters", { type: "Customer", name: "Staff Created", amount: 0 });
const staffCreated = d.Masters.find((m) => m.name === "Staff Created");
assert.ok(staffCreated);
await post("Masters", { action: "Delete master", id: staffCreated.id });
assert.equal(d.Masters.some((m) => m.name === "Staff Created"), false);
const duplicateMaster = await post("Masters", { type: "Customer", name: "Master Customer", amount: 0 }, true);
assert.match(duplicateMaster.error, /already exists/i);
const badPackWeight = await post("Masters", { type: "Product", name: "Loose Atta", amount: 10 }, true);
assert.match(badPackWeight.error, /pack weight/i);
await call("login", "", user("master-reader"));
const deniedMaster = await post("Masters", { type: "Customer", name: "No Access", amount: 0 }, true);
assert.match(deniedMaster.error, /Access denied/);
await call("login", "", user("master-admin"));
const rateDelete = await post("Masters", { action: "Delete master", id: "2" }, true);
assert.match(rateDelete.error, /built-in production rate/i);
await post("Purchase", { supplier: masterSupplier, item: "0", rate: 20, tons: 1, commission: 0, freight: 0, hamali: 0 });
const openSupplierDelete = await post("Masters", { action: "Delete master", id: masterSupplier }, true);
assert.match(openSupplierDelete.error, /open purchase order/i);
const openRawDelete = await post("Masters", { action: "Delete master", id: "0" }, true);
assert.match(openRawDelete.error, /open purchase order/i);
const missingSupplier = await post("Purchase", { supplier: "", item: "0", rate: 20, tons: 1, commission: 0, freight: 0, hamali: 0 }, true);
assert.match(missingSupplier.error, /Select a supplier from the list/);
const missingRaw = await post("Purchase", { supplier: masterSupplier, item: "", rate: 20, tons: 1, commission: 0, freight: 0, hamali: 0 }, true);
assert.match(missingRaw.error, /Select a raw material from the list/);
const noStock = await post("Sales", { customer: masterCustomer, item: "6", rate: 50, count: 1, paid: 0, discount: 0 }, true);
assert.match(noStock.error, /Not enough stock of KachchhDhara Atta 26KG: 0 available, but 26 needed/);
await post("Masters", { id: "10", qty: 5, amount: 5 });
const inUseBagDelete = await post("Masters", { action: "Delete master", id: "10" }, true);
assert.match(inUseBagDelete.error, /empty bags in stock/i);
await post("Masters", { type: "Vehicle", name: "Unused Truck", amount: 0 });
const unusedTruck = d.Masters.find((m) => m.name === "Unused Truck");
await post("Masters", { action: "Delete master", id: unusedTruck.id });
assert.equal(d.Masters.some((m) => m.id === unusedTruck.id), false);
console.log("Master permissions, deletion and clear errors passed");
function roundTo(value) { return Math.round((value + Number.EPSILON) * 100) / 100; }

// Phase 1 reporting: period filters, profit and loss, stock split, fleet report.
row = undefined; cookie = ""; d = {};
await call("setup", "", { key: "setup", ...user("owner") });
await post("Clients", { name: "Reports Mill", mode: "Local", ...user("report-owner") });
await call("login", "", user("report-owner"));

const monthRange = periodRange("month", "2026-12-18", "2026-12-05");
assert.deepEqual([monthRange.preset, monthRange.from, monthRange.to], ["month", "2026-12-01", "2026-12-18"]);
assert.deepEqual(
  [periodRange("3m", "2026-12-18").from, periodRange("3m", "2026-12-18").to],
  ["2026-10-01", "2026-12-18"],
);
assert.deepEqual(
  [periodRange("6m", "2026-12-18").from, periodRange("6m", "2026-12-18").to],
  ["2026-07-01", "2026-12-18"],
);
const customRange = periodRange("range", "2026-12-18", "2026-11-10");
assert.deepEqual([customRange.from, customRange.to], ["2026-11-10", "2026-12-18"]);
assert.equal(periodRange("range", "2026-12-18", "2027-01-01").from, "2026-12-01");
assert.equal(periodRange("bogus", "2026-12-18").preset, "month");
assert.equal(vehicleType("Repairs"), "Maintenance");
assert.equal(vehicleType("Diesel"), "Diesel");
assert.equal(vehicleType("Unknown category"), "Other");

const books = {
  Sales: [
    { date: "2026-12-05", total: 10000, cost: 6000, paid: 7000, customer: "Alpha" },
    { date: "2026-12-12", total: 5000, cost: 3000, paid: 5000, customer: "Beta" },
    { date: "2026-11-20", total: 8000, cost: 4000, paid: 8000, customer: "Alpha" },
    { date: "2026-10-02", total: 2000, cost: 1000, paid: 0, customer: "Gamma" },
    { date: "2027-01-04", total: 99000, cost: 9000, paid: 0, customer: "Future" },
  ],
  Employees: [
    { date: "2026-10-01", amount: 2000 },
    { date: "2026-11-01", amount: 2000 },
    { date: "2026-12-01", amount: 2000 },
  ],
  Expenses: [
    { date: "2026-09-01", type: "Fixed", name: "Rent", amount: 1500, until: "2026-12" },
    { date: "2026-12-10", type: "Extra", name: "Repair", amount: 400 },
    { date: "2026-11-10", type: "Extra", name: "Repair", amount: 300 },
  ],
  Vehicles: [
    { date: "2026-12-08", type: "Diesel", name: "Truck", amount: 1200, litres: 10, distance: 80 },
    { date: "2026-12-09", type: "Repairs", name: "Truck", amount: 500 },
    { date: "2026-11-05", type: "Diesel", name: "Truck", amount: 3000, litres: 20, distance: 140 },
  ],
};
const december = profitAndLoss(books, monthRange);
assert.equal(december.range.from, "2026-12-01");
assert.equal(december.sales.length, 2);
assert.equal(december.revenue, 15000);
assert.equal(december.cogs, 9000);
assert.equal(december.grossProfit, 6000);
assert.equal(december.grossMargin, 40);
assert.equal(december.salaries, 6000);
assert.equal(december.recurring, 1500);
assert.equal(december.extra, 400);
assert.equal(december.expenses, 1900);
assert.equal(december.vehicles, 1700);
assert.equal(december.budget, 9600);
assert.equal(december.netProfit, -3600);
assert.equal(december.netMargin, -24);
assert.equal(december.outstanding, 5000);
assert.equal(december.months.length, 1);
assert.equal(december.topParties[0].name, "Alpha");
assert.equal(december.topParties[0].grossProfit, 4000);
assert.equal(december.topParties[1].name, "Beta");
assert.equal(december.topExpenses[0].label, "Salaries");
assert.ok(december.topExpenses.some((item) => item.label === "Maintenance / repairs"));
assert.ok(december.topExpenses.every((item) => item.share >= 0 && item.share <= 100));

const quarter = profitAndLoss(books, periodRange("3m", "2026-12-18"));
assert.deepEqual(quarter.months.map((month) => month.key), ["2026-10", "2026-11", "2026-12"]);
assert.equal(quarter.revenue, 25000);
assert.equal(quarter.cogs, 14000);
assert.equal(quarter.salaries, 12000);
assert.equal(quarter.recurring, 4500);
assert.equal(quarter.extra, 700);
assert.equal(quarter.vehicles, 4700);
assert.equal(quarter.netProfit, -10900);
assert.equal(quarter.months[0].netProfit, -2500);
assert.equal(quarter.months[1].netProfit, -4800);
assert.equal(quarter.months[2].netProfit, -3600);
assert.equal(quarter.months[0].from, "2026-10-01");
assert.equal(quarter.months[2].to, "2026-12-18");

const stock = stockValue({
  Masters: [
    { id: "1", type: "Product" },
    { id: "2", type: "Raw" },
    { id: "3", type: "Bag" },
    { id: "4", type: "Vehicle" },
  ],
  Stock: [
    { id: "1", name: "Atta 26KG", qty: 10, cost: 30 },
    { id: "2", name: "Wheat", qty: 100, cost: 20 },
    { id: "3", name: "Bag 26KG", qty: 50, cost: 2 },
    { id: "4", name: "Truck", qty: 2, cost: 100 },
    { id: "1", name: "Empty pack", qty: 0, cost: 99 },
    { id: "5", name: "Inline type", qty: 3, cost: 10, type: "Product" },
  ],
});
assert.equal(stock.finished, 330);
assert.equal(stock.raw, 2000);
assert.equal(stock.packing, 100);
assert.equal(stock.other, 200);
assert.equal(stock.total, 2630);
assert.equal(stock.items.length, 5);
assert.equal(stock.items[0].name, "Wheat");
assert.equal(stock.items[0].category, "Raw material");

const fleet = vehicleReport(books.Vehicles, monthRange);
assert.equal(fleet.entries.length, 2);
assert.equal(fleet.total, 1700);
assert.deepEqual(fleet.categories.map((row) => row.type), ["Diesel", "Maintenance"]);
assert.equal(fleet.categories[0].share, 70.59);
assert.equal(fleet.categories[1].amount, 500);
assert.equal(fleet.vehicles.length, 1);
assert.equal(fleet.vehicles[0].name, "Truck");
assert.equal(fleet.vehicles[0].amount, 1700);
assert.equal(fleet.vehicles[0].kmpl, 8);
assert.equal(fleet.litres, 10);
assert.equal(fleet.distance, 80);
assert.equal(fleet.kmpl, 8);
const allFleet = vehicleReport(books.Vehicles);
assert.equal(allFleet.total, 4700);
assert.equal(allFleet.categories.find((row) => row.type === "Maintenance").amount, 500);

assert.ok(Array.isArray(d.summary.Sales));
assert.ok(Array.isArray(d.summary.Stock));
await post("Users", { ...user("reports-reader"), rights: { Reports: "Read" } });
await post("Users", { ...user("stock-reader"), rights: { Stock: "Read" } });
await call("login", "", user("reports-reader"));
assert.ok(d.summary && Array.isArray(d.summary.Expenses));
assert.equal(d.Stock, undefined);
await call("login", "", user("stock-reader"));
assert.ok(Array.isArray(d.Stock));
assert.equal(d.summary, undefined);
console.log("Period filters, P&L, stock split and fleet report passed");

// Phase 2 operational controls.
import { init, apply as applyDirect, lowStock, employeeActiveInMonth } from "./src/model.js";
row = undefined; cookie = ""; d = {};
await call("setup", "", { key: "setup", ...user("owner") });
await post("Clients", { name: "Phase Two Mill", mode: "Local", ...user("phase2-owner") });
await call("login", "", user("phase2-owner"));
await post("Business", {
  gstin: "24abcde1234f1z5",
  state: "Gujarat",
  address: "Plot 12, GIDC",
  fssai: "10024031000001",
  invoicePrefix: "kd",
});
await post("Masters", { type: "Supplier", name: "GST Supplier", amount: 0, paymentDays: 15, gstin: "24aaacs1234f1z5", state: "Gujarat" });
const p2Supplier = d.Masters.find((m) => m.name === "GST Supplier").id;
await post("Masters", { type: "Customer", name: "GST Client", amount: 0, gstin: "24aaacs1234f1z5", state: "Gujarat", creditDays: 15, creditLimit: 10000 });
const p2Customer = d.Masters.find((m) => m.name === "GST Client").id;
await post("Masters", { id: "7", gst: 5, hsn: "11010010", shelfLife: 30, reorder: 20 });
await post("Masters", { id: "8", gst: 5, hsn: "23099010", shelfLife: 45, reorder: 50 });
await post("Masters", { id: "10", qty: 1000, amount: 2 });
await post("Purchase", { supplier: p2Supplier, item: "0", rate: 20, tons: 2, commission: 100, freight: 0, hamali: 0 });
const p2Purchase = d.Purchase[0];
await post("Purchase", { action: "Receive", id: p2Purchase.id, tons: 1, deductKg: 100, extra: 50 });
const p2Receipt = d.Purchase[0];
const p2Lot = d.Lots.find((lot) => lot.id === p2Receipt.receipts.at(-1).lotId);
assert.equal(p2Lot.kg, 900);
assert.equal(p2Lot.grossKg, 1000);
assert.equal(p2Lot.deductionKg, 100);
assert.equal(p2Receipt.kg, 900);
assert.equal(p2Receipt.received, null);
assert.equal(d.Stock.find((s) => s.id === "0").qty, 900);
const p2PoTotal = p2Receipt.total;
await post("Purchase", { action: "Pay supplier", id: p2Purchase.id, payAmount: 500, mode: "NEFT", ref: "NEFT-1" });
assert.equal(d.Purchase[0].paid, 500);
await post("Purchase", { action: "Pay supplier", id: p2Purchase.id, payAmount: p2PoTotal, mode: "NEFT" }, true);
await post("Purchase", { action: "Reject receipt", id: p2Purchase.id, receiptId: p2Lot.id, reason: "Moisture above tolerance" });
assert.equal(d.Lots.find((lot) => lot.id === p2Lot.id).status, "Rejected");
assert.equal(d.Lots.find((lot) => lot.id === p2Lot.id).remaining, 0);
assert.equal(d.Purchase[0].kg, 0);
assert.equal(d.Purchase[0].received, null);
assert.equal(d.Stock.find((s) => s.id === "0").qty, 0);
await post("Purchase", { action: "Reject receipt", id: p2Purchase.id, receiptId: p2Lot.id, reason: "Again" }, true);
// Receive the replacement cleanly and release it.
await post("Purchase", { action: "Receive", id: p2Purchase.id, tons: 2, extra: 0 });
const p2Lot2 = d.Lots.find((lot) => lot.item === "0" && lot.remaining === 2000);
await post("Quality", { lot: p2Lot2.id, result: "PASS", moisture: 11, foreignMatter: 0.2, damaged: 1, actor: "Lab", reviewer: "QA" });
assert.equal(p2Lot2.kg, 2000);

// Finished lots, expiry/FEFO, tax invoice, credit limit and stock ledger.
await post("Mill", { item: "0", lot: p2Lot2.id, name: "Phase 2 run A", workers: 1, kg: 500, start: "2026-12-18T08:00" });
await post("Mill", { action: "Complete", id: d.Mill[0].id, end: "2026-12-18T10:00", units: 0, diesel: 0, extra: 0, lines: [{ product: "7", bag: "10", count: 100 }] });
const fgA = d.FinishedLots.find((lot) => lot.batchName === "Phase 2 run A");
assert.equal(fgA.kg, 500);
assert.equal(fgA.productName, "KachchhDhara Atta 05KG");
assert.ok(fgA.expiry);
assert.ok(d.StockLedger.some((entry) => entry.type === "Production output" && entry.ref === "Phase 2 run A"));
const fgBefore = sumQty(d.FinishedLots);
await post("Sales", {
  customer: p2Customer,
  item: "7",
  rate: 50,
  count: 10,
  discount: 100,
  paid: 0,
  due: "2099-01-01",
});
const taxSale = d.Sales[0];
assert.equal(taxSale.taxable, 2400);
assert.equal(taxSale.cgst, 60);
assert.equal(taxSale.sgst, 60);
assert.equal(taxSale.igst, 0);
assert.equal(taxSale.tax, 120);
assert.equal(taxSale.total, 2520);
assert.equal(taxSale.taxType, "CGST/SGST");
assert.equal(taxSale.invoiceNo, "KD-0001");
assert.equal(taxSale.lines[0].lots.length, 1);
assert.equal(taxSale.lines[0].lots[0].name, fgA.name);
assert.equal(sumQty(d.FinishedLots), fgBefore - 50);
assert.equal(d.StockLedger.filter((entry) => entry.type === "Sale" && entry.ref === "Invoice #1").length, 1);
assert.equal(d.StockLedger.find((entry) => entry.type === "Sale").qty, -50);
const creditFail = await post("Sales", {
  customer: p2Customer,
  item: "7",
  rate: 50,
  count: 40,
  discount: 0,
  paid: 0,
  due: "2099-01-01",
}, true);
assert.match(creditFail.error, /credit limit/i);
await post("Masters", { type: "Customer", name: "Overdue Client", amount: 0 });
const overdueCustomer = d.Masters.find((m) => m.name === "Overdue Client").id;
await post("Sales", { customer: overdueCustomer, item: "7", rate: 50, count: 4, discount: 0, paid: 0, due: "2020-01-01" });
const overdueFail = await post("Sales", { customer: overdueCustomer, item: "7", rate: 50, count: 4, discount: 0, paid: 0, due: "2099-01-01" }, true);
assert.match(overdueFail.error, /overdue/i);
// Direct FEFO: earlier expiry is consumed first regardless of insertion order.
const fefo = init();
fefo.Masters.find((m) => m.id === "7").gst = 0;
fefo.Masters.find((m) => m.id === "7").shelfLife = 10;
fefo.Masters.find((m) => m.id === "10").amount = 2;
fefo.Masters.push({ id: "c1", type: "Customer", name: "FEFO Client", amount: 0 });
fefo.Stock.push({ id: "10", name: "05KG", qty: 10, cost: 2, base: 2 });
fefo.FinishedLots.push(
  { id: "later", name: "FG-LATER", product: "7", productName: "KachchhDhara Atta 05KG", batchName: "B", date: "2026-12-19", kg: 100, remaining: 100, cost: 10, expiry: "2027-02-01" },
  { id: "earlier", name: "FG-EARLIER", product: "7", productName: "KachchhDhara Atta 05KG", batchName: "B", date: "2026-12-18", kg: 100, remaining: 100, cost: 10, expiry: "2027-01-01" },
);
fefo.Stock.push({ id: "7", name: "KachchhDhara Atta 05KG", qty: 200, cost: 10, base: 10 });
applyDirect(fefo, "Sales", undefined, { customer: "c1", item: "7", rate: 20, count: 4, discount: 0, paid: 80, mode: "Cash" }, "fefo-sale", "2026-12-20");
const fefoLots = fefo.Sales[0].lines[0].lots;
assert.equal(fefoLots.length, 1);
assert.equal(fefoLots[0].name, "FG-EARLIER");
assert.equal(fefo.FinishedLots.find((lot) => lot.id === "earlier").remaining, 80);
assert.equal(fefo.FinishedLots.find((lot) => lot.id === "later").remaining, 100);

// Quotations to order, advances, invoice and cancellation.
await post("Quotations", { customer: p2Customer, lines: [{ item: "7", count: 20, rate: 50, discount: 0 }], validUntil: "2027-01-15", notes: "Test quote" });
let quote = d.Quotations[0];
assert.equal(quote.stage, "Quotation");
assert.equal(quote.taxable, 5000);
assert.equal(quote.tax, 250);
assert.equal(quote.total, 5250);
await post("Quotations", { action: "Convert to order", id: quote.id, advance: 1000, mode: "UPI", ref: "ADV-1" });
quote = d.Quotations.find((item) => item.id === quote.id);
assert.equal(quote.stage, "Order");
assert.equal(quote.advance, 1000);
await post("Quotations", { action: "Record advance", id: quote.id, advance: 500, mode: "Cash" });
quote = d.Quotations.find((item) => item.id === quote.id);
assert.equal(quote.advance, 1500);
await post("Quotations", { action: "Create invoice", id: quote.id, due: "2099-02-01" });
quote = d.Quotations.find((item) => item.id === quote.id);
assert.equal(quote.stage, "Invoiced");
const orderSale = d.Sales.find((sale) => sale.quotation === quote.number);
assert.ok(orderSale);
assert.equal(orderSale.paid, 1500);
assert.equal(orderSale.total, 5250);
assert.equal(orderSale.sourceDocument, `Quotation #${quote.number}`);
await post("Quotations", { action: "Cancel document", id: orderSale.quotation === quote.number ? orderSale.id : "", reason: "x" }, true).catch(() => {});
await post("Quotations", { customer: p2Customer, lines: [{ item: "7", count: 2, rate: 50, discount: 0 }] });
const secondQuote = d.Quotations[0];
await post("Quotations", { action: "Cancel document", id: secondQuote.id, reason: "Customer declined" });
assert.equal(d.Quotations[0].stage, "Cancelled");
await post("Quotations", { action: "Convert to order", id: secondQuote.id, advance: 0 }, true);

// Stock adjustment, low-stock alert and masters deactivate/reactivate.
await post("Stock", { item: "10", adjustment: "Write-off", qty: 10, reason: "Damaged bags" });
assert.equal(d.Stock.find((s) => s.id === "10").qty, 890);
assert.ok(d.StockLedger.some((entry) => entry.type === "Write-off" && entry.ref === "Damaged bags"));
await post("Stock", { item: "10", adjustment: "Add stock", qty: 5, cost: 3, reason: "Count correction" });
assert.equal(d.Stock.find((s) => s.id === "10").qty, 895);
await post("Masters", { id: "7", reorder: 100000 });
assert.ok(lowStock(d).some((item) => item.id === "7"));
await post("Masters", { action: "Deactivate master", id: p2Customer });
assert.equal(d.Masters.find((m) => m.id === p2Customer).active, false);
const inactiveFail = await post("Quotations", { customer: p2Customer, lines: [{ item: "7", count: 1, rate: 50, discount: 0 }] }, true);
assert.match(inactiveFail.error, /deactivated/i);
await post("Masters", { action: "Reactivate master", id: p2Customer });
assert.equal(d.Masters.find((m) => m.id === p2Customer).active, true);

// Expense categories, voucher and paid/unpaid tracking.
await post("Expenses", { name: "Shop rent", category: "Rent", type: "Fixed", until: "2026-12", amount: 12000, paidStatus: "Unpaid" });
let expense = d.Expenses[0];
assert.equal(expense.category, "Rent");
assert.equal(expense.paid, 0);
assert.match(expense.voucher, /^EXP-\d{4}$/);
await post("Expenses", { action: "Mark paid", id: expense.id, paidOn: "2026-12-19" });
expense = d.Expenses.find((item) => item.id === expense.id);
assert.equal(expense.paid, 12000);
assert.equal(expense.paidOn, "2026-12-19");
await post("Expenses", { action: "Mark unpaid", id: expense.id });
expense = d.Expenses.find((item) => item.id === expense.id);
assert.equal(expense.paid, 0);
await post("Expenses", { name: "Bad category", category: "Nope", type: "Fixed", amount: 10 }, true);

// Employees exit/active, salary commitments and payroll basics.
await post("Employees", { name: "Active Worker", job: "Miller", phone: "123", amount: 10000 });
await post("Employees", { name: "Exited Worker", job: "Helper", phone: "456", amount: 8000 });
const activeWorker = d.Employees.find((employee) => employee.name === "Active Worker");
const exitedWorker = d.Employees.find((employee) => employee.name === "Exited Worker");
await post("Employees", { action: "Record exit", id: exitedWorker.id, exit: "2026-11-30", exitReason: "Left" });
assert.equal(d.Employees.find((employee) => employee.id === exitedWorker.id).active, false);
assert.equal(d.Employees.find((employee) => employee.id === exitedWorker.id).exit, "2026-11-30");
assert.equal(employeeActiveInMonth({ exit: "2026-11-30" }, "2026-11"), true);
assert.equal(employeeActiveInMonth({ exit: "2026-11-30" }, "2026-12"), false);
const p2Position = position(d, todayDay());
assert.equal(p2Position.salary, 10000);
const p2Books = profitAndLoss(d, periodRange("month", todayDay()));
assert.equal(p2Books.salaries, 10000);
await post("Employees", { action: "Pay salary", employee: activeWorker.id, month: todayMonth(), amount: 10000, note: "December" });
assert.equal(d.Payroll.length, 1);
await post("Employees", { action: "Pay salary", employee: activeWorker.id, month: todayMonth(), amount: 10000 }, true);
await post("Employees", { action: "Reactivate", id: exitedWorker.id });
assert.equal(d.Employees.find((employee) => employee.id === exitedWorker.id).active, true);
assert.equal(d.Employees.find((employee) => employee.id === exitedWorker.id).exit, "");
await post("Employees", { action: "Update", id: activeWorker.id, name: "Active Worker", job: "Head Miller", phone: "123", amount: 12000, bank: "SBI", account: "1234", ifsc: "SBIN0001" });
assert.equal(d.Employees.find((employee) => employee.id === activeWorker.id).job, "Head Miller");
assert.equal(d.Employees.find((employee) => employee.id === activeWorker.id).amount, 12000);

// Maintenance register.
await post("Maintenance", { asset: "Truck 1", type: "Service", dueDate: "2026-12-25", cost: 3000, vendor: "Local garage", note: "Oil change" });
const job = d.Maintenance[0];
assert.equal(job.status, "Open");
await post("Maintenance", { action: "Complete", id: job.id, completed: "2026-12-20", cost: 3200, note: "Done" });
assert.equal(d.Maintenance[0].status, "Completed");
assert.equal(d.Maintenance[0].cost, 3200);
await post("Maintenance", { action: "Complete", id: job.id }, true).catch(() => {});
await post("Maintenance", { asset: "Truck 1", type: "Unknown" }, true);
await post("Maintenance", { action: "Update", id: job.id, asset: "Truck 1", type: "Repair", dueDate: "2026-12-28", cost: 3500, vendor: "Local garage", note: "Updated" });
assert.equal(d.Maintenance[0].type, "Repair");
assert.equal(d.Maintenance[0].cost, 3500);
assert.equal(d.Maintenance[0].status, "Completed");

// New module permissions and read shapes.
await post("Users", { ...user("quote-writer"), rights: { Quotations: "Write" } });
await call("login", "", user("quote-writer"));
assert.ok(Array.isArray(d.Quotations));
assert.equal(d.Sales, undefined);
assert.ok(d.Masters.some((m) => m.type === "Customer"));
assert.ok(d.Masters.some((m) => m.type === "Product"));
await post("Quotations", { customer: p2Customer, lines: [{ item: "7", count: 1, rate: 50, discount: 0 }] });
await post("Sales", { customer: p2Customer, item: "7", rate: 50, count: 1, paid: 50, mode: "Cash" }, true);
await call("login", "", user("phase2-owner"));
await post("Users", { ...user("expense-writer"), rights: { Expenses: "Write" } });
await call("login", "", user("expense-writer"));
assert.ok(d.Masters.some((m) => m.type === "Expense"));
assert.ok(Array.isArray(d.Expenses));
await post("Expenses", { name: "Staff expense", category: "Office", type: "Extra", amount: 250, paidStatus: "Paid" });
await call("login", "", user("phase2-owner"));
await post("Users", { ...user("employee-reader"), rights: { Employees: "Read" } });
await call("login", "", user("employee-reader"));
assert.ok(Array.isArray(d.Employees));
assert.ok(Array.isArray(d.Payroll));
assert.equal(d.Business, undefined);
await call("login", "", user("phase2-owner"));
await post("Users", { ...user("stock-reader-two"), rights: { Stock: "Read" } });
await call("login", "", user("stock-reader-two"));
assert.ok(d.Masters.some((m) => m.type === "Product" && m.reorder === 100000));
assert.ok(Array.isArray(d.FinishedLots));
assert.ok(Array.isArray(d.StockLedger));
console.log("Phase 2 lots, GST, quotations, controls, payroll and maintenance passed");

function sumQty(lots) {
  return Math.round(lots.reduce((total, lot) => total + (lot.remaining || 0), 0) * 1000000) / 1000000;
}
function todayMonth() {
  return todayDay().slice(0, 7);
}
function todayDay() {
  return new Date(Date.now() + 19800000).toISOString().slice(0, 10);
}
