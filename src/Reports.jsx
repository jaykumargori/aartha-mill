import React from "react";
import { profitAndLoss, stockValue, vehicleReport, round } from "./model";

const money = (n) =>
  "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const rangeLabel = (range) =>
  range?.preset === "3m"
    ? "Last 3 months"
    : range?.preset === "6m"
      ? "Last 6 months"
      : range?.preset === "range"
        ? `${range.from} to ${range.to}`
        : "This month";

export function TopExpenses({ items = [], total = 0, range }) {
  return (
    <section className="card panel">
      <div className="panel-head">
        <div>
          <h3>Top expenses</h3>
          <p>
            {range ? `${rangeLabel(range)} · ` : ""}
            Biggest outflows in the selected period
          </p>
        </div>
        <span className="pill">{money(total)}</span>
      </div>
      {items.length ? (
        <div className="rank-list">
          {items.map((item) => (
            <div className="rank-row" key={item.label}>
              <div className="rank-main">
                <b>{item.label}</b>
                <small>{item.detail}</small>
              </div>
              <div className="rank-track" aria-hidden="true">
                <i
                  style={{
                    width: `${Math.max(2, Math.min(100, item.share || 0))}%`,
                  }}
                />
              </div>
              <div className="rank-amount">
                {money(item.amount)}
                <small>{Math.round(item.share || 0)}%</small>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="empty">No expenses recorded in this period.</p>
      )}
    </section>
  );
}

export function TopSellingParties({ items = [], total = 0, range }) {
  return (
    <section className="card panel">
      <div className="panel-head">
        <div>
          <h3>Top selling parties</h3>
          <p>
            {range ? `${rangeLabel(range)} · ` : ""}
            Revenue share and gross profit
          </p>
        </div>
        <span className="pill">{money(total)}</span>
      </div>
      {items.length ? (
        <div className="rank-list">
          {items.map((item) => (
            <div className="rank-row parties" key={item.name}>
              <div className="rank-main">
                <b>{item.name}</b>
                <small>
                  {item.invoices} invoice{item.invoices === 1 ? "" : "s"} · Gross
                  profit {money(item.grossProfit)}
                </small>
              </div>
              <div className="rank-track" aria-hidden="true">
                <i
                  style={{
                    width: `${Math.max(2, Math.min(100, item.share || 0))}%`,
                  }}
                />
              </div>
              <div className="rank-amount">
                {money(item.revenue)}
                <small>{Math.round(item.share || 0)}% share</small>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="empty">No sales invoices in this period.</p>
      )}
    </section>
  );
}

export function Reports({ d = {}, range }) {
  const q = profitAndLoss(d, range),
    stock = stockValue(d),
    operatingTotal = round(q.salaries + q.expenses + q.vehicles),
    statement = [
      ["Net sales", q.revenue, "line"],
      ["Cost of goods sold", -q.cogs, "line"],
      ["Gross profit", q.grossProfit, "subtotal"],
      ["Salaries", -q.salaries, "line"],
      ["Recurring & extra expenses", -q.expenses, "line"],
      ["Vehicle & maintenance", -q.vehicles, "line"],
      ["Net profit", q.netProfit, "total"],
    ];
  return (
    <div className="reports-page">
      <div className="info-strip report-actions-strip">
        <span>
          Showing {rangeLabel(range)} · {range.from} to {range.to}. Recurring
          salaries and Fixed / EMI expenses are counted in full for each month in
          the period; extra and vehicle expenses follow their dates.
        </span>
        <div className="register-tools">
          <button
            className="btn sm"
            type="button"
            onClick={() => {
              const escape = (v) => '"' + String(v ?? "").replace(/"/g, '""') + '"';
              const rows = [
                ["Metric", "Amount"],
                ...statement.map(([label, value]) => [label, value]),
                [],
                ["Month", "Sales", "COGS", "Gross profit", "Salaries", "Expenses", "Vehicles", "Net profit"],
                ...q.months.map((m) => [
                  m.label,
                  m.revenue,
                  m.cogs,
                  m.grossProfit,
                  m.salaries,
                  m.expenses,
                  m.vehicles,
                  m.netProfit,
                ]),
              ];
              const csv = rows.map((row) => row.map(escape).join(",")).join("\r\n");
              const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
              const a = document.createElement("a");
              a.href = url;
              a.download = "profit-and-loss.csv";
              document.body.appendChild(a);
              a.click();
              a.remove();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
            }}
          >
            Export P&amp;L CSV
          </button>
          <button className="btn sm" type="button" onClick={() => window.print()}>
            Print
          </button>
        </div>
      </div>
      <section className="card panel report-panel">
        <div className="panel-head">
          <div>
            <h3>Profit &amp; loss</h3>
            <p>
              {range.from} to {range.to} · {rangeLabel(range)}
            </p>
          </div>
          <span className={"pill" + (q.netProfit < 0 ? " unpaid" : "")}>
            Net margin {Math.round(q.netMargin)}%
          </span>
        </div>
        <div className="report-metrics">
          <div className="report-metric accent">
            <span>Net sales</span>
            <b>{money(q.revenue)}</b>
            <small>
              {q.sales.length} invoice{q.sales.length === 1 ? "" : "s"} in
              period
            </small>
          </div>
          <div className="report-metric">
            <span>Cost of goods sold</span>
            <b>{money(q.cogs)}</b>
            <small>Lot cost of invoiced goods</small>
          </div>
          <div className={"report-metric " + (q.grossProfit < 0 ? "bad" : "good")}>
            <span>Gross profit</span>
            <b>{money(q.grossProfit)}</b>
            <small>Margin {Math.round(q.grossMargin)}%</small>
          </div>
          <div className={"report-metric " + (q.netProfit < 0 ? "bad" : "good")}>
            <span>Net profit</span>
            <b>{money(q.netProfit)}</b>
            <small>After salaries, expenses and vehicles</small>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table report-table">
            <tbody>
              {statement.map(([label, value, kind]) => (
                <tr
                  key={label}
                  className={
                    kind === "total"
                      ? `total ${value < 0 ? "neg" : ""}`
                      : kind === "subtotal"
                        ? "total"
                        : ""
                  }
                >
                  <td>{label}</td>
                  <td>
                    {value < 0 ? "−" : ""}
                    {money(Math.abs(value))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {q.months.length > 1 && (
        <section className="card panel report-panel">
          <div className="panel-head">
            <div>
              <h3>Month by month</h3>
              <p>Sales and costs for each month in the period</p>
            </div>
          </div>
          <div className="table-wrap">
            <table className="data-table report-table">
              <thead>
                <tr>
                  <th>Month</th>
                  <th>Sales</th>
                  <th>COGS</th>
                  <th>Gross profit</th>
                  <th>Salaries</th>
                  <th>Expenses</th>
                  <th>Vehicles</th>
                  <th>Net profit</th>
                </tr>
              </thead>
              <tbody>
                {q.months.map((month) => (
                  <tr key={month.key}>
                    <td>{month.label}</td>
                    <td>{money(month.revenue)}</td>
                    <td>{money(month.cogs)}</td>
                    <td>{money(month.grossProfit)}</td>
                    <td>{money(month.salaries)}</td>
                    <td>{money(month.expenses)}</td>
                    <td>{money(month.vehicles)}</td>
                    <td className={month.netProfit < 0 ? "neg" : ""}>
                      {money(month.netProfit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      <div className="insight-grid">
        <TopExpenses
          items={q.topExpenses}
          total={operatingTotal}
          range={range}
        />
        <TopSellingParties
          items={q.topParties}
          total={q.revenue}
          range={range}
        />
      </div>
      <section className="card panel report-panel">
        <div className="panel-head">
          <div>
            <h3>Stock value report</h3>
            <p>
              Current stock at weighted cost · Finished food and raw material
              shown separately
            </p>
          </div>
          <span className="pill">Total {money(stock.total)}</span>
        </div>
        <div className="report-metrics">
          <div className="report-metric accent">
            <span>Finished Food Value</span>
            <b>{money(stock.finished)}</b>
            <small>Packed products available to sell</small>
          </div>
          <div className="report-metric">
            <span>Raw Material Value</span>
            <b>{money(stock.raw)}</b>
            <small>Raw grain and material in stock</small>
          </div>
          <div className="report-metric">
            <span>Packing material</span>
            <b>{money(stock.packing)}</b>
            <small>Empty bags in stock</small>
          </div>
          <div className="report-metric">
            <span>Total stock value</span>
            <b>{money(stock.total)}</b>
            <small>
              {stock.items.length} stocked item
              {stock.items.length === 1 ? "" : "s"}
            </small>
          </div>
        </div>
        {stock.items.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Category</th>
                  <th>Quantity</th>
                  <th>Cost ₹/unit</th>
                  <th>Value</th>
                </tr>
              </thead>
              <tbody>
                {stock.items.map((item) => (
                  <tr key={item.id}>
                    <td>{item.name}</td>
                    <td>{item.category}</td>
                    <td>{item.qty}</td>
                    <td>{money(item.cost)}</td>
                    <td>{money(item.value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty">No stock is available yet.</p>
        )}
      </section>
    </div>
  );
}

export function VehicleExpenseReport({ rows = [], range }) {
  const q = vehicleReport(rows, range),
    categoryAmount = (type) =>
      q.categories.find((category) => category.type === type)?.amount || 0;
  return (
    <section className="card panel vehicle-report-panel">
      <div className="panel-head">
        <div>
          <h3>Vehicle expense report</h3>
          <p>
            {rangeLabel(range)} · {range.from} to {range.to} · {q.entries.length}{" "}
            expense{q.entries.length === 1 ? "" : "s"}
          </p>
        </div>
        <span className="pill">{money(q.total)}</span>
      </div>
      <div className="report-metrics">
        <div className="report-metric accent">
          <span>Total vehicle spend</span>
          <b>{money(q.total)}</b>
          <small>All categories in period</small>
        </div>
        <div className="report-metric">
          <span>Diesel</span>
          <b>{q.litres.toLocaleString("en-IN")} L</b>
          <small>{money(categoryAmount("Diesel"))} fuel cost</small>
        </div>
        <div className="report-metric">
          <span>Average mileage</span>
          <b>{q.kmpl ? q.kmpl.toFixed(2) + " km/L" : "—"}</b>
          <small>{q.distance.toLocaleString("en-IN")} km logged</small>
        </div>
        <div className="report-metric">
          <span>Maintenance &amp; service</span>
          <b>
            {money(
              categoryAmount("Maintenance") + categoryAmount("Service"),
            )}
          </b>
          <small>Repairs and servicing</small>
        </div>
      </div>
      {q.categories.length ? (
        <div className="vehicle-report-cats">
          {q.categories.map((category) => (
            <div className="vehicle-cat" key={category.type}>
              <span>{category.type}</span>
              <b>{money(category.amount)}</b>
            </div>
          ))}
        </div>
      ) : (
        <p className="empty">No vehicle expenses recorded in this period.</p>
      )}
      {q.vehicles.length > 0 && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Vehicle</th>
                <th>Spend</th>
                <th>Share</th>
                <th>Diesel</th>
                <th>Distance</th>
                <th>km/L</th>
              </tr>
            </thead>
            <tbody>
              {q.vehicles.map((vehicle) => (
                <tr key={vehicle.name}>
                  <td>{vehicle.name}</td>
                  <td>{money(vehicle.amount)}</td>
                  <td>{Math.round(vehicle.share)}%</td>
                  <td>
                    {vehicle.litres
                      ? vehicle.litres.toLocaleString("en-IN") + " L"
                      : "—"}
                  </td>
                  <td>
                    {vehicle.distance
                      ? vehicle.distance.toLocaleString("en-IN") + " km"
                      : "—"}
                  </td>
                  <td>{vehicle.kmpl ? vehicle.kmpl.toFixed(2) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="module-note">
        Diesel litres, rate per litre and km per litre use the selected period.
        Repairs are grouped under Maintenance.
      </p>
    </section>
  );
}

export default Reports;
