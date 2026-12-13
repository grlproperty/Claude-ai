import { compute, convert } from './costing.mjs';

// Confirmation for destructive or outward-facing actions.
document.addEventListener('submit', (e) => {
  const msg = e.target.dataset?.confirm;
  if (msg && !window.confirm(msg)) e.preventDefault();
});
// Status selects that save on change.
document.querySelectorAll('form.auto-submit select').forEach((s) => s.addEventListener('change', () => s.form.requestSubmit()));

// Live costing results.
const form = document.getElementById('costing-form');
const out = document.getElementById('costing-results');
if (form && out) {
  const fx = JSON.parse(out.dataset.fx || '{}');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const draw = () => {
    const data = Object.fromEntries(new FormData(form));
    const cur = data.currency || 'ZAR';
    const r = compute(data);
    const m = (v) => (v == null ? '—' : new Intl.NumberFormat('en-ZA', { style: 'currency', currency: cur }).format(v));
    const pct = (v) => (v == null ? '—' : `${v}%`);
    const conv = cur === 'ZAR' ? ['EUR', 'GBP', 'USD'].map((c) => [c, convert(r.landed, fx, c)]).filter(([, v]) => v != null) : [];
    out.innerHTML = `
      ${r.warnings.map((w) => `<p class="flash flash--err">${esc(w)}</p>`).join('')}
      <table class="tbl"><tbody>
        <tr><th>Unit manufacturing cost</th><td>${m(r.unitManufacturing)}</td></tr>
        <tr><th>Duties</th><td>${m(r.duty)}</td></tr><tr><th>QC allowance</th><td>${m(r.qc)}</td></tr>
        <tr class="em"><th>Landed cost per unit</th><td>${m(r.landed)}</td></tr>
        <tr><th>Development cost per unit</th><td>${m(r.devPerUnit)}</td></tr>
        <tr class="em"><th>Fully loaded unit cost</th><td>${m(r.fullyLoaded)}</td></tr>
        <tr><th>Net retail (excl. tax)</th><td>${m(r.retailNet)}</td></tr>
        <tr><th>Selling costs per unit</th><td>${m(r.sellingVar)}</td></tr>
        <tr class="em"><th>Gross margin</th><td>${pct(r.grossMargin)}</td></tr>
        <tr><th>Contribution per unit</th><td>${m(r.contribution)} (${pct(r.contributionMargin)})</td></tr>
        <tr><th>Wholesale price</th><td>${m(r.wholesale)} · margin ${pct(r.wholesaleMargin)}</td></tr>
        <tr><th>Fixed costs this run</th><td>${m(r.fixedTotal)}</td></tr>
        <tr class="em"><th>Break-even quantity</th><td>${r.breakEven ?? 'Not reachable at this price'}</td></tr>
        <tr class="em"><th>Estimated cash requirement</th><td>${m(r.cashRequirement)}</td></tr>
        ${conv.map(([c, v]) => `<tr><th>Landed cost in ${c}</th><td>${v} ${c} <small>(your rate${fx.date ? ` of ${esc(fx.date)}` : ''})</small></td></tr>`).join('')}
      </tbody></table>
      <h3>Retail price scenarios</h3>
      <table class="tbl"><thead><tr><th>× fully loaded</th><th>Retail incl. tax</th><th>Wholesale</th><th>Gross margin</th><th>Break-even</th></tr></thead><tbody>
      ${r.scenarios.map((s) => `<tr><td>${s.multiplier}×</td><td>${m(s.retailGross)}</td><td>${m(s.wholesale)}</td><td>${pct(s.grossMargin)}</td><td>${s.breakEven ?? '—'}</td></tr>`).join('')}
      </tbody></table><p class="muted">Estimates. Replace inputs with written supplier quotations before any decision.</p>`;
  };
  form.addEventListener('input', draw);
  draw();
}
