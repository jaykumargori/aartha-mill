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
  const n = (v, min = 0, message = "Enter a valid amount of zero or more") => {
    check(
      Number.isFinite(+v) && +v >= min && +v < 1e10,
      message,
    );
    return +v;
  };
  const pos = (v, message) => n(v, 0.001, message);
  const masterTypes = {
    Raw: "raw material",
    Product: "product",
    Bag: "bag",
    Customer: "customer",
    Supplier: "supplier",
    Vehicle: "vehicle",
  };
  const master = (i, t) => {
    const m = find("Masters", i);
    const label = masterTypes[t] || t.toLowerCase();
    if (m?.type !== t) {
      const available = d.Masters.some((item) => item.type === t);
      if (!available)
        throw Error(
          `No ${label} is set up yet. Add a ${label} in Masters first, then try again.`,
        );
      throw Error(
        i
          ? `The selected ${label} could not be found. Choose a ${label} from the list.`
          : `Select a ${label} from the list.`,
      );
    }
    return m;
  };
  const list = d[k],
    old = list.find((r) => r.id === x.id);
  const add = (v) => list.unshift({ ...v, id, date });
  d.Lots ||= [];
  d.Quality ||= [];
  function consumeRaw(item, kg, preferredLot) {
    const material = find("Masters", item)?.name || "selected raw material";
    const lots = d.Lots
      .filter((lot) => lot.item === item && lot.remaining > 0)
      .sort((a, b) => a.date.localeCompare(b.date));
    if (!lots.length)
      return [
        {
          lot: null,
          name: "Legacy stock",
          kg,
          cost: find("Stock", item)?.cost || 0,
        },
      ];
    if (preferredLot && preferredLot !== "auto") {
      const lot = d.Lots.find((value) => value.id === preferredLot);
      check(
        lot,
        `The selected raw lot was not found. Choose Auto or another released lot of ${material}.`,
      );
      check(
        lot.item === item,
        `The selected lot belongs to a different raw material. Choose a lot of ${material}.`,
      );
      check(
        lot.remaining > 0,
        `${lot.name} has no stock remaining. Choose another lot or reduce input kg.`,
      );
      check(
        lot.status === "Released",
        lot.status === "Failed"
          ? `${lot.name} failed quality testing and cannot be used. Choose a released lot.`
          : `${lot.name} is still on quality hold. Release it in Quality before using it.`,
      );
      check(
        lot.remaining >= kg,
        `${lot.name} has only ${round(lot.remaining)} kg remaining, but ${round(kg)} kg is needed. Choose another lot or reduce input kg.`,
      );
      const consumed = [{ lot: lot.id, name: lot.name, kg, cost: lot.cost }];
      lot.remaining = round(lot.remaining - kg);
      return consumed;
    }
    const released = lots.filter((lot) => lot.status === "Released");
    if (!released.length) {
      const held = lots.filter((lot) => lot.status !== "Released");
      throw Error(
        `No released ${material} lot is available. Release ${held.length === 1 ? "the held lot" : "a held lot"} in Quality before starting the batch.`,
      );
    }
    const available = round(sum(released, (lot) => lot.remaining));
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
    check(
      !kg,
      `Not enough released raw stock of ${material}. Only ${available} kg is released, but more is needed. Release another lot in Quality or reduce input kg.`,
    );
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
    if (total < 0) {
      const qty3 = (value) => Math.round(value * 1000) / 1000;
      throw Error(
        `Not enough stock of ${s.name}: ${qty3(s.qty)} available, but ${qty3(Math.abs(qty))} needed. Add or produce more stock, or reduce the quantity.`,
      );
    }
    if (qty > 0)
      for (const key of ["cost", "base"])
        s[key] =
          (s.qty * s[key] + qty * (key === "cost" ? cost : base)) / total;
    s.qty = total;
    return s.cost;
  }
  if (k === "Masters") {
    if (a === "Delete master") {
      check(old, "Select a master to delete.");
      check(
        old.type !== "Rate" && !["2", "3", "4"].includes(old.id),
        `${old.name} is a built-in production rate used for batch costing. Update its rate instead of deleting it.`,
      );
      const inStock = (d.Stock || []).find((s) => s.id === old.id);
      if (inStock && inStock.qty > 0) {
        const qty = Math.round(inStock.qty * 1000) / 1000;
        throw Error(
          old.type === "Bag"
            ? `${old.name} still has ${qty} empty bags in stock. Use them before deleting this bag size.`
            : `${old.name} still has ${qty} in stock. Use it before deleting this master.`,
        );
      }
      const remaining = (d.Lots || []).filter(
        (lot) => lot.item === old.id && lot.remaining > 0,
      );
      if (remaining.length)
        throw Error(
          `${old.name} still has ${round(sum(remaining, (lot) => lot.remaining))} kg in receipt lots (${remaining.map((lot) => lot.name).join(", ")}). Use those lots in production before deleting this raw material.`,
        );
      const openPurchase = (d.Purchase || []).find(
        (purchase) =>
          !purchase.received &&
          ((old.type === "Raw" && purchase.item === old.id) ||
            (old.type === "Supplier" && purchase.supplier === old.name)),
      );
      if (openPurchase)
        throw Error(
          old.type === "Supplier"
            ? `${old.name} has an open purchase order. Receive the pending order before deleting this supplier.`
            : `${old.name} has an open purchase order. Receive the pending order before deleting this raw material.`,
        );
      const openDispatch =
        old.type === "Vehicle"
          ? (d.Dispatch || []).find(
              (dispatch) =>
                dispatch.name === old.name && dispatch.status !== "Delivered",
            )
          : null;
      if (openDispatch)
        throw Error(
          `${old.name} is linked to an undelivered dispatch. Complete the delivery before deleting this vehicle.`,
        );
      if (inStock) d.Stock = d.Stock.filter((s) => s.id !== old.id);
      d.Masters = d.Masters.filter((m) => m.id !== old.id);
      return;
    }
    const { type, name } = x;
    if (old) {
      if (old.type === "Raw" || type === "Raw") {
        old.amount = 0;
        return;
      }
      const amount = n(x.amount, 0, "Enter a rate or value of zero or more.");
      check(old.id !== "4" || amount < 100, "Default margin must be below 100%.");
      old.amount = amount;
      if (old.type === "Bag") {
        const qty = n(x.qty || 0, 0, "Enter empty bags to add (zero or more).");
        check(Number.isInteger(qty), "Add empty bags in whole pieces only (no decimals).");
        if (qty) stock(old.id, qty, amount);
      }
      return;
    }
    const trimmedName = typeof name === "string" ? name.trim() : "";
    check(
      ["Raw", "Bag", "Vehicle", "Supplier", "Customer", "Product"].includes(
        type,
      ),
      "Choose a master category from the list.",
    );
    check(trimmedName, "Enter a name for the master.");
    check(
      !d.Masters.some(
        (m) => m.name.trim().toLowerCase() === trimmedName.toLowerCase(),
      ),
      `A master named "${trimmedName}" already exists. Use a different name.`,
    );
    const amount =
      type === "Raw"
        ? 0
        : n(x.amount, 0, "Enter a rate or value of zero or more.");
    if (["Bag", "Product"].includes(type))
      check(
        weight(trimmedName) > 0,
        `Name must end with a pack weight, e.g. "${trimmedName} 30KG".`,
      );
    add({ type, name: trimmedName, amount });
  } else if (k === "Purchase") {
    if (a === "Receive") {
      check(old, "Purchase order not found. Refresh and try again.");
      check(!old.received, "This purchase order is already fully received.");
      const kg = round(pos(x.tons, "Enter received tonnes greater than zero.") * 1000),
        orderedKg = round(old.tons * 1000),
        previousKg = old.kg || 0,
        extra = n(x.extra, 0, "Additional delivery charge must be zero or more.");
      check(
        previousKg + kg <= orderedKg,
        `This receipt is ${kg} kg, but the order has only ${round(orderedKg - previousKg)} kg left to receive. Enter a smaller quantity.`,
      );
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
        tons: pos(x.tons, "Enter ordered tonnes greater than zero."),
        rate: pos(x.rate, "Enter purchase price per kg greater than zero."),
        commission: n(x.commission, 0, "Commission must be zero or more."),
        freight: n(x.freight, 0, "Delivery charge must be zero or more."),
        hamali: n(x.hamali, 0, "Hamali must be zero or more."),
        charges: round(+x.commission + +x.freight + +x.hamali),
      });
  } else if (k === "Quality") {
    const lot = find("Lots", x.lot);
    check(
      lot,
      (d.Lots || []).length
        ? "Select a receipt lot from the list."
        : "No receipt lots are available to test. Receive a purchase order first.",
    );
    check(
      lot.remaining > 0,
      `${lot.name} is already fully consumed and cannot be retested. Select a lot with stock remaining.`,
    );
    check(
      lot.status !== "Failed",
      `${lot.name} already failed quality testing and cannot be retested. Reject the receipt instead of changing its history.`,
    );
    check(x.actor?.trim(), "Enter who tested the lot.");
    check(x.reviewer?.trim(), "Enter the reviewer's name.");
    check(
      x.actor.trim() !== x.reviewer.trim(),
      "The tester and reviewer must be different people.",
    );
    const result = ["PASS", "DEVIATION", "FAIL"].includes(x.result) ? x.result : null;
    check(result, "Choose PASS, DEVIATION or FAIL as the test result.");
    const moisture = n(x.moisture, 0, "Enter moisture % (zero or more)."),
      foreignMatter = n(x.foreignMatter, 0, "Enter foreign matter % (zero or more)."),
      damaged = n(x.damaged, 0, "Enter damaged grain % (zero or more).");
    check(moisture <= 100 && foreignMatter <= 100 && damaged <= 100, "Quality readings must be percentages between 0 and 100.");
    check(
      result !== "PASS" || (moisture <= 12 && foreignMatter <= 0.5 && damaged <= 2),
      "PASS requires moisture 12% or less, foreign matter 0.5% or less and damaged grain 2% or less. Choose DEVIATION or FAIL and explain the finding.",
    );
    check(result === "PASS" || x.remarks?.trim(), "Explain the deviation or failed test in Findings / reason.");
    check(result !== "DEVIATION" || x.reviewResult, "Choose whether to release or reject the deviation.");
    if (result === "PASS") lot.status = "Released";
    else if (result === "FAIL") lot.status = "Failed";
    else lot.status = "Deviation hold";
    if (result === "DEVIATION") {
      check(["RELEASE", "REJECT"].includes(x.reviewResult), "Choose a deviation review decision: release or reject.");
      lot.status = x.reviewResult === "RELEASE" ? "Released" : "Failed";
    }
    lot.quality = result;
    add({ lot: lot.id, name: lot.name, material: find("Masters", lot.item).name, result, moisture, foreignMatter, damaged, actor: x.actor, reviewer: x.reviewer, reviewResult: x.reviewResult || "", remarks: x.remarks, status: lot.status });
  } else if (k === "Mill") {
    if (a === "Complete") {
      check(old, "Batch not found. Refresh and try again.");
      check(!old.end, "This batch is already completed and closed.");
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
            count = pos(l.count, "Filled bags must be greater than zero.");
          check(
            weight(product.name) === weight(bag.name) &&
              Number.isInteger(count),
            `${product.name} needs matching ${weight(product.name)}KG bags, entered as a whole number. Check the product and bag row.`,
          );
          const packed = weight(bag.name) * count;
          check(
            !l.actual ||
              pos(l.actual, "Measured output must be greater than zero.") ===
                packed,
            `Measured output does not match ${count} × ${weight(bag.name)} = ${packed} kg. Correct the measured kg, bag count or pack size.`,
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
        "Each product can appear only once. Combine repeated product rows before saving.",
      );
      const kg = sum(lines, (l) => l.kg);
      check(
        kg > 0 && kg <= old.kg,
        `Packed output ${kg} kg must be greater than zero and cannot exceed the ${old.kg} kg input.`,
      );
      const units = n(x.units, 0, "Enter meter consumption in kWh (zero or more)."),
        electricity = round(units * old.power),
        labour = round(hours * old.workers * old.wage),
        diesel = n(x.diesel, 0, "Generator diesel must be zero or more."),
        extra = n(x.extra, 0, "Other batch cost must be zero or more."),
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
      check(typeof x.name === "string" && x.name.trim(), "Enter a batch name.");
      check(
        Number.isFinite(Date.parse(x.start)),
        "Enter a valid batch start date and time.",
      );
      const rawMaster = master(x.item, "Raw"),
        kg = pos(x.kg, "Enter input kg greater than zero."),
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
        workers: n(x.workers, 0, "Enter the number of workers (zero or more)."),
        wage: rate(d, "3"),
        power: rate(d, "2"),
      });
    }
  } else if (k === "Sales") {
    const paid = n(x.paid, 0, "Enter the amount received (zero for credit).");
    check(
      !paid ||
        ["Cash", "Cheque", "NEFT", "RTGS", "UPI", "Card"].includes(x.mode),
      "Choose a payment method for the received amount.",
    );
    const payment = { date, paid, mode: x.mode, ref: x.ref };
    if (a === "Collect") {
      check(old, "Sale invoice not found. Refresh and try again.");
      check(paid > 0, "Enter a payment amount greater than zero.");
      const due = round(old.total - old.paid);
      check(
        paid <= due,
        `Payment ₹${paid} is more than the outstanding balance ₹${due}. Enter up to ₹${due}.`,
      );
      old.paid = round(old.paid + paid);
      old.payments.push(payment);
      return;
    }
    const requested = x.lines?.length ? x.lines : [{ item: x.item, count: x.count, rate: x.rate, discount: x.discount }];
    const lines = requested.map((line) => {
      const item = master(line.item, "Product"),
        count = pos(line.count, "Enter the number of bags greater than zero for every product."),
        kg = round(count * weight(item.name));
      check(Number.isInteger(count), "Use whole bags for every sales line.");
      return {
        item: line.item,
        name: item.name,
        count,
        kg,
        rate: pos(line.rate, `Enter a selling price greater than zero for ${item.name}.`),
        discount: n(line.discount, 0, `Discount for ${item.name} must be zero or more.`),
      };
    });
    const name = lines.map((line) => line.name).join(", "),
      count = sum(lines, (line) => line.count),
      kg = sum(lines, (line) => line.kg),
      discount = sum(lines, (line) => line.discount),
      total = round(sum(lines, (line) => line.kg * line.rate - line.discount));
    check(
      paid <= total,
      `Received ₹${paid} is more than the invoice total ₹${total}. Reduce the received amount or check bag count, selling price and discounts.`,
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
      check(old, "Dispatch not found. Refresh and try again.");
      check(old.status !== "Delivered", "This dispatch is already delivered.");
      old.status = "Delivered";
      old.delivered = date;
      return;
    }
    const sale = find("Sales", x.sale);
    check(
      sale,
      (d.Sales || []).length
        ? "Select an invoice from the list."
        : "No sales invoices are available. Create a Sales invoice first.",
    );
    check(
      !list.some((r) => r.sale === sale.id),
      `Invoice #${sale.number} already has a dispatch prepared. Open the existing dispatch instead.`,
    );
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
      amount: n(x.amount, 0, "Enter monthly salary of zero or more."),
    });
  else if (k === "Vehicles")
    add({
      name: master(x.vehicle, "Vehicle").name,
      type: x.type,
      litres: x.type === "Diesel" ? pos(x.litres, "Enter diesel litres greater than zero.") : 0,
      distance: x.type === "Diesel" ? n(x.distance, 0, "Enter distance in km (zero or more).") : 0,
      note: x.note,
      amount: pos(x.amount, "Enter expense amount greater than zero."),
    });
  else if (k === "Expenses")
    add({
      name: x.name,
      type: x.type,
      loan: x.loan,
      until: x.until,
      amount: pos(x.amount, "Enter expense amount greater than zero."),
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
