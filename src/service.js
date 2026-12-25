import { init, apply, modules, removeLegacyBajra } from "./model.js";
const uid = () => crypto.randomUUID();
const requireOk = (test, message = "Access denied") => {
  if (!test) throw Error(message);
};
async function hash(password, salt) {
  requireOk(
    typeof password === "string" && password.length >= 10,
    "Use 10 or more characters",
  );
  const enc = new TextEncoder(),
    key = await crypto.subtle.importKey(
      "raw",
      enc.encode(password),
      "PBKDF2",
      false,
      ["deriveBits"],
    );
  return btoa(
    String.fromCharCode(
      ...new Uint8Array(
        await crypto.subtle.deriveBits(
          {
            name: "PBKDF2",
            salt: enc.encode(salt),
            iterations: 100000,
            hash: "SHA-256",
          },
          key,
          256,
        ),
      ),
    ),
  );
}
export async function handle(req, store, setup) {
  const reply = (body, cookie) =>
    Response.json(body, {
      headers: {
        "Cache-Control": "no-store",
        ...(cookie
          ? {
              "Set-Cookie":
                "mill=" +
                cookie +
                "; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800" +
                (req.url.startsWith("https") ? "; Secure" : ""),
            }
          : {}),
      },
    });
  try {
    requireOk(req.method === "POST" && req.headers.get("X-Mill") === "1");
    const { action, k, x = {}, version } = await req.json(),
      row = await store.read(),
      s = row ? JSON.parse(row.body) : { users: [], clients: [], sessions: [] };
    for (const client of s.clients || [])
      if (client.data) removeLegacyBajra(client.data);
    const token = req.headers
      .get("cookie")
      ?.match(/(?:^|; )mill=([\w-]+)/)?.[1];
    s.sessions = s.sessions.filter((t) => t.until > Date.now());
    let u = s.users.find(
        (v) => v.id === s.sessions.find((t) => t.token === token)?.user,
      ),
      cookie;
    async function create(client, role) {
      const id = uid();
      requireOk(
        x.login?.trim() && !s.users.some((v) => v.login === x.login),
        "Choose a unique login",
      );
      s.users.push({
        id,
        client,
        role,
        login: x.login,
        salt: id,
        hash: await hash(x.password, id),
        rights: x.rights || {},
      });
    }
    if (action === "setup") {
      requireOk(!row && setup && setup === x.key, "Invalid setup code");
      await create(null, "Owner");
    }
    if (action === "login" || action === "setup") {
      u = s.users.find((v) => v.login === x.login);
      requireOk(
        u && u.hash === (await hash(x.password, u.salt)),
        "Check login details",
      );
      cookie = uid();
      s.sessions.push({
        token: cookie,
        user: u.id,
        until: Date.now() + 28800000,
      });
    }
    if (action === "logout") {
      s.sessions = s.sessions.filter((t) => t.token !== token);
      u = null;
      cookie = "";
    }
    const c = s.clients.find((v) => v.id === u?.client),
      owner = u?.role === "Owner",
      admin = u?.role === "Admin";
    if (action === "backup") {
      requireOk(u && c, "Sign in to download a company backup");
      const backup = { schema: "aartha-mill-backup", format: 1, company: c };
      return new Response(JSON.stringify(backup, null, 2), { headers: { "Content-Type": "application/json", "Content-Disposition": "attachment; filename=aartha-mill-company.json", "Cache-Control": "no-store", ...(cookie ? { "Set-Cookie": "mill=" + cookie + "; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800" } : {}) } });
    }
    if (action === "restore") {
      requireOk(admin && c, "Only the mill administrator can restore a company");
      requireOk(row.version === version, "Data changed. Refresh before restoring.");
      const backup = x;
      requireOk(backup?.schema === "aartha-mill-backup" && backup.format === 1, "Invalid AARTHA Mill backup");
      const incoming = backup.company;
      requireOk(incoming?.id === c.id && incoming.data && Array.isArray(incoming.data.Masters), "This backup belongs to another company");
      c.data = incoming.data;
      c.name = incoming.name;
      c.city = incoming.city;
      c.phone = incoming.phone;
      c.mode = incoming.mode;
      await store.write(JSON.stringify(s), row.version);
      return reply({ ok: true }, cookie);
    }
    if (action === "post") {
      requireOk(
        u && row.version === version,
        "Data changed. Refresh before posting.",
      );
      if (owner && k === "Clients" && x.action === "Register offline mill") {
        const v = JSON.parse(x.record);
        requireOk(
          v.mode === "Local" &&
            typeof v.id === "string" &&
            /^[a-f0-9-]{36}$/.test(v.id) &&
            ["name", "city", "phone", "created"].every(
              (k) => typeof v[k] === "string" && v[k].length <= 160,
            ) &&
            Number.isInteger(v.users),
          "Use a local directory record",
        );
        const prior = s.clients.find((c) => c.id === v.id);
        requireOk(
          !prior || prior.offline,
          "This mill already has an account here",
        );
        const copy = {
          id: v.id,
          name: v.name,
          phone: v.phone,
          city: v.city,
          created: v.created,
          mode: "Local",
          offline: true,
          users: v.users,
        };
        if (prior) Object.assign(prior, copy);
        else s.clients.push(copy);
      } else if (owner) {
        requireOk(k === "Clients" && x.name?.trim());
        const id = uid();
        await create(id, "Admin");
        s.clients.push({
          id,
          name: x.name,
          phone: x.phone,
          city: x.city,
          mode: x.mode,
          created: new Date().toISOString().slice(0, 10),
          data: init(),
        });
      } else if (k === "Users") {
        requireOk(admin);
        if (x.id) {
          const user = s.users.find(
            (v) => v.id === x.id && v.client === c.id && v.role === "Staff",
          );
          requireOk(user);
          user.rights = x.rights;
        } else await create(c.id, "Staff");
      } else {
        const moduleKey = k === "Business" ? "Masters" : k;
        requireOk(admin || u.rights[moduleKey] === "Write");
        const date = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
        apply(c.data, k, x.action, x, uid(), date);
      }
    }
    if (action !== "read") {
      requireOk(["post", "login", "setup", "logout"].includes(action));
      await store.write(JSON.stringify(s), row?.version || 0);
    }
    if (!u) return reply({ setup: !row }, cookie);
    const publicUser = ({ login, role, rights, id }) => ({
      login,
      role,
      rights,
      id,
    });
    const result = {
      user: publicUser(u),
      version: (row?.version || 0) + (action === "read" ? 0 : 1),
      name: c?.name,
      mode: c?.mode,
      city: c?.city,
      phone: c?.phone,
    };
    if (owner)
      result.Clients = s.clients.map(({ data, ...v }) => ({
        ...v,
        users: v.offline
          ? v.users
          : s.users.filter((w) => w.client === v.id).length,
      }));
    else {
      const can = (k) => admin || ["Read", "Write"].includes(u.rights[k]);
      if (admin)
        result.Users = s.users.filter((v) => v.client === c.id).map(publicUser);
      for (const key of Object.keys(c.data))
        if (can(key))
          result[key] =
            key === "Employees" && !admin
              ? c.data[key].map(({ account, ifsc, ...r }) => ({
                  ...r,
                  account: account?.slice(-4),
                }))
              : c.data[key];
      if (can("Masters")) result.Business = c.data.Business || {};
      if (can("Employees")) result.Payroll = c.data.Payroll || [];
      if (can("Stock") || can("Mill") || can("Sales")) {
        result.FinishedLots = c.data.FinishedLots || [];
        result.StockLedger = c.data.StockLedger || [];
      }
      if (can("Purchase") || can("Quality")) result.StockLedger = c.data.StockLedger || [];
      if (!can("Sales") && can("Dispatch"))
        result.Sales = c.data.Sales.map(({ id, number, customer, total, kg }) => ({ id, number, customer, total, kg }));
      if (can("Quality") || can("Mill")) result.Lots = c.data.Lots;
      if (
        can("Masters") ||
        can("Sales") ||
        can("Quotations") ||
        can("Mill") ||
        can("Purchase") ||
        can("Vehicles") ||
        can("Dispatch") ||
        can("Quality") ||
        can("Expenses") ||
        can("Stock") ||
        can("Maintenance")
      )
        result.Masters = c.data.Masters.filter(
          (m) =>
            can("Masters") ||
            m.type === "Rate" ||
            ((can("Sales") || can("Dispatch") || can("Quotations")) && ["Customer", "Product", "Vehicle"].includes(m.type)) ||
            (can("Mill") && ["Raw", "Bag", "Product"].includes(m.type)) ||
            ((can("Purchase") || can("Quality")) && ["Raw", "Supplier"].includes(m.type)) ||
            ((can("Vehicles") || can("Maintenance")) && m.type === "Vehicle") ||
            (can("Expenses") && m.type === "Expense") ||
            (can("Stock") && ["Raw", "Bag", "Product"].includes(m.type)),
        );
      if (can("Mill") || can("Sales") || can("Quality") || can("Stock"))
        result.Stock = c.data.Stock.filter(
          (r) =>
            can("Stock") ||
            can("Mill") ||
            (can("Quality") && c.data.Masters.find((m) => m.id === r.id)?.type === "Raw") ||
            (can("Sales") && c.data.Masters.find((m) => m.id === r.id)?.type === "Product"),
        );
      if (can("Plant position") || can("Dashboard") || can("Reports"))
        result.summary = {
          Sales: c.data.Sales.map(({ number, date, total, taxable, cost, paid, customer, lines, name, kg }) => ({
            number,
            date,
            total,
            taxable,
            cost,
            paid,
            customer,
            lines,
            name,
            kg,
          })),
          Employees: (c.data.Employees || []).map(({ date, amount, exit }) => ({
            date,
            amount,
            exit,
          })),
          Expenses: (c.data.Expenses || []).map(({ date, amount, type, until, name, category, paid, paidOn, voucher }) => ({
            date,
            amount,
            type,
            until,
            name,
            category,
            paid,
            paidOn,
            voucher,
          })),
          Vehicles: c.data.Vehicles.map(({ date, amount, name, type, litres, distance }) => ({
            date,
            amount,
            name,
            type,
            litres,
            distance,
          })),
          Mill: c.data.Mill.map(({ closed, kg, kgOut, waste, total }) => ({
            closed,
            kg,
            kgOut,
            waste,
            total,
          })),
          Stock: c.data.Stock.map(({ id, name, qty, cost, base }) => ({
            id,
            name,
            qty,
            cost,
            base,
            type:
              c.data.Masters.find((master) => master.id === id)?.type || "Other",
          })),
        };
    }
    return reply(result, cookie);
  } catch (e) {
    return reply({ error: e.message });
  }
}
