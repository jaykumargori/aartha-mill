# AARTHA Mill • decisions for Deepjyoti

The 18 December proposal quotes ₹1,80,000 plus GST for a wider ERP. This pilot uses the meeting scope. The estimate is the other vendor’s offer, not an AARTHA quote. No vendor code, customer records or identities are included in this project.

## How the reference roles map to the smaller edition

These are permission suggestions. The administrator assigns read or write per module. Write includes read. Supporting screens may show connected records. Giving Mill access exposes costs, so the demo’s operator cost restrictions need a separate field-level policy before rollout.

| Demo responsibility | Observation from the role audit or proposal | Pilot recommendation |
|---|---|---|
| Administrator | Users, plants and recorded actions | Mill admin manages company staff. A separate AARTHA owner sees client details. |
| Plant head | Monitors yield and approvals | Read Dashboard, Plant position, Stock, Mill, Sales and Purchase. No separate approval queue. |
| Purchase executive | Captures supplier, expected delivery and order lines | Write Purchase, read Masters. Orders have one raw material. |
| Purchase manager | Pending order had approval and rejection actions | Write Purchase and Masters. No separate approval step in the pilot. |
| Weighbridge | Gate entries included commission and freight. Payable amounts appeared on 13 of 17 rows. | Combine receiving with Purchase. The grant includes pricing and order creation. |
| Lab technician | Holds and sample results | No lab module requested. Accept only inspected material operationally. |
| Quality head | A lot management screen offered quantity correction | Quality tests release or hold raw lots. Deviation decisions require a second reviewer name; quantity corrections remain outside this version. |
| Production head | Batch costs include grain, overheads and by-product credit | Write Mill and read Stock. Use the per-run calculator to review price. |
| Mill operator | Completed batch omitted the cost sheet | Share Mill only with staff authorised to see cost. |
| Store | Manual issues were restricted to consumables | Read Stock. An authorised master editor receives bags. Batch completion issues them. |
| Sales executive | Orders, quotations, own leads and follow-ups | Write Sales with immediate invoicing. No leads, quotations or owner-level filtering. |
| Sales manager | Team orders and pipeline | Read Dashboard and write Sales. All sales in the company are visible. |
| Dispatch | Preparing dispatch removed stock in the reference | Keep stock issue on invoicing. Link one vehicle dispatch per invoice and confirm gate-out separately. |
| Accounts | Billing, collections, vehicle costs, statements and tax | Sales for receipts, Vehicles and Expenses for spending, Plant position for sales coverage. No statutory returns. |
| HR | Employee, attendance and recruitment forms | Employees only. Bank details entered in the form, full details visible to administrator. |
| Maintenance | Equipment jobs and repairs | Vehicles for fleet costs. Expenses for other work. No maintenance scheduler. |
| Cashier | Demo login failed. Profile was unassigned. | No POS. Use Sales to record payments. |

The role audit used selected screens across 16 working logins and the access report. No transactions were submitted to the vendor. The proposal sections on production, costing, vehicle expenses and sales planning informed the pilot. Its separate balance-sheet measure of plant position is outside the meeting scope.

## Review examples

- 1 tonne at ₹20/kg, ₹200 commission, ₹100 hamali, ₹500 delivery and ₹200 on receipt gives ₹21/kg landed. The supplier rate stays visible.
- 48 running hours with two workers at ₹80/hour gives ₹7,680. Add ₹800 electricity, ₹200 generator, ₹50 extras and ₹850 bags to ₹21,000 grain for ₹30,580 total. 160 five-kilo atta packs plus five 30-kilo feed packs leave 50 kg waste.
- At ₹80/kg, a 20% margin gives ₹100/kg. Confirm whether to use the current weight split or assign a lower credit to feed to put more cost on atta.
- ₹1,50,000 commitments less ₹1,00,000 invoiced through 18 December leaves ₹50,000 across 13 days. The target rounds upward to ₹3,846.16 per day.

Before a live pilot, confirm how to handle loose flour and partially filled bags, whether the same workers are counted in wages and salaries, discounted orders with several products, and whether disconnected clients should register automatically once online.
