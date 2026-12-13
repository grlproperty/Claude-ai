// Costing model shared by the browser calculator and the server (which
// recomputes on save so stored results never drift from the inputs).
// All money inputs are in one currency. Every figure is an estimate unless the
// inputs come from written supplier quotations.

export const FIELDS = [
  { group: 'Run', key: 'quantity', label: 'Production quantity (units)', def: 50 },
  { group: 'Per-unit costs', key: 'materials', label: 'Materials', def: 0 },
  { group: 'Per-unit costs', key: 'labour', label: 'Labour (cut, make, trim)', def: 0 },
  { group: 'Per-unit costs', key: 'trims', label: 'Trims and hardware', def: 0 },
  { group: 'Per-unit costs', key: 'packaging', label: 'Packaging, dust bag, labels', def: 0 },
  { group: 'Per-unit costs', key: 'manufacturing', label: 'Other factory charges', def: 0 },
  { group: 'One-off development', key: 'sampling', label: 'Sampling (all rounds)', def: 0 },
  { group: 'One-off development', key: 'pattern', label: 'Pattern development and grading', def: 0 },
  { group: 'One-off development', key: 'testing', label: 'Laboratory testing', def: 0 },
  { group: 'Landing', key: 'freight', label: 'Freight per unit', def: 0 },
  { group: 'Landing', key: 'duty_pct', label: 'Duties and import taxes (% of goods + freight)', def: 0 },
  { group: 'Landing', key: 'qc_pct', label: 'Quality-control allowance (% of unit cost)', def: 3 },
  { group: 'Selling', key: 'retail', label: 'Retail price, including VAT/sales tax', def: 0 },
  { group: 'Selling', key: 'vat_pct', label: 'VAT / sales tax (%)', def: 15 },
  { group: 'Selling', key: 'returns_pct', label: 'Returns allowance (% of net retail)', def: 8 },
  { group: 'Selling', key: 'repairs_pct', label: 'Repairs allowance (% of net retail)', def: 2 },
  { group: 'Selling', key: 'payment_pct', label: 'Payment processing (%)', def: 3.2 },
  { group: 'Selling', key: 'payment_fixed', label: 'Payment processing fixed fee per order', def: 0 },
  { group: 'Selling', key: 'wholesale_divisor', label: 'Retail ÷ wholesale ratio', def: 2.2 },
  { group: 'Overheads for this run', key: 'marketing', label: 'Marketing (total)', def: 0 },
  { group: 'Overheads for this run', key: 'operating', label: 'Operating costs (total)', def: 0 },
  { group: 'Overheads for this run', key: 'contingency_pct', label: 'Cash contingency (%)', def: 15 },
];

export const CURRENCIES = ['ZAR', 'EUR', 'GBP', 'USD'];
export const MULTIPLIERS = [2.5, 3, 4, 5];

const n = (v) => { const x = Number(v); return Number.isFinite(x) ? x : 0; };
const r2 = (x) => (x == null || !Number.isFinite(x) ? null : Math.round(x * 100) / 100);

export function compute(raw) {
  const i = Object.fromEntries(FIELDS.map((f) => [f.key, n(raw[f.key] ?? f.def)]));
  const qty = Math.max(1, Math.floor(i.quantity));
  const unitManufacturing = i.materials + i.labour + i.trims + i.packaging + i.manufacturing;
  const developmentTotal = i.sampling + i.pattern + i.testing;
  const devPerUnit = developmentTotal / qty;
  const duty = (unitManufacturing + i.freight) * (i.duty_pct / 100);
  const qc = unitManufacturing * (i.qc_pct / 100);
  const landed = unitManufacturing + i.freight + duty + qc;
  const fullyLoaded = landed + devPerUnit;

  const retailNet = i.retail / (1 + i.vat_pct / 100);
  const sellingVar = retailNet * ((i.returns_pct + i.repairs_pct + i.payment_pct) / 100) + i.payment_fixed;
  const contribution = retailNet - landed - sellingVar;
  const grossMargin = retailNet > 0 ? (retailNet - landed) / retailNet : null;
  const contributionMargin = retailNet > 0 ? contribution / retailNet : null;
  const wholesale = i.wholesale_divisor > 0 ? retailNet / i.wholesale_divisor : null;
  const wholesaleMargin = wholesale ? (wholesale - landed) / wholesale : null;

  const fixedTotal = developmentTotal + i.marketing + i.operating;
  const breakEven = contribution > 0 ? Math.ceil(fixedTotal / contribution) : null;
  const cashRequirement = (fixedTotal + qty * landed) * (1 + i.contingency_pct / 100);

  const scenarios = MULTIPLIERS.map((m) => {
    const net = fullyLoaded * m;
    const sv = net * ((i.returns_pct + i.repairs_pct + i.payment_pct) / 100) + i.payment_fixed;
    const contrib = net - landed - sv;
    return {
      multiplier: m, retailNet: r2(net), retailGross: r2(net * (1 + i.vat_pct / 100)),
      wholesale: i.wholesale_divisor > 0 ? r2(net / i.wholesale_divisor) : null,
      grossMargin: net > 0 ? r2(((net - landed) / net) * 100) : null,
      breakEven: contrib > 0 ? Math.ceil(fixedTotal / contrib) : null,
    };
  });

  const warnings = [];
  if (i.retail > 0 && contribution <= 0) warnings.push('At this retail price each sale loses money after selling costs.');
  if (breakEven != null && breakEven > qty) warnings.push(`Break-even (${breakEven} units) is above the production quantity (${qty}). The run cannot recover its fixed costs at this price.`);
  if (wholesaleMargin != null && i.retail > 0 && wholesaleMargin < 0) warnings.push('Wholesale price is below landed cost.');
  if (unitManufacturing === 0) warnings.push('No per-unit costs entered yet.');

  return {
    quantity: qty, unitManufacturing: r2(unitManufacturing), devPerUnit: r2(devPerUnit), duty: r2(duty), qc: r2(qc),
    landed: r2(landed), fullyLoaded: r2(fullyLoaded), retailNet: r2(retailNet), sellingVar: r2(sellingVar),
    contribution: r2(contribution), grossMargin: grossMargin == null ? null : r2(grossMargin * 100),
    contributionMargin: contributionMargin == null ? null : r2(contributionMargin * 100),
    wholesale: r2(wholesale), wholesaleMargin: wholesaleMargin == null ? null : r2(wholesaleMargin * 100),
    fixedTotal: r2(fixedTotal), breakEven, cashRequirement: r2(cashRequirement), scenarios, warnings,
  };
}

// Converts using rates the team enters (units of base currency per 1 unit of target).
export function convert(amount, rates, target) {
  const rate = rates?.[target];
  return amount == null || !rate ? null : r2(amount / rate);
}
