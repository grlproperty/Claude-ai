import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compute, convert } from '../public/js/costing.mjs';
import { scoreManufacturer } from '../src/lib/scoring.js';
import { html, raw, prose } from '../src/lib/html.js';
import { hashPassword, verifyPassword, isEmail } from '../src/lib/security.js';
import { fillTemplate, unfilled, TEMPLATES } from '../src/data/templates.js';
import { sendEmail } from '../src/lib/email.js';

test('costing maths', () => {
  const r = compute({ quantity: 100, materials: 400, labour: 500, trims: 80, packaging: 20, manufacturing: 0, sampling: 6000, pattern: 3000, testing: 1000,
    freight: 50, duty_pct: 10, qc_pct: 2, retail: 5750, vat_pct: 15, returns_pct: 0, repairs_pct: 0, payment_pct: 0, payment_fixed: 0, wholesale_divisor: 2.5, marketing: 10000, operating: 0, contingency_pct: 0 });
  assert.equal(r.unitManufacturing, 1000);
  assert.equal(r.duty, 105);
  assert.equal(r.qc, 20);
  assert.equal(r.landed, 1175);
  assert.equal(r.devPerUnit, 100);
  assert.equal(r.retailNet, 5000);
  assert.equal(r.grossMargin, 76.5);
  assert.equal(r.wholesale, 2000);
  assert.equal(r.breakEven, Math.ceil(20000 / 3825));
  assert.equal(r.cashRequirement, 20000 + 117500);
  assert.equal(r.scenarios.length, 4);
});
test('costing warns when the price loses money', () => {
  const r = compute({ quantity: 10, materials: 1000, retail: 500 });
  assert.ok(r.warnings.some((w) => /loses money/.test(w)));
  assert.equal(r.breakEven, null);
});
test('currency conversion uses entered rates only', () => {
  assert.equal(convert(200, { EUR: 20 }, 'EUR'), 10);
  assert.equal(convert(200, { EUR: null }, 'EUR'), null);
});

test('scoring is weighted, partial-aware, and disqualification wins', () => {
  const all5 = { score_worker: 5, score_environment: 5, score_traceability: 5, score_craft: 5, score_repair: 5, score_logistics: 5 };
  assert.equal(scoreManufacturer(all5).total, 100);
  assert.equal(scoreManufacturer({ ...all5, disqualified: 1 }).total, null);
  assert.equal(scoreManufacturer({ ...all5, disqualified: 1 }).label, 'Disqualified');
  assert.equal(scoreManufacturer({ score_worker: 5 }).complete, false);
  assert.equal(scoreManufacturer({}).label, 'Not scored');
});

test('html escapes by default', () => {
  assert.equal(String(html`<p>${'<b>"x"</b>'}</p>`), '<p>&lt;b&gt;&quot;x&quot;&lt;/b&gt;</p>');
  assert.equal(String(html`<p>${raw('<b>ok</b>')}</p>`), '<p><b>ok</b></p>');
  assert.equal(String(html`${[html`<i>a</i>`, '<x>']}`), '<i>a</i>&lt;x&gt;');
  assert.match(String(prose('## Head\n\n<script>')), /<h2>Head<\/h2>\n<p>&lt;script&gt;<\/p>/);
});

test('passwords hash and verify', async () => {
  const h = await hashPassword('a long enough password');
  assert.ok(await verifyPassword('a long enough password', h));
  assert.ok(!(await verifyPassword('wrong', h)));
});
test('email validation', () => {
  assert.ok(isEmail('a@b.co'));
  assert.ok(!isEmail('a@b'));
  assert.ok(!isEmail('<a@b.co>'));
});
test('templates fill and report gaps', () => {
  assert.equal(TEMPLATES.length, 11);
  const t = fillTemplate('Hi {{a}} {{b}}', { a: 'X' });
  assert.equal(t, 'Hi X {{b}}');
  assert.deepEqual(unfilled(t), ['b']);
});
test('email provider none refuses; resend formats a request', async () => {
  await assert.rejects(sendEmail({ provider: 'none' }, { to: 'a@b.co', subject: 's', text: 't' }));
  let seen;
  await sendEmail({ provider: 'resend', key: 'k', from: 'f@x.co' }, { to: 'a@b.co', subject: 's', text: 't', attachments: [{ filename: 'a.txt', content: Buffer.from('hi') }] },
    async (url, opts) => { seen = { url, body: JSON.parse(opts.body), auth: opts.headers.Authorization }; return { ok: true, json: async () => ({ id: '1' }) }; });
  assert.equal(seen.url, 'https://api.resend.com/emails');
  assert.equal(seen.auth, 'Bearer k');
  assert.equal(seen.body.attachments[0].content, Buffer.from('hi').toString('base64'));
});
