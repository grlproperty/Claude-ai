import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.js';
import { hashPassword } from '../src/lib/security.js';
import { PRODUCTS } from '../src/data/collection.js';

let server, base, db, dir;
const PW = 'correct horse battery staple';

before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'nocturne-test-'));
  const app = createApp({ dbFile: join(dir, 'test.db'), uploadDir: join(dir, 'uploads'), env: { EMAIL_PROVIDER: 'none' } });
  db = app.locals.db;
  const h = await hashPassword(PW);
  for (const [email, role] of [['owner@test.local', 'owner'], ['editor@test.local', 'editor'], ['viewer@test.local', 'viewer']]) {
    db.prepare('INSERT INTO users (email, name, role, password_hash) VALUES (?,?,?,?)').run(email, role, role, h);
  }
  await new Promise((r) => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.close(); db.close(); rmSync(dir, { recursive: true, force: true }); });

// Minimal browser: keeps cookies, does not follow redirects.
function client() {
  const jar = {};
  const req = async (path, { method = 'GET', form, body, headers = {} } = {}) => {
    const h = { ...headers, cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ') };
    let payload = body;
    if (form) { payload = new URLSearchParams(form).toString(); h['content-type'] = 'application/x-www-form-urlencoded'; }
    const res = await fetch(base + path, { method, headers: h, body: payload, redirect: 'manual' });
    for (const c of res.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv.split('='); if (v) jar[k] = v; else delete jar[k]; }
    return { status: res.status, location: res.headers.get('location'), text: await res.text(), headers: res.headers };
  };
  return { req, jar };
}
const csrfOf = (html) => html.match(/name="_csrf" value="([^"]+)"/)?.[1];
async function login(email) {
  const c = client();
  const page = await c.req('/admin/login');
  const r = await c.req('/admin/login', { method: 'POST', form: { _csrf: csrfOf(page.text), email, password: PW, next: '/admin' } });
  assert.equal(r.status, 303); assert.equal(r.location, '/admin');
  const dash = await c.req('/admin');
  c.csrf = csrfOf(dash.text);
  return c;
}
const formTime = () => String(Date.now() - 5000);

test('every public page renders', async () => {
  const c = client();
  for (const p of ['/', '/circle', '/collection', '/world', '/responsibility', '/forever-house', '/journal', '/about', '/contact', '/privacy', '/cookies', '/terms', '/shipping-returns', '/passport/SPECIMEN-0001', '/sitemap.xml', '/robots.txt', '/healthz']) {
    const r = await c.req(p);
    assert.equal(r.status, 200, p);
  }
  assert.equal((await c.req('/nope')).status, 404);
});

test('all 13 styles have product pages with no invented price or certification', async () => {
  assert.equal(PRODUCTS.length, 13);
  const c = client();
  for (const p of PRODUCTS) {
    const r = await c.req(`/collection/${p.slug}`);
    assert.equal(r.status, 200, p.slug);
    assert.match(r.text, new RegExp(p.code));
    assert.match(r.text, /Price to be announced/);
    assert.match(r.text, /Concept render/);
    assert.doesNotMatch(r.text, /R\s?\d|€\s?\d|\$\s?\d/, 'no price shown');
  }
  const resp = await c.req('/responsibility');
  assert.match(resp.text, /holds no certifications at present/);
});

test('security headers are set and admin is noindexed', async () => {
  const r = await client().req('/');
  assert.match(r.headers.get('content-security-policy'), /script-src 'self'/);
  assert.equal(r.headers.get('x-frame-options'), 'DENY');
  assert.match((await client().req('/robots.txt')).text, /Disallow: \/admin/);
});

test('admin requires sign-in, and wrong passwords are refused', async () => {
  const c = client();
  const r = await c.req('/admin/products');
  assert.equal(r.status, 303); assert.match(r.location, /^\/admin\/login/);
  const page = await c.req('/admin/login');
  const bad = await c.req('/admin/login', { method: 'POST', form: { _csrf: csrfOf(page.text), email: 'owner@test.local', password: 'wrong password here' } });
  assert.equal(bad.location, '/admin/login?e=1');
  const nocsrf = await c.req('/admin/login', { method: 'POST', form: { email: 'owner@test.local', password: PW } });
  assert.equal(nocsrf.status, 403);
});

test('admin POSTs need a valid CSRF token and same origin', async () => {
  const c = await login('owner@test.local');
  assert.equal((await c.req('/admin/tasks', { method: 'POST', form: { title: 'x' } })).status, 403);
  assert.equal((await c.req('/admin/tasks', { method: 'POST', form: { _csrf: c.csrf, title: 'x' }, headers: { origin: 'https://evil.example' } })).status, 403);
  assert.equal((await c.req('/admin/tasks', { method: 'POST', form: { _csrf: c.csrf, title: 'Real task' } })).status, 303);
});

test('dashboard and product workspace load for each style', async () => {
  const c = await login('viewer@test.local');
  assert.match((await c.req('/admin')).text, /Collection pipeline/);
  for (const { id } of db.prepare('SELECT id FROM products').all()) assert.equal((await c.req(`/admin/products/${id}`)).status, 200);
  for (const p of ['/admin/manufacturers', '/admin/enquiries', '/admin/quotes', '/admin/costing', '/admin/documents', '/admin/tasks', '/admin/sustainability', '/admin/journal', '/admin/audience', '/admin/settings']) {
    assert.equal((await c.req(p)).status, 200, p);
  }
});

test('viewers cannot edit', async () => {
  const c = await login('viewer@test.local');
  assert.equal((await c.req('/admin/tasks', { method: 'POST', form: { _csrf: c.csrf, title: 'nope' } })).status, 403);
});

test('manufacturer needs a source; unverified leads cannot be approved; disqualification overrides score', async () => {
  const c = await login('owner@test.local');
  const noSource = await c.req('/admin/manufacturers', { method: 'POST', form: { _csrf: c.csrf, name: 'Test Atelier' } });
  assert.equal(noSource.location, '/admin/manufacturers/new');
  const r = await c.req('/admin/manufacturers', { method: 'POST', form: { _csrf: c.csrf, name: 'Test Atelier', source: 'Unit test fixture', country: 'South Africa', decision: 'Approved', score_worker: '5', score_environment: '5' } });
  const id = Number(r.location.split('/').pop());
  let m = db.prepare('SELECT * FROM manufacturers WHERE id = ?').get(id);
  assert.equal(m.verification, 'Research lead');
  assert.equal(m.decision, 'Shortlisted');
  await c.req(`/admin/manufacturers/${id}`, { method: 'POST', form: { _csrf: c.csrf, name: 'Test Atelier', source: 'fixture', disqualified: '1', score_worker: '5' } });
  m = db.prepare('SELECT * FROM manufacturers WHERE id = ?').get(id);
  assert.equal(m.decision, 'Rejected');
  assert.match((await c.req('/admin/manufacturers')).text, /Disqualified/);
  db.prepare('DELETE FROM manufacturers WHERE id = ?').run(id);
});

test('enquiry workflow: editors draft, only owner/admin approve, nothing sends without a provider', async () => {
  const owner = await login('owner@test.local');
  const editor = await login('editor@test.local');
  const mr = await owner.req('/admin/manufacturers', { method: 'POST', form: { _csrf: owner.csrf, name: 'Fixture Works', source: 'fixture', email: 'studio@fixture.test', contact_name: 'Sam', categories: 'handbags' } });
  const mid = mr.location.split('/').pop();
  const pid = db.prepare("SELECT id FROM products WHERE code = 'N001-BA-001'").get().id;
  const er = await editor.req('/admin/enquiries', { method: 'POST', form: { _csrf: editor.csrf, template: 'sampling', manufacturer_id: mid, product_id: pid } });
  const eid = er.location.split('/').pop();
  let e = db.prepare('SELECT * FROM enquiries WHERE id = ?').get(eid);
  assert.match(e.body, /The Eclipse Bag/); assert.match(e.body, /Dear Sam/);
  assert.equal(e.status, 'Draft');

  await editor.req(`/admin/enquiries/${eid}/submit`, { method: 'POST', form: { _csrf: editor.csrf } });
  assert.equal(db.prepare('SELECT status FROM enquiries WHERE id = ?').get(eid).status, 'Awaiting approval');
  assert.equal((await editor.req(`/admin/enquiries/${eid}/approve`, { method: 'POST', form: { _csrf: editor.csrf } })).status, 403);

  await owner.req(`/admin/enquiries/${eid}/approve`, { method: 'POST', form: { _csrf: owner.csrf } });
  e = db.prepare('SELECT * FROM enquiries WHERE id = ?').get(eid);
  assert.equal(e.status, 'Approved'); assert.ok(e.approved_by);

  await owner.req(`/admin/enquiries/${eid}/send`, { method: 'POST', form: { _csrf: owner.csrf } });
  assert.equal(db.prepare('SELECT status FROM enquiries WHERE id = ?').get(eid).status, 'Approved', 'no provider → not sent');

  await owner.req(`/admin/enquiries/${eid}/mark-sent`, { method: 'POST', form: { _csrf: owner.csrf } });
  assert.equal(db.prepare('SELECT status FROM enquiries WHERE id = ?').get(eid).status, 'Sent');
  assert.ok(db.prepare('SELECT COUNT(*) c FROM communications WHERE manufacturer_id = ?').get(mid).c >= 1);
});

test('placeholders block submission', async () => {
  const c = await login('owner@test.local');
  const er = await c.req('/admin/enquiries', { method: 'POST', form: { _csrf: c.csrf, template: 'sampling' } });
  const eid = er.location.split('/').pop();
  await c.req(`/admin/enquiries/${eid}/submit`, { method: 'POST', form: { _csrf: c.csrf } });
  assert.equal(db.prepare('SELECT status FROM enquiries WHERE id = ?').get(eid).status, 'Draft');
});

test('measured or verified claims need evidence', async () => {
  const c = await login('owner@test.local');
  const before = db.prepare('SELECT COUNT(*) c FROM claims').get().c;
  await c.req('/admin/claims', { method: 'POST', form: { _csrf: c.csrf, statement: 'Uses 100% recycled content', kind: 'verified', publish: '1' } });
  assert.equal(db.prepare('SELECT COUNT(*) c FROM claims').get().c, before);
  await c.req('/admin/claims', { method: 'POST', form: { _csrf: c.csrf, statement: 'Aim for traceable trims', kind: 'goal' } });
  assert.equal(db.prepare('SELECT COUNT(*) c FROM claims').get().c, before + 1);
});

test('documents upload privately and download only when signed in', async () => {
  const c = await login('editor@test.local');
  const fd = new FormData();
  fd.append('_csrf', c.csrf); fd.append('title', 'Spec'); fd.append('category', 'Fabric specification');
  fd.append('file', new Blob(['hello spec']), 'spec.txt');
  const up = await fetch(`${base}/admin/documents`, { method: 'POST', body: fd, headers: { cookie: Object.entries(c.jar).map(([k, v]) => `${k}=${v}`).join('; ') }, redirect: 'manual' });
  assert.equal(up.status, 303);
  const d = db.prepare("SELECT * FROM documents WHERE title = 'Spec'").get();
  assert.ok(d);
  const dl = await c.req(`/admin/documents/${d.id}/download`);
  assert.equal(dl.text, 'hello spec');
  assert.match(dl.headers.get('content-disposition'), /attachment/);
  assert.equal((await client().req(`/admin/documents/${d.id}/download`)).status, 303);
  assert.equal((await client().req(`/uploads/${d.stored_name}`)).status, 404);

  const bad = new FormData(); bad.append('_csrf', c.csrf); bad.append('title', 'x'); bad.append('file', new Blob(['<svg/>']), 'x.svg');
  await fetch(`${base}/admin/documents`, { method: 'POST', body: bad, headers: { cookie: Object.entries(c.jar).map(([k, v]) => `${k}=${v}`).join('; ') }, redirect: 'manual' });
  assert.equal(db.prepare("SELECT COUNT(*) c FROM documents WHERE title = 'x'").get().c, 0);
});

test('newsletter needs consent, drops bots, stores consent record', async () => {
  const c = client();
  await c.req('/newsletter', { method: 'POST', form: { email: 'a@b.co', t: formTime() } });
  assert.equal(db.prepare("SELECT COUNT(*) c FROM subscribers WHERE email = 'a@b.co'").get().c, 0);
  await c.req('/newsletter', { method: 'POST', form: { email: 'bot@b.co', consent: '1', website: 'spam', t: formTime() } });
  assert.equal(db.prepare("SELECT COUNT(*) c FROM subscribers WHERE email = 'bot@b.co'").get().c, 0);
  const r = await c.req('/newsletter', { method: 'POST', form: { email: 'Reader@Example.com', consent: '1', t: formTime(), source: 'home' } });
  assert.match(r.location, /^\/circle\/welcome\?n=\d+$/);
  const s = db.prepare("SELECT * FROM subscribers WHERE email = 'reader@example.com'").get();
  assert.ok(s.consent_text && s.consent_at);
  const un = await c.req('/newsletter/unsubscribe', { method: 'POST', form: { token: s.token } });
  assert.match(un.text, /Unsubscribed/);
});

test('waitlist and contact forms store submissions', async () => {
  const c = client();
  await c.req('/collection/the-lumen-boot/waitlist', { method: 'POST', form: { email: 'w@x.co', consent: '1', t: formTime() } });
  assert.equal(db.prepare("SELECT COUNT(*) c FROM waitlist WHERE email = 'w@x.co'").get().c, 1);
  await c.req('/contact', { method: 'POST', form: { topic: 'suppliers', email: 's@x.co', body: '<script>x</script> we make shoes', consent: '1', t: formTime() } });
  const owner = await login('owner@test.local');
  const page = await owner.req('/admin/audience');
  assert.match(page.text, /&lt;script&gt;x&lt;\/script&gt;/, 'message is escaped');
});

test('available-for-sale needs final approval; prices show only when confirmed', async () => {
  const c = await login('owner@test.local');
  const p = db.prepare("SELECT * FROM products WHERE code = 'N001-AC-002'").get();
  const base = { _csrf: c.csrf, tagline: p.tagline, concept: p.concept, description: p.description, colour_name: p.colour_name, colour_hex: p.colour_hex, material: p.material,
    features: 'a', construction: 'b', measurements: 'Strap width: 40 mm', size_basis: 'x', repair: 'r', care: 'c', public: '1', waitlist_open: '1',
    sample_status: 'Not requested', fit_approval: 'Not started', testing_status: 'Not started', production_status: 'Not scheduled', final_approval: 'Not approved' };
  await c.req(`/admin/products/${p.id}`, { method: 'POST', form: { ...base, status: '15' } });
  assert.equal(db.prepare('SELECT status FROM products WHERE id = ?').get(p.id).status, 1);
  await c.req(`/admin/products/${p.id}`, { method: 'POST', form: { ...base, status: '2', price_amount: '1800', price_currency: 'ZAR' } });
  assert.match((await client().req(`/collection/${p.slug}`)).text, /Price to be announced/);
  await c.req(`/admin/products/${p.id}`, { method: 'POST', form: { ...base, status: '2', price_amount: '1800', price_currency: 'ZAR', price_confirmed: '1' } });
  assert.match((await client().req(`/collection/${p.slug}`)).text, /R\s?1[\s,.]?800/);
});

test('costing saves and recomputes server-side; QR code renders', async () => {
  const c = await login('owner@test.local');
  const r = await c.req('/admin/costing', { method: 'POST', form: { _csrf: c.csrf, name: 'Eclipse first run', currency: 'ZAR', quantity: '50', materials: '600', labour: '900', retail: '9200', vat_pct: '15' } });
  assert.match(r.location, /\/admin\/costing\?id=\d+/);
  const saved = JSON.parse(db.prepare("SELECT inputs FROM costings WHERE name = 'Eclipse first run'").get().inputs);
  assert.equal(saved._result.unitManufacturing, 1500);
  const ps = db.prepare('SELECT id FROM passports').get();
  const qr = await c.req(`/admin/passports/${ps.id}/qr.svg`);
  assert.match(qr.text, /<svg/);
});

test('Circle: numbered founding membership, preferences feed the demand view', async () => {
  const c = client();
  const join = (email, extra = {}) => c.req('/circle', { method: 'POST', form: { email, consent: '1', t: formTime(), ...extra } });
  const a = await join('one@circle.co', { country: 'South Africa', interests: 'handbags', size_clothing: 'EU38', size_shoe: '38', vote: 'Espresso' });
  const b = await join('two@circle.co', { vote: 'Espresso', interests: 'not-a-real-interest' });
  const na = Number(a.location.split('=')[1]), nb = Number(b.location.split('=')[1]);
  assert.equal(nb, na + 1, 'numbers are sequential');
  assert.match((await c.req(a.location)).text, new RegExp(`Nº ${String(na).padStart(4, '0')}`));
  assert.equal((await c.req('/circle/welcome?n=99999')).status, 404);
  const again = await join('one@circle.co');
  assert.match(again.location, /already-subscribed/);
  const owner = await login('owner@test.local');
  const d = await owner.req('/admin/demand');
  assert.equal(d.status, 200);
  assert.match(d.text, /Charcoal or Espresso/);
  assert.match(d.text, /<td>Espresso<\/td><td class="num">2<\/td>/);
});

test('research leads are seeded unverified, with a source', () => {
  const rows = db.prepare('SELECT * FROM manufacturers').all();
  assert.ok(rows.length >= 10);
  for (const m of rows.filter((r) => r.evidence?.startsWith('Found by web search'))) {
    assert.equal(m.verification, 'Research lead');
    assert.notEqual(m.decision, 'Approved');
    assert.ok(m.source);
  }
});

test('Cape Town enquiries load as unsendable drafts until completed and approved', () => {
  const rows = db.prepare("SELECT e.*, m.name FROM enquiries e JOIN manufacturers m ON m.id = e.manufacturer_id WHERE e.subject LIKE '%NOCTURNE%' AND m.city LIKE '%Cape Town%'").all();
  assert.equal(rows.length, 4);
  for (const e of rows) {
    assert.equal(e.status, 'Draft');
    assert.equal(e.to_email, null);
    assert.match(e.body, /\{\{sender_name\}\}/);
  }
});
