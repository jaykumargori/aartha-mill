import { handle } from "./src/service.js";
import { position, price, removeLegacyBajra } from "./src/model.js";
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
