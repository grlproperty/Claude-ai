import { html, raw, json, money, fmtDate } from '../lib/html.js';
import { star, csrfField } from './layout.js';
import { CATEGORIES, DEV_STATUSES, TECH_PACK_SECTIONS } from '../data/collection.js';
import { CRITERIA, scoreManufacturer } from '../lib/scoring.js';
import { TEMPLATES } from '../data/templates.js';
import { FIELDS, CURRENCIES } from '../../public/js/costing.mjs';

export const DOC_CATEGORIES = ['Technical pack', 'Sketch', 'Technical flat', 'Pattern', 'Fabric specification', 'Swatch photo', 'Supplier quotation',
  'Certification', 'Test report', 'Contract', 'Production order', 'Quality-control report', 'Product passport', 'Vegan declaration', 'Audit report', 'Other'];
export const VERIFICATION = ['Research lead', 'Contacted', 'Awaiting documents', 'Documents received', 'Verified', 'Approved', 'Rejected'];
export const ENQUIRY_STATUSES = ['Draft', 'Awaiting approval', 'Approved', 'Sent', 'Responded', 'Closed'];
const TRI = ['Unknown', 'Yes — claimed', 'Yes — verified', 'No'];
const SIMPLE_STATES = ['Not started', 'In progress', 'Passed', 'Failed', 'Not applicable'];

const NAV = [
  ['/admin', 'Dashboard'], ['/admin/products', 'Products'], ['/admin/manufacturers', 'Manufacturers'], ['/admin/enquiries', 'Enquiries'],
  ['/admin/quotes', 'Quotes'], ['/admin/demand', 'Demand'], ['/admin/costing', 'Costing'], ['/admin/documents', 'Documents'], ['/admin/tasks', 'Tasks'],
  ['/admin/sustainability', 'Sustainability'], ['/admin/journal', 'Journal'], ['/admin/audience', 'Audience'], ['/admin/settings', 'Settings'],
];

export function adminLayout({ title, user, csrf, path, body, flash }) {
  return html`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>${title} — NOCTURNE HQ</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="/css/admin.css">
<script src="/js/admin.js" type="module"></script></head>
<body class="admin">
${user ? html`<aside class="side">
  <a class="side__brand" href="/admin">${star('star')}<span>NOCTURNE<small>Headquarters</small></span></a>
  <nav><ul>${NAV.map(([h, l]) => html`<li><a href="${h}"${(h === '/admin' ? path === h : path.startsWith(h)) ? raw(' aria-current="page"') : ''}>${l}</a></li>`)}</ul></nav>
  <div class="side__user"><p>${user.name}<br><small>${user.role}</small></p>
  <form method="post" action="/admin/logout">${csrfField(csrf)}<button class="btn-link">Sign out</button></form>
  <a href="/" target="_blank" rel="noopener">View public site ↗</a></div>
</aside>` : ''}
<main class="${user ? 'content' : 'content content--bare'}">
${flash?.ok ? html`<p class="flash flash--ok" role="status">${flash.ok}</p>` : ''}${flash?.err ? html`<p class="flash flash--err" role="alert">${flash.err}</p>` : ''}
${body}
</main></body></html>`;
}

// ---------- form helpers ----------
const sel = (name, options, value, attrs = '') => html`<select name="${name}" ${raw(attrs)}>${options.map((o) => {
  const [v, l] = Array.isArray(o) ? o : [o, o];
  return html`<option value="${v}"${String(v) === String(value ?? '') ? raw(' selected') : ''}>${l}</option>`;
})}</select>`;
const field = (label, name, value, type = 'text', extra = '') => html`<label>${label}<input type="${type}" name="${name}" value="${value ?? ''}" ${raw(extra)}></label>`;
const area = (label, name, value, rows = 3) => html`<label>${label}<textarea name="${name}" rows="${rows}">${value ?? ''}</textarea></label>`;
const pill = (s) => html`<span class="pill pill--${String(s).toLowerCase().replace(/[^a-z]+/g, '-')}">${s}</span>`;
const can = (user, ...roles) => roles.includes(user.role);
export const canEdit = (u) => can(u, 'owner', 'admin', 'editor');

export function login({ csrf, error, next }) {
  return adminLayout({ title: 'Sign in', body: html`<section class="login">${star('star star--login')}<h1>NOCTURNE<small>Headquarters</small></h1>
    ${error ? html`<p class="flash flash--err" role="alert">${error}</p>` : ''}
    <form method="post" action="/admin/login">${csrfField(csrf)}<input type="hidden" name="next" value="${next || '/admin'}">
    ${field('Email', 'email', '', 'email', 'required autocomplete="username"')}${field('Password', 'password', '', 'password', 'required autocomplete="current-password"')}
    <button type="submit">Sign in</button></form>
    <p class="muted">Accounts are created by the owner. See README → First administrator.</p></section>` });
}

export function dashboard(ctx) {
  const { products, stats, tasks, enquiries, deadlines, commerce, docsByCat } = ctx;
  const stageCounts = DEV_STATUSES.map((s, i) => [s, products.filter((p) => p.status === i + 1).length]);
  const avg = products.reduce((s, p) => s + p.status, 0) / (products.length || 1);
  return adminLayout({ ...ctx, title: 'Dashboard', body: html`
  <header class="head"><h1>Dashboard</h1><p class="muted">The Awakening — Collection 001 · ${products.length} styles</p></header>
  ${commerce ? html`<p class="flash flash--err">Commerce mode is ON. Confirm legal, tax, fulfilment and support arrangements are in place.</p>` : ''}
  <section class="kpis">
    <div><span>${Math.round(((avg - 1) / 14) * 100)}%</span>Average progress to launch</div>
    <div><span>${stats.samples}</span>Styles at sampling or later</div>
    <div><span>${stats.manufacturers}</span>Manufacturers tracked<small>${stats.approved} approved · ${stats.leads} unverified</small></div>
    <div><span>${stats.awaiting}</span>Enquiries awaiting approval</div>
    <div><span>${stats.responses}</span>Supplier responses logged</div>
    <div><span>${stats.openTasks}</span>Open tasks<small>${stats.overdue} overdue</small></div>
  </section>
  <div class="cols">
    <section class="panel"><h2>Collection pipeline</h2>
      <ol class="pipeline">${stageCounts.map(([s, c], i) => html`<li class="${c ? 'has' : ''}"><span class="n">${i + 1}</span>${s}<b>${c || ''}</b></li>`)}</ol></section>
    <section class="panel"><h2>Product status</h2><table class="tbl"><thead><tr><th>Style</th><th>Stage</th><th>Sample</th><th>Tech pack</th></tr></thead><tbody>
      ${products.map((p) => html`<tr><td><a href="/admin/products/${p.id}">${p.name}</a><br><small>${p.code}</small></td><td>${DEV_STATUSES[p.status - 1]}</td><td>${p.sample_status}</td><td><meter min="0" max="20" value="${p.tp_done}"></meter> ${p.tp_done}/20</td></tr>`)}</tbody></table></section>
  </div>
  <div class="cols">
    <section class="panel"><h2>Outstanding tasks</h2>${tasks.length ? html`<ul class="list">${tasks.map((t) => html`<li>${pill(t.priority)} ${t.title}${t.due_date ? html` <small>due ${t.due_date}</small>` : ''}</li>`)}</ul>` : html`<p class="muted">None.</p>`}<a href="/admin/tasks">All tasks →</a></section>
    <section class="panel"><h2>Recent enquiries</h2>${enquiries.length ? html`<ul class="list">${enquiries.map((e) => html`<li>${pill(e.status)} <a href="/admin/enquiries/${e.id}">${e.subject}</a> <small>${e.manufacturer_name || 'No manufacturer'}</small></li>`)}</ul>` : html`<p class="muted">No enquiries drafted yet.</p>`}<a href="/admin/enquiries">All enquiries →</a></section>
  </div>
  <div class="cols">
    <section class="panel"><h2>Deadlines</h2>${deadlines.length ? html`<ul class="list">${deadlines.map((d) => html`<li><b>${d.due_date}</b> ${d.title}</li>`)}</ul>` : html`<p class="muted">No dated tasks. Add due dates to tasks to see them here.</p>`}</section>
    <section class="panel"><h2>Budget and costing</h2><p>${stats.costings} saved costing scenario(s). ${stats.quotes} quotation(s) recorded, ${stats.writtenQuotes} written.</p><p class="muted">Estimates are never treated as quotations.</p><a href="/admin/costing">Open calculator →</a></section>
    <section class="panel"><h2>Documentation</h2><ul class="list">${docsByCat.length ? docsByCat.map((d) => html`<li>${d.category}: <b>${d.c}</b></li>`) : html`<li class="muted">No documents uploaded.</li>`}</ul><p class="muted">${stats.verifiedClaims} verified sustainability claim(s).</p></section>
  </div>`});
}

export function productsList(ctx) {
  const { products } = ctx;
  return adminLayout({ ...ctx, title: 'Products', body: html`
  <header class="head"><h1>Product development</h1><p class="muted">13 styles · stages follow the 15-step development path.</p></header>
  <table class="tbl tbl--wide"><thead><tr><th>Code</th><th>Style</th><th>Category</th><th>Stage</th><th>Sample</th><th>Fit</th><th>Testing</th><th>Approval</th><th>Tech pack</th><th>Docs</th><th>Waitlist</th></tr></thead><tbody>
  ${products.map((p) => html`<tr><td><code>${p.code}</code></td><td><a href="/admin/products/${p.id}">${p.name}</a></td><td>${CATEGORIES[p.category].label}</td><td>${p.status}. ${DEV_STATUSES[p.status - 1]}</td><td>${p.sample_status}</td><td>${p.fit_approval}</td><td>${p.tests_passed}/${p.tests_total}</td><td>${p.final_approval}</td><td>${p.tp_done}/20</td><td>${p.docs}</td><td>${p.waitlist}</td></tr>`)}
  </tbody></table>`});
}

export function productDetail(ctx) {
  const { p, user, csrf, sections, bom, tests, sus, claims, docs, costings, passports, manufacturers, quotes } = ctx;
  const ed = canEdit(user);
  const dis = ed ? '' : 'disabled';
  const measurements = json(p.measurements).map(([k, v]) => `${k}: ${v}`).join('\n');
  return adminLayout({ ...ctx, title: p.name, body: html`
  <header class="head"><p class="muted"><a href="/admin/products">Products</a> / ${p.code}</p><h1>${p.name}</h1>
  <p>${pill(DEV_STATUSES[p.status - 1])} <a href="/collection/${p.slug}" target="_blank" rel="noopener">Public page ↗</a></p></header>
  <nav class="tabs"><a href="#overview">Overview</a><a href="#techpack">Tech pack</a><a href="#bom">BOM</a><a href="#tests">Testing</a><a href="#sustainability">Sustainability</a><a href="#documents">Documents</a><a href="#costing">Costing</a><a href="#passport">Passports</a></nav>

  <section class="panel" id="overview"><h2>Overview and status</h2>
  <form method="post" action="/admin/products/${p.id}" class="grid-form">${csrfField(csrf)}
    <fieldset ${raw(dis)}>
    <label>Development stage${sel('status', DEV_STATUSES.map((s, i) => [i + 1, `${i + 1}. ${s}`]), p.status)}</label>
    <label>Sample status${sel('sample_status', ['Not requested', 'Requested', 'In production', 'Received', 'Revisions requested', 'Approved'], p.sample_status)}</label>
    <label>Fit approval${sel('fit_approval', ['Not started', 'In fitting', 'Revisions needed', 'Approved', 'Not applicable'], p.fit_approval)}</label>
    <label>Testing status${sel('testing_status', ['Not started', 'In progress', 'Passed', 'Failed'], p.testing_status)}</label>
    <label>Final approval${sel('final_approval', ['Not approved', 'Approved for production', 'Rejected'], p.final_approval)}</label>
    <label>Production status${sel('production_status', ['Not scheduled', 'Scheduled', 'In production', 'Inspection', 'Complete'], p.production_status)}</label>
    ${field('Target unit cost', 'target_cost', p.target_cost, 'number', 'step="0.01" min="0"')}
    ${field('Retail price', 'price_amount', p.price_amount, 'number', 'step="0.01" min="0"')}
    <label>Price currency${sel('price_currency', CURRENCIES, p.price_currency)}</label>
    <label class="check"><input type="checkbox" name="price_confirmed" value="1" ${p.price_confirmed ? raw('checked') : ''}> Price confirmed — show on public page</label>
    <label class="check"><input type="checkbox" name="public" value="1" ${p.public ? raw('checked') : ''}> Visible on public site</label>
    <label class="check"><input type="checkbox" name="waitlist_open" value="1" ${p.waitlist_open ? raw('checked') : ''}> Waitlist open</label>
    </fieldset>
    <fieldset class="span" ${raw(dis)}>
    ${field('Tagline', 'tagline', p.tagline)}
    ${area('Concept', 'concept', p.concept, 2)}
    ${area('Public description', 'description', p.description, 4)}
    ${field('Colour name', 'colour_name', p.colour_name)}${field('Colour HEX', 'colour_hex', p.colour_hex, 'text', 'pattern="#[0-9A-Fa-f]{6}"')}
    ${area('Material specification (public, keep "awaiting" wording until verified)', 'material', p.material, 2)}
    ${area('Design features (one per line)', 'features', json(p.features).join('\n'), 5)}
    ${area('Construction (one per line)', 'construction', json(p.construction).join('\n'), 5)}
    ${area('Measurements (one per line, "Label: value")', 'measurements', measurements, 6)}
    ${field('Size basis', 'size_basis', p.size_basis)}
    ${area('Repair features (one per line)', 'repair', json(p.repair).join('\n'), 3)}
    ${area('Care', 'care', p.care, 2)}
    ${area('Engineering / safety note', 'engineering_note', p.engineering_note, 2)}
    ${area('Internal notes (never public)', 'internal_notes', p.internal_notes, 3)}
    </fieldset>
    ${ed ? html`<button type="submit">Save product</button>` : ''}
  </form></section>

  <section class="panel" id="techpack"><h2>Technical pack — ${sections.filter((s) => s.status === 'Complete').length} of 20 sections complete</h2>
  <form method="post" action="/admin/products/${p.id}/techpack">${csrfField(csrf)}
  <table class="tbl"><thead><tr><th>Section</th><th>Status</th><th>Note</th><th>Linked document</th></tr></thead><tbody>
  ${TECH_PACK_SECTIONS.map((name) => { const s = sections.find((x) => x.section === name) || {}; return html`<tr><td>${name}</td>
    <td>${sel(`status_${s.id}`, ['Not started', 'In progress', 'Complete', 'Not applicable'], s.status, dis)}</td>
    <td><input name="note_${s.id}" value="${s.note ?? ''}" ${raw(dis)}></td>
    <td>${sel(`doc_${s.id}`, [['', '—'], ...docs.map((d) => [d.id, d.title])], s.document_id, dis)}</td></tr>`; })}
  </tbody></table>${ed ? html`<button>Save tech pack checklist</button>` : ''}</form>
  <p class="muted">Upload flats, patterns and specs under Documents, then link them to the section here. <a href="/admin/products/${p.id}/techpack.txt">Download tech pack summary (text)</a></p></section>

  <section class="panel" id="bom"><h2>Bill of materials</h2>
  <table class="tbl"><thead><tr><th>Component</th><th>Material</th><th>Supplier</th><th>Qty</th><th>Unit cost</th><th>Basis</th><th>Vegan</th><th>Recycled %</th><th></th></tr></thead><tbody>
  ${bom.length ? bom.map((b) => html`<tr><td>${b.component}</td><td>${b.material}</td><td>${b.supplier}</td><td>${b.quantity ?? ''} ${b.unit ?? ''}</td><td>${money(b.unit_cost, b.currency)}</td><td>${b.cost_is_quote ? 'Written quote' : 'Estimate'}</td><td>${pill(b.vegan_status)}</td><td>${b.recycled_pct ?? '—'}</td>
    <td>${ed ? html`<form method="post" action="/admin/bom/${b.id}/delete">${csrfField(csrf)}<button class="btn-link danger">Remove</button></form>` : ''}</td></tr>`) : html`<tr><td colspan="9" class="muted">No components yet.</td></tr>`}
  </tbody></table>
  ${ed ? html`<form method="post" action="/admin/products/${p.id}/bom" class="inline-form">${csrfField(csrf)}
    ${field('Component', 'component', '', 'text', 'required')}${field('Material', 'material', '')}${field('Supplier', 'supplier', '')}
    ${field('Qty', 'quantity', '', 'number', 'step="any" min="0"')}${field('Unit', 'unit', '', 'text', 'placeholder="m, pcs"')}
    ${field('Unit cost', 'unit_cost', '', 'number', 'step="0.01" min="0"')}<label>Currency${sel('currency', CURRENCIES, 'ZAR')}</label>
    <label class="check"><input type="checkbox" name="cost_is_quote" value="1"> From a written quote</label>
    <label>Vegan status${sel('vegan_status', ['Unverified', 'Declared by supplier', 'Verified in writing', 'Not vegan — reject'], 'Unverified')}</label>
    ${field('Recycled %', 'recycled_pct', '', 'number', 'min="0" max="100"')}<button>Add component</button></form>` : ''}</section>

  <section class="panel" id="tests"><h2>Quality testing</h2>
  <form method="post" action="/admin/products/${p.id}/tests">${csrfField(csrf)}
  <table class="tbl"><thead><tr><th>Test</th><th>Status</th><th>Result</th><th>Lab</th><th>Report</th></tr></thead><tbody>
  ${tests.map((t) => html`<tr><td>${t.test}</td><td>${sel(`status_${t.id}`, SIMPLE_STATES, t.status, dis)}</td><td><input name="result_${t.id}" value="${t.result ?? ''}" ${raw(dis)}></td><td><input name="lab_${t.id}" value="${t.lab ?? ''}" ${raw(dis)}></td>
    <td>${sel(`doc_${t.id}`, [['', '—'], ...docs.filter((d) => d.category === 'Test report').map((d) => [d.id, d.title])], t.document_id, dis)}</td></tr>`)}
  </tbody></table>${ed ? html`<button>Save tests</button>` : ''}</form>
  <p class="muted">No product is approved for sale until its tests pass.</p></section>

  <section class="panel" id="sustainability"><h2>Sustainability record</h2>
  <form method="post" action="/admin/products/${p.id}/sustainability" class="grid-form">${csrfField(csrf)}<fieldset class="span" ${raw(dis)}>
    ${area('Material composition', 'composition', sus.composition, 2)}${area('Material source', 'material_source', sus.material_source, 2)}
    ${field('Recycled content %', 'recycled_pct', sus.recycled_pct, 'number', 'min="0" max="100" step="any"')}${field('Deadstock content %', 'deadstock_pct', sus.deadstock_pct, 'number', 'min="0" max="100" step="any"')}
    <label>Vegan verification${sel('vegan_verification', ['Not verified', 'Partially verified', 'All components verified in writing'], sus.vegan_verification)}</label>
    ${field('Factory location', 'factory_location', sus.factory_location)}${area('Production energy data', 'energy', sus.energy, 2)}${area('Production water data', 'water', sus.water, 2)}
    ${area('Certifications (with scope and certificate numbers)', 'certifications', sus.certifications, 2)}${area('Transport', 'transport', sus.transport, 2)}
    ${area('Waste', 'waste', sus.waste, 2)}${area('Durability testing', 'durability', sus.durability, 2)}${area('Repair options', 'repair_options', sus.repair_options, 2)}${area('End-of-life plan', 'end_of_life', sus.end_of_life, 2)}
  </fieldset>${ed ? html`<button>Save record</button>` : ''}</form>
  <h3>Claims</h3>
  ${claimsTable(claims, ctx)}
  ${ed ? claimForm(p.id, docs, csrf) : ''}</section>

  <section class="panel" id="documents"><h2>Documents</h2>${docsTable(docs, ctx)}${ed ? uploadForm({ csrf, productId: p.id, manufacturers }) : ''}</section>

  <section class="panel" id="costing"><h2>Costing scenarios</h2>
  ${costings.length ? html`<ul class="list">${costings.map((c) => html`<li><a href="/admin/costing?id=${c.id}">${c.name}</a> <small>${c.currency} · ${fmtDate(c.created_at)}</small></li>`)}</ul>` : html`<p class="muted">None saved.</p>`}
  <a href="/admin/costing?product=${p.id}">New costing for this style →</a>
  <h3>Quotations</h3>${quotesTable(quotes)}</section>

  <section class="panel" id="passport"><h2>Product passports</h2>
  ${passports.length ? html`<table class="tbl"><thead><tr><th>Serial</th><th>Batch</th><th>Country</th><th>QR</th></tr></thead><tbody>${passports.map((ps) => html`<tr><td><a href="/passport/${ps.serial}" target="_blank" rel="noopener">${ps.serial}</a>${ps.is_specimen ? html` ${pill('Specimen')}` : ''}</td><td>${ps.batch}</td><td>${ps.country}</td><td><a href="/admin/passports/${ps.id}/qr.svg" download>QR (SVG)</a></td></tr>`)}</tbody></table>` : html`<p class="muted">No passports issued.</p>`}
  ${ed ? html`<form method="post" action="/admin/products/${p.id}/passports" class="inline-form">${csrfField(csrf)}
    ${field('Serial', 'serial', '', 'text', 'required pattern="[A-Z0-9-]{4,40}" placeholder="N001BA001-0001"')}${field('Batch', 'batch', '')}${field('Country of manufacture', 'country', '')}${field('Factory', 'factory', '')}
    <label class="check"><input type="checkbox" name="is_specimen" value="1" checked> Specimen (no real product)</label><button>Issue passport</button></form>` : ''}</section>`});
}

export function claimsTable(claims, { csrf, user }) {
  if (!claims.length) return html`<p class="muted">No claims recorded.</p>`;
  return html`<table class="tbl"><thead><tr><th>Statement</th><th>Type</th><th>Evidence</th><th>Public</th><th></th></tr></thead><tbody>
  ${claims.map((c) => html`<tr><td>${c.statement}</td><td>${pill({ goal: 'Goal', in_progress: 'In progress', measured: 'Measured', verified: 'Verified' }[c.kind])}</td>
  <td>${c.evidence_document_id ? html`<a href="/admin/documents/${c.evidence_document_id}/download">Document #${c.evidence_document_id}</a>` : ''} ${c.evidence_note ?? ''}</td><td>${c.publish ? 'Yes' : 'No'}</td>
  <td>${canEdit(user) ? html`<form method="post" action="/admin/claims/${c.id}/delete">${csrfField(csrf)}<button class="btn-link danger">Remove</button></form>` : ''}</td></tr>`)}</tbody></table>`;
}
export function claimForm(productId, docs, csrf) {
  return html`<form method="post" action="/admin/claims" class="inline-form">${csrfField(csrf)}<input type="hidden" name="product_id" value="${productId ?? ''}">
  ${field('Claim statement', 'statement', '', 'text', 'required maxlength="400"')}
  <label>Type${sel('kind', [['goal', 'Goal'], ['in_progress', 'In progress'], ['measured', 'Measured result'], ['verified', 'Independently verified']], 'goal')}</label>
  <label>Evidence document${sel('evidence_document_id', [['', '—'], ...docs.map((d) => [d.id, d.title])], '')}</label>
  ${field('Evidence note', 'evidence_note', '')}<label class="check"><input type="checkbox" name="publish" value="1"> Publish</label><button>Add claim</button>
  <p class="muted span">"Measured" and "verified" claims need an evidence document; the server refuses them without one.</p></form>`;
}

export function docsTable(docs, { csrf, user }) {
  if (!docs.length) return html`<p class="muted">No documents.</p>`;
  return html`<table class="tbl"><thead><tr><th>Title</th><th>Category</th><th>Linked to</th><th>Size</th><th>Uploaded</th><th></th></tr></thead><tbody>
  ${docs.map((d) => html`<tr><td><a href="/admin/documents/${d.id}/download">${d.title}</a><br><small>${d.original_name}</small></td><td>${d.category}</td>
  <td>${d.product_name ?? ''}${d.manufacturer_name ? html` ${d.manufacturer_name}` : ''}</td><td>${Math.ceil(d.size / 1024)} KB</td><td>${fmtDate(d.created_at)}</td>
  <td>${can(user, 'owner', 'admin') ? html`<form method="post" action="/admin/documents/${d.id}/delete" data-confirm="Delete this document permanently?">${csrfField(csrf)}<button class="btn-link danger">Delete</button></form>` : ''}</td></tr>`)}</tbody></table>`;
}
export function uploadForm({ csrf, productId, manufacturerId, products = [], manufacturers = [] }) {
  return html`<form method="post" action="/admin/documents" enctype="multipart/form-data" class="inline-form">${csrfField(csrf)}
    ${field('Title', 'title', '', 'text', 'required maxlength="200"')}<label>Category${sel('category', DOC_CATEGORIES, '')}</label>
    ${productId ? html`<input type="hidden" name="product_id" value="${productId}">` : products.length ? html`<label>Product${sel('product_id', [['', '—'], ...products.map((p) => [p.id, `${p.code} ${p.name}`])], '')}</label>` : ''}
    ${manufacturerId ? html`<input type="hidden" name="manufacturer_id" value="${manufacturerId}">` : manufacturers.length ? html`<label>Manufacturer${sel('manufacturer_id', [['', '—'], ...manufacturers.map((m) => [m.id, m.name])], '')}</label>` : ''}
    <label>File<input type="file" name="file" required accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx,.csv,.txt,.dxf,.zip"></label>
    <button>Upload</button><p class="muted span">PDF, images, Office files, CSV, TXT, DXF or ZIP. Up to 25 MB. Files are stored privately and only signed-in team members can download them.</p></form>`;
}

export function documentsIndex(ctx) {
  const { docs, products, manufacturers, q, csrf, user } = ctx;
  return adminLayout({ ...ctx, title: 'Documents', body: html`
  <header class="head"><h1>Documents</h1></header>
  <form class="filters" method="get">${field('Search', 'q', q.q)}<label>Category${sel('category', [['', 'All'], ...DOC_CATEGORIES], q.category)}</label>
  <label>Product${sel('product', [['', 'All'], ...products.map((p) => [p.id, p.code])], q.product)}</label><button>Filter</button></form>
  ${docsTable(docs, ctx)}
  ${canEdit(user) ? html`<section class="panel"><h2>Upload</h2>${uploadForm({ csrf, products, manufacturers })}</section>` : ''}`});
}

function quotesTable(quotes) {
  if (!quotes.length) return html`<p class="muted">No quotations recorded.</p>`;
  return html`<table class="tbl"><thead><tr><th>Manufacturer</th><th>Style</th><th>Type</th><th>Qty</th><th>Unit price</th><th>MOQ</th><th>Lead time</th><th>Basis</th><th>Valid until</th></tr></thead><tbody>
  ${quotes.map((q) => html`<tr><td><a href="/admin/manufacturers/${q.manufacturer_id}">${q.manufacturer_name}</a></td><td>${q.product_code ?? '—'}</td><td>${q.kind}</td><td>${q.quantity ?? '—'}</td>
  <td>${money(q.unit_price, q.currency)}</td><td>${q.moq ?? '—'}</td><td>${q.lead_time ?? '—'}</td><td>${q.is_written_quote ? pill('Written quote') : pill('Estimate')}</td><td>${q.valid_until ?? '—'}</td></tr>`)}</tbody></table>`;
}

export function quotesCompare(ctx) {
  const { quotes, products, q } = ctx;
  return adminLayout({ ...ctx, title: 'Quotes', body: html`
  <header class="head"><h1>Compare quotations</h1><p class="muted">Sorted by unit price within each currency. Estimates are labelled and never treated as quotations.</p></header>
  <form class="filters" method="get"><label>Style${sel('product', [['', 'All styles'], ...products.map((p) => [p.id, `${p.code} ${p.name}`])], q.product)}</label>
  <label>Type${sel('kind', [['', 'All'], 'Sample', 'Production'], q.kind)}</label><button>Filter</button></form>
  ${quotesTable(quotes)}<p class="muted">Add quotations from a manufacturer's page.</p>`});
}

export function manufacturersList(ctx) {
  const { list, q, countries, user } = ctx;
  return adminLayout({ ...ctx, title: 'Manufacturers', body: html`
  <header class="head"><h1>Manufacturer sourcing</h1><p class="muted">Every entry starts as an unverified research lead. Nothing is approved without evidence.</p>
  ${canEdit(user) ? html`<a class="btn" href="/admin/manufacturers/new">Add manufacturer</a>` : ''}</header>
  <form class="filters" method="get">
    ${field('Search', 'q', q.q, 'search', 'placeholder="Name, city, specialisation"')}
    <label>Country${sel('country', [['', 'All'], ...countries], q.country)}</label>
    <label>Category${sel('category', [['', 'All'], ...Object.entries(CATEGORIES).map(([k, c]) => [k, c.label])], q.category)}</label>
    ${field('Max MOQ', 'moq', q.moq, 'number', 'min="0"')}
    <label>Vegan capability${sel('vegan', [['', 'Any'], ...TRI.slice(1, 3)], q.vegan)}</label>
    <label>Recycled/deadstock${sel('recycled', [['', 'Any'], ...TRI.slice(1, 3)], q.recycled)}</label>
    <label>Verification${sel('verification', [['', 'All'], ...VERIFICATION], q.verification)}</label>
    <button>Filter</button></form>
  <table class="tbl tbl--wide"><thead><tr><th>Name</th><th>Location</th><th>Categories</th><th>MOQ</th><th>Vegan</th><th>Recycled</th><th>Verification</th><th>Score</th><th>Last contacted</th></tr></thead><tbody>
  ${list.length ? list.map((m) => { const s = scoreManufacturer(m); return html`<tr class="${m.disqualified ? 'row-dq' : ''}"><td><a href="/admin/manufacturers/${m.id}">${m.name}</a></td><td>${[m.city, m.country].filter(Boolean).join(', ')}</td>
    <td>${(m.categories || '').split(',').filter(Boolean).map((c) => CATEGORIES[c]?.label ?? c).join(', ')}</td><td>${m.moq ?? '—'}</td><td>${m.vegan_capable}</td><td>${m.recycled_capable}</td><td>${pill(m.verification)}</td>
    <td>${s.disqualified ? pill('Disqualified') : s.label}</td><td>${m.last_contacted ?? '—'}</td></tr>`; }) : html`<tr><td colspan="9" class="muted">No manufacturers match. Add verified research leads with their source.</td></tr>`}
  </tbody></table>`});
}

export function manufacturerForm(ctx) {
  const { m = {}, csrf, user } = ctx;
  const isNew = !m.id;
  const cats = (m.categories || '').split(',');
  const s = scoreManufacturer(m);
  const dis = canEdit(user) ? '' : 'disabled';
  return adminLayout({ ...ctx, title: isNew ? 'New manufacturer' : m.name, body: html`
  <header class="head"><p class="muted"><a href="/admin/manufacturers">Manufacturers</a></p><h1>${isNew ? 'Add manufacturer' : m.name}</h1>
  ${!isNew ? html`<p>${pill(m.verification)} ${pill(m.decision)} Score: <b>${s.label}</b></p>` : ''}</header>
  ${isNew ? html`<p class="flash">Record only real companies, and give the source (website, directory, referral). Leave fields blank rather than guessing.</p>` : ''}
  <form method="post" action="${isNew ? '/admin/manufacturers' : `/admin/manufacturers/${m.id}`}" class="grid-form panel">${csrfField(csrf)}<fieldset ${raw(dis)}>
    ${field('Company name', 'name', m.name, 'text', 'required maxlength="200"')}${field('Country', 'country', m.country)}${field('City / region', 'city', m.city)}${field('Website', 'website', m.website, 'url')}
    ${field('Contact name', 'contact_name', m.contact_name)}${field('Email', 'email', m.email, 'email')}${field('Phone', 'phone', m.phone)}
    <fieldset class="checks"><legend>Product categories</legend>${Object.entries(CATEGORIES).map(([k, c]) => html`<label class="check"><input type="checkbox" name="categories" value="${k}" ${cats.includes(k) ? raw('checked') : ''}> ${c.label}</label>`)}</fieldset>
    ${area('Specialisation', 'specialisation', m.specialisation, 2)}
    ${field('MOQ (units per style)', 'moq', m.moq, 'number', 'min="0"')}${field('MOQ notes', 'moq_note', m.moq_note)}
    ${area('Sampling capabilities', 'sampling', m.sampling, 2)}${field('Estimated sample cost', 'sample_cost_est', m.sample_cost_est)}${field('Estimated production cost', 'production_cost_est', m.production_cost_est)}${field('Lead times', 'lead_time', m.lead_time)}
    ${area('Certifications (as claimed — record scope; upload certificates)', 'certifications_claimed', m.certifications_claimed, 2)}
    <label>Vegan material capability${sel('vegan_capable', TRI, m.vegan_capable)}</label><label>Recycled / deadstock capability${sel('recycled_capable', TRI, m.recycled_capable)}</label><label>Repair capability${sel('repair_capable', TRI, m.repair_capable)}</label>
    ${area('Ethical manufacturing policies', 'ethics_policy', m.ethics_policy, 2)}${area('Subcontracting policy', 'subcontracting', m.subcontracting, 2)}${area('Environmental management', 'environmental', m.environmental, 2)}${area('Quality-control procedures', 'quality_control', m.quality_control, 2)}
    ${area('Source of this lead (required)', 'source', m.source, 2)}${area('Evidence and verification (what has been checked, how, when)', 'evidence', m.evidence, 3)}
    <label>Verification status${sel('verification', VERIFICATION, m.verification || 'Research lead')}</label>
    <label>Decision${sel('decision', ['Undecided', 'Shortlisted', 'Approved', 'Rejected'], m.decision)}</label>
    ${field('Last contacted', 'last_contacted', m.last_contacted, 'date')}
    ${area('Notes', 'notes', m.notes, 2)}${area('Risks', 'risks', m.risks, 2)}
    <fieldset class="checks span"><legend>Scoring (0–5 each; leave blank if unknown)</legend>
      ${CRITERIA.map((c) => field(`${c.label} (${c.weight * 100}%)`, c.key, m[c.key], 'number', 'min="0" max="5" step="0.5"'))}
      <label class="check"><input type="checkbox" name="disqualified" value="1" ${m.disqualified ? raw('checked') : ''}> Disqualified — serious labour or environmental violation</label>
      ${field('Reason for disqualification', 'disqualify_reason', m.disqualify_reason)}
    </fieldset>
  </fieldset>${canEdit(user) ? html`<button>${isNew ? 'Add manufacturer' : 'Save'}</button>` : ''}</form>
  ${isNew ? '' : manufacturerExtras(ctx)}`});
}

function manufacturerExtras(ctx) {
  const { m, comms, quotes, enquiries, docs, products, csrf, user } = ctx;
  const ed = canEdit(user);
  return html`
  <section class="panel"><h2>Conversation log</h2>
  ${comms.length ? html`<ul class="list">${comms.map((c) => html`<li><b>${c.occurred_at}</b> ${pill(c.direction)} ${c.channel ? html`<small>${c.channel}</small>` : ''} — ${c.summary}</li>`)}</ul>` : html`<p class="muted">Nothing logged.</p>`}
  ${ed ? html`<form method="post" action="/admin/manufacturers/${m.id}/comms" class="inline-form">${csrfField(csrf)}<label>Direction${sel('direction', ['Outgoing', 'Incoming', 'Meeting', 'Note'], 'Incoming')}</label>
  ${field('Channel', 'channel', '', 'text', 'placeholder="Email, call, visit"')}${field('Date', 'occurred_at', new Date().toISOString().slice(0, 10), 'date', 'required')}${field('Summary', 'summary', '', 'text', 'required')}<button>Log</button></form>` : ''}</section>
  <section class="panel"><h2>Enquiries</h2>${enquiries.length ? html`<ul class="list">${enquiries.map((e) => html`<li>${pill(e.status)} <a href="/admin/enquiries/${e.id}">${e.subject}</a></li>`)}</ul>` : html`<p class="muted">None.</p>`}
  ${ed ? html`<a class="btn" href="/admin/enquiries/new?manufacturer=${m.id}">Draft an enquiry</a>` : ''}</section>
  <section class="panel"><h2>Quotations</h2>${quotesTable(quotes)}
  ${ed ? html`<form method="post" action="/admin/manufacturers/${m.id}/quotes" class="inline-form">${csrfField(csrf)}
    <label>Style${sel('product_id', [['', '—'], ...products.map((p) => [p.id, p.code])], '')}</label><label>Type${sel('kind', ['Sample', 'Production'], 'Production')}</label>
    ${field('Quantity', 'quantity', '', 'number', 'min="0"')}${field('Unit price', 'unit_price', '', 'number', 'step="0.01" min="0" required')}<label>Currency${sel('currency', CURRENCIES, 'EUR')}</label>
    ${field('MOQ', 'moq', '', 'number', 'min="0"')}${field('Lead time', 'lead_time', '')}${field('Valid until', 'valid_until', '', 'date')}
    <label class="check"><input type="checkbox" name="is_written_quote" value="1"> Written quotation received (attach under Documents)</label>${field('Notes', 'notes', '')}<button>Record</button></form>` : ''}</section>
  <section class="panel"><h2>Documents and certificates</h2>${docsTable(docs, ctx)}${ed ? uploadForm({ csrf, manufacturerId: m.id, products }) : ''}</section>
  ${can(user, 'owner', 'admin') ? html`<form method="post" action="/admin/manufacturers/${m.id}/delete" data-confirm="Delete this manufacturer and its log, quotes and links?">${csrfField(csrf)}<button class="btn-link danger">Delete manufacturer</button></form>` : ''}`;
}

export function enquiriesList(ctx) {
  const { list, q, user } = ctx;
  return adminLayout({ ...ctx, title: 'Enquiries', body: html`
  <header class="head"><h1>Supplier enquiries</h1><p class="muted">Draft → Awaiting approval → Approved (owner/admin) → Sent. Nothing is sent automatically.</p>
  ${canEdit(user) ? html`<a class="btn" href="/admin/enquiries/new">New enquiry</a>` : ''}</header>
  <form class="filters" method="get"><label>Status${sel('status', [['', 'All'], ...ENQUIRY_STATUSES], q.status)}</label><button>Filter</button></form>
  <table class="tbl tbl--wide"><thead><tr><th>Subject</th><th>Manufacturer</th><th>Style</th><th>Template</th><th>Status</th><th>Updated</th></tr></thead><tbody>
  ${list.length ? list.map((e) => html`<tr><td><a href="/admin/enquiries/${e.id}">${e.subject}</a></td><td>${e.manufacturer_name ?? '—'}</td><td>${e.product_code ?? '—'}</td><td>${TEMPLATES.find((t) => t.key === e.template)?.label ?? 'Custom'}</td><td>${pill(e.status)}</td><td>${fmtDate(e.updated_at)}</td></tr>`) : html`<tr><td colspan="6" class="muted">No enquiries yet.</td></tr>`}
  </tbody></table>`});
}

export function enquiryNew(ctx) {
  const { manufacturers, products, q, csrf } = ctx;
  return adminLayout({ ...ctx, title: 'New enquiry', body: html`
  <header class="head"><p class="muted"><a href="/admin/enquiries">Enquiries</a></p><h1>Draft an enquiry</h1></header>
  <form method="post" action="/admin/enquiries" class="grid-form panel">${csrfField(csrf)}
    <label>Template${sel('template', TEMPLATES.map((t) => [t.key, t.label]), q.template || 'initial')}</label>
    <label>Manufacturer / supplier${sel('manufacturer_id', [['', '— none yet —'], ...manufacturers.map((m) => [m.id, `${m.name}${m.country ? ` (${m.country})` : ''}`])], q.manufacturer)}</label>
    <label>Style${sel('product_id', [['', '— none —'], ...products.map((p) => [p.id, `${p.code} ${p.name}`])], q.product)}</label>
    <button>Create draft from template</button>
    <p class="muted span">The draft is filled from the records you choose. You can edit everything before submitting it for approval.</p>
  </form>`});
}

export function enquiryDetail(ctx) {
  const { e, user, csrf, docs, missing, emailConfigured, mailto } = ctx;
  const editable = canEdit(user) && ['Draft', 'Awaiting approval'].includes(e.status);
  const attached = json(e.attachments);
  return adminLayout({ ...ctx, title: e.subject, body: html`
  <header class="head"><p class="muted"><a href="/admin/enquiries">Enquiries</a></p><h1>${e.subject}</h1>
  <p>${pill(e.status)} ${e.manufacturer_name ? html`To <a href="/admin/manufacturers/${e.manufacturer_id}">${e.manufacturer_name}</a>` : ''} ${e.product_code ? html`· ${e.product_code}` : ''}</p>
  ${e.approved_at ? html`<p class="muted">Approved by ${e.approver_name} on ${e.approved_at}</p>` : ''}${e.sent_at ? html`<p class="muted">Sent ${e.sent_at} via ${e.sent_via}</p>` : ''}</header>
  ${missing.length ? html`<p class="flash flash--err">Unfilled placeholders: ${missing.map((m) => `{{${m}}}`).join(', ')}. Complete them before approval.</p>` : ''}
  <form method="post" action="/admin/enquiries/${e.id}" class="panel">${csrfField(csrf)}<fieldset ${raw(editable ? '' : 'disabled')}>
    ${field('To (email)', 'to_email', e.to_email, 'email')}${field('Subject', 'subject', e.subject, 'text', 'required')}
    <label>Message<textarea name="body" rows="22" class="mono">${e.body}</textarea></label>
    <fieldset class="checks"><legend>Attach documents</legend>${docs.length ? docs.map((d) => html`<label class="check"><input type="checkbox" name="attachments" value="${d.id}" ${attached.includes(d.id) ? raw('checked') : ''}> ${d.title} <small>(${d.category})</small></label>`) : html`<p class="muted">No documents for this style or manufacturer yet.</p>`}</fieldset>
  </fieldset>${editable ? html`<button>Save draft</button>` : ''}</form>
  <section class="panel actions"><h2>Workflow</h2>
    ${e.status === 'Draft' && canEdit(user) ? action(e.id, 'submit', 'Submit for approval', csrf) : ''}
    ${e.status === 'Awaiting approval' && can(user, 'owner', 'admin') ? html`${action(e.id, 'approve', 'Approve this enquiry', csrf, 'I have read the full message and attachments and approve sending it.')}${action(e.id, 'return', 'Return to draft', csrf)}` : ''}
    ${e.status === 'Awaiting approval' && !can(user, 'owner', 'admin') ? html`<p class="muted">Waiting for an owner or admin to approve.</p>` : ''}
    ${e.status === 'Approved' && canEdit(user) ? html`
      ${emailConfigured ? action(e.id, 'send', 'Send now via configured email provider', csrf, 'Send this approved enquiry now?') : html`<p class="muted">No email provider is configured, so the site cannot send. Open it in your own email client, then mark it sent.</p>`}
      <p><a class="btn" href="${mailto}">Open in email client</a></p>${action(e.id, 'mark-sent', 'Mark as sent manually', csrf)}` : ''}
    ${['Sent', 'Responded'].includes(e.status) && canEdit(user) ? html`<form method="post" action="/admin/enquiries/${e.id}/respond">${csrfField(csrf)}<label>Supplier response (summary or pasted text)<textarea name="response" rows="6">${e.response ?? ''}</textarea></label><button>Save response</button></form>${action(e.id, 'close', 'Close enquiry', csrf)}` : ''}
  </section>`});
}
const action = (id, act, label, csrf, confirm) => html`<form method="post" action="/admin/enquiries/${id}/${act}" ${confirm ? raw(`data-confirm="${confirm}"`) : ''}>${csrfField(csrf)}<button>${label}</button></form>`;

export function costingPage(ctx) {
  const { products, saved, current, csrf, fx, user } = ctx;
  const inputs = current ? json(current.inputs) : {};
  const groups = [...new Set(FIELDS.map((f) => f.group))];
  return adminLayout({ ...ctx, title: 'Costing', body: html`
  <header class="head"><h1>Costing and pricing calculator</h1><p class="muted">Estimates only unless every input comes from a written quotation. Currency rates are entered by you; no live feed is connected.</p></header>
  <div class="calc">
  <form method="post" action="/admin/costing" class="panel calc__form" id="costing-form">${csrfField(csrf)}
    ${current ? html`<input type="hidden" name="id" value="${current.id}">` : ''}
    ${field('Scenario name', 'name', current?.name ?? '', 'text', 'required maxlength="120"')}
    <label>Style${sel('product_id', [['', '— general —'], ...products.map((p) => [p.id, `${p.code} ${p.name}`])], current?.product_id ?? ctx.q.product)}</label>
    <label>Currency of inputs${sel('currency', CURRENCIES, current?.currency ?? 'ZAR')}</label>
    ${groups.map((g) => html`<fieldset><legend>${g}</legend>${FIELDS.filter((f) => f.group === g).map((f) => field(f.label, f.key, inputs[f.key] ?? f.def, 'number', 'step="any" min="0" data-calc'))}</fieldset>`)}
    ${canEdit(user) ? html`<button>Save scenario</button>` : ''}
  </form>
  <section class="panel calc__out" aria-live="polite"><h2>Results</h2><div id="costing-results" data-fx="${JSON.stringify(fx)}"><p class="muted">Enable JavaScript for live results; saved scenarios are recalculated on the server.</p></div></section>
  </div>
  <section class="panel"><h2>Saved scenarios</h2>${saved.length ? html`<ul class="list">${saved.map((c) => html`<li><a href="/admin/costing?id=${c.id}">${c.name}</a> <small>${c.product_code ?? 'General'} · ${c.currency} · ${fmtDate(c.created_at)}</small></li>`)}</ul>` : html`<p class="muted">None yet.</p>`}</section>`});
}

export function tasksPage(ctx) {
  const { tasks, products, csrf, user } = ctx;
  const ed = canEdit(user);
  return adminLayout({ ...ctx, title: 'Tasks', body: html`
  <header class="head"><h1>Tasks and roadmap</h1></header>
  ${ed ? html`<form method="post" action="/admin/tasks" class="inline-form panel">${csrfField(csrf)}${field('Task', 'title', '', 'text', 'required maxlength="300"')}
    <label>Stage${sel('stage', ['Stage 1 — Brand foundations', 'Stage 2 — Materials', 'Stage 2 — Manufacturers', 'Stage 3 — Sampling', 'Stage 4 — Production preparation', 'Stage 4 — Legal', 'Stage 5 — Launch', 'Stage 6 — Growth'], '')}</label>
    <label>Style${sel('product_id', [['', '—'], ...products.map((p) => [p.id, p.code])], '')}</label>${field('Due', 'due_date', '', 'date')}<label>Priority${sel('priority', ['High', 'Normal', 'Low'], 'Normal')}</label>${field('Owner', 'owner', '')}<button>Add</button></form>` : ''}
  <table class="tbl tbl--wide"><thead><tr><th>Task</th><th>Stage</th><th>Style</th><th>Due</th><th>Priority</th><th>Owner</th><th>Status</th></tr></thead><tbody>
  ${tasks.map((t) => html`<tr class="${t.status === 'Done' ? 'row-done' : ''}"><td>${t.title}</td><td>${t.stage ?? ''}</td><td>${t.product_code ?? ''}</td><td>${t.due_date ?? ''}</td><td>${pill(t.priority)}</td><td>${t.owner ?? ''}</td>
  <td>${ed ? html`<form method="post" action="/admin/tasks/${t.id}" class="auto-submit">${csrfField(csrf)}${sel('status', ['Open', 'In progress', 'Blocked', 'Done'], t.status)}<noscript><button>Save</button></noscript></form>` : t.status}</td></tr>`)}
  </tbody></table>`});
}

export function sustainabilityPage(ctx) {
  const { rows, claims, docs, csrf, user } = ctx;
  return adminLayout({ ...ctx, title: 'Sustainability', body: html`
  <header class="head"><h1>Sustainability tracking</h1><p class="muted">Every public claim must link to evidence. Goals, measured results and verified facts are kept apart.</p></header>
  <table class="tbl tbl--wide"><thead><tr><th>Style</th><th>Vegan verification</th><th>Recycled %</th><th>Deadstock %</th><th>Factory</th><th>Certifications</th><th>End of life</th></tr></thead><tbody>
  ${rows.map((r) => html`<tr><td><a href="/admin/products/${r.id}#sustainability">${r.code}</a></td><td>${pill(r.vegan_verification)}</td><td>${r.recycled_pct ?? '—'}</td><td>${r.deadstock_pct ?? '—'}</td><td>${r.factory_location || '—'}</td><td>${r.certifications || '—'}</td><td>${r.end_of_life || '—'}</td></tr>`)}
  </tbody></table>
  <section class="panel"><h2>House-wide commitments</h2>${claimsTable(claims, ctx)}${canEdit(user) ? claimForm(null, docs, csrf) : ''}</section>`});
}

export function journalAdmin(ctx) {
  const { posts, edit, csrf, user } = ctx;
  const ed = canEdit(user);
  return adminLayout({ ...ctx, title: 'Journal', body: html`
  <header class="head"><h1>Journal</h1></header>
  <table class="tbl"><thead><tr><th>Title</th><th>Published</th><th></th></tr></thead><tbody>${posts.map((j) => html`<tr><td>${j.title}</td><td>${j.published ? j.published_at : 'Draft'}</td><td><a href="/admin/journal?id=${j.id}">Edit</a> · <a href="/journal/${j.slug}" target="_blank" rel="noopener">View</a></td></tr>`)}</tbody></table>
  ${ed ? html`<form method="post" action="/admin/journal" class="panel grid-form">${csrfField(csrf)}<h2 class="span">${edit ? 'Edit entry' : 'New entry'}</h2>${edit ? html`<input type="hidden" name="id" value="${edit.id}">` : ''}
    ${field('Title', 'title', edit?.title, 'text', 'required')}${field('Slug', 'slug', edit?.slug, 'text', 'required pattern="[a-z0-9-]+"')}${field('Kicker', 'kicker', edit?.kicker)}${field('Image path', 'image', edit?.image, 'text', 'placeholder="/img/editorial/architecture.jpg"')}
    <div class="span">${area('Excerpt', 'excerpt', edit?.excerpt, 2)}${area('Body — plain text; blank line between paragraphs; "## " starts a heading', 'body', edit?.body, 16)}</div>
    ${field('Publish date', 'published_at', edit?.published_at, 'date')}<label class="check"><input type="checkbox" name="published" value="1" ${edit?.published ? raw('checked') : ''}> Published</label><button>Save entry</button></form>` : ''}`});
}

export function audience(ctx) {
  const { subs, waitlist, messages, csrf, user } = ctx;
  const full = can(user, 'owner', 'admin');
  return adminLayout({ ...ctx, title: 'Audience', body: html`
  <header class="head"><h1>Audience and messages</h1><p class="muted">Personal information. Export only for a lawful purpose, and delete on request.</p></header>
  <section class="panel"><h2>Messages (${messages.length})</h2><table class="tbl"><thead><tr><th>Received</th><th>Topic</th><th>From</th><th>Message</th><th>Status</th></tr></thead><tbody>
  ${messages.map((m) => html`<tr><td>${m.created_at}</td><td>${m.topic}</td><td>${m.name} &lt;${m.email}&gt;${m.organisation ? html`<br><small>${m.organisation}</small>` : ''}</td><td class="pre">${m.body}</td>
  <td><form method="post" action="/admin/messages/${m.id}" class="auto-submit">${csrfField(csrf)}${sel('status', ['New', 'Replied', 'Archived'], m.status)}<noscript><button>Save</button></noscript></form></td></tr>`)}</tbody></table></section>
  ${full ? html`<section class="panel"><h2>Circle members (${subs.filter((s) => !s.unsubscribed_at).length} active)</h2><a href="/admin/audience/subscribers.csv">Export CSV</a>
  <table class="tbl"><thead><tr><th>Nº</th><th>Email</th><th>Country</th><th>Consented</th><th>Confirmed</th><th>Source</th><th>Unsubscribed</th></tr></thead><tbody>${subs.map((s) => html`<tr><td>${s.member_no ?? ''}</td><td>${s.email}</td><td>${s.country ?? ''}</td><td>${s.consent_at}</td><td>${s.confirmed_at ?? 'Pending'}</td><td>${s.source}</td><td>${s.unsubscribed_at ?? ''}</td></tr>`)}</tbody></table></section>
  <section class="panel"><h2>Waitlists (${waitlist.length})</h2><table class="tbl"><thead><tr><th>Style</th><th>Email</th><th>Joined</th></tr></thead><tbody>${waitlist.map((w) => html`<tr><td>${w.code}</td><td>${w.email}</td><td>${w.created_at}</td></tr>`)}</tbody></table></section>` : html`<p class="muted">Subscriber and waitlist lists are visible to owners and admins.</p>`}`});
}

export function settingsPage(ctx) {
  const { settings, users, csrf, user, emailStatus } = ctx;
  const owner = can(user, 'owner');
  const fx = json(settings.fx_rates) || {};
  return adminLayout({ ...ctx, title: 'Settings', body: html`
  <header class="head"><h1>Settings</h1></header>
  <section class="panel"><h2>Integrations</h2><table class="tbl"><tbody>
    <tr><th>Email sending</th><td>${emailStatus}</td></tr>
    <tr><th>Payments</th><td>Not connected. See README → Commerce before connecting Stripe or another provider.</td></tr>
    <tr><th>File storage</th><td>Private local disk (storage/uploads). See README → Storage to move to S3-compatible storage.</td></tr>
  </tbody></table></section>
  ${can(user, 'owner', 'admin') ? html`<form method="post" action="/admin/settings" class="panel grid-form">${csrfField(csrf)}<h2 class="span">Company and display</h2>
    ${field('Registered company name', 'company_legal_name', settings.company_legal_name)}${field('Registration number', 'company_registration', settings.company_registration)}
    ${field('Information Officer (POPIA)', 'information_officer', settings.information_officer)}${field('Public contact email', 'contact_email', settings.contact_email, 'email')}
    <fieldset class="checks span"><legend>Currency rates — ZAR per 1 unit (enter from your bank; dated manually)</legend>
      ${['EUR', 'GBP', 'USD'].map((c) => field(c, `fx_${c}`, fx[c], 'number', 'step="any" min="0"'))}${field('Rates as of', 'fx_date', fx.date, 'date')}</fieldset>
    ${owner ? html`<fieldset class="checks span danger-zone"><legend>Commerce</legend><label class="check"><input type="checkbox" name="commerce_enabled" value="1" ${settings.commerce_enabled === '1' ? raw('checked') : ''}> Enable commerce mode</label>
    <p class="muted">Leave off until legal, financial, tax, fulfilment, inventory and customer-service arrangements are approved. Even when on, no checkout exists until a payment provider is integrated.</p></fieldset>` : ''}
    <button>Save settings</button></form>` : ''}
  ${owner ? html`<section class="panel"><h2>Team accounts</h2><table class="tbl"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Last sign-in</th><th>Status</th></tr></thead><tbody>
    ${users.map((u) => html`<tr><td>${u.name}</td><td>${u.email}</td><td>${u.role}</td><td>${u.last_login ?? '—'}</td><td>${u.disabled ? 'Disabled' : 'Active'}${u.id !== user.id ? html` <form method="post" action="/admin/users/${u.id}/toggle" class="inline">${csrfField(csrf)}<button class="btn-link">${u.disabled ? 'Enable' : 'Disable'}</button></form>` : ''}</td></tr>`)}</tbody></table>
    <form method="post" action="/admin/users" class="inline-form">${csrfField(csrf)}${field('Name', 'name', '', 'text', 'required')}${field('Email', 'email', '', 'email', 'required')}
    <label>Role${sel('role', [['admin', 'Admin — everything except accounts'], ['editor', 'Editor — edit records, draft enquiries'], ['viewer', 'Viewer — read only'], ['owner', 'Owner']], 'editor')}</label>
    ${field('Temporary password (12+ characters)', 'password', '', 'password', 'required minlength="12" autocomplete="new-password"')}<button>Create account</button></form>
    <p class="muted">Roles: owners manage accounts and commerce; owners and admins approve enquiries, see subscriber lists and delete documents; editors edit records and draft enquiries; viewers read only.</p></section>` : ''}
  <section class="panel"><h2>Change your password</h2><form method="post" action="/admin/password" class="inline-form">${csrfField(csrf)}
    ${field('Current password', 'current', '', 'password', 'required autocomplete="current-password"')}${field('New password', 'password', '', 'password', 'required minlength="12" autocomplete="new-password"')}<button>Change password</button></form></section>`});
}

export function demandPage(ctx) {
  const { styles, members, countries, interests, sizes, votes, conv, vote } = ctx;
  const bar = (n, max) => html`<span class="bar"><span style="width:${max ? Math.round((n / max) * 100) : 0}%"></span></span>`;
  const tally = (rows) => { const max = Math.max(0, ...rows.map((r) => r[1])); return rows.length ? html`<table class="tbl"><tbody>${rows.map(([k, n]) => html`<tr><td>${k}</td><td class="num">${n}</td><td>${bar(n, max)}</td></tr>`)}</tbody></table>` : html`<p class="muted">No answers yet.</p>`; };
  return adminLayout({ ...ctx, title: 'Demand', body: html`
  <header class="head"><h1>Demand and viability</h1><p class="muted">What the Circle and the waitlists say, set against each style's break-even. Use it to decide which styles to make first, and how many.</p></header>
  <section class="kpis"><div><span>${members}</span>Active Circle members</div><div><span>${styles.reduce((s, r) => s + r.waitlist, 0)}</span>Waitlist sign-ups</div><div><span>${styles.filter((r) => r.signal === 'Ahead of break-even').length}</span>Styles with demand above break-even</div></section>
  <section class="panel"><h2>Viability gate, by style</h2>
  <form class="filters" method="get"><label>Assumed waitlist-to-order conversion (%)<input type="number" name="conv" min="1" max="100" value="${conv}"></label><button>Recalculate</button></form>
  <table class="tbl"><thead><tr><th>Style</th><th>Waitlist</th><th>Circle interest in category</th><th>Expected orders at ${conv}%</th><th>Break-even (latest costing)</th><th>Signal</th></tr></thead><tbody>
  ${styles.map((r) => html`<tr><td><a href="/admin/products/${r.id}">${r.code}</a> ${r.name}</td><td class="num">${r.waitlist}</td><td class="num">${r.interest}</td><td class="num">${r.expected}</td>
    <td>${r.breakEven != null ? html`${r.breakEven} units <small>(${r.costingName})</small>` : html`<a href="/admin/costing?product=${r.id}">Cost it</a>`}</td><td><span class="pill pill--${r.signal.toLowerCase().replace(/[^a-z]+/g, '-')}">${r.signal}</span></td></tr>`)}
  </tbody></table>
  <p class="muted">The conversion rate is your assumption, not data. Treat a waitlist as a signal, never as orders. Produce a style only when expected orders reach break-even, or when you choose to carry the loss deliberately.</p></section>
  <div class="cols">
    <section class="panel"><h2>${vote.question}</h2>${tally(votes)}<p class="muted">Members were told the studio makes the final call. Tell them the result in the next letter.</p></section>
    <section class="panel"><h2>Interests</h2>${tally(interests)}</section>
  </div>
  <div class="cols">
    <section class="panel"><h2>Clothing sizes</h2>${tally(sizes.clothing)}</section>
    <section class="panel"><h2>Shoe sizes (EU)</h2>${tally(sizes.shoe)}</section>
    <section class="panel"><h2>Countries</h2>${tally(countries)}</section>
  </div>`});
}
