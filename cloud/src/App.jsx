import {Board,Workspace,Register,Drawer} from './Workspace';import {logo} from './brand';
import Settings from './Settings';
import React, { useState, useEffect } from "react";
import { modules, position, price, rate, weight, sum, round } from "./model";
import { millRequest } from "./transport";
const money = (n) =>
    "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 }),
  today = () => new Date(Date.now() + 19800000).toISOString().slice(0, 16);
const titles = {
  Masters: "New master",
  Purchase: "Purchase order",
  Quality: "Record lab test",
  Mill: "Start batch",
  Sales: "Sales order",
  Dispatch: "New dispatch",
  Vehicles: "Vehicle expense",
  Employees: "New employee",
  Expenses: "New expense",
  Users: "Add user",
  Clients: "Onboard mill",
};
export default function App() {
  const [d, D] = useState(null),
    [page, P] = useState(""),
    [f, F] = useState(null),
    [err, E] = useState(""),
    [busy, B] = useState(false),
    [folder, setFolder] = useState(typeof window !== "undefined" && window.millDesktop ? null : {}),
    [setupKey, setSetupKey] = useState(""),
    [folderBusy, setFolderBusy] = useState(false),
    [day, setDay] = useState(today().slice(0, 10)),
    [search, S] = useState("");
  async function send(action, x = {}, k = page) {
    B(true);
    E("");
    try {
      const v = await millRequest(action, x, k, d?.version);
      if (v.error) throw Error(v.error);
      D(v);
      F(null);
      if (action !== "post")
        P(
          v.Clients
            ? "Clients"
            : v.user?.role === "Admin"
              ? "Dashboard"
              : modules.find((m) =>
                  ["Read", "Write"].includes(v.user?.rights[m]),
                ) || "No modules",
        );
    } catch (e) {
      E(e.message);
    } finally {
      B(false);
    }
  }
  useEffect(() => {
    (async () => {
      if (window.millDesktop) {
        try {
          const selected = await window.millDesktop.folder();
          setFolder(selected || null);
          setSetupKey(selected ? await window.millDesktop.setupCode() : null);
        } catch (e) {
          E(e.message);
          return;
        }
      }
      await send("read");
    })();
  }, []);
  async function chooseFolder() {
    setFolderBusy(true);
    E("");
    try {
      const selected = await window.millDesktop.folder(true);
      if (selected) {
        setFolder(selected);
        setSetupKey(await window.millDesktop.setupCode());
        await send("read");
      }
    } catch (e) {
      E(e.message);
    } finally {
      setFolderBusy(false);
    }
  }
  if (!d) return <p>{err || "Opening AARTHA…"}</p>;
  const auth = (
    <>
      <label>
        Username
        <input name="login" required autoComplete="off" />
      </label>
      <label>
        Password
        <input
          type="password"
          name="password"
          required
          minLength={10}
          autoComplete="new-password"
        />
      </label>
    </>
  );
  if (!d.user)
    return (
      <div className="auth-screen"><div className="auth-brand"><img src={logo} alt="AARTHA"/></div>
        <form className="auth-card"
          onSubmit={(e) => {
            e.preventDefault();
            send(
              d.setup ? "setup" : "login",
              Object.fromEntries(new FormData(e.target)),
            );
          }}
        >
          <div className="eyebrow">Mill Edition</div>
          <h2>{d.setup ? "Set up owner" : "Welcome back"}</h2>
          {window.millDesktop && <div className="auth-data-path"><b>Computer data folder</b><p>{folder ? folder.name : "No folder connected"}</p><button className="btn sm" type="button" disabled={folderBusy} onClick={chooseFolder}>{folderBusy ? "Opening…" : folder ? "Reconnect / change folder" : "Choose data folder"}</button></div>}
          {window.millDesktop && !folder && <p className="module-note">Select a folder on this computer to open your local Mill workspace.</p>}
          {d.setup && (
            <label>
              Owner setup code
              <input required name="key" defaultValue={setupKey} readOnly={Boolean(setupKey)} />
            </label>
          )}
          {auth}
          <p>{err}</p>
          <button className="btn primary" disabled={busy || (window.millDesktop && !folder)}>{busy ? "Signing in…" : "Continue"}</button>
          {window.millDesktop && <p className="module-note">Your company data stays in the selected folder on this computer. Keep the setup code private.</p>}
        </form>
      </div>
    );
  const admin = d.user.role !== "Staff",
    write = admin || d.user.rights[page] === "Write",
    pages = d.Clients
      ? ["Clients"]
      : [
          ...modules.filter(
            (m) => admin || ["Read", "Write"].includes(d.user.rights[m]),
          ),
          ...(admin ? ["Users"] : []),
          "Settings",
        ],
    data = d[page] || [],
    ms = d.Masters || [],
    stock = (i) => d.Stock?.find((s) => s.id === i),
    margin = rate(d.Masters ? d : { Masters: [] }, "4"),
    set = (k, v) => F({ ...f, [k]: v }),
    open = (action, row = {}) => {
      E("");
      F({
        action,
        ...row,
        margin,
        start: row.start ?? today(),
        end: today(),
        lines: row.lines || (action === "Sales order" ? [{ count: 1, discount: 0, rate: 0 }] : []),
        paid: action === "Invoice" ? row.paid : 0,
        discount: 0,
        count: 1,
        workers: 1,
        units: 0,
        pause: 0,
        lot: "auto",
        extra: 0,
        diesel: 0,
        commission: 0,
        hamali: 0,
        freight: 0,
        litres: 0,
        qty: 0,
        amount: row.amount ?? 0,
        rights: row.rights || {},
      });
    };
  function field(k, label, type = "text", optional = false, initial) {
    return (
      <label>
        {label}
        <input
          type={type}
          required={!optional}
          min={type === "number" ? 0 : undefined}
          step="any"
          value={f[k] ?? initial ?? ""}
          onChange={(e) => set(k, e.target.value)}
        />
      </label>
    );
  }
  const num = (k, l, optional = false, initial) => field(k, l, "number", optional, initial),
    opts = (type) =>
      ms
        .filter((r) => r.type === type)
        .map((m) => [
          m.id,
          m.name +
            (stock(m.id)
              ? " · " + stock(m.id).qty + (type === "Bag" ? " pcs" : " kg")
              : ""),
        ]);
  function select(k, l, choices) {
    return (
      <label>
        {l}
        <select
          required
          value={f[k] || ""}
          onChange={(e) => {
            const v = e.target.value;
            if (k === "item" && page === "Sales")
              F({ ...f, item: v, rate: price(stock(v)?.cost || 0, margin) });
            else if (k === "item" && page === "Mill")
              F({ ...f, item: v, lot: "auto" });
            else set(k, v);
          }}
        >
          <option value="">Select…</option>
          {choices.map((v) => {
            const [id, name] = Array.isArray(v) ? v : [v, v];
            return (
              <option value={id} key={id}>
                {name}
              </option>
            );
          })}
        </select>
      </label>
    );
  }
  function fields() {
    const a = f.action,
      selectedLot =
        f.lot && f.lot !== "auto"
          ? (d.Lots || []).find((lot) => lot.id === f.lot)
          : null,
      payment = (
        <>
          {num("paid", "Received ₹ · 0 for credit")}
          {+f.paid > 0 && (
            <>
              {select("mode", "Method", [
                "Cash",
                "UPI",
                "Cheque",
                "NEFT",
                "RTGS",
                "Card",
              ])}
              {field("ref", "Reference", "text", true)}
            </>
          )}
        </>
      );
    if (a === "Delete master")
      return (
        <>
          <p>
            Delete <b>{f.name}</b> from <b>{f.type}</b> masters? This cannot be
            undone.
          </p>
          <p>
            Masters that still have stock, receipt lots or open purchase orders
            cannot be deleted. Built-in production rates can only be updated.
          </p>
        </>
      );
    if (a === "Directory record")
      return (
        <>
          <p>
            Copy this record into Register offline mill in the central owner
            directory. Repeat to refresh the recorded user count.
          </p>
          <textarea
            readOnly
            rows={8}
            style={{ width: "100%" }}
            onFocus={(e) => e.target.select()}
            value={JSON.stringify({
              id: f.id,
              name: f.name,
              city: f.city || "",
              phone: f.phone || "",
              created: f.created,
              mode: "Local",
              users: f.users,
            })}
          />
        </>
      );
    if (a === "Register offline mill")
      return field("record", "Paste directory record from local owner");
    if (a === "Invoice")
      return (
        <div className="invoice">
          <h2>{d.name}</h2>Invoice #{f.number} · {f.date}
          <h3>{f.customer}</h3>
          {(f.lines?.length ? f.lines : [{ name: f.name, count: f.count, kg: f.kg, rate: f.rate, discount: f.invoiceDiscount }]).map((line, index) => <p key={index}>{line.name} · {line.count} bags · {line.kg} kg × {money(line.rate)}<br/>Line discount {money(line.discount || 0)}</p>)}
          <p>Discount {money(f.invoiceDiscount)}</p>
          <h2>Total {money(f.total)}</h2>
          {f.payments.map((v, i) => (
            <p key={i}>
              {v.date} · {v.mode} {v.ref} · {money(v.paid)}
            </p>
          ))}
          <b>
            Balance {money(f.total - f.paid)} · {f.due}
          </b>
          <p>
            <button type="button" onClick={() => window.print()}>
              Print invoice
            </button>
          </p>
        </div>
      );
    if (a === "Collect")
      return (
        <>
          <h3>Due {money(f.total - f.balancePaid)}</h3>
          {payment}
        </>
      );
    if (a === "Receive")
      return (
        <>
          <p>Remaining {round(f.tons - (f.kg || 0) / 1000)} tonnes. Order charges are allocated across receipts by weight.</p>
          {num("receiveTons", "Received tonnes", false, round(f.tons - (f.kg || 0) / 1000))}
          {num("extra", "Additional delivery / other ₹")}
          <p>
            Base {money(f.rate)}/kg · Landed{" "}
            {money(
              f.rate + f.charges / (f.tons * 1000 || 1) + Number(f.extra) / (f.receiveTons * 1000 || 1),
            )}
            /kg
          </p>
        </>
      );
    if (a === "Deliver")
      return <p>Confirm gate-out and delivery for invoice #{f.invoice}. Stock was already issued when the sale was invoiced; this does not issue it again.</p>;
    if (a === "Calculator" || a === "Batch price") {
      const cost =
        f.batch?.find((l) => l.product === f.item)?.cost ??
        stock(f.item)?.cost ??
        0;
      return (
        <>
          {select(
            "item",
            f.batch ? "Batch output" : "Stock item",
            opts("Product").filter(([id]) =>
              f.batch ? f.batch.some((l) => l.product === id) : stock(id),
            ),
          )}
          {num("margin", "Margin on sales %")}
          {num("kg", "Quantity kg")}
          {f.item && f.margin >= 100 && <p>Margin must be below 100%.</p>}
          {f.item && f.margin < 100 && (
            <p>
              {f.batch ? "Batch" : "Weighted"} cost {money(cost)}/kg · Invested{" "}
              {money(cost * f.kg)} · Sell {money(price(cost, f.margin))}/kg ·
              Total {money(price(cost, f.margin) * f.kg)}
            </p>
          )}
        </>
      );
    }
    if (a === "Bank details")
      return (
        <section>
          <b>{f.name}</b>
          <p>{f.bank}</p>
          <p>Account {f.account}</p>
          <p>IFSC {f.ifsc}</p>
        </section>
      );
    if (a === "Complete") {
      const time =
        (Date.parse(f.end) - Date.parse(f.start)) / 36e5 - Number(f.pause || 0);
      const forecast =
        f.raw +
        time * f.wage * f.workers +
        f.units * f.power +
        Number(f.diesel) +
        Number(f.extra) +
        sum(f.lines, (l) => (stock(l.bag)?.cost || 0) * l.count);
      const output = sum(f.lines, (l) =>
        l.actual
          ? Number(l.actual)
          : l.count *
            (weight(ms.find((m) => m.id === l.product)?.name || "") || 0),
      );
      return (
        <>
          <p>
            Started {f.start?.replace("T", " ")} · Working hours{" "}
            {Number.isFinite(time) ? round(Math.max(0, time)) : "—"}
          </p>
          <label>
            Finished
            <input
              type="datetime-local"
              required
              min={f.start}
              value={f.end ?? ""}
              onChange={(e) => set("end", e.target.value)}
            />
          </label>
          {time <= 0 && (
            <p style={{ color: "var(--red)" }}>
              Finished must be later than Started plus Idle hours.
            </p>
          )}
          {field("pause", "Idle hours (optional)", "number", true)}
          {num("units", "Meter consumption · kWh")}
          {num("diesel", "Generator diesel ₹")}
          {num("extra", "Other batch cost ₹")}
          {f.lines.map((l, i) => {
            let update = (k, v) =>
              set(
                "lines",
                f.lines.map((o, j) => (j === i ? { ...o, [k]: v } : o)),
              );
            return (
              <section key={i}>
                {["Product", "Bag"].map((t) => (
                  <select
                    required
                    key={t}
                    value={l[t.toLowerCase()] || ""}
                    onChange={(e) => update(t.toLowerCase(), e.target.value)}
                  >
                    <option value="">{t}</option>
                    {opts(t).map(([id, name]) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                  </select>
                ))}
                <label>
                  Filled bags
                  <input
                    type="number"
                    min="1"
                    value={l.count}
                    onChange={(e) => update("count", e.target.value)}
                  />
                </label>
                <label>
                  Measured output kg · leave blank for nominal weight
                  <input
                    type="number"
                    step=".001"
                    min=".001"
                    value={l.actual || ""}
                    onChange={(e) => update("actual", e.target.value)}
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    set(
                      "lines",
                      f.lines.filter((_, j) => i !== j),
                    )
                  }
                >
                  Remove
                </button>
              </section>
            );
          })}
          <button
            type="button"
            onClick={() => set("lines", [...f.lines, { count: 1 }])}
          >
            + Flour, feed or grain
          </button>
          <p>
            Input {f.kg} kg · Output {output} kg · Waste {round(f.kg - output)}{" "}
            kg
          </p>
          {time > 0 && Number.isFinite(forecast) && (
            <p>
              {round(time)} hours · Projected cost {money(forecast)} ·{" "}
              {output ? money(forecast / output) + "/kg" : "Add output"}
            </p>
          )}
        </>
      );
    }
    switch (page) {
      case "Clients":
        return (
          <>
            {field("name", "Mill name")}
            {field("phone", "Contact")}
            {field("city", "Location")}
            {select("mode", "Installation", ["Local", "Cloud"])}
            <h3>Mill administrator</h3>
            {auth}
          </>
        );
      case "Users":
        return (
          <>
            {!f.id && auth}
            {modules.map((m) => (
              <label key={m}>
                {m}
                <select
                  value={f.rights[m] || "None"}
                  onChange={(e) =>
                    set("rights", { ...f.rights, [m]: e.target.value })
                  }
                >
                  <option>None</option>
                  <option>Read</option>
                  <option>Write</option>
                </select>
              </label>
            ))}
          </>
        );
      case "Masters":
        return (
          <>
            {!f.id && (
              <>
                {select("type", "Master", [
                  "Raw",
                  "Product",
                  "Bag",
                  "Customer",
                  "Supplier",
                  "Vehicle",
                ])}
                {field("name", "Name · use 30KG suffix for packs")}
              </>
            )}
            {f.type === "Raw" ? (
              <p>
                Raw material cost comes from Purchase receipts and their landed
                cost per lot. No manual raw rate is needed.
              </p>
            ) : (
              num(
                "amount",
                f.type === "Bag"
                  ? "Price per empty bag (₹)"
                  : "Rate / default value (₹)",
              )
            )}
            {f.id && f.type === "Bag" && num("qty", "Add empty bags to stock")}
          </>
        );
      case "Purchase":
        return (
          <>
            {!ms.some((m) => m.type === "Supplier") && (
              <p>
                No supplier is set up yet. Add a Supplier in Masters before
                creating a purchase order.
              </p>
            )}
            {!ms.some((m) => m.type === "Raw") && (
              <p>
                No raw material is set up yet. Add a Raw master in Masters
                before creating a purchase order.
              </p>
            )}
            {select("supplier", "Supplier", opts("Supplier"))}
            {field("source", "Mandi / origin")}
            {select("item", "Material", opts("Raw"))}
            {num("tons", "Tonnes")}
            {num("rate", "Price ₹/kg")}
            {num("commission", "Commission ₹")}
            {num("hamali", "Hamali ₹")}
            {num("freight", "Delivery ₹")}
          </>
        );
      case "Quality": {
        const testableLots = d.Lots.filter((lot) => lot.remaining > 0 && lot.status !== "Failed");
        return (
          <>
            {!testableLots.length && (
              <p>
                No receipt lots are available to test. Receive a purchase order
                first, or check that existing lots still have stock.
              </p>
            )}
            {select("lot", "Receipt lot", testableLots.map((lot) => [lot.id, `${lot.name} · ${ms.find((m) => m.id === lot.item)?.name} · ${lot.remaining} kg · ${lot.status}`]))}
            {select("result", "Test result", ["PASS", "DEVIATION", "FAIL"])}
            {num("moisture", "Moisture %")}
            {num("foreignMatter", "Foreign matter %")}
            {num("damaged", "Damaged grain %")}
            {field("actor", "Tested by")}
            {field("reviewer", "Reviewed by · different person")}
            {f.result === "DEVIATION" && select("reviewResult", "Deviation decision", [["RELEASE", "Release lot"], ["REJECT", "Reject lot"]])}
            {field("remarks", "Findings / reason", "text", f.result === "PASS")}
            <p>PASS releases within moisture ≤12%, foreign matter ≤0.5% and damaged grain ≤2%. DEVIATION and FAIL remain unavailable to production.</p>
          </>
        );
      }
      case "Mill":
        return (
          <>
            {!ms.some((m) => m.type === "Raw") && (
              <p>
                No raw material is set up yet. Add a Raw master in Masters
                before starting a batch.
              </p>
            )}
            {field("name", "Batch name")}
            {field("start", "Started", "datetime-local")}
            {select("item", "Raw stock", opts("Raw"))}
            {f.item && (
              <label>
                Raw lot
                <select
                  value={f.lot || "auto"}
                  onChange={(e) => set("lot", e.target.value)}
                >
                  <option value="auto">
                    Auto · oldest released lot first
                  </option>
                  {(d.Lots || [])
                    .filter(
                      (lot) =>
                        lot.item === f.item &&
                        lot.remaining > 0 &&
                        lot.status === "Released",
                    )
                    .map((lot) => (
                      <option key={lot.id} value={lot.id}>
                        {lot.name} · {lot.supplier} · {lot.remaining} kg ·{" "}
                        {money(lot.cost)}/kg
                      </option>
                    ))}
                </select>
              </label>
            )}
            {selectedLot && (
              <p>
                Using {selectedLot.name} landed cost{" "}
                {money(selectedLot.cost)}/kg · {selectedLot.remaining} kg
                remaining.
              </p>
            )}
            {num("kg", "Input kg")}
            {num("workers", "Workers")}
            <p>
              Starting consumes raw stock immediately at each selected lot's
              landed purchase cost.
            </p>
          </>
        );
      case "Sales":
        return (
          <>
            {!opts("Product").some(([id]) => stock(id)?.qty > 0) && (
              <p>
                No packed product is in stock. Complete a batch in Mill before
                creating a sales invoice.
              </p>
            )}
            {!ms.some((m) => m.type === "Customer") && (
              <p>
                No customer is set up yet. Add a Customer in Masters before
                creating a sales invoice.
              </p>
            )}
            {select("customer", "Customer", opts("Customer"))}
            <section>
              {f.lines.map((line, index) => (
                <div className="sale-line" key={index}>
                  {["Product", "Bags", "Selling ₹/kg", "Discount ₹"].map((label) => {
                    const key = { Product: "item", Bags: "count", "Selling ₹/kg": "rate", "Discount ₹": "discount" }[label];
                    const update = (value) => set("lines", f.lines.map((row, rowIndex) => rowIndex === index ? { ...row, [key]: value } : row));
                    return <label key={key}>{label}{key === "item" ? <select required value={line.item || ""} onChange={(event) => update(event.target.value)}><option value="">Select…</option>{opts("Product").filter(([id]) => stock(id)?.qty > 0).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select> : <input type="number" required min="0" step="any" value={line[key] ?? ""} onChange={(event) => update(event.target.value)} />}</label>;
                  })}
                  {f.lines.length > 1 && <button type="button" onClick={() => set("lines", f.lines.filter((_, rowIndex) => rowIndex !== index))}>Remove line</button>}
                </div>
              ))}
              <button type="button" onClick={() => set("lines", [...f.lines, { count: 1, discount: 0, rate: 0 }])}>＋ Add product</button>
            </section>
            <h3>
              Net{" "}
              {money(
                f.lines.reduce((total, line) => total + (weight(ms.find((m) => m.id === line.item)?.name || "") || 0) * (line.count || 0) * (line.rate || 0) - Number(line.discount || 0), 0),
              )}
            </h3>
            {payment}
            {field("due", "Credit due", "date", true)}
          </>
        );
      case "Dispatch":
        return (
          <>
            {!d.Sales.some((sale) => !d.Dispatch.some((dispatch) => dispatch.sale === sale.id)) && (
              <p>
                No undelivered sales invoice is ready for dispatch. Create a
                Sales invoice first.
              </p>
            )}
            {!ms.some((m) => m.type === "Vehicle") && (
              <p>
                No vehicle is set up yet. Add a Vehicle in Masters before
                creating a dispatch.
              </p>
            )}
            {select("sale", "Invoice", d.Sales.filter((sale) => !d.Dispatch.some((dispatch) => dispatch.sale === sale.id)).map((sale) => [sale.id, `#${sale.number} · ${sale.customer} · ${money(sale.total)}`]))}
            {select("vehicle", "Vehicle", opts("Vehicle"))}
            {field("driver", "Driver")}
            {field("phone", "Driver phone")}
            {field("reference", "Challan / e-way reference", "text", true)}
            {field("shipTo", "Delivery destination")}
          </>
        );
      case "Vehicles":
        return (
          <>
            {!ms.some((m) => m.type === "Vehicle") && (
              <p>
                No vehicle is set up yet. Add a Vehicle in Masters before
                adding vehicle expenses.
              </p>
            )}
            {select("vehicle", "Vehicle", opts("Vehicle"))}
            {select("type", "Category", [
              "Diesel",
              "Repairs",
              "Service",
              "Tyres",
              "Toll",
              "Insurance",
              "Driver allowance",
              "Other",
            ])}
            {f.type === "Diesel" && (
              <>
                {num("litres", "Litres")}
                {num("distance", "Distance since last refill · km")}
                {f.litres > 0 && (
                  <p>
                    {money((f.amount || 0) / f.litres)}/litre ·{" "}
                    {round((f.distance || 0) / f.litres)} km/litre
                  </p>
                )}
              </>
            )}
            {num("amount", "Expense ₹")}
            {field("note", "Details")}
          </>
        );
      case "Employees":
        return (
          <>
            {field("name", "Worker")}
            {field("job", "Role")}
            {field("phone", "Phone")}
            {num("amount", "Monthly salary ₹")}
            {field("bank", "Bank")}
            {field("account", "Account number")}
            {field("ifsc", "IFSC")}
          </>
        );
      case "Expenses":
        return (
          <>
            {field("name", "Description")}
            {select("type", "Frequency", ["Fixed", "EMI", "Extra"])}
            {f.type === "EMI" &&
              field("loan", "Lender, loan reference and principal")}
            {f.type !== "Extra" &&
              field("until", "Last month (optional)", "month", true)}
            {num("amount", "Amount ₹")}
          </>
        );
    }
  }
  const action = (title, row) => (
    <button className={titles[page]===title?"btn primary":"btn sm"} type="button" onClick={() => open(title, row)}>
      {titles[page]===title?'＋ ':''}{title}
    </button>
  );
  const labels = {
    qty: "Quantity",
    actual: "Landed ₹/kg",
    cost: page === "Stock" ? "Weighted cost ₹/unit" : "Cost ₹",
    base: "Base ₹/unit",
    kgOut: "Packed kg",
    raw: "Raw cost ₹",
    tons: "Ordered tonnes",
    rate: "₹/kg",
    charges: "Charges ₹",
    amount: "Amount",
    total: "Total ₹",
    paid: "Paid ₹",
    waste: "Waste kg",
    until: "Through",
    power: "₹/kWh",
    wage: "₹/worker hour",
    units: "kWh",
    offline: "Offline record",
  };
  const rows = data.filter((r) =>
    JSON.stringify({ ...r, number: r.number ? `#${r.number}` : undefined, balance: r.total != null ? r.total - r.paid : undefined, valuation: r.cost != null ? r.cost * r.qty : undefined, status: page === "Purchase" ? r.received ? "Received" : "Ordered" : page === "Mill" ? r.end ? "Completed" : "Running" : undefined }).toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <>
      <Workspace d={d} pages={pages} page={page} go={(m,s)=>{P(m);S(s)}} day={day} setDay={setDay} limit={today().slice(0,10)} logout={()=>send("logout")} actions={<>
{page === "Clients" && action("Register offline mill")}
            {page === "Mill" && action("Calculator", { kg: 1 })}
            {titles[page] && write && action(titles[page])}

          {page==='Dashboard'&&['Purchase','Sales'].filter(m=>admin||d.user.rights[m]==='Write').map(m=><button className={m==='Sales'?'btn primary':'btn'} key={m} onClick={()=>{P(m);S('');open(titles[m])}}>＋ New {m==='Sales'?'Sale':m}</button>)}
</>}>
{page==='Settings'?<Settings d={d} send={send}/>:page==='Dashboard'||page==='Plant position'?<Board d={d.summary} day={day} plant={page!=='Dashboard'}/>:<>
{page==='Masters'&&<div className="info-strip">Update a bag to receive empty stock. New rates apply to future batches and orders.</div>}
{page==='Clients'&&<div className="info-strip">{data.filter(r=>r.mode==='Local').length} local · {data.filter(r=>r.mode==='Cloud').length} cloud</div>}
{page==='Vehicles'&&<section className="card panel fleet">
                    <h3>Monthly fleet spend</h3>
                    {ms
                      .filter((m) => m.type === "Vehicle")
                      .map((v) => {
                        const logs = data.filter(
                            (t) =>
                              t.name === v.name &&
                              t.date.startsWith(day.slice(0, 7)) && t.date<=day,
                          ),
                          fuel = sum(logs, (t) => t.litres);
                        return (
                          <div key={v.id} className="row">
                            <b>{v.name}</b>
                            {money(sum(logs, (t) => t.amount))} · {fuel} L ·{" "}
                            {fuel
                              ? round(sum(logs, (t) => t.distance || 0) / fuel)
                              : 0}{" "}
                            km/L
                          </div>
                        );
                      })}
                  </section>}
<Register key={page} page={page} data={data} rows={rows} search={search} S={S} details={record=>open('View',{record})} tools={r=><>{page === "Mill" &&
                          r.end &&
                          action("Batch price", {
                            kg: r.lines[0].kg,
                            item: r.lines[0].product,
                            batch: r.lines,
                          })}
                        {page === "Employees" &&
                          admin &&
                          action("Bank details", r)}
                        {page === "Clients" &&
                          r.mode === "Local" &&
                          !r.offline &&
                          action("Directory record", r)}
                        {page === "Sales" &&
                          action("Invoice", {
                            ...r,
                            invoiceDiscount: r.discount,
                          })}
                        {write && (
                          <>
                            {page === "Masters" && (
                              <>
                                {action("Update", r)}
                                {action("Delete master", r)}
                              </>
                            )}
                            {page === "Purchase" &&
                              !r.received &&
                              action("Receive", { ...r, receiveTons: round(r.tons - (r.kg || 0) / 1000) })}
                            {page === "Dispatch" && r.status !== "Delivered" && action("Deliver", r)}
                            {page === "Mill" && !r.end && action("Complete", r)}
                            {page === "Sales" &&
                              r.total > r.paid &&
                              action("Collect", { ...r, balancePaid: r.paid })}
                            {page === "Users" &&
                              r.role === "Staff" &&
                              action("Permissions", r)}
                          </>
                        )}
                      </>} lots={page==='Quality'?d.Lots:undefined}/></>}
</Workspace>
{f&&<Drawer f={f} company={d.name||'AARTHA'} close={()=>F(null)} err={err} busy={busy} submit={e=>{e.preventDefault();if(!['View','Calculator','Batch price','Invoice','Directory record','Bank details'].includes(f.action))send('post',{...f,...Object.fromEntries(new FormData(e.target)),...(f.action==='Receive'?{tons:f.receiveTons}:{})})}}>
{f.action==='View'?<div className="details">{[f.record].map(r=><React.Fragment key={r.id}>{Object.entries(r)
                            .filter(
                              ([k, v]) =>
                                ![
                                  "id",
                                  "name",
                                  "type",
                                  "login",
                                  "role",
                                  "item",
                                  "lines",
                                  "payments",
                                  "rights",
                                  "account",
                                  "ifsc",
                                  "receipts",
                                  "inputs",
                                ].includes(k) &&
                                v !== "" &&
                                (v === null || typeof v !== "object"),
                            )
                            .map(([k, v]) => (
                              <span key={k}>
                                {labels[k] || k[0].toUpperCase() + k.slice(1)}{" "}
                                <b>
                                  {typeof v === "number"
                                    ? k === "amount"
                                      ? page === "Masters" && r.type === "Raw"
                                        ? "From purchase"
                                        : money(v)
                                      : round(v)
                                    : v}
                                </b>
                              </span>
                            ))}
                          {page === "Stock" && (
                            <span>
                              {ms.find((m) => m.id === r.id)?.type === "Bag" ||
                              r.name.match(/^\d+KG$/)
                                ? "Empty bags"
                                : "kg"}{" "}
                              · {money(r.cost * r.qty)}
                            </span>
                          )}
                          {page === "Mill" && r.end && (
                            <span>
                              Yield {round((100 * r.kgOut) / r.kg)}% ·{" "}
                              {money(r.total / r.kgOut)}/kg
                            </span>
                          )}
                          {r.account && (
                            <span>Account ••••{r.account.slice(-4)}</span>
                          )}
                          {page === "Mill" && r.lines?.map((l, i) => (
                            <span key={i}>
                              {l.name} × {l.count} · {l.kg} kg · {money(l.cost)}
                              /kg · {money(l.bags)} bags
                            </span>
                          ))}
                          {page === "Sales" && r.lines?.map((line, index) => <span key={index}>{line.name}<b>{line.count} bags · {line.kg} kg · {money(line.rate)}/kg</b></span>)}
                          {page === "Purchase" && r.receipts?.map((receipt, index) => <span key={index}>Receipt {index + 1} · {receipt.lot || receipt.date}<b>{receipt.kg} kg · {money(receipt.actual)}/kg · {money(receipt.total)}</b></span>)}
                          {page === "Mill" && r.inputs?.map((input, index) => <span key={index}>Input lot {input.name}<b>{input.kg} kg · {money(input.cost)}/kg</b></span>)}
                          {page === "Sales" && (
                            <span>Balance {money(r.total - r.paid)}</span>
                          )}
                        </React.Fragment>)}</div>:fields()}
</Drawer>}</>)}
