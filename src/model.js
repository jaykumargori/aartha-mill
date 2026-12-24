export const modules = [
  "Dashboard",
  "Masters",
  "Purchase",
  "Quality",
  "Stock",
  "Mill",
  "Sales",
  "Quotations",
  "Dispatch",
  "Vehicles",
  "Maintenance",
  "Employees",
  "Expenses",
  "Plant position",
  "Reports",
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
  ...["Rent", "Electricity", "Repairs", "Transport", "Office", "Professional fees", "Commission", "Other"].map(
    (name, i) => ({ id: String(20 + i), type: "Expense", name, amount: 0 }),
  ),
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
  Maintenance: [],
  Employees: [],
  Expenses: [],
  Payroll: [],
  Quotations: [],
  FinishedLots: [],
  StockLedger: [],
  Business: {
    gstin: "",
    state: "",
    address: "",
    fssai: "",
    invoicePrefix: "INV",
  },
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
const addDays = (date, days) => {
  const base = Date.parse(date + "T00:00:00Z");
  return Number.isFinite(base)
    ? new Date(base + days * 86400000).toISOString().slice(0, 10)
    : date;
};
export const employeeActiveInMonth = (row, monthKey) =>
  !row?.exit || String(row.exit).slice(0, 7) >= monthKey;
export function lowStock(d = {}) {
  return (d.Masters || [])
    .filter((m) => ["Raw", "Product", "Bag"].includes(m.type) && Number(m.reorder) > 0)
    .map((m) => {
      const item = (d.Stock || []).find((s) => s.id === m.id),
        qty = round(item?.qty || 0),
        unit = m.type === "Bag" ? "pcs" : "kg";
      return { id: m.id, name: m.name, type: m.type, qty, unit, reorder: Number(m.reorder), low: qty <= Number(m.reorder) };
    })
    .filter((item) => item.low);
}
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
    Expense: "expense category",
  };
  const master = (i, t) => {
    const m = find("Masters", i);
    const label = masterTypes[t] || t.toLowerCase();
    if (m?.type === t && m.active === false)
      throw Error(
        `${label[0].toUpperCase() + label.slice(1)} "${m.name}" is deactivated. Reactivate it in Masters before using it.`,
      );
    if (m?.type !== t) {
      const available = d.Masters.some((item) => item.type === t && item.active !== false);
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
  const applyExtras = (target, creating = false) => {
    for (const key of ["gstin", "state", "phone", "address", "hsn"]) {
      if (creating || x[key] !== undefined)
        target[key] = String(x[key] ?? "").trim();
      }
    if (target.gstin) target.gstin = target.gstin.toUpperCase();
    for (const key of ["creditDays", "creditLimit", "paymentDays", "gst", "mrp", "shelfLife", "reorder"]) {
      if (creating || x[key] !== undefined)
        target[key] = x[key] === "" || x[key] == null ? 0 : n(x[key], 0, `Enter ${key} as zero or more.`);
    }
    check(!(target.gst > 100), "GST rate must be between 0 and 100%.");
    check(!(target.gstin && target.gstin.length > 20), "GSTIN is too long.");
    check(!(target.state && target.state.length > 60), "State name is too long.");
    check(!(target.hsn && target.hsn.length > 20), "HSN code is too long.");
  };
  if (k === "Business") {
    d.Business ||= {};
    const gstin = String(x.gstin ?? d.Business.gstin ?? "").trim().toUpperCase();
    check(!gstin || /^[0-9A-Z]{15}$/.test(gstin), "GSTIN must be 15 letters or numbers.");
    d.Business = {
      gstin,
      state: String(x.state ?? "").trim(),
      address: String(x.address ?? "").trim(),
      fssai: String(x.fssai ?? "").trim(),
      invoicePrefix: String(x.invoicePrefix || "INV").trim().toUpperCase() || "INV",
    };
    return;
  }
  const list = d[k],
    old = list.find((r) => r.id === x.id);
  const add = (v) => list.unshift({ ...v, id, date });
  d.Lots ||= [];
  d.Quality ||= [];
  d.FinishedLots ||= [];
  d.StockLedger ||= [];
  d.Payroll ||= [];
  d.Quotations ||= [];
  d.Maintenance ||= [];
  d.Business ||= {};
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
  function ledger(item, qty, type, ref, note = "") {
    const name =
      find("Masters", item)?.name || find("Stock", item)?.name || item;
    d.StockLedger.unshift({
      id: `${id}-L${d.StockLedger.length + 1}`,
      date,
      item,
      name,
      qty: round(qty),
      type,
      ref,
      note,
    });
  }
  function consumeFinished(item, kg) {
    const product = find("Masters", item)?.name || "product",
      lots = d.FinishedLots
        .filter((lot) => lot.product === item && lot.remaining > 0)
        .sort((a, b) => {
          const ax = a.expiry || "9999-12-31",
            bx = b.expiry || "9999-12-31";
          return ax.localeCompare(bx) || String(a.date).localeCompare(String(b.date));
        }),
      used = [];
    let left = kg;
    for (const lot of lots) {
      if (left <= 0) break;
      const take = Math.min(lot.remaining, left);
      if (take > 0) {
        lot.remaining = round(lot.remaining - take);
        used.push({
          lot: lot.id,
          name: lot.name,
          kg: round(take),
          cost: lot.cost,
          expiry: lot.expiry || "",
          batch: lot.batchName || "",
        });
        left = round(left - take);
      }
    }
    return used;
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
      if (
        old.type === "Expense" &&
        (d.Expenses || []).some((expense) => expense.category === old.name)
      )
        throw Error(
          `${old.name} is used by recorded expenses. Keep it deactivated instead of deleting it.`,
        );
      if (inStock) d.Stock = d.Stock.filter((s) => s.id !== old.id);
      d.Masters = d.Masters.filter((m) => m.id !== old.id);
      return;
    }
    if (a === "Deactivate master" || a === "Reactivate master") {
      check(old, "Select a master to update.");
      old.active = a === "Reactivate master";
      return;
    }
    const { type, name } = x;
    if (old) {
      applyExtras(old);
      if (old.type === "Raw" || type === "Raw") {
        old.amount = 0;
        return;
      }
      const amount = n(
        x.amount ?? old.amount ?? 0,
        0,
        "Enter a rate or value of zero or more.",
      );
      check(old.id !== "4" || amount < 100, "Default margin must be below 100%.");
      old.amount = amount;
      if (old.type === "Bag") {
        const qty = n(x.qty || 0, 0, "Enter empty bags to add (zero or more).");
        check(Number.isInteger(qty), "Add empty bags in whole pieces only (no decimals).");
        if (qty) {
          stock(old.id, qty, amount);
          ledger(old.id, qty, "Bag purchase", "Masters update", "Empty bags added");
        }
      }
      return;
    }
    const trimmedName = typeof name === "string" ? name.trim() : "";
    check(
      ["Raw", "Bag", "Vehicle", "Supplier", "Customer", "Product", "Expense"].includes(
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
      type === "Raw" || type === "Expense"
        ? 0
        : n(x.amount ?? 0, 0, "Enter a rate or value of zero or more.");
    if (["Bag", "Product"].includes(type))
      check(
        weight(trimmedName) > 0,
        `Name must end with a pack weight, e.g. "${trimmedName} 30KG".`,
      );
    const record = { type, name: trimmedName, amount, active: true };
    applyExtras(record, true);
    add(record);
  } else if (k === "Purchase") {
    if (a === "Receive") {
      check(old, "Purchase order not found. Refresh and try again.");
      check(!old.received, "This purchase order is already fully received.");
      const grossKg = round(pos(x.tons, "Enter received tonnes greater than zero.") * 1000),
        deductKg = n(x.deductKg || 0, 0, "Acceptance deduction must be zero or more."),
        orderedKg = round(old.tons * 1000),
        previousKg = old.kg || 0,
        extra = n(x.extra, 0, "Additional delivery charge must be zero or more.");
      check(
        deductKg < grossKg,
        `Acceptance deduction ${deductKg} kg must be less than the gross received weight ${grossKg} kg.`,
      );
      const kg = round(grossKg - deductKg);
      check(
        previousKg + kg <= orderedKg,
        `This receipt is ${kg} kg, but the order has only ${round(orderedKg - previousKg)} kg left to receive. Enter a smaller quantity.`,
      );
      const allocated = previousKg + kg === orderedKg
        ? round(old.charges - (old.allocatedCharges || 0))
        : round(old.charges * kg / orderedKg);
      const actual = old.rate + (allocated + extra) / kg;
      stock(old.item, kg, actual, old.rate);
      ledger(old.item, kg, "Purchase receipt", `PO ${old.name}`, `${old.supplier} · ${grossKg} kg gross${deductKg ? ` · ${deductKg} kg deducted` : ""}`);
      const lot = { id, name: `LOT-${String(d.Lots.length + 1).padStart(4, "0")}`, item: old.item, supplier: old.supplier, date, kg, grossKg, deductionKg: deductKg, remaining: kg, cost: actual, base: old.rate, status: "On hold" };
      d.Lots.push(lot);
      const receipts = old.receipts || [];
      receipts.push({ id, lotId: lot.id, lot: lot.name, date, kg, grossKg, deductionKg: deductKg, extra, allocated, actual, total: round(actual * kg) });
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
    }
    if (a === "Pay supplier") {
      check(old, "Purchase order not found. Refresh and try again.");
      const due = round((old.total || 0) - (old.paid || 0));
      check(due > 0, "This purchase order is already fully paid.");
      const amount = n(x.payAmount ?? 0, 0.001, "Enter a payment amount greater than zero.");
      check(amount <= due, `Payment ₹${amount} is more than the outstanding payable ₹${due}. Enter up to ₹${due}.`);
      check(["Cash", "Cheque", "NEFT", "RTGS", "UPI", "Card"].includes(x.mode), "Choose a payment method for the supplier payment.");
      old.paid = round((old.paid || 0) + amount);
      old.payments ||= [];
      old.payments.push({ date, paid: amount, mode: x.mode, ref: x.ref, note: "Supplier payment" });
      return;
    }
    if (a === "Reject receipt") {
      check(old, "Purchase order not found. Refresh and try again.");
      const receipts = old.receipts || [];
      const index = receipts.findIndex((receipt) => (receipt.id && receipt.id === x.receiptId) || receipt.lot === x.receiptId);
      check(index >= 0, "Select a received lot to reject or return.");
      const receipt = receipts[index];
      check(!receipt.reversed, "This receipt was already rejected or returned.");
      const reason = String(x.reason || "").trim();
      check(reason, "Enter why this receipt is being rejected or returned.");
      const lot = d.Lots.find((item) => (receipt.lotId && item.id === receipt.lotId) || item.name === receipt.lot);
      check(lot, "The receipt lot could not be found.");
      check(lot.remaining === lot.kg, `${lot.name} has already been used in production (${round(lot.kg - lot.remaining)} kg consumed). Rejecting is only allowed for an untouched lot.`);
      stock(old.item, -lot.remaining);
      ledger(old.item, -lot.remaining, "Purchase return", lot.name, reason);
      lot.remaining = 0;
      lot.status = "Rejected";
      receipt.reversed = date;
      receipt.rejectReason = reason;
      const active = receipts.filter((item) => !item.reversed),
        kg = round(sum(active, (item) => item.kg || 0)),
        allocatedCharges = round(sum(active, (item) => item.allocated || 0)),
        extraTotal = round(sum(active, (item) => item.extra || 0)),
        total = round(sum(active, (item) => item.total || 0));
      Object.assign(old, {
        kg,
        allocatedCharges,
        extra: extraTotal,
        total,
        actual: kg ? round((old.rate * kg + allocatedCharges + extraTotal) / kg) : old.rate,
        received: kg && kg >= old.tons * 1000 ? (old.received || date) : null,
        receipts,
      });
      return;
    }
    const supplier = master(x.supplier, "Supplier");
    add({
      name: master(x.item, "Raw").name,
      item: x.item,
      supplier: supplier.name,
      source: x.source,
      tons: pos(x.tons, "Enter ordered tonnes greater than zero."),
      rate: pos(x.rate, "Enter purchase price per kg greater than zero."),
      commission: n(x.commission, 0, "Commission must be zero or more."),
      freight: n(x.freight, 0, "Delivery charge must be zero or more."),
      hamali: n(x.hamali, 0, "Hamali must be zero or more."),
      charges: round(+x.commission + +x.freight + +x.hamali),
      paid: 0,
      payments: [],
      paymentDue: supplier.paymentDays > 0 ? addDays(date, Number(supplier.paymentDays)) : "",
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
      d.FinishedLots ||= [];
      for (const l of lines) {
        ledger(l.product, l.kg, "Production output", old.name, `${l.count} bags`);
        const shelf = Number(find("Masters", l.product)?.shelfLife) || 0;
        d.FinishedLots.unshift({
          id: `${id}-FG${d.FinishedLots.length + 1}`,
          name: `FG-${String(d.FinishedLots.length + 1).padStart(4, "0")}`,
          product: l.product,
          productName: l.name,
          batch: old.id,
          batchName: old.name,
          date,
          mfg: date,
          expiry: shelf ? addDays(date, shelf) : "",
          kg: l.kg,
          remaining: l.kg,
          cost: l.cost,
          status: "Available",
        });
        ledger(l.bag, -l.count, "Bag consumption", old.name, l.name);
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
      ledger(x.item, -kg, "Batch consumption", x.name.trim(), inputs.map((input) => input.name).join(", "));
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
    const customer = master(x.customer, "Customer");
    const interState = Boolean(
      d.Business?.state &&
        customer.state &&
        d.Business.state.trim().toLowerCase() !==
          customer.state.trim().toLowerCase(),
    );
    const requested = x.lines?.length ? x.lines : [{ item: x.item, count: x.count, rate: x.rate, discount: x.discount }];
    const lines = requested.map((line) => {
      const item = master(line.item, "Product"),
        count = pos(line.count, "Enter the number of bags greater than zero for every product."),
        kg = round(count * weight(item.name));
      check(Number.isInteger(count), "Use whole bags for every sales line.");
      const rateValue = pos(line.rate, `Enter a selling price greater than zero for ${item.name}.`),
        discount = n(line.discount, 0, `Discount for ${item.name} must be zero or more.`),
        taxable = round(kg * rateValue - discount),
        gst = Math.min(100, Number(item.gst) || 0),
        tax = round(taxable * gst / 100),
        cgst = interState ? 0 : round(tax / 2),
        sgst = interState ? 0 : round(tax - cgst);
      return {
        item: line.item,
        name: item.name,
        count,
        kg,
        rate: rateValue,
        discount,
        hsn: item.hsn || "",
        gst,
        taxable,
        cgst,
        sgst,
        igst: interState ? tax : 0,
        tax,
      };
    });
    const name = lines.map((line) => line.name).join(", "),
      count = sum(lines, (line) => line.count),
      kg = sum(lines, (line) => line.kg),
      discount = sum(lines, (line) => line.discount),
      taxable = sum(lines, (line) => line.taxable),
      cgst = sum(lines, (line) => line.cgst),
      sgst = sum(lines, (line) => line.sgst),
      igst = sum(lines, (line) => line.igst),
      tax = round(cgst + sgst + igst),
      total = round(taxable + tax);
    check(
      paid <= total,
      `Received ₹${paid} is more than the invoice total ₹${total}. Reduce the received amount or check bag count, selling price and discounts.`,
    );
    const unpaid = round(total - paid);
    if (unpaid > 0) {
      const overdue = (d.Sales || []).filter(
        (sale) =>
          sale.customer === customer.name &&
          sale.due &&
          sale.due < date &&
          round((sale.total || 0) - (sale.paid || 0)) > 0,
      );
      check(
        !overdue.length,
        `${customer.name} has ${overdue.length} overdue invoice${overdue.length === 1 ? "" : "s"}. Collect the overdue balance before extending more credit.`,
      );
      const limit = Number(customer.creditLimit) || 0;
      if (limit > 0) {
        const outstanding = round(
          sum(
            (d.Sales || []).filter((sale) => sale.customer === customer.name),
            (sale) => Math.max(0, round((sale.total || 0) - (sale.paid || 0))),
          ),
        );
        check(
          outstanding + unpaid <= limit,
          `${customer.name} has a credit limit of ₹${limit} with ₹${outstanding} already outstanding. This sale would exceed the limit by ₹${round(outstanding + unpaid - limit)}. Collect payment or reduce the credit amount.`,
        );
      }
    }
    let cost = 0;
    const sold = lines.map((line) => {
      const lots = consumeFinished(line.item, line.kg);
      const lineCost = round(line.kg * stock(line.item, -line.kg));
      cost = round(cost + lineCost);
      return { ...line, cost: lineCost, lots };
    });
    const number = list.length + 1,
      prefix = d.Business?.invoicePrefix || "INV",
      due =
        x.due ||
        (Number(customer.creditDays) > 0
          ? addDays(date, Number(customer.creditDays))
          : "");
    add({
      name,
      customer: customer.name,
      customerId: customer.id,
      customerGstin: customer.gstin || "",
      customerState: customer.state || "",
      business: {
        name: d.name || "",
        gstin: d.Business?.gstin || "",
        state: d.Business?.state || "",
        address: d.Business?.address || "",
        fssai: d.Business?.fssai || "",
      },
      number,
      invoiceNo: `${prefix}-${String(number).padStart(4, "0")}`,
      placeOfSupply: customer.state || d.Business?.state || "",
      taxType: interState ? "IGST" : "CGST/SGST",
      count,
      kg,
      rate: lines[0].rate,
      discount,
      taxable,
      cgst,
      sgst,
      igst,
      tax,
      total,
      paid,
      payments: paid ? [payment] : [],
      due,
      cost,
      lines: sold,
      dispatchStatus: "Pending",
    });
    for (const line of sold)
      ledger(
        line.item,
        -line.kg,
        "Sale",
        `Invoice #${number}`,
        `${customer.name}${line.lots?.length ? " · " + line.lots.map((lot) => lot.name).join(", ") : ""}`,
      );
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
  } else if (k === "Quotations") {
    const paymentModes = ["Cash", "Cheque", "NEFT", "RTGS", "UPI", "Card"];
    const lineCost = (line) => {
      const item = master(line.item, "Product"),
        count = pos(line.count, "Enter the number of bags greater than zero for every product."),
        kg = round(count * weight(item.name));
      check(Number.isInteger(count), "Use whole bags for every quotation line.");
      const rateValue = pos(line.rate, `Enter a selling price greater than zero for ${item.name}.`),
        discount = n(line.discount, 0, `Discount for ${item.name} must be zero or more.`),
        taxable = round(kg * rateValue - discount),
        gst = Math.min(100, Number(item.gst) || 0),
        tax = round(taxable * gst / 100);
      return { item: item.id, name: item.name, count, kg, rate: rateValue, discount, hsn: item.hsn || "", gst, taxable, tax };
    };
    if (a === "Convert to order") {
      check(old, "Quotation not found. Refresh and try again.");
      check(old.stage === "Quotation", "Only an open quotation can be converted to a sales order.");
      const advance = n(x.advance || 0, 0, "Advance must be zero or more.");
      check(advance <= old.total, `Advance ₹${advance} cannot exceed the document total ₹${old.total}.`);
      check(!advance || paymentModes.includes(x.mode), "Choose a payment method for the advance.");
      if (advance) {
        old.advance = round(advance);
        old.advancePayments = [{ date, paid: advance, mode: x.mode, ref: x.ref, note: "Order advance" }];
      }
      old.stage = "Order";
      old.orderDate = date;
      return;
    }
    if (a === "Record advance") {
      check(old, "Quotation or order not found. Refresh and try again.");
      check(old.stage === "Order", "Record an advance on a sales order.");
      const amount = pos(x.advance, "Enter the advance amount greater than zero.");
      check((old.advance || 0) + amount <= old.total, `Advance cannot exceed the document total ₹${old.total}.`);
      check(paymentModes.includes(x.mode), "Choose a payment method for the advance.");
      old.advance = round((old.advance || 0) + amount);
      old.advancePayments ||= [];
      old.advancePayments.push({ date, paid: amount, mode: x.mode, ref: x.ref, note: "Order advance" });
      return;
    }
    if (a === "Create invoice") {
      check(old, "Sales order not found. Refresh and try again.");
      check(old.stage === "Order", "Convert the quotation to a sales order before creating an invoice.");
      const customer =
        find("Masters", old.customerId) ||
        d.Masters.find((item) => item.type === "Customer" && item.name === old.customer);
      check(customer, "The customer for this order could not be found.");
      const advance = round(old.advance || 0),
        firstPayment = old.advancePayments?.find((payment) => payment.paid > 0),
        payload = {
          customer: customer.id,
          lines: old.lines.map((line) => ({ item: line.item, count: line.count, rate: line.rate, discount: line.discount })),
          paid: advance,
          mode: firstPayment?.mode || x.mode,
          ref: firstPayment?.ref || "Order advance",
          due: x.due || "",
        };
      apply(d, "Sales", undefined, payload, id, date);
      const sale = d.Sales[0];
      sale.quotation = old.number;
      sale.orderAdvance = advance;
      sale.sourceDocument = `Quotation #${old.number}`;
      old.stage = "Invoiced";
      old.invoiceNumber = sale.number;
      old.invoiceId = sale.id;
      old.invoicedOn = date;
      return;
    }
    if (a === "Cancel document") {
      check(old, "Sales document not found. Refresh and try again.");
      check(old.stage !== "Invoiced", "Invoiced documents cannot be cancelled.");
      check(old.stage !== "Cancelled", "This document is already cancelled.");
      const reason = String(x.reason || "").trim();
      check(reason, "Enter why this quotation or order is cancelled.");
      old.stage = "Cancelled";
      old.cancelReason = reason;
      old.cancelledOn = date;
      return;
    }
    const customer = master(x.customer, "Customer");
    const interState = Boolean(
      d.Business?.state &&
        customer.state &&
        d.Business.state.trim().toLowerCase() !== customer.state.trim().toLowerCase(),
    );
    const requested = x.lines?.length ? x.lines : [{ item: x.item, count: x.count, rate: x.rate, discount: x.discount }];
    const rawLines = requested.map(lineCost);
    const lines = rawLines.map((line) => {
      const cgst = interState ? 0 : round(line.tax / 2),
        sgst = interState ? 0 : round(line.tax - cgst);
      return { ...line, cgst, sgst, igst: interState ? line.tax : 0 };
    });
    const taxable = sum(lines, (line) => line.taxable),
      cgst = sum(lines, (line) => line.cgst),
      sgst = sum(lines, (line) => line.sgst),
      igst = sum(lines, (line) => line.igst),
      tax = round(cgst + sgst + igst),
      validUntil = String(x.validUntil || "").trim();
    if (validUntil) check(/^\d{4}-\d{2}-\d{2}$/.test(validUntil), "Enter a valid quotation validity date.");
    add({
      number: list.length + 1,
      customer: customer.name,
      customerId: customer.id,
      customerGstin: customer.gstin || "",
      customerState: customer.state || "",
      placeOfSupply: customer.state || d.Business?.state || "",
      taxType: interState ? "IGST" : "CGST/SGST",
      lines,
      kg: sum(lines, (line) => line.kg),
      count: sum(lines, (line) => line.count),
      discount: sum(lines, (line) => line.discount),
      taxable,
      cgst,
      sgst,
      igst,
      tax,
      total: round(taxable + tax),
      stage: "Quotation",
      validUntil,
      notes: String(x.notes || "").trim(),
      advance: 0,
      advancePayments: [],
    });
  } else if (k === "Stock") {
    const item = find("Masters", x.item);
    check(item && ["Raw", "Product", "Bag"].includes(item.type), "Select a stock item from the list.");
    const qty = pos(x.qty, "Enter a quantity greater than zero.");
    if (item.type === "Bag") check(Number.isInteger(qty), "Use whole pieces for empty bags.");
    const mode = ["Write-off", "Add stock"].includes(x.adjustment)
      ? x.adjustment
      : ["Write-off", "Add stock"].includes(x.mode)
        ? x.mode
        : "Write-off";
    const reason = String(x.reason || "").trim();
    check(reason, "Enter a reason for the stock adjustment.");
    if (mode === "Write-off") {
      stock(x.item, -qty, 0);
      ledger(x.item, -qty, "Write-off", reason, String(x.note || "").trim());
    } else {
      const cost = x.cost === "" || x.cost == null ? (find("Stock", x.item)?.cost || 0) : n(x.cost, 0, "Enter a cost of zero or more.");
      stock(x.item, qty, cost, cost);
      ledger(x.item, qty, "Stock adjustment", reason, String(x.note || "").trim());
    }
    return;
  } else if (k === "Maintenance") {
    if (a === "Update") {
      check(old, "Maintenance job not found. Refresh and try again.");
      const asset = String(x.asset || "").trim();
      check(asset, "Enter the vehicle, machine or asset.");
      check(["Service", "Breakdown", "Repair", "Inspection"].includes(x.type), "Choose a maintenance type.");
      const cost = n(x.cost || 0, 0, "Enter cost of zero or more."),
        dueDate = String(x.dueDate || "").trim();
      if (dueDate) check(/^\d{4}-\d{2}-\d{2}$/.test(dueDate), "Enter a valid due date.");
      Object.assign(old, {
        asset,
        type: x.type,
        dueDate,
        cost,
        vendor: String(x.vendor || "").trim(),
        note: String(x.note || "").trim(),
      });
      return;
    }
    if (a === "Complete") {
      check(old, "Maintenance job not found. Refresh and try again.");
      check(old.status !== "Completed", "This maintenance job is already completed.");
      old.status = "Completed";
      old.completed = x.completed || date;
      if (x.cost !== undefined && x.cost !== "") old.cost = n(x.cost, 0, "Enter cost of zero or more.");
      if (x.note) old.completionNote = String(x.note).trim();
      return;
    }
    const asset = String(x.asset || "").trim();
    check(asset, "Enter the vehicle, machine or asset.");
    check(["Service", "Breakdown", "Repair", "Inspection"].includes(x.type), "Choose a maintenance type.");
    const cost = n(x.cost || 0, 0, "Enter cost of zero or more."),
      dueDate = String(x.dueDate || "").trim();
    if (dueDate) check(/^\d{4}-\d{2}-\d{2}$/.test(dueDate), "Enter a valid due date.");
    add({
      asset,
      type: x.type,
      dueDate,
      cost,
      vendor: String(x.vendor || "").trim(),
      note: String(x.note || "").trim(),
      status: "Open",
    });
  } else if (k === "Employees") {
    if (a === "Update") {
      check(old, "Employee not found. Refresh and try again.");
      const name = String(x.name || "").trim();
      check(name, "Enter the worker's name.");
      Object.assign(old, {
        name,
        phone: String(x.phone || "").trim(),
        bank: String(x.bank || "").trim(),
        account: String(x.account || "").trim(),
        ifsc: String(x.ifsc || "").trim(),
        job: String(x.job || "").trim(),
        amount: n(x.amount, 0, "Enter monthly salary of zero or more."),
      });
      return;
    }
    if (a === "Record exit") {
      check(old, "Employee not found. Refresh and try again.");
      const exit = String(x.exit || "").trim();
      check(/^\d{4}-\d{2}-\d{2}$/.test(exit), "Enter the last working day.");
      old.exit = exit;
      old.active = false;
      old.exitReason = String(x.exitReason || "").trim();
      return;
    }
    if (a === "Reactivate") {
      check(old, "Employee not found. Refresh and try again.");
      old.exit = "";
      old.active = true;
      old.exitReason = "";
      return;
    }
    if (a === "Pay salary") {
      const employee = find("Employees", x.employee);
      check(employee, "Select an employee for the salary payment.");
      const month = String(x.month || "").trim();
      check(/^\d{4}-\d{2}$/.test(month), "Choose the salary month.");
      const amount = pos(x.amount, "Enter salary amount greater than zero.");
      check(!d.Payroll.some((payment) => payment.employeeId === employee.id && payment.month === month), `${employee.name} salary for ${month} is already recorded.`);
      d.Payroll.unshift({
        id,
        date,
        employeeId: employee.id,
        employee: employee.name,
        month,
        amount,
        note: String(x.note || "").trim(),
      });
      return;
    }
    add({
      name: x.name,
      phone: x.phone,
      bank: x.bank,
      account: x.account,
      ifsc: x.ifsc,
      job: x.job,
      amount: n(x.amount, 0, "Enter monthly salary of zero or more."),
      active: true,
      exit: "",
    });
  } else if (k === "Vehicles")
    add({
      name: master(x.vehicle, "Vehicle").name,
      type: x.type,
      litres: x.type === "Diesel" ? pos(x.litres, "Enter diesel litres greater than zero.") : 0,
      distance: x.type === "Diesel" ? n(x.distance, 0, "Enter distance in km (zero or more).") : 0,
      note: x.note,
      amount: pos(x.amount, "Enter expense amount greater than zero."),
    });
  else if (k === "Expenses") {
    if (a === "Mark paid") {
      check(old, "Expense not found. Refresh and try again.");
      old.paid = old.amount;
      old.paidOn = x.paidOn || date;
      return;
    }
    if (a === "Mark unpaid") {
      check(old, "Expense not found. Refresh and try again.");
      old.paid = 0;
      old.paidOn = "";
      return;
    }
    const trimmedName = String(x.name || "").trim();
    check(trimmedName, "Enter an expense description.");
    check(["Fixed", "EMI", "Extra"].includes(x.type), "Choose Fixed, EMI or Extra as the expense frequency.");
    const category = String(x.category || "Other").trim() || "Other";
    check(d.Masters.some((item) => item.type === "Expense" && item.name === category), "Choose an expense category from the list.");
    const amount = pos(x.amount, "Enter expense amount greater than zero.");
    const paidAmount = x.paidStatus === "Unpaid" ? 0 : amount;
    add({
      name: trimmedName,
      type: x.type,
      category,
      loan: x.loan || "",
      until: x.until || "",
      amount,
      paid: paidAmount,
      paidOn: paidAmount ? date : "",
      voucher: `EXP-${String(list.length + 1).padStart(4, "0")}`,
    });
  } else throw Error("Invalid module");

}
export const reportPeriods = [
  ["month", "This month"],
  ["3m", "Last 3 months"],
  ["6m", "Last 6 months"],
  ["range", "From–To"],
];
export const vehicleCategories = [
  "Diesel",
  "Maintenance",
  "Service",
  "Tyres",
  "Toll",
  "Insurance",
  "Driver allowance",
  "Other",
];
const monthNames = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];
const pad2 = (n) => String(n).padStart(2, "0");
const dayString = (value) =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)
    ? value.slice(0, 10)
    : "";
const monthStartOf = (date) => date.slice(0, 7) + "-01";
const monthLabel = (key) => {
  const [year, month] = key.split("-").map(Number);
  return `${monthNames[month - 1]} ${year}`;
};
function monthEndOf(key) {
  const [year, month] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
}
function shiftMonthStart(date, offset) {
  const [year, month] = date.slice(0, 7).split("-").map(Number);
  return new Date(Date.UTC(year, month - 1 + offset, 1)).toISOString().slice(0, 10);
}
export function periodRange(period, through, from) {
  const to = dayString(through) || new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  const preset = reportPeriods.some(([key]) => key === period) ? period : "month";
  let start;
  if (preset === "range") {
    const chosen = dayString(from);
    start = chosen && chosen <= to ? chosen : monthStartOf(to);
  } else {
    start = shiftMonthStart(to, preset === "3m" ? -2 : preset === "6m" ? -5 : 0);
  }
  const label =
    preset === "month"
      ? "This month"
      : preset === "3m"
        ? "Last 3 months"
        : preset === "6m"
          ? "Last 6 months"
          : `${start} to ${to}`;
  return { preset, from: start, to, label };
}
function monthRanges(period) {
  const out = [];
  let year = +period.from.slice(0, 4), month = +period.from.slice(5, 7);
  const endYear = +period.to.slice(0, 4), endMonth = +period.to.slice(5, 7);
  while (year < endYear || (year === endYear && month <= endMonth)) {
    const key = `${year}-${pad2(month)}`,
      start = key + "-01",
      end = monthEndOf(key);
    out.push({
      key,
      label: monthLabel(key),
      from: start > period.from ? start : period.from,
      to: end < period.to ? end : period.to,
    });
    month++;
    if (month > 12) {
      month = 1;
      year++;
    }
  }
  return out;
}
export const vehicleType = (type) =>
  type === "Repairs"
    ? "Maintenance"
    : vehicleCategories.includes(type)
      ? type
      : "Other";
export function profitAndLoss(d = {}, range) {
  const period = periodRange(range?.preset, range?.to || range?.from, range?.from);
  const saleValue = (row) => row.taxable ?? row.total ?? 0;
  const sales = (d.Sales || []).filter(
    (row) => row.date >= period.from && row.date <= period.to,
  );
  const payroll = d.Employees || [],
    expenses = d.Expenses || [],
    vehicles = d.Vehicles || [];
  const months = monthRanges(period).map((month) => {
    const monthSales = sales.filter(
      (row) => row.date >= month.from && row.date <= month.to,
    );
    const revenue = sum(monthSales, saleValue),
      cogs = sum(monthSales, (row) => row.cost || 0),
      salaries = sum(
        payroll.filter(
          (row) =>
            row.date <= month.to && employeeActiveInMonth(row, month.key),
        ),
        (row) => row.amount || 0,
      ),
      recurring = sum(
        expenses.filter(
          (row) =>
            row.type !== "Extra" &&
            row.date <= month.to &&
            (!row.until || row.until >= month.key),
        ),
        (row) => row.amount || 0,
      ),
      extra = sum(
        expenses.filter(
          (row) =>
            row.type === "Extra" &&
            row.date >= month.from &&
            row.date <= month.to,
        ),
        (row) => row.amount || 0,
      ),
      vehicle = sum(
        vehicles.filter(
          (row) => row.date >= month.from && row.date <= month.to,
        ),
        (row) => row.amount || 0,
      );
    return {
      key: month.key,
      label: month.label,
      from: month.from,
      to: month.to,
      revenue,
      cogs,
      grossProfit: round(revenue - cogs),
      salaries,
      recurring,
      extra,
      expenses: round(recurring + extra),
      vehicles: vehicle,
      netProfit: round(revenue - cogs - salaries - recurring - extra - vehicle),
    };
  });
  const total = (key) => sum(months, (month) => month[key] || 0);
  const revenue = total("revenue"),
    cogs = total("cogs"),
    grossProfit = total("grossProfit"),
    salaries = total("salaries"),
    recurring = total("recurring"),
    extra = total("extra"),
    expenseTotal = total("expenses"),
    vehicleTotal = total("vehicles"),
    netProfit = total("netProfit"),
    budget = round(salaries + expenseTotal + vehicleTotal);
  const expenseMap = new Map(),
    addExpense = (label, detail, amount) => {
      if (!(amount > 0)) return;
      const previous = expenseMap.get(label) || { label, detail, amount: 0 };
      previous.amount = round(previous.amount + amount);
      expenseMap.set(label, previous);
    };
  addExpense("Salaries", "Monthly payroll", salaries);
  const expenseGroups = new Map();
  for (const row of expenses) {
    const name = (row.name || row.type || "Expense").toString();
    let amount = 0;
    if (row.type === "Extra") {
      if (row.date >= period.from && row.date <= period.to)
        amount = row.amount || 0;
    } else {
      for (const month of months)
        if (row.date <= month.to && (!row.until || row.until >= month.key))
          amount += row.amount || 0;
    }
    if (!amount) continue;
    const key = `${name}::${row.type || "Expense"}`,
      previous = expenseGroups.get(key) || {
        label: name,
        detail:
          row.type === "Extra"
            ? "Extra expense"
            : row.type === "EMI"
              ? "EMI"
              : "Fixed expense",
        amount: 0,
      };
    previous.amount = round(previous.amount + amount);
    expenseGroups.set(key, previous);
  }
  for (const item of expenseGroups.values())
    addExpense(item.label, item.detail, item.amount);
  const vehicleGroups = new Map();
  for (const row of vehicles) {
    if (!(row.date >= period.from && row.date <= period.to)) continue;
    const type = vehicleType(row.type);
    vehicleGroups.set(
      type,
      round((vehicleGroups.get(type) || 0) + (row.amount || 0)),
    );
  }
  for (const [type, amount] of vehicleGroups)
    addExpense(
      type === "Maintenance" ? "Maintenance / repairs" : type,
      "Vehicle expense",
      amount,
    );
  const operatingTotal = sum([...expenseMap.values()], (item) => item.amount);
  const topExpenses = [...expenseMap.values()]
    .map((item) => ({
      ...item,
      share: operatingTotal ? round((item.amount / operatingTotal) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 6);
  const partyMap = new Map();
  for (const row of sales) {
    const name = row.customer || "Walk-in / unnamed",
      previous = partyMap.get(name) || {
        name,
        revenue: 0,
        cogs: 0,
        invoices: 0,
      };
    previous.revenue += saleValue(row);
    previous.cogs += row.cost || 0;
    previous.invoices += 1;
    partyMap.set(name, previous);
  }
  const topParties = [...partyMap.values()]
    .map((party) => {
      const partyRevenue = round(party.revenue),
        partyCogs = round(party.cogs);
      return {
        ...party,
        revenue: partyRevenue,
        cogs: partyCogs,
        grossProfit: round(partyRevenue - partyCogs),
        share: revenue ? round((partyRevenue / revenue) * 100) : 0,
      };
    })
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 6);
  return {
    range: period,
    sales,
    revenue,
    cogs,
    grossProfit,
    grossMargin: revenue ? round((grossProfit / revenue) * 100) : 0,
    salaries,
    recurring,
    extra,
    expenses: expenseTotal,
    vehicles: vehicleTotal,
    budget,
    netProfit,
    netMargin: revenue ? round((netProfit / revenue) * 100) : 0,
    months,
    topExpenses,
    topParties,
    outstanding: sum(
      (d.Sales || []).filter((row) => !row.date || row.date <= period.to),
      (row) => Math.max(0, (row.total || 0) - (row.paid || 0)),
    ),
  };
}
export function stockValue(d = {}) {
  const types = new Map((d.Masters || []).map((master) => [master.id, master.type]));
  const items = (d.Stock || [])
    .filter((row) => Number(row.qty) > 0)
    .map((row) => {
      const type = row.type || types.get(row.id) || "Other",
        category =
          type === "Product"
            ? "Finished food"
            : type === "Raw"
              ? "Raw material"
              : type === "Bag"
                ? "Packing material"
                : "Other stock",
        qty = Number(row.qty) || 0,
        cost = Number(row.cost) || 0;
      return {
        id: row.id,
        name: row.name || row.id,
        type,
        category,
        qty: round(qty),
        cost: round(cost),
        value: round(qty * cost),
      };
    })
    .sort((a, b) => b.value - a.value);
  const by = (type) => sum(items.filter((item) => item.type === type), (item) => item.value);
  const finished = by("Product"),
    raw = by("Raw"),
    packing = by("Bag"),
    other = sum(
      items.filter((item) => !["Product", "Raw", "Bag"].includes(item.type)),
      (item) => item.value,
    );
  return {
    items,
    finished,
    raw,
    packing,
    other,
    total: sum(items, (item) => item.value),
  };
}
export function vehicleReport(rows = [], range) {
  const period = range?.from && range?.to ? range : null;
  const entries = (rows || []).filter(
    (row) => !period || (row.date >= period.from && row.date <= period.to),
  );
  const total = sum(entries, (row) => row.amount || 0);
  const categories = vehicleCategories
    .map((type) => {
      const list = entries.filter((row) => vehicleType(row.type) === type);
      return { type, amount: sum(list, (row) => row.amount || 0), count: list.length };
    })
    .filter((category) => category.count)
    .map((category) => ({
      ...category,
      share: total ? round((category.amount / total) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
  const map = new Map();
  for (const row of entries) {
    const name = row.name || "Unassigned vehicle",
      previous = map.get(name) || {
        name,
        amount: 0,
        litres: 0,
        distance: 0,
        count: 0,
      };
    previous.amount += row.amount || 0;
    previous.litres += row.litres || 0;
    if (vehicleType(row.type) === "Diesel") previous.distance += row.distance || 0;
    previous.count += 1;
    map.set(name, previous);
  }
  const vehicles = [...map.values()]
    .map((vehicle) => ({
      ...vehicle,
      amount: round(vehicle.amount),
      litres: round(vehicle.litres),
      distance: round(vehicle.distance),
      kmpl: vehicle.litres ? round(vehicle.distance / vehicle.litres) : 0,
      share: total ? round((vehicle.amount / total) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
  const litres = round(sum(entries, (row) => row.litres || 0)),
    distance = round(
      sum(
        entries.filter((row) => vehicleType(row.type) === "Diesel"),
        (row) => row.distance || 0,
      ),
    );
  return {
    entries,
    categories,
    vehicles,
    total,
    litres,
    distance,
    kmpl: litres ? round(distance / litres) : 0,
  };
}
export function salesPlanner(d, day) {
  const planner = position(d, day),
    elapsed = Number(day.slice(8)),
    daysInMonth = new Date(
      Date.UTC(+day.slice(0, 4), +day.slice(5, 7), 0),
    ).getUTCDate(),
    pace = elapsed ? round(planner.revenue / elapsed) : 0;
  return {
    ...planner,
    day,
    month: day.slice(0, 7),
    elapsed,
    daysInMonth,
    pace,
    projected: round(pace * daysInMonth),
    coverage: planner.budget
      ? round(Math.min(100, (planner.revenue / planner.budget) * 100))
      : 0,
  };
}
export function position(d, date) {
  const month = date.slice(0, 7),
    current = (r) => r.date <= date && r.date.startsWith(month);
  const sales = (d.Sales || []).filter(current),
    revenue = sum(sales, (r) => r.taxable ?? r.total),
    salary = sum(
      (d.Employees || []).filter(
        (r) => r.date <= date && employeeActiveInMonth(r, month),
      ),
      (r) => r.amount,
    ),
    other = sum(
      (d.Expenses || []).filter((r) =>
        r.type === "Extra"
          ? current(r)
          : r.date <= date && (!r.until || r.until >= month),
      ),
      (r) => r.amount,
    ),
    fleet = sum((d.Vehicles || []).filter(current), (r) => r.amount);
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
