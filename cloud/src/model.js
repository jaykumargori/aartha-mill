export const modules = [
  "Dashboard",
  "Masters",
  "Purchase",
  "Quality",
  "Stock",
  "Mill",
  "Sales",
  "Dispatch",
  "Vehicles",
  "Employees",
  "Expenses",
  "Plant position",
];
export const products = [
  "Wheat 30KG",
  "Atta 26KG",
  "Atta 05KG",
  "Cattle Feed 30KG",
  "Cattle Feed 49KG",
].map((x) => "KachchhDhara " + x);
export const weight = (s) => Number(s.match(/(\d+)KG$/)?.[1]);
const defaultMasters = [
  { id: "0", type: "Raw", name: "Wheat", amount: 0 },
  { id: "2", type: "Rate", name: "Electricity / kWh", amount: 8 },
  { id: "3", type: "Rate", name: "Worker / hour", amount: 80 },
  { id: "4", type: "Rate", name: "Default margin %", amount: 20 },
  ...products.map((name, i) => ({
    id: String(5 + i),
    type: "Product",
    name,
    amount: 0,
  })),
  ...["05", "26", "30", "49"].map((size, i) => ({
    id: String(10 + i),
    type: "Bag",
    name: size + "KG",
    amount: 0,
  })),
];
export const init = () => ({
  Masters: defaultMasters.map((master) => ({ ...master })),
  Stock: [],
  Purchase: [],
  Lots: [],
  Quality: [],
  Mill: [],
  Sales: [],
  Dispatch: [],
  Vehicles: [],
  Employees: [],
  Expenses: [],
});
export function removeLegacyBajra(data) {
  const master = data.Masters?.find(
    (item) => item.id === "1" && item.type === "Raw" && item.name === "Bajra",
  );
  if (!master) return false;
  const used =
    data.Stock?.some((item) => item.id === "1") ||
    data.Purchase?.some((item) => item.item === "1") ||
    data.Lots?.some((item) => item.item === "1") ||
    data.Mill?.some((item) => item.material === "Bajra");
  if (used) return false;
  data.Masters = data.Masters.filter((item) => item !== master);
  return true;
}
export const round = (x) => Math.round((x + Number.EPSILON) * 100) / 100;
export const sum = (a, f) => round(a.reduce((s, x) => s + f(x), 0));
export const price = (cost, m) => round(cost / (1 - m / 100));
export const rate = (d, id) => d.Masters.find((x) => x.id === id)?.amount || 0;
function check(ok, msg) {
  if (!ok) throw Error(msg);
}
export function apply(d, k, a, x, id, date) {
  const find = (key, i) => d[key].find((v) => v.id === i);
  const n = (v, min = 0, message = "Check quantities and amounts") => {
    check(
      Number.isFinite(+v) && +v >= min && +v < 1e10,
      message,
    );
    return +v;
  };
  const pos = (v, message) => n(v, 0.001, message);
  const master = (i, t) => {
    const m = find("Masters", i);
    check(m?.type === t, "Select " + t);
    return m;
  };
  const list = d[k],
    old = list.find((r) => r.id === x.id);
  const add = (v) => list.unshift({ ...v, id, date });
  d.Lots ||= [];
  d.Quality ||= [];
  function consumeRaw(item, kg, preferredLot) {
    const lots = d.Lots.filter((lot) => lot.item === item && lot.remaining > 0).sort((a, b) => a.date.localeCompare(b.date));
    if (!lots.length) return [{ lot: null, name: "Legacy stock", kg, cost: find("Stock", item)?.cost || 0 }];
    if (preferredLot && preferredLot !== "auto") {
      const lot = lots.find((item) => item.id === preferredLot);
      check(lot, "Select a released raw lot with stock remaining");
      check(lot.item === item, "Selected lot does not match the raw material");
      check(lot.status === "Released", `${lot.name} is on quality hold and cannot be used`);
      check(lot.remaining >= kg, `${lot.name} has only ${lot.remaining} kg remaining`);
      const consumed = [{ lot: lot.id, name: lot.name, kg, cost: lot.cost }];
      lot.remaining = round(lot.remaining - kg);
      return consumed;
    }
    const released = lots.filter((lot) => lot.status === "Released");
    check(released.length, "Release raw stock in Quality before starting the batch.");
    const consumed = [];
    for (const lot of released) {
      const used = Math.min(lot.remaining, kg);
      if (used) {
        consumed.push({ lot: lot.id, name: lot.name, kg: used, cost: lot.cost });
        lot.remaining = round(lot.remaining - used);
        kg = round(kg - used);
      }
      if (!kg) break;
    }
    check(!kg, "Insufficient released raw stock. Release enough stock in Quality before starting the batch.");
    return consumed;
  }
  function stock(item, qty, cost, base = cost) {
    let s = find("Stock", item);
    if (!s) {
      s = {
        id: item,
        name: find("Masters", item).name,
        qty: 0,
        cost: 0,
        base: 0,
      };
      d.Stock.push(s);
    }
    let total = Math.round((s.qty + qty) * 1000) / 1000;
    check(total >= 0, "Insufficient stock of " + s.name);
    if (qty > 0)
      for (const key of ["cost", "base"])
        s[key] =
          (s.qty * s[key] + qty * (key === "cost" ? cost : base)) / total;
    s.qty = total;
    return s.cost;
  }
  if (k === "Masters") {
    const { type, name } = x,
      amount = type === "Raw" || old?.type === "Raw" ? 0 : n(x.amount);
    if (old) {
      if (old.type === "Raw" || type === "Raw") {
        old.amount = 0;
        return;
      }
      check(old.id !== "4" || amount < 100, "Margin must be below 100%");
      old.amount = amount;
      if (old.type === "Bag" && n(x.qty)) {
        check(Number.isInteger(+x.qty), "Whole bags only");
        stock(old.id, +x.qty, amount);
      }
      return;
    }
    check(
      ["Raw", "Bag", "Vehicle", "Supplier", "Customer", "Product"].includes(
        type,
      ) &&
        name?.trim() &&
        !d.Masters.some((m) => m.name === name),
      "Choose a unique master name",
    );
    if (["Bag", "Product"].includes(type))
      check(weight(name) > 0, "End name with weight, e.g. 30KG");
    add({ type, name, amount });
  } else if (k === "Purchase") {
    if (a === "Receive") {
      check(old && !old.received, "Already received");
      const kg = round(pos(x.tons) * 1000),
        orderedKg = round(old.tons * 1000),
        previousKg = old.kg || 0,
        extra = n(x.extra);
      check(previousKg + kg <= orderedKg, "Received quantity exceeds the order balance");
      const allocated = previousKg + kg === orderedKg
        ? round(old.charges - (old.allocatedCharges || 0))
        : round(old.charges * kg / orderedKg);
      const actual = old.rate + (allocated + extra) / kg;
      stock(old.item, kg, actual, old.rate);
      const lot = { id, name: `LOT-${String(d.Lots.length + 1).padStart(4, "0")}`, item: old.item, supplier: old.supplier, date, kg, remaining: kg, cost: actual, base: old.rate, status: "On hold" };
      d.Lots.push(lot);
      const receipts = old.receipts || [];
      receipts.push({ id, lot: lot.name, date, kg, extra, allocated, actual, total: round(actual * kg) });
      Object.assign(old, {
        received: previousKg + kg === orderedKg ? date : null,
        kg: previousKg + kg,
        extra: round((old.extra || 0) + extra),
        allocatedCharges: round((old.allocatedCharges || 0) + allocated),
        actual: (old.rate * (previousKg + kg) + (old.allocatedCharges || 0) + allocated + (old.extra || 0) + extra) / (previousKg + kg),
        total: round((old.total || 0) + actual * kg),
        receipts,
      });
    return;
    } else
      add({
        name: master(x.item, "Raw").name,
        item: x.item,
        supplier: master(x.supplier, "Supplier").name,
        source: x.source,
        tons: pos(x.tons),
        rate: pos(x.rate),
        commission: n(x.commission),
        freight: n(x.freight),
        hamali: n(x.hamali),
        charges: round(+x.commission + +x.freight + +x.hamali),
      });
  } else if (k === "Quality") {
    const lot = find("Lots", x.lot);
    check(lot, "Select a receipt lot");
    check(lot.remaining > 0, "Consumed lots cannot be retested");
    check(lot.status !== "Failed", "Failed lots cannot be released. Reject the receipt instead of changing its history");
    check(x.actor?.trim() && x.reviewer?.trim() && x.actor !== x.reviewer, "The tester and reviewer must be different people");
    const result = ["PASS", "DEVIATION", "FAIL"].includes(x.result) ? x.result : null;
    check(result, "Choose PASS, DEVIATION or FAIL");
    const moisture = n(x.moisture), foreignMatter = n(x.foreignMatter), damaged = n(x.damaged);
    check(moisture <= 100 && foreignMatter <= 100 && damaged <= 100, "Quality readings must be percentages");
    check(result !== "PASS" || (moisture <= 12 && foreignMatter <= 0.5 && damaged <= 2), "PASS exceeds the acceptance limits");
    check(result === "PASS" || x.remarks?.trim(), "Explain the deviation or failed test");
    check(result !== "DEVIATION" || x.reviewResult, "Choose whether to release or reject the deviation");
    if (result === "PASS") lot.status = "Released";
    else if (result === "FAIL") lot.status = "Failed";
    else lot.status = "Deviation hold";
    if (result === "DEVIATION") {
      check(["RELEASE", "REJECT"].includes(x.reviewResult), "Choose a deviation review decision");
      lot.status = x.reviewResult === "RELEASE" ? "Released" : "Failed";
    }
    lot.quality = result;
    add({ lot: lot.id, name: lot.name, material: find("Masters", lot.item).name, result, moisture, foreignMatter, damaged, actor: x.actor, reviewer: x.reviewer, reviewResult: x.reviewResult || "", remarks: x.remarks, status: lot.status });
  } else if (k === "Mill") {
    if (a === "Complete") {
      check(old && !old.end, "Batch already closed");
      const elapsed = (Date.parse(x.end) - Date.parse(old.start)) / 36e5,
        pause = n(x.pause || 0, 0, "Idle hours must be zero or more");
      check(
        Number.isFinite(elapsed) && elapsed > pause,
        "Finished must be later than Started plus idle hours",
      );
      const hours = elapsed - pause;
      const lines = (x.lines || [])
        .filter((l) => +l.count !== 0)
        .map((l) => {
          const product = master(l.product, "Product"),
            bag = master(l.bag, "Bag"),
            count = pos(l.count, "Filled bags must be greater than zero");
          check(
            weight(product.name) === weight(bag.name) &&
              Number.isInteger(count),
            "Match product and bag size, using whole bags",
          );
          const packed = weight(bag.name) * count;
          check(
            !l.actual ||
              pos(l.actual, "Measured output must be greater than zero") ===
                packed,
            "Measured kg must reconcile to full bags. Correct the bag count or weight before posting.",
          );
          return {
            product: l.product,
            name: product.name,
            bag: l.bag,
            count,
            kg: packed,
            bags: round(stock(l.bag, -count) * count),
          };
        });
      check(
        new Set(lines.map((l) => l.product)).size === lines.length,
        "Combine repeated products into one row",
      );
      const kg = sum(lines, (l) => l.kg);
      check(
        kg > 0 && kg <= old.kg,
        "Packed output must be positive and within input weight",
      );
      const units = n(x.units, 0, "Enter meter consumption in kWh"),
        electricity = round(units * old.power),
        labour = round(hours * old.workers * old.wage),
        diesel = n(x.diesel, 0, "Generator diesel must be zero or more"),
        extra = n(x.extra, 0, "Other batch cost must be zero or more"),
        bulk = round(old.raw + electricity + labour + diesel + extra);
      for (const l of lines) {
        l.cost = bulk / kg + l.bags / l.kg;
        stock(l.product, l.kg, l.cost);
      }
      Object.assign(old, {
        end: x.end,
        pause,
        closed: date,
        hours: round(hours),
        units,
        electricity,
        labour,
        diesel,
        extra,
        kgOut: kg,
        waste: round(old.kg - kg),
        total: round(bulk + sum(lines, (l) => l.bags)),
        lines,
      });
    } else {
      check(
        x.name && Number.isFinite(Date.parse(x.start)),
        "Enter batch name and start",
      );
      const rawMaster = master(x.item, "Raw"),
        kg = pos(x.kg, "Input kg must be greater than zero"),
        inputs = consumeRaw(x.item, kg, x.lot),
        raw = round(
          inputs.reduce((total, input) => total + input.kg * input.cost, 0),
        );
      stock(x.item, -kg);
      add({
        name: x.name,
        start: x.start,
        material: rawMaster.name,
        kg,
        raw,
        inputs,
        workers: n(x.workers, 0, "Enter the number of workers"),
        wage: rate(d, "3"),
        power: rate(d, "2"),
      });
    }
  } else if (k === "Sales") {
    const paid = n(x.paid);
    check(
      !paid ||
        ["Cash", "Cheque", "NEFT", "RTGS", "UPI", "Card"].includes(x.mode),
      "Choose payment method",
    );
    const payment = { date, paid, mode: x.mode, ref: x.ref };
    if (a === "Collect") {
      check(
        old && paid > 0 && paid <= round(old.total - old.paid),
        "Check balance",
      );
      old.paid = round(old.paid + paid);
      old.payments.push(payment);
      return;
    }
    const requested = x.lines?.length ? x.lines : [{ item: x.item, count: x.count, rate: x.rate, discount: x.discount }];
    const lines = requested.map((line) => {
      const item = master(line.item, "Product"),
        count = pos(line.count),
        kg = round(count * weight(item.name));
      check(Number.isInteger(count), "Use whole bags for every sales line");
      return { item: line.item, name: item.name, count, kg, rate: pos(line.rate), discount: n(line.discount) };
    });
    const name = lines.map((line) => line.name).join(", "),
      count = sum(lines, (line) => line.count),
      kg = sum(lines, (line) => line.kg),
      discount = sum(lines, (line) => line.discount),
      total = round(sum(lines, (line) => line.kg * line.rate - line.discount));
    check(
      paid <= total,
      "Check pack count, discount or payment",
    );
    let cost = 0;
    const sold = lines.map((line) => {
      const lineCost = round(line.kg * stock(line.item, -line.kg));
      cost = round(cost + lineCost);
      return { ...line, cost: lineCost };
    });
    add({
      name,
      customer: master(x.customer, "Customer").name,
      number: list.length + 1,
      count,
      kg,
      rate: lines[0].rate,
      discount,
      total,
      paid,
      payments: paid ? [payment] : [],
      due: x.due,
      cost,
      lines: sold,
      dispatchStatus: "Pending",
    });
  } else if (k === "Dispatch") {
    if (a === "Deliver") {
      check(old && old.status !== "Delivered", "Dispatch already delivered");
      old.status = "Delivered";
      old.delivered = date;
      return;
    }
    const sale = find("Sales", x.sale);
    check(sale, "Select an invoice");
    check(!list.some((r) => r.sale === sale.id), "Dispatch already prepared for this invoice");
    const vehicle = master(x.vehicle, "Vehicle");
    add({
      sale: sale.id,
      invoice: sale.number,
      customer: sale.customer,
      name: vehicle.name,
      driver: x.driver,
      phone: x.phone,
      reference: x.reference,
      shipTo: x.shipTo,
      total: sale.total,
      kg: sale.kg,
      status: "Ready for gate-out",
    });
  } else if (k === "Employees")
    add({
      name: x.name,
      phone: x.phone,
      bank: x.bank,
      account: x.account,
      ifsc: x.ifsc,
      job: x.job,
      amount: n(x.amount),
    });
  else if (k === "Vehicles")
    add({
      name: master(x.vehicle, "Vehicle").name,
      type: x.type,
      litres: x.type === "Diesel" ? pos(x.litres) : 0,
      distance: x.type === "Diesel" ? n(x.distance) : 0,
      note: x.note,
      amount: pos(x.amount),
    });
  else if (k === "Expenses")
    add({
      name: x.name,
      type: x.type,
      loan: x.loan,
      until: x.until,
      amount: pos(x.amount),
    });
  else throw Error("Invalid module");
}
export function position(d, date) {
  const month = date.slice(0, 7),
    current = (r) => r.date <= date && r.date.startsWith(month);
  const sales = d.Sales.filter(current),
    revenue = sum(sales, (r) => r.total),
    salary = sum(
      d.Employees.filter((r) => r.date <= date),
      (r) => r.amount,
    ),
    other = sum(
      d.Expenses.filter((r) =>
        r.type === "Extra"
          ? current(r)
          : r.date <= date && (!r.until || r.until >= month),
      ),
      (r) => r.amount,
    ),
    fleet = sum(d.Vehicles.filter(current), (r) => r.amount);
  const budget = round(salary + other + fleet),
    gap = Math.max(0, round(budget - revenue)),
    days =
      new Date(Date.UTC(+date.slice(0, 4), +date.slice(5, 7), 0)).getUTCDate() -
      Number(date.slice(8));
  return {
    sales,
    revenue,
    salary,
    other,
    fleet,
    budget,
    gap,
    days,
    target: days ? Math.ceil((gap * 100) / days) / 100 : null,
  };
}
