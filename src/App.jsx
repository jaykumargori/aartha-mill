import {Board,Workspace,Register,Drawer} from './Workspace';import {logo} from './brand';
import Settings from './Settings';
import {LicenseReactivate} from './LicenseReactivate';
import {Reports, VehicleExpenseReport, rangeLabel} from './Reports';
import React, { useState, useEffect } from "react";
import { modules, position, price, rate, weight, sum, round, periodRange, lowStock } from "./model";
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
  Quotations: "New quotation",
  Dispatch: "New dispatch",
  Vehicles: "Vehicle expense",
  Maintenance: "Maintenance job",
  Stock: "Stock adjustment",
  Employees: "New employee",
  Expenses: "New expense",
  Users: "Add user",
  Clients: "Onboard mill",
};
function LookupSelect({ label, value, choices, onChange, optional = false }) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const selected = choices.find(([id]) => String(id) === String(value ?? ""));
  const matches = choices.filter(([id, name]) => !q || String(name).toLowerCase().includes(q));
  const shown = q ? matches : choices;
  const list = selected && !shown.some(([id]) => String(id) === String(selected[0])) ? [selected, ...shown] : shown;
  function commit(id) {
    onChange(id);
    setQuery("");
  }
  return (
    <label>
      {label}
      <input
        type="search"
        className="lookup"
        aria-label={`Search ${label.toLowerCase()}`}
        placeholder={`Search ${label.toLowerCase()}…`}
        autoComplete="off"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            setQuery("");
            return;
          }
          if (e.key !== "Enter") return;
          e.preventDefault();
          if (!matches.length) return;
          commit(matches[0][0]);
          const next = e.currentTarget.closest("label")?.nextElementSibling?.querySelector?.("input,select,textarea");
          next?.focus();
        }}
      />
      <span className="module-note" role="status">
        {q ? (matches.length ? `${matches.length} match${matches.length === 1 ? "" : "es"} for “${query.trim()}”` : `No matches for “${query.trim()}”`) : ""}
      </span>
      <select required={!optional} value={value ?? ""} onChange={(e) => commit(e.target.value)}>
        <option value="">{optional ? "None" : "Select…"}</option>
        {list.map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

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
    [period, setPeriod] = useState("month"),
    [from, setFrom] = useState(today().slice(0, 8) + "01"),
    [search, S] = useState(""),
    [dateFrom, setDateFrom] = useState(""),
    [dateTo, setDateTo] = useState(""),
    [lic, setLic] = useState(null);
  async function refreshLicense() {
    const bridge = typeof window !== "undefined" ? window.millDesktop : null;
    if (!bridge?.license) return null;
    try {
      const status = await bridge.license.status();
      setLic(status);
      return status;
    } catch {
      return null;
    }
  }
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

  useEffect(() => {
    const bridge = typeof window !== "undefined" ? window.millDesktop : null;
    if (!bridge?.license) return;
    let active = true;
    const load = async () => {
      try {
        const status = await bridge.license.status();
        if (active) setLic(status);
      } catch {}
    };
    load();
    const off = bridge.license.onChanged?.((status) => {
      if (active && status) setLic(status);
    });
    const timer = setInterval(load, 60000);
    const onFocus = () => load();
    window.addEventListener("focus", onFocus);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      if (typeof off === "function") off();
    };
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
        <LicenseReactivate bridge={window.millDesktop?.license} status={lic} onStatus={setLic} appEdition="Mill Edition"/>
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
    range = periodRange(period, day, from),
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
        lines: row.lines || (["Sales order", "New quotation"].includes(action) ? [{ count: 1, discount: 0, rate: 0 }] : []),
        paid: row.paid ?? 0,
        discount: 0,
        count: 1,
        workers: 1,
        mode: row.mode || "Cash",
        adjustment: "Write-off",
        paidStatus: row.paidStatus || "Paid",
        month: row.month || today().slice(0, 7),
        exit: row.exit || today().slice(0, 10),
        deductKg: 0,
        receiptId: "",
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
        .filter((r) => r.type === type && r.active !== false)
        .map((m) => [
          m.id,
          m.name +
            (stock(m.id)
              ? " · " + stock(m.id).qty + (type === "Bag" ? " pcs" : " kg")
              : ""),
        ]);
  function select(k, l, choices) {
    const choose = (v) => {
      if (k === "item" && page === "Sales")
        F({ ...f, item: v, rate: price(stock(v)?.cost || 0, margin) });
      else if (k === "item" && page === "Mill")
        F({ ...f, item: v, lot: "auto" });
      else set(k, v);
    };
    const searchable = ["customer", "supplier", "item", "material", "vehicle", "employee", "lot"].includes(k) && choices.length > 1;
    if (searchable)
      return (
        <LookupSelect
          key={k}
          label={l}
          value={f[k] || ""}
          choices={choices.map((v) => (Array.isArray(v) ? v : [v, v]))}
          onChange={choose}
        />
      );
    return (
      <label>
        {l}
        <select
          required
          value={f[k] || ""}
          onChange={(e) => choose(e.target.value)}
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
    if (a === "Deactivate master" || a === "Reactivate master")
      return (
        <p>
          {a === "Deactivate master" ? "Deactivate" : "Reactivate"}{" "}
          <b>{f.name}</b> in <b>{f.type}</b> masters? Deactivated masters stay
          on existing documents but cannot be selected for new entries.
        </p>
      );
    if (a === "Business details")
      return (
        <>
          <p>Used on tax invoices and printed documents.</p>
          {field("gstin", "GSTIN · 15 letters or numbers", "text", true)}
          {field("state", "State", "text", true)}
          {field("fssai", "FSSAI licence", "text", true)}
          {field("invoicePrefix", "Invoice prefix", "text", true, "INV")}
          {field("address", "Business address", "text", true)}
        </>
      );
    if (a === "Pay supplier") {
      const due = round((f.total || 0) - (f.paid || 0));
      return (
        <>
          <p>Outstanding payable <b>{money(due)}</b> to <b>{f.supplier}</b>.</p>
          {num("payAmount", "Payment ₹", false, due)}
          {select("mode", "Method", ["Cash", "Cheque", "NEFT", "RTGS", "UPI", "Card"])}
          {field("ref", "Reference", "text", true)}
        </>
      );
    }
    if (a === "Reject receipt") {
      const activeReceipts = (f.receipts || []).filter((r) => !r.reversed);
      return (
        <>
          {!activeReceipts.length && <p>No active receipt is available to reject.</p>}
          {activeReceipts.length > 0 && select("receiptId", "Receipt lot", activeReceipts.map((r) => [r.id || r.lot, `${r.lot || r.date} · ${r.kg} kg · ${money(r.total || r.actual * r.kg)}`]))}
          {field("reason", "Reason for rejection / return")}
          <p>Only an untouched lot can be rejected or returned. Stock and payable are reduced.</p>
        </>
      );
    }
    if (a === "Convert to order") {
      return (
        <>
          <p>Quotation #{f.number} · {f.customer} · <b>{money(f.total)}</b></p>
          {num("advance", "Advance received ₹", true, 0)}
          {select("mode", "Advance method", ["Cash", "Cheque", "NEFT", "RTGS", "UPI", "Card"])}
          {field("ref", "Advance reference", "text", true)}
        </>
      );
    }
    if (a === "Record advance") {
      const due = round((f.total || 0) - (f.advance || 0));
      return (
        <>
          <p>Order #{f.number} · balance before advance <b>{money(due)}</b>.</p>
          {num("advance", "Advance ₹", false, due)}
          {select("mode", "Method", ["Cash", "Cheque", "NEFT", "RTGS", "UPI", "Card"])}
          {field("ref", "Reference", "text", true)}
        </>
      );
    }
    if (a === "Create invoice") {
      return (
        <>
          <p>Create a tax invoice from order #{f.number} for <b>{f.customer}</b>. Recorded advance <b>{money(f.advance || 0)}</b> is set off automatically.</p>
          {field("due", "Credit due date", "date", true)}
        </>
      );
    }
    if (a === "Cancel document")
      return (
        <>
          {field("reason", "Cancellation reason")}
          <p>Invoiced documents cannot be cancelled.</p>
        </>
      );
    if (a === "Record exit")
      return (
        <>
          <p>Stop including <b>{f.name}</b> in monthly salary commitments after the exit month.</p>
          {field("exit", "Last working day", "date")}
          {field("exitReason", "Reason", "text", true)}
        </>
      );
    if (a === "Reactivate")
      return <p>Reactivate <b>{f.name}</b> as an active employee?</p>;
    if (a === "Pay salary")
      return (
        <>
          {select("employee", "Employee", (d.Employees || []).map((e) => [e.id, `${e.name} · ${money(e.amount)}/month`]))}
          {field("month", "Salary month", "month")}
          {num("amount", "Amount ₹")}
          {field("note", "Note", "text", true)}
        </>
      );
    if (a === "Mark paid" || a === "Mark unpaid")
      return (
        <p>
          {a === "Mark paid" ? "Mark this expense as paid?" : "Mark this expense as unpaid?"}{" "}
          <b>{f.name}</b> · {money(f.amount)}
        </p>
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
          <div className="invoice-head"><div><h2>{f.business?.name || d.name}</h2>{f.business?.address && <p>{f.business.address}</p>}{f.business?.gstin && <p>GSTIN {f.business.gstin}</p>}{f.business?.fssai && <p>FSSAI {f.business.fssai}</p>}</div><div><b>{f.tax > 0 ? "TAX INVOICE" : "INVOICE"}</b><p>{f.invoiceNo || "#" + f.number}</p><p>{f.date}</p></div></div>
          <h3>{f.customer}</h3>
          {f.customerGstin && <p>Customer GSTIN {f.customerGstin} · Place of supply {f.placeOfSupply || f.customerState}</p>}
          {(f.lines?.length ? f.lines : [{ name: f.name, count: f.count, kg: f.kg, rate: f.rate, discount: f.invoiceDiscount }]).map((line, index) => <p key={index}>{line.name} · {line.count} bags · {line.kg} kg × {money(line.rate)}{line.hsn ? ` · HSN ${line.hsn}` : ""}{line.gst ? ` · GST ${line.gst}%` : ""}<br/>Line discount {money(line.discount || 0)}{line.taxable != null ? ` · Taxable ${money(line.taxable)}` : ""}</p>)}
          <p>Discount {money(f.invoiceDiscount ?? f.discount)}</p>
          {f.taxable != null && <div className="invoice-tax"><p>Taxable value {money(f.taxable)}</p>{f.igst > 0 ? <p>IGST {money(f.igst)}</p> : <p>CGST {money(f.cgst || 0)} · SGST {money(f.sgst || 0)}</p>}<p>Tax total {money(f.tax || 0)}</p></div>}
          <h2>Total {money(f.total)}</h2>
          {(f.payments || []).map((v, i) => (
            <p key={i}>
              {v.date} · {v.mode} {v.ref} · {money(v.paid)}
            </p>
          ))}
          <b>
            Balance {money(f.total - f.paid)} · {f.due || "—"}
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
          {num("deductKg", "Acceptance deduction kg · dirt / moisture / shortage", true, 0)}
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
    if (a === "Complete" && page === "Maintenance") {
      return (
        <>
          <p>Complete <b>{f.asset}</b> · {f.type} {f.vendor ? "· " + f.vendor : ""}</p>
          {field("completed", "Completed date", "date", true, today().slice(0, 10))}
          {num("cost", "Final cost ₹", true, f.cost ?? 0)}
          {field("note", "Completion note", "text", true)}
        </>
      );
    }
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
                  "Expense",
                ])}
                {field("name", "Name · use 30KG suffix for packs")}
              </>
            )}
            {f.type === "Raw" ? (
              <p>
                Raw material cost comes from Purchase receipts and their landed
                cost per lot. No manual raw rate is needed.
              </p>
            ) : f.type === "Expense" ? (
              <p>Expense categories are used to group expenses and reports.</p>
            ) : (
              num(
                "amount",
                f.type === "Bag"
                  ? "Price per empty bag (₹)"
                  : "Rate / default value (₹)",
              )
            )}
            {f.id && f.type === "Bag" && num("qty", "Add empty bags to stock")}
            {["Customer", "Supplier"].includes(f.type) && (
              <>
                {field("gstin", "GSTIN (optional)", "text", true)}
                {field("state", "State (for GST place of supply)", "text", true)}
                {field("phone", "Phone (optional)", "text", true)}
                {field("address", "Address (optional)", "text", true)}
              </>
            )}
            {f.type === "Customer" && (
              <>
                {num("creditDays", "Credit days", true, 0)}
                {num("creditLimit", "Credit limit ₹ · 0 for no limit", true, 0)}
              </>
            )}
            {f.type === "Supplier" && num("paymentDays", "Payment due days", true, 0)}
            {f.type === "Product" && (
              <>
                {field("hsn", "HSN code (optional)", "text", true)}
                {num("gst", "GST %", true, 0)}
                {num("mrp", "MRP ₹ (optional)", true, 0)}
                {num("shelfLife", "Shelf life days (for expiry / FEFO)", true, 0)}
              </>
            )}
            {["Product", "Raw", "Bag"].includes(f.type) &&
              num("reorder", "Reorder / low-stock level", true, 0)}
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
      case "Sales": {
        const customer = ms.find((m) => m.id === f.customer);
        const interState = Boolean(
          d.Business?.state &&
            customer?.state &&
            d.Business.state.trim().toLowerCase() !== customer.state.trim().toLowerCase(),
        );
        const totals = (f.lines || []).reduce(
          (acc, line) => {
            const item = ms.find((m) => m.id === line.item);
            const kg = (weight(item?.name || "") || 0) * (+line.count || 0);
            const taxable = round(kg * (+line.rate || 0) - (+line.discount || 0));
            const tax = round(Math.max(0, taxable) * (Number(item?.gst) || 0) / 100);
            acc.taxable = round(acc.taxable + taxable);
            acc.tax = round(acc.tax + tax);
            return acc;
          },
          { taxable: 0, tax: 0 },
        );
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
            {customer && (customer.creditDays > 0 || customer.creditLimit > 0) && (
              <p className="module-note">
                Credit terms: {customer.creditDays || 0} days
                {customer.creditLimit > 0 ? ` · limit ${money(customer.creditLimit)}` : ""}
                {customer.gstin ? ` · GSTIN ${customer.gstin}` : ""}
              </p>
            )}
            <section>
              {f.lines.map((line, index) => (
                <div className="sale-line" key={index}>
                  {["Product", "Bags", "Selling ₹/kg", "Discount ₹"].map((label) => {
                    const key = { Product: "item", Bags: "count", "Selling ₹/kg": "rate", "Discount ₹": "discount" }[label];
                    const update = (value) => set("lines", f.lines.map((row, rowIndex) => rowIndex === index ? { ...row, [key]: value } : row));
                    if (key === "item") return <LookupSelect key={key} label="Product" value={line.item || ""} choices={opts("Product").filter(([id]) => stock(id)?.qty > 0)} onChange={(value) => update(value)} />;
                    return <label key={key}>{label}<input type="number" required min="0" step="any" value={line[key] ?? ""} onChange={(event) => update(event.target.value)} /></label>;
                  })}
                  {f.lines.length > 1 && <button type="button" onClick={() => set("lines", f.lines.filter((_, rowIndex) => rowIndex !== index))}>Remove line</button>}
                </div>
              ))}
              <button type="button" onClick={() => set("lines", [...f.lines, { count: 1, discount: 0, rate: 0 }])}>＋ Add product</button>
            </section>
            <h3>Net {money(totals.taxable)}</h3>
            <div className="tax-summary">
              <span>Taxable value <b>{money(totals.taxable)}</b></span>
              <span>{interState ? "IGST" : "CGST + SGST"} <b>{money(totals.tax)}</b></span>
              <span>Invoice total <b>{money(round(totals.taxable + totals.tax))}</b></span>
            </div>
            {payment}
            {field("due", "Credit due", "date", true)}
          </>
        );
      }
      case "Quotations": {
        const totals = (f.lines || []).reduce(
          (acc, line) => {
            const item = ms.find((m) => m.id === line.item);
            const kg = (weight(item?.name || "") || 0) * (+line.count || 0);
            const taxable = round(kg * (+line.rate || 0) - (+line.discount || 0));
            const tax = round(Math.max(0, taxable) * (Number(item?.gst) || 0) / 100);
            acc.taxable = round(acc.taxable + taxable);
            acc.tax = round(acc.tax + tax);
            return acc;
          },
          { taxable: 0, tax: 0 },
        );
        return (
          <>
            {!ms.some((m) => m.type === "Customer") && (
              <p>No customer is set up yet. Add a Customer in Masters before creating a quotation.</p>
            )}
            {select("customer", "Customer", opts("Customer"))}
            <section>
              {f.lines.map((line, index) => (
                <div className="sale-line" key={index}>
                  {["Product", "Bags", "Selling ₹/kg", "Discount ₹"].map((label) => {
                    const key = { Product: "item", Bags: "count", "Selling ₹/kg": "rate", "Discount ₹": "discount" }[label];
                    const update = (value) => set("lines", f.lines.map((row, rowIndex) => rowIndex === index ? { ...row, [key]: value } : row));
                    if (key === "item") return <LookupSelect key={key} label="Product" value={line.item || ""} choices={opts("Product")} onChange={(value) => update(value)} />;
                    return <label key={key}>{label}<input type="number" required min="0" step="any" value={line[key] ?? ""} onChange={(event) => update(event.target.value)} /></label>;
                  })}
                  {f.lines.length > 1 && <button type="button" onClick={() => set("lines", f.lines.filter((_, rowIndex) => rowIndex !== index))}>Remove line</button>}
                </div>
              ))}
              <button type="button" onClick={() => set("lines", [...f.lines, { count: 1, discount: 0, rate: 0 }])}>＋ Add product</button>
            </section>
            <h3>Net {money(totals.taxable)}</h3>
            <div className="tax-summary">
              <span>Taxable value <b>{money(totals.taxable)}</b></span>
              <span>GST <b>{money(totals.tax)}</b></span>
              <span>Quotation total <b>{money(round(totals.taxable + totals.tax))}</b></span>
            </div>
            {field("validUntil", "Valid until", "date", true)}
            {field("notes", "Notes / terms", "text", true)}
          </>
        );
      }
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
              "Maintenance",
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
      case "Stock":
        return (
          <>
            {select("item", "Stock item", ms.filter((m) => ["Raw", "Product", "Bag"].includes(m.type) && m.active !== false).map((m) => [m.id, `${m.name} · ${stock(m.id)?.qty ?? 0} available`]))}
            {select("adjustment", "Adjustment", ["Write-off", "Add stock"])}
            {num("qty", "Quantity", false, 1)}
            {f.adjustment === "Add stock" && num("cost", "Cost ₹/unit · leave blank for current cost", true)}
            {field("reason", "Reason")}
            {field("note", "Note", "text", true)}
            <p>Write-offs reduce stock with a reason. Added stock is valued at the cost entered or the current weighted cost.</p>
          </>
        );
      case "Maintenance":
        return (
          <>
            {field("asset", "Vehicle, machine or asset")}
            {select("type", "Type", ["Service", "Breakdown", "Repair", "Inspection"])}
            {field("dueDate", "Due date", "date", true)}
            {num("cost", "Estimated / actual cost ₹", true, 0)}
            {field("vendor", "Vendor / technician", "text", true)}
            {field("note", "Notes", "text", true)}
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
            {select("category", "Category", ms.filter((m) => m.type === "Expense" && m.active !== false).map((m) => m.name))}
            {select("type", "Frequency", ["Fixed", "EMI", "Extra"])}
            {f.type === "EMI" &&
              field("loan", "Lender, loan reference and principal")}
            {f.type !== "Extra" &&
              field("until", "Last month (optional)", "month", true)}
            {num("amount", "Amount ₹")}
            {select("paidStatus", "Payment status", ["Paid", "Unpaid"])}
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
    gstin: "GSTIN",
    customerGstin: "Customer GSTIN",
    placeOfSupply: "Place of supply",
    taxType: "Tax type",
    invoiceNo: "Invoice",
    invoiceNumber: "Invoice #",
    taxable: "Taxable",
    cgst: "CGST",
    sgst: "SGST",
    igst: "IGST",
    tax: "GST",
    category: "Category",
    paidOn: "Paid on",
    voucher: "Voucher",
    hsn: "HSN",
    gst: "GST %",
    mrp: "MRP",
    shelfLife: "Shelf life days",
    reorder: "Reorder level",
    creditDays: "Credit days",
    creditLimit: "Credit limit",
    paymentDays: "Payment days",
    advance: "Advance",
    validUntil: "Valid until",
    stage: "Stage",
    orderDate: "Order date",
    cancelReason: "Cancel reason",
    completed: "Completed",
    asset: "Asset",
    vendor: "Vendor",
    dueDate: "Due date",
    exit: "Last working day",
    exitReason: "Exit reason",
    state: "State",
    address: "Address",
    fssai: "FSSAI",
    invoicePrefix: "Invoice prefix",
  };
  const dateFilterPages = ["Sales", "Purchase", "Quotations", "Dispatch", "Maintenance", "Expenses", "Vehicles"],
    dateFilterEnabled = dateFilterPages.includes(page),
    periodScoped = (page === "Expenses" || page === "Vehicles")
      ? data.filter((r) => !r.date || (r.date >= range.from && r.date <= range.to))
      : data,
    scoped = dateFilterEnabled && (dateFrom || dateTo)
      ? periodScoped.filter((r) => {
          const d = String(r.date || "").slice(0, 10);
          return (!dateFrom || d >= dateFrom) && (!dateTo || d <= dateTo);
        })
      : periodScoped,
    low = lowStock(d);
  const rows = scoped.filter((r) =>
    JSON.stringify({
      ...r,
      number: r.number ? `#${r.number}` : undefined,
      balance: r.total != null ? r.total - r.paid : undefined,
      valuation: r.cost != null ? r.cost * r.qty : undefined,
      status:
        page === "Purchase"
          ? r.received
            ? "Received"
            : r.kg
              ? "Part received"
              : "Ordered"
          : page === "Mill"
            ? r.end
              ? "Completed"
              : "Running"
            : page === "Expenses"
              ? r.paid >= r.amount
                ? "Paid"
                : "Unpaid"
              : page === "Employees"
                ? r.active === false
                  ? "Exited"
                  : "Active"
                : page === "Masters"
                  ? r.active === false
                    ? "Inactive"
                    : "Active"
                  : r.status,
    }).toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <>
      <Workspace d={d} pages={pages} page={page} go={(m,s)=>{P(m);S(s)}} day={day} setDay={setDay} period={period} setPeriod={setPeriod} from={from} setFrom={setFrom} limit={today().slice(0,10)} logout={()=>send("logout")} license={lic} actions={<>
{page === "Clients" && action("Register offline mill")}
            {page === "Mill" && action("Calculator", { kg: 1 })}
            {titles[page] && write && action(titles[page])}

          {page==='Dashboard'&&['Purchase','Sales'].filter(m=>admin||d.user.rights[m]==='Write').map(m=><button className={m==='Sales'?'btn primary':'btn'} key={m} onClick={()=>{P(m);S('');open(titles[m])}}>＋ New {m==='Sales'?'Sale':m}</button>)}
</>}>
{page==='Settings'?<Settings d={d} send={send} license={lic} refreshLicense={refreshLicense}/>:page==='Dashboard'||page==='Plant position'?<Board d={d.summary} day={day} range={range} plant={page!=='Dashboard'} pages={pages} go={(m)=>{P(m);S("")}}/>:page==='Reports'?<Reports d={d.summary} range={range}/>:<>
{page==='Masters'&&<div className="info-strip">Update a bag to receive empty stock. New rates apply to future batches and orders. Deactivate old masters instead of deleting documents-linked records.</div>}
{page==='Masters'&&<section className="card panel business-panel"><div className="panel-head"><div><h3>Business &amp; tax profile</h3><p>Printed on tax invoices · GSTIN, state, invoice prefix and licence details</p></div>{write&&<button className="btn sm" type="button" onClick={()=>open("Business details", d.Business || {})}>Business details</button>}</div><div className="business-summary"><span><b>GSTIN</b>{d.Business?.gstin || "Not set"}</span><span><b>State</b>{d.Business?.state || "Not set"}</span><span><b>Invoice prefix</b>{d.Business?.invoicePrefix || "INV"}</span><span><b>FSSAI</b>{d.Business?.fssai || "Not set"}</span></div></section>}
{page==='Clients'&&<div className="info-strip">{data.filter(r=>r.mode==='Local').length} local · {data.filter(r=>r.mode==='Cloud').length} cloud</div>}
{page==='Vehicles'&&<>
                    <section className="card panel fleet">
                      <div className="panel-head">
                        <div>
                          <h3>Fleet spend · {rangeLabel(range)}</h3>
                          <p>{range.from} to {range.to} · per vehicle</p>
                        </div>
                        <span className="pill">{money(sum(data.filter((t) => t.date >= range.from && t.date <= range.to), (t) => t.amount))}</span>
                      </div>
                      {ms
                        .filter((m) => m.type === "Vehicle")
                        .map((v) => {
                          const logs = data.filter(
                              (t) =>
                                t.name === v.name &&
                                t.date >= range.from && t.date <= range.to,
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
                      {!ms.some((m) => m.type === "Vehicle") && <p className="empty">Add a vehicle master to track fleet spend.</p>}
                    </section>
                    <VehicleExpenseReport rows={data} range={range}/>
                  </>}
<Register key={page} page={page} data={scoped} rows={rows} search={search} S={S} dateFilterEnabled={dateFilterEnabled} dateFrom={dateFrom} setDateFrom={setDateFrom} dateTo={dateTo} setDateTo={setDateTo} details={record=>open('View',{record})} tools={r=><>{page === "Mill" &&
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
                                {r.active === false
                                  ? action("Reactivate master", r)
                                  : action("Deactivate master", r)}
                              </>
                            )}
                            {page === "Purchase" &&
                              !r.received &&
                              action("Receive", { ...r, receiveTons: round(r.tons - (r.kg || 0) / 1000) })}
                            {page === "Purchase" &&
                              (r.total || 0) > (r.paid || 0) &&
                              action("Pay supplier", r)}
                            {page === "Purchase" &&
                              (r.receipts || []).some((x) => !x.reversed) &&
                              action("Reject receipt", r)}
                            {page === "Quotations" &&
                              r.stage === "Quotation" &&
                              action("Convert to order", r)}
                            {page === "Quotations" &&
                              r.stage === "Order" && (
                                <>
                                  {action("Record advance", r)}
                                  {action("Create invoice", r)}
                                </>
                              )}
                            {page === "Quotations" &&
                              !["Invoiced", "Cancelled"].includes(r.stage) &&
                              action("Cancel document", r)}
                            {page === "Dispatch" && r.status !== "Delivered" && action("Deliver", r)}
                            {page === "Mill" && !r.end && action("Complete", r)}
                            {page === "Maintenance" &&
                              action("Update", r)}
                            {page === "Maintenance" &&
                              r.status !== "Completed" &&
                              action("Complete", r)}
                            {page === "Sales" &&
                              r.total > r.paid &&
                              action("Collect", { ...r, balancePaid: r.paid })}
                            {page === "Employees" && action("Update", r)}
                            {page === "Employees" &&
                              r.active !== false &&
                              action("Pay salary", {
                                employee: r.id,
                                amount: r.amount,
                                month: today().slice(0, 7),
                              })}
                            {page === "Employees" &&
                              r.active !== false &&
                              action("Record exit", r)}
                            {page === "Employees" &&
                              r.active === false &&
                              action("Reactivate", r)}
                            {page === "Expenses" &&
                              (r.paid >= r.amount
                                ? action("Mark unpaid", r)
                                : action("Mark paid", r))}
                            {page === "Users" &&
                              r.role === "Staff" &&
                              action("Permissions", r)}
                          </>
                        )}
                      </>} lots={page==='Quality'?d.Lots:undefined}/>
{page==='Stock'&&<>
  <section className="card panel">
    <div className="panel-head"><div><h3>Low stock alerts</h3><p>Items at or below their reorder level</p></div><span className={'pill '+(low.length?'unpaid':'paid')}>{low.length} item{low.length===1?'':'s'}</span></div>
    {low.length?<div className="table-wrap"><table className="data-table"><thead><tr><th>Item</th><th>Category</th><th>Available</th><th>Reorder level</th></tr></thead><tbody>{low.map((item)=><tr key={item.id}><td>{item.name}</td><td>{item.type}</td><td>{item.qty} {item.unit}</td><td>{item.reorder} {item.unit}</td></tr>)}</tbody></table></div>:<p className="empty">No low-stock alerts. Set reorder levels on masters to enable alerts.</p>}
  </section>
  <section className="card panel">
    <div className="panel-head"><div><h3>Finished lots · expiry &amp; FEFO</h3><p>Batch traceability and remaining quantities consumed first-expiry-first-out</p></div><span className="pill">{(d.FinishedLots||[]).filter((l)=>l.remaining>0).length} available</span></div>
    {(d.FinishedLots||[]).length?<div className="table-wrap"><table className="data-table"><thead><tr><th>Lot</th><th>Product</th><th>Batch</th><th>Made</th><th>Expiry</th><th>Remaining kg</th><th>Cost ₹/kg</th></tr></thead><tbody>{[...(d.FinishedLots||[])].sort((a,b)=>{const ax=a.expiry||'9999-12-31',bx=b.expiry||'9999-12-31';return ax.localeCompare(bx)||String(a.date).localeCompare(String(b.date));}).map((lot)=><tr key={lot.id}><td>{lot.name}</td><td>{lot.productName}</td><td>{lot.batchName}</td><td>{lot.date}</td><td>{lot.expiry||'—'}</td><td>{lot.remaining} / {lot.kg}</td><td>{money(lot.cost)}</td></tr>)}</tbody></table></div>:<p className="empty">Complete a batch in Mill to create finished lots.</p>}
  </section>
  <section className="card panel">
    <div className="panel-head"><div><h3>Stock ledger</h3><p>Latest receipts, production, sales, consumption and write-offs</p></div><span className="pill">{(d.StockLedger||[]).length} movements</span></div>
    {(d.StockLedger||[]).length?<div className="table-wrap"><table className="data-table"><thead><tr><th>Date</th><th>Item</th><th>Movement</th><th>Qty</th><th>Reference</th><th>Note</th></tr></thead><tbody>{(d.StockLedger||[]).slice(0,30).map((entry)=><tr key={entry.id}><td>{entry.date}</td><td>{entry.name}</td><td>{entry.type}</td><td>{entry.qty>0?'+':''}{entry.qty}</td><td>{entry.ref}</td><td>{entry.note||'—'}</td></tr>)}</tbody></table></div>:<p className="empty">Stock movements will appear here.</p>}
  </section>
</>}
{page==='Employees'&&<section className="card panel">
  <div className="panel-head"><div><h3>Payroll payments</h3><p>Recorded salary payments by month</p></div><span className="pill">{money(sum(d.Payroll||[],(p)=>p.amount))}</span></div>
  {(d.Payroll||[]).length?<div className="table-wrap"><table className="data-table"><thead><tr><th>Date</th><th>Employee</th><th>Salary month</th><th>Amount</th><th>Note</th></tr></thead><tbody>{(d.Payroll||[]).map((payment)=><tr key={payment.id}><td>{payment.date}</td><td>{payment.employee}</td><td>{payment.month}</td><td>{money(payment.amount)}</td><td>{payment.note||'—'}</td></tr>)}</tbody></table></div>:<p className="empty">No salary payments recorded yet.</p>}
</section>}
</>}
</Workspace>
{f&&<Drawer f={f} company={d.name||'AARTHA'} close={()=>F(null)} err={err} busy={busy} submit={e=>{e.preventDefault();if(!['View','Calculator','Batch price','Invoice','Directory record','Bank details'].includes(f.action))send('post',{...f,...Object.fromEntries(new FormData(e.target)),...(f.action==='Receive'?{tons:f.receiveTons}:{})},f.action==='Business details'?'Business':page)}}>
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
                                  "advancePayments",
                                  "business",
                                  "lots",
                                  "rights",
                                  "account",
                                  "ifsc",
                                  "receipts",
                                  "inputs",
                                ].includes(k) &&
                                !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v) &&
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
                          {["Sales", "Quotations"].includes(page) && r.lines?.map((line, index) => <span key={index}>{line.name}<b>{line.count} bags · {line.kg} kg · {money(line.rate)}/kg{line.taxable != null ? ` · Taxable ${money(line.taxable)} · GST ${money(line.tax || 0)}` : ""}</b></span>)}
                          {page === "Sales" && r.paid != null && <span>Received {money(r.paid)} · GST {money(r.tax || 0)}</span>}
                          {page === "Sales" && r.lines?.some((line) => line.lots?.length) && r.lines.flatMap((line) => line.lots || []).map((lot, index) => <span key={index}>FEFO lot {lot.name}<b>{lot.kg} kg · Expiry {lot.expiry || "—"} · {lot.batch}</b></span>)}
                          {page === "Purchase" && r.receipts?.map((receipt, index) => <span key={index}>Receipt {index + 1} · {receipt.lot || receipt.date}{receipt.reversed ? " · REJECTED" : ""}<b>{receipt.kg} kg · {money(receipt.actual)}/kg · {money(receipt.total)}</b>{receipt.rejectReason ? ` · ${receipt.rejectReason}` : ""}</span>)}
                          {page === "Mill" && r.inputs?.map((input, index) => <span key={index}>Input lot {input.name}<b>{input.kg} kg · {money(input.cost)}/kg</b></span>)}
                          {page === "Sales" && (
                            <span>Balance {money(r.total - r.paid)}</span>
                          )}
                        </React.Fragment>)}</div>:fields()}
</Drawer>}</>)}
