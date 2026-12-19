# AARTHA Mill • pilot

Run from this folder with Node 22.22+ and the included local browser bundle.

- `npm run preview` starts a disposable sample on http://127.0.0.1:4177. Sign in with mill / sample-mill-1 or owner / sample-owner-1. Restarting clears the sample. Use fictional data only.
- `npm start` starts a separate localhost installation on port 4176 with mill.sqlite in the current directory. Use the terminal setup code once to create an owner, then onboard a mill and sign in with its administrator credentials. No cloud credentials are required. Keep this file private. It includes personnel and business data in plaintext.
- `npm test` runs the transaction and access checks in memory.
- With the disposable preview running and Playwright installed, `npm run test:ui` checks all Mill screens, quality lots, receipt and invoice details, multi-line sales, dispatch, search, sorting, drawers, filters, charts and mobile layouts. Set `PLAYWRIGHT_CORE` to use an existing `playwright-core` installation.
- Dashboard charts include live revenue bars, product and customer mix, and monthly target comparisons. Hover or keyboard-focus chart elements for detailed values. All values respect the selected date and company permissions.
- Settings provides local/cloud installation status, company-scoped backup download/restore, and software update information with release history. Local mode uses `mill.sqlite` on this computer and does not automatically synchronize to cloud. Packaged updates are manual and do not alter company data automatically.
- To rebuild the local client, install the dependencies inside local with Bun and run `sh build-local.sh` from the project root. Set `ESBUILD` if esbuild is installed elsewhere.

## Operator walkthrough

1. Set electricity per kWh, wages per worker-hour and the default gross margin in Masters. The initial 8, 80 and 20 are sample settings. Add suppliers, customers and vehicles. Update each empty bag master with the cost and quantity received. Use the stock register to check available counts.
2. Purchase orders use tonnes and ₹/kg. Receive in full or in parts at actual weight. Commission, hamali and freight are allocated by received weight; each receipt creates a traceable lot and can add delivery charges. New raw lots begin on quality hold. Quality releases passing lots; failed lots cannot be consumed and deviations require different tester/reviewer names. Existing pre-lot stock remains available as legacy stock.
3. Starting a run immediately consumes raw kg at weighted landed cost. Completion takes elapsed time less idle hours, worker count, meter units, generator spend and other costs. Enter full bags per product including cattle feed. Measured net weight must agree with nominal pack weight. Waste equals input less all packed outputs. Output rows share processing cost by weight and carry their own bag cost. The run calculator uses batch cost. The general calculator uses weighted stock cost. Margin is a percentage of sales.
4. Saving a sale invoices one or more packed SKUs and issues stock immediately. Each line has bags, selling rate and discount in rupees. Enter zero received for full credit, collect the balance later, and print from Invoice. Dispatch links one vehicle and destination to each invoice; gate-out does not issue stock again. This is a basic commercial printout without tax calculation.
5. Employee salaries are monthly commitments, independent of the batch labour rate. The plan includes full recurring expenses and EMI through the specified month, one-off extras and vehicle outflows. The remaining target excludes today and includes all remaining calendar days. Invoiced sales count even on credit. Gross profit already reflects production labour. Do not subtract salaries again without reconciling labour.
6. Staff grants are assigned per module. Write includes read. The sales and production screens necessarily include relevant stock and pricing. Dashboard and Plant position expose financial summaries. Payroll bank details are reserved for the mill administrator. Keep reporting grants limited accordingly.
7. A platform owner can create accounts in the current installation. Local and Cloud labels describe the client. Storage is determined by where the server runs. For a disconnected installation use Directory record in its local owner account and Register offline mill in the central owner account. Refresh with another copy when counts change. Only identity, contact, location, mode, creation date and user count travel. No background sync. The directory record is manually supplied and should be verified.

## Cloud pilot

The cloud folder contains TanStack Start, Cloudflare Workers and Drizzle D1 configuration. src at project root is authoritative. From cloud install with Bun, then run sh build.sh to refresh the source and build. Bind DB to a dedicated D1 instance with schema.sql applied, replace the placeholder ID in wrangler.jsonc, and supply SETUP_KEY as a Worker secret before deployment. No live account or database is supplied. Never publish the local preview.

The pilot uses one versioned JSON snapshot per installation, including sessions. Concurrent changes can require a refresh. This limits scale and is unsuitable for production. Before real data, separate tenant tables and sessions, add backups and restore tests, harden authentication, protect payroll data, and validate cancellation, partial receipts, multi-item invoicing, rounding and tax rules. There is no automatic cloud replication or migration of an existing AARTHA company.

## Validation

The included cloud/dist was built from the supplied sources using locally available packages and Vite 8.1.5. A fresh dependency install and the native Cloudflare runtime were not verified. Run `node cloud/check.mjs` for the bundled TanStack server check with a SQLite-based D1 test double. Use Node 22.22 or newer. A hosted D1 database, real client data and deployment were not used.

## Desktop releases and software updates

- `npm run desktop` opens the Electron development shell. `npm run build:mac` creates a signed-ad-hoc macOS DMG; `npm run build:windows` creates the Windows NSIS installer. `node tests/verify.cjs` verifies embedded app and updater sources.
- Main-branch CI runs the workflow in `.github/workflows/check.yml`. It tests the app, builds desktop installers, signs `update.json` with `AARTHA_MILL_UPDATE_SIGNING_KEY`, and publishes a private release named `mill-main-<commit>`.
- Mill is currently an unbundled source directory, not a Git checkout. Before enabling CI, create a `main` Git branch for `aartha-mill`, set `MILL_RELEASE_BASELINE` to the first release commit in the workflow environment, and keep the release source and update public key in the same repository. The updater reads the latest release manifest from `jaykumargori/aartha-business-suite` as currently configured; change `repo` in `platforms/desktop/updates.cjs` if Mill gets its own repository.
- The desktop Settings → Software updates screen downloads and verifies the signed manifest and installer SHA-256. It creates a verified recovery copy of `mill.sqlite`, records a recovery marker, opens the installer and quits. Startup refuses to open records if either the workspace or recovery copy changed.
- Set the CI signing secret once. Never commit the private signing key, workspace database, release packages, or recovery copies. `platforms/desktop/update-public.pub` is the public verification key. Windows remains unsigned; macOS is ad-hoc signed rather than notarized, so the OS may still warn on first launch.
- `npm run test:updates` verifies manifest signatures, rollback/tamper rejection, recovery integrity, cancellation and installer handoff on Windows/macOS. The live GitHub release and private signing secret are not included in this workspace.
