import express from 'express';
import multer from 'multer';
import QRCode from 'qrcode';
import { readFile, writeFile, unlink, mkdir } from 'node:fs/promises';
import { join, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb, getSetting, setSetting, audit } from './db.js';
import { token, sha256, hashPassword, verifyPassword, passwordProblem, rateLimiter, securityHeaders, isEmail, clean, num } from './lib/security.js';
import { json as parseJson } from './lib/html.js';
import { emailConfig, emailConfigured, emailStatus, sendEmail } from './lib/email.js';
import { TEMPLATES, fillTemplate, unfilled, categoryParagraph } from './data/templates.js';
import { CATEGORIES, TESTS_BY_CATEGORY } from './data/collection.js';
import { CIRCLE_INTERESTS, INTEREST_LABELS, CIRCLE_VOTE, CIRCLE_COUNTRIES, CLOTHING_SIZES, SHOE_SIZES } from './data/circle.js';
import { LEGAL } from './data/legal.js';
import { compute } from '../public/js/costing.mjs';
import * as P from './views/public.js';
import * as A from './views/admin.js';

const ROOT = resolve(fileURLToPath(import.meta.url), '../..');
const SESSION_HOURS = 12;
const UPLOAD_EXT = new Set(['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.doc', '.docx', '.xls', '.xlsx', '.csv', '.txt', '.dxf', '.zip']);
const SAFE_MIME = { '.pdf': 'application/pdf', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.txt': 'text/plain; charset=utf-8', '.csv': 'text/csv; charset=utf-8' };

const PUBLIC_MESSAGES = {
  subscribed: 'Thank you. You are on the list for the NOCTURNE letters.',
  'already-subscribed': 'That address is already on the list.',
  'subscribe-confirm': 'Almost there — please confirm from the email we have sent you.',
  waitlisted: 'You are on the waitlist. We will write once, when this piece can be reserved.',
  sent: 'Thank you. Your message has reached the house.',
  invalid: 'Please check the form: a valid email address and consent are required.',
  slow: 'Too many attempts. Please try again later.',
};

export function createApp({ dbFile = process.env.DATABASE_FILE || join(ROOT, 'storage/nocturne.db'), uploadDir = process.env.UPLOAD_DIR || join(ROOT, 'storage/uploads'), env = process.env } = {}) {
  const db = openDb(dbFile);
  const mail = emailConfig(env);
  const site = { baseUrl: (env.BASE_URL || '').replace(/\/$/, ''), get legalName() { return getSetting(db, 'company_legal_name'); } };
  const secureCookies = env.NODE_ENV === 'production';
  const loginLimit = rateLimiter({ windowMs: 15 * 60e3, max: 10 });
  const formLimit = rateLimiter({ windowMs: 60 * 60e3, max: 30 });
  const flashes = new Map();
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024, files: 1, fields: 20 },
    fileFilter: (req, f, cb) => cb(null, UPLOAD_EXT.has(extname(f.originalname).toLowerCase())) });

  const app = express();
  app.disable('x-powered-by');
  if (env.TRUST_PROXY) app.set('trust proxy', env.TRUST_PROXY === 'true' ? true : env.TRUST_PROXY);
  app.use(securityHeaders);
  app.use(express.static(join(ROOT, 'public'), { maxAge: env.NODE_ENV === 'production' ? '7d' : 0, index: false }));
  app.use(express.urlencoded({ extended: false, limit: '200kb', parameterLimit: 400 }));

  // Same-origin check on every state-changing request (defence in depth beside CSRF tokens).
  app.use((req, res, next) => {
    if (req.method !== 'POST') return next();
    const origin = req.get('origin');
    if (origin && new URL(origin).host !== req.get('host')) return res.status(403).send('Cross-origin request refused.');
    next();
  });

  const cookies = (req) => Object.fromEntries((req.headers.cookie || '').split(';').map((c) => c.trim().split('=')).filter((p) => p[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]));
  const setCookie = (res, name, value, maxAgeSec) => res.append('Set-Cookie',
    `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${secureCookies ? '; Secure' : ''}`);

  // ---------- session ----------
  app.use((req, res, next) => {
    const c = cookies(req);
    req.cookiesParsed = c;
    if (c.nct_session) {
      const row = db.prepare(`SELECT s.id sid, s.csrf, s.expires_at, u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ?`).get(sha256(c.nct_session));
      if (row && row.expires_at > Date.now() && !row.disabled) { req.user = row; req.csrf = row.csrf; req.sid = row.sid; }
    }
    next();
  });
  const flash = (req, msg) => req.sid && flashes.set(req.sid, msg);
  const takeFlash = (req) => { const f = flashes.get(req.sid); flashes.delete(req.sid); return f; };
  const checkCsrf = (req) => req.user && typeof req.body?._csrf === 'string' && req.body._csrf === req.csrf;
  const requireUser = (req, res, next) => {
    if (!req.user) return res.redirect(303, `/admin/login?next=${encodeURIComponent(req.originalUrl)}`);
    if (req.method === 'POST' && !req.is('multipart/form-data') && !checkCsrf(req)) return res.status(403).send('Invalid or expired form token. Go back, reload the page and try again.');
    next();
  };
  const role = (...roles) => (req, res, next) => roles.includes(req.user.role) ? next()
    : res.status(403).send(String(A.adminLayout({ title: 'Not permitted', user: req.user, csrf: req.csrf, path: req.path, body: 'Your role does not allow this action.' })));
  const editor = role('owner', 'admin', 'editor');
  const manager = role('owner', 'admin');
  const ctx = (req, extra = {}) => ({ user: req.user, csrf: req.csrf, path: req.path, flash: takeFlash(req), q: req.query, ...extra });
  const back = (res, url) => res.redirect(303, url);

  // ---------- public ----------
  const publicProducts = () => db.prepare('SELECT * FROM products WHERE public = 1 ORDER BY sort').all();
  const publishedPosts = () => db.prepare('SELECT * FROM journal WHERE published = 1 ORDER BY published_at DESC').all();
  const commerce = () => getSetting(db, 'commerce_enabled') === '1';
  const pq = (req) => ({ ok: PUBLIC_MESSAGES[req.query.m] && !['invalid', 'slow'].includes(req.query.m) ? PUBLIC_MESSAGES[req.query.m] : null,
    err: ['invalid', 'slow'].includes(req.query.m) ? PUBLIC_MESSAGES[req.query.m] : null, topic: req.query.topic });

  app.get('/', (req, res) => res.send(String(P.home({ site, products: publicProducts(), journal: publishedPosts(), q: pq(req) }))));
  app.get('/collection', (req, res) => res.send(String(P.collection({ site, products: publicProducts() }))));
  app.get('/collection/:slug', (req, res, next) => {
    const p = db.prepare('SELECT * FROM products WHERE slug = ? AND public = 1').get(req.params.slug);
    if (!p) return next();
    const all = publicProducts();
    const related = all.filter((x) => x.category === p.category && x.id !== p.id).slice(0, 4);
    const claims = db.prepare('SELECT * FROM claims WHERE product_id = ? AND publish = 1').all(p.id);
    res.send(String(P.product({ site, p, related: related.length ? related : all.filter((x) => x.id !== p.id).slice(0, 4), claims, q: pq(req), commerce: commerce() })));
  });
  app.get('/world', (req, res) => res.send(String(P.world({ site }))));
  app.get('/responsibility', (req, res) => res.send(String(P.responsibility({ site, claims: db.prepare('SELECT * FROM claims WHERE product_id IS NULL AND publish = 1 ORDER BY id').all() }))));
  app.get('/forever-house', (req, res) => res.send(String(P.foreverHouse({ site }))));
  app.get('/journal', (req, res) => res.send(String(P.journalIndex({ site, posts: publishedPosts() }))));
  app.get('/journal/:slug', (req, res, next) => {
    const post = db.prepare('SELECT * FROM journal WHERE slug = ? AND published = 1').get(req.params.slug);
    post ? res.send(String(P.journalPost({ site, post }))) : next();
  });
  app.get('/about', (req, res) => res.send(String(P.about({ site }))));
  app.get('/contact', (req, res) => res.send(String(P.contact({ site, q: pq(req) }))));
  for (const [path, key] of [['/privacy', 'privacy'], ['/cookies', 'cookies'], ['/terms', 'terms'], ['/shipping-returns', 'shipping']]) {
    app.get(path, (req, res) => res.send(String(P.legalPage({ site, path, ...LEGAL[key] }))));
  }
  app.get('/passport/:serial', (req, res, next) => {
    const ps = db.prepare('SELECT * FROM passports WHERE serial = ?').get(req.params.serial);
    if (!ps) return next();
    res.send(String(P.passport({ site, ps, p: db.prepare('SELECT * FROM products WHERE id = ?').get(ps.product_id) })));
  });

  const botCheck = (req) => {
    const t = Number(req.body.t);
    return !req.body.website && Number.isFinite(t) && Date.now() - t > 1500 && Date.now() - t < 86400e3;
  };
  const publicForm = (req, res, fallback, fn) => {
    if (!formLimit(req.ip)) return back(res, `${fallback}?m=slow`);
    if (!botCheck(req)) return back(res, `${fallback}?m=sent`); // quietly drop bots
    return fn();
  };

  // Joining the Circle = subscribing to the letters, plus optional preferences.
  // Founding numbers are issued strictly in order of joining and never reused.
  const joinCircle = (req, res) => {
    const from = req.path === '/circle' ? '/circle' : '/';
    const anchor = from === '/' ? '#letters' : '#join';
    return publicForm(req, res, from, async () => {
      const b = req.body;
      const email = clean(b.email, 254).toLowerCase();
      if (!isEmail(email) || b.consent !== '1') return back(res, `${from}?m=invalid${anchor}`);
      const existing = db.prepare('SELECT * FROM subscribers WHERE email = ?').get(email);
      if (existing && !existing.unsubscribed_at) return back(res, `${from}?m=already-subscribed${anchor}`);
      const tk = token(24);
      const interests = [].concat(b.interests || []).filter((i) => CIRCLE_INTERESTS.includes(i));
      const vote = CIRCLE_VOTE.options.includes(b.vote) ? b.vote : null;
      const sizes = { clothing: CLOTHING_SIZES.includes(b.size_clothing) ? b.size_clothing : null, shoe: SHOE_SIZES.includes(b.size_shoe) ? b.size_shoe : null };
      const prefs = JSON.stringify({ interests, vote });
      const consent = 'I agree to receive NOCTURNE letters about the collection, the journal and the Forever House, and to be contacted as a member of the NOCTURNE Circle. I can unsubscribe at any time.';
      const memberNo = existing?.member_no ?? (db.prepare('SELECT COALESCE(MAX(member_no), 0) + 1 n FROM subscribers').get().n);
      db.prepare(`INSERT INTO subscribers (email, consent_text, consent_at, token, source, member_no, first_name, country, interests, sizes) VALUES (?,?,datetime('now'),?,?,?,?,?,?,?)
        ON CONFLICT(email) DO UPDATE SET consent_text = excluded.consent_text, consent_at = excluded.consent_at, unsubscribed_at = NULL, confirmed_at = NULL, token = excluded.token,
        first_name = excluded.first_name, country = excluded.country, interests = excluded.interests, sizes = excluded.sizes`)
        .run(email, consent, tk, clean(b.source, 40) || from.slice(1) || 'home', memberNo, clean(b.first_name, 60) || null, CIRCLE_COUNTRIES.includes(b.country) ? b.country : null, prefs, JSON.stringify(sizes));
      if (emailConfigured(mail) && site.baseUrl) {
        try {
          await sendEmail(mail, { to: email, subject: `NOCTURNE Circle — founding member Nº ${String(memberNo).padStart(4, '0')}`, text: `Welcome to the NOCTURNE Circle.\n\nYour founding number is Nº ${String(memberNo).padStart(4, '0')}.\n\nPlease confirm your membership:\n${site.baseUrl}/newsletter/confirm?token=${tk}\n\nIf you did not ask for this, ignore this email.\nLeave at any time: ${site.baseUrl}/newsletter/unsubscribe?token=${tk}` });
        } catch (e) { console.error('confirmation email failed', e.message); }
      }
      back(res, `/circle/welcome?n=${memberNo}`);
    });
  };
  app.post('/newsletter', joinCircle);
  app.post('/circle', joinCircle);
  app.get('/circle', (req, res) => res.send(String(P.circle({ site, q: pq(req), members: db.prepare('SELECT COUNT(*) c FROM subscribers WHERE unsubscribed_at IS NULL').get().c }))));
  app.get('/circle/welcome', (req, res, next) => {
    const n = Number(req.query.n);
    if (!Number.isInteger(n) || n < 1 || !db.prepare('SELECT 1 FROM subscribers WHERE member_no = ?').get(n)) return next();
    res.send(String(P.circleWelcome({ site, n, pending: emailConfigured(mail) && !!site.baseUrl })));
  });
  const tokenPage = (action, title, label) => (req, res) => {
    const s = db.prepare('SELECT * FROM subscribers WHERE token = ?').get(String(req.query.token || ''));
    if (!s) return res.status(404).send(String(P.simple({ site, path: req.path, title: 'Link not recognised', message: 'This link is not valid or has expired.' })));
    const form = `<form method="post" action="/newsletter/${action}"><input type="hidden" name="token" value="${s.token.replace(/[^\w-]/g, '')}"><button class="cta" type="submit">${label}</button></form>`;
    res.send(String(P.simple({ site, path: req.path, title, message: '' })).replace('<p class="lede"></p>', form));
  };
  app.get('/newsletter/confirm', tokenPage('confirm', 'Confirm your subscription', 'Confirm'));
  app.get('/newsletter/unsubscribe', tokenPage('unsubscribe', 'Unsubscribe', 'Unsubscribe me'));
  app.post('/newsletter/confirm', (req, res) => {
    const r = db.prepare("UPDATE subscribers SET confirmed_at = datetime('now') WHERE token = ? AND unsubscribed_at IS NULL").run(String(req.body.token || ''));
    res.send(String(P.simple({ site, path: '/newsletter', title: r.changes ? 'Confirmed' : 'Link not recognised', message: r.changes ? 'Thank you. You will receive the NOCTURNE letters.' : 'This link is not valid.' })));
  });
  app.post('/newsletter/unsubscribe', (req, res) => {
    const r = db.prepare("UPDATE subscribers SET unsubscribed_at = datetime('now') WHERE token = ?").run(String(req.body.token || ''));
    res.send(String(P.simple({ site, path: '/newsletter', title: r.changes ? 'Unsubscribed' : 'Link not recognised', message: r.changes ? 'You will not receive further letters.' : 'This link is not valid.' })));
  });

  app.post('/collection/:slug/waitlist', (req, res, next) => {
    const p = db.prepare('SELECT * FROM products WHERE slug = ? AND public = 1 AND waitlist_open = 1').get(req.params.slug);
    if (!p) return next();
    const url = `/collection/${p.slug}`;
    return publicForm(req, res, url, () => {
      const email = clean(req.body.email, 254).toLowerCase();
      if (!isEmail(email) || req.body.consent !== '1') return back(res, `${url}?m=invalid`);
      db.prepare(`INSERT OR IGNORE INTO waitlist (product_id, email, consent_at, token) VALUES (?,?,datetime('now'),?)`).run(p.id, email, token(24));
      back(res, `${url}?m=waitlisted`);
    });
  });

  app.post('/contact', (req, res) => publicForm(req, res, '/contact', () => {
    const email = clean(req.body.email, 254), body = clean(req.body.body, 5000);
    const topic = P.CONTACT_TOPICS.find(([k]) => k === req.body.topic)?.[0] ?? 'general';
    if (!isEmail(email) || !body || req.body.consent !== '1') return back(res, '/contact?m=invalid');
    db.prepare('INSERT INTO messages (topic, name, email, organisation, body) VALUES (?,?,?,?,?)').run(topic, clean(req.body.name, 200), email, clean(req.body.organisation, 200), body);
    back(res, '/contact?m=sent');
  }));

  app.get('/robots.txt', (req, res) => res.type('text/plain').send(`User-agent: *\nDisallow: /admin\nAllow: /\n${site.baseUrl ? `Sitemap: ${site.baseUrl}/sitemap.xml\n` : ''}`));
  app.get('/sitemap.xml', (req, res) => {
    const urls = ['/', '/collection', '/circle', '/world', '/responsibility', '/forever-house', '/journal', '/about', '/contact', '/privacy', '/terms',
      ...publicProducts().map((p) => `/collection/${p.slug}`), ...publishedPosts().map((j) => `/journal/${j.slug}`)];
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${site.baseUrl}${u}</loc></url>`).join('')}</urlset>`);
  });
  app.get('/healthz', (req, res) => { db.prepare('SELECT 1').get(); res.type('text/plain').send('ok'); });

  // ---------- admin: auth ----------
  app.get('/admin/login', (req, res) => {
    if (req.user) return back(res, '/admin');
    const t = token(16);
    setCookie(res, 'nct_login', t, 3600);
    res.send(String(A.login({ csrf: t, next: safeNext(req.query.next), error: req.query.e === '1' ? 'Email or password not recognised.' : req.query.e === '2' ? 'Too many attempts. Wait 15 minutes.' : null })));
  });
  const safeNext = (n) => (typeof n === 'string' && /^\/admin(\/|$|\?)/.test(n) ? n : '/admin');
  app.post('/admin/login', async (req, res) => {
    if (!req.cookiesParsed.nct_login || req.body._csrf !== req.cookiesParsed.nct_login) return res.status(403).send('Form expired. Reload the sign-in page.');
    if (!loginLimit.allowed(req.ip)) return back(res, '/admin/login?e=2');
    const u = db.prepare('SELECT * FROM users WHERE email = ? AND disabled = 0').get(clean(req.body.email, 254).toLowerCase());
    const ok = u ? await verifyPassword(String(req.body.password || ''), u.password_hash) : (await hashPassword('timing-equaliser'), false);
    if (!ok) { loginLimit(req.ip); audit(db, null, 'login_failed', 'user', u?.id, req.ip); return back(res, '/admin/login?e=1'); }
    const t = token(32);
    db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
    db.prepare('INSERT INTO sessions (id, user_id, csrf, expires_at) VALUES (?,?,?,?)').run(sha256(t), u.id, token(24), Date.now() + SESSION_HOURS * 3600e3);
    db.prepare("UPDATE users SET last_login = datetime('now') WHERE id = ?").run(u.id);
    audit(db, u.id, 'login', 'user', u.id);
    setCookie(res, 'nct_session', t, SESSION_HOURS * 3600);
    setCookie(res, 'nct_login', '', 0);
    back(res, safeNext(req.body.next));
  });

  const admin = express.Router();
  admin.use(requireUser);
  app.use('/admin', admin);

  admin.post('/logout', (req, res) => { db.prepare('DELETE FROM sessions WHERE id = ?').run(req.sid); setCookie(res, 'nct_session', '', 0); back(res, '/admin/login'); });
  admin.post('/password', async (req, res) => {
    const u = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    const problem = passwordProblem(req.body.password);
    if (!(await verifyPassword(String(req.body.current || ''), u.password_hash))) { flash(req, { err: 'Current password is wrong.' }); return back(res, '/admin/settings'); }
    if (problem) { flash(req, { err: problem }); return back(res, '/admin/settings'); }
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(await hashPassword(req.body.password), u.id);
    db.prepare('DELETE FROM sessions WHERE user_id = ? AND id != ?').run(u.id, req.sid);
    audit(db, u.id, 'password_changed', 'user', u.id);
    flash(req, { ok: 'Password changed. Other sessions were signed out.' }); back(res, '/admin/settings');
  });

  // ---------- admin: dashboard ----------
  const productsWithCounts = () => db.prepare(`SELECT p.*,
    (SELECT COUNT(*) FROM techpack_sections t WHERE t.product_id = p.id AND t.status IN ('Complete','Not applicable')) tp_done,
    (SELECT COUNT(*) FROM product_tests t WHERE t.product_id = p.id) tests_total,
    (SELECT COUNT(*) FROM product_tests t WHERE t.product_id = p.id AND t.status IN ('Passed','Not applicable')) tests_passed,
    (SELECT COUNT(*) FROM documents d WHERE d.product_id = p.id) docs,
    (SELECT COUNT(*) FROM waitlist w WHERE w.product_id = p.id) waitlist
    FROM products p ORDER BY sort`).all();

  admin.get('/', (req, res) => {
    const c = (sql, ...a) => db.prepare(sql).get(...a).c;
    const today = new Date().toISOString().slice(0, 10);
    const stats = {
      samples: c('SELECT COUNT(*) c FROM products WHERE status >= 6'),
      manufacturers: c('SELECT COUNT(*) c FROM manufacturers'), approved: c("SELECT COUNT(*) c FROM manufacturers WHERE decision = 'Approved'"),
      leads: c("SELECT COUNT(*) c FROM manufacturers WHERE verification IN ('Research lead','Contacted','Awaiting documents')"),
      awaiting: c("SELECT COUNT(*) c FROM enquiries WHERE status = 'Awaiting approval'"),
      responses: c("SELECT COUNT(*) c FROM communications WHERE direction = 'Incoming'") + c('SELECT COUNT(*) c FROM enquiries WHERE response IS NOT NULL'),
      openTasks: c("SELECT COUNT(*) c FROM tasks WHERE status != 'Done'"), overdue: c("SELECT COUNT(*) c FROM tasks WHERE status != 'Done' AND due_date < ?", today),
      costings: c('SELECT COUNT(*) c FROM costings'), quotes: c('SELECT COUNT(*) c FROM quotes'), writtenQuotes: c('SELECT COUNT(*) c FROM quotes WHERE is_written_quote = 1'),
      verifiedClaims: c("SELECT COUNT(*) c FROM claims WHERE kind = 'verified'"),
    };
    res.send(String(A.dashboard(ctx(req, {
      products: productsWithCounts(), stats, commerce: commerce(),
      tasks: db.prepare("SELECT * FROM tasks WHERE status != 'Done' ORDER BY CASE priority WHEN 'High' THEN 0 WHEN 'Normal' THEN 1 ELSE 2 END, due_date IS NULL, due_date LIMIT 8").all(),
      enquiries: db.prepare('SELECT e.*, m.name manufacturer_name FROM enquiries e LEFT JOIN manufacturers m ON m.id = e.manufacturer_id ORDER BY e.updated_at DESC LIMIT 6').all(),
      deadlines: db.prepare("SELECT * FROM tasks WHERE status != 'Done' AND due_date IS NOT NULL ORDER BY due_date LIMIT 6").all(),
      docsByCat: db.prepare('SELECT category, COUNT(*) c FROM documents GROUP BY category ORDER BY c DESC').all(),
    }))));
  });

  // ---------- admin: products ----------
  admin.get('/products', (req, res) => res.send(String(A.productsList(ctx(req, { products: productsWithCounts() })))));
  const docsFor = (where, ...a) => db.prepare(`SELECT d.*, p.name product_name, m.name manufacturer_name FROM documents d LEFT JOIN products p ON p.id = d.product_id
    LEFT JOIN manufacturers m ON m.id = d.manufacturer_id ${where} ORDER BY d.created_at DESC`).all(...a);
  const quotesFor = (where, ...a) => db.prepare(`SELECT q.*, m.name manufacturer_name, p.code product_code FROM quotes q JOIN manufacturers m ON m.id = q.manufacturer_id
    LEFT JOIN products p ON p.id = q.product_id ${where} ORDER BY q.currency, q.unit_price`).all(...a);
  const getProduct = (id) => db.prepare('SELECT * FROM products WHERE id = ?').get(Number(id));

  admin.get('/products/:id', (req, res, next) => {
    const p = getProduct(req.params.id);
    if (!p) return next();
    res.send(String(A.productDetail(ctx(req, {
      p, sections: db.prepare('SELECT * FROM techpack_sections WHERE product_id = ?').all(p.id),
      bom: db.prepare('SELECT * FROM bom_items WHERE product_id = ? ORDER BY id').all(p.id),
      tests: db.prepare('SELECT * FROM product_tests WHERE product_id = ? ORDER BY id').all(p.id),
      sus: db.prepare('SELECT * FROM sustainability WHERE product_id = ?').get(p.id) || {},
      claims: db.prepare('SELECT * FROM claims WHERE product_id = ? ORDER BY id').all(p.id),
      docs: docsFor('WHERE d.product_id = ?', p.id),
      costings: db.prepare('SELECT * FROM costings WHERE product_id = ? ORDER BY created_at DESC').all(p.id),
      passports: db.prepare('SELECT * FROM passports WHERE product_id = ?').all(p.id),
      manufacturers: db.prepare('SELECT id, name FROM manufacturers ORDER BY name').all(),
      quotes: quotesFor('WHERE q.product_id = ?', p.id),
    }))));
  });

  const lines = (s) => clean(s, 8000).split('\n').map((l) => l.trim()).filter(Boolean);
  admin.post('/products/:id', editor, (req, res, next) => {
    const p = getProduct(req.params.id);
    if (!p) return next();
    const b = req.body;
    const status = Math.min(15, Math.max(1, Number(b.status) || p.status));
    const hex = /^#[0-9A-Fa-f]{6}$/.test(b.colour_hex || '') ? b.colour_hex : p.colour_hex;
    if (status === 15 && (p.final_approval !== 'Approved for production' && b.final_approval !== 'Approved for production')) {
      flash(req, { err: '"Available for sale" needs final approval first.' }); return back(res, `/admin/products/${p.id}`);
    }
    const measurements = lines(b.measurements).map((l) => { const i = l.indexOf(':'); return i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : [l, '']; });
    db.prepare(`UPDATE products SET status=?, sample_status=?, fit_approval=?, testing_status=?, final_approval=?, production_status=?, target_cost=?, price_amount=?, price_currency=?,
      price_confirmed=?, public=?, waitlist_open=?, tagline=?, concept=?, description=?, colour_name=?, colour_hex=?, material=?, features=?, construction=?, measurements=?,
      size_basis=?, repair=?, care=?, engineering_note=?, internal_notes=?, updated_at=datetime('now') WHERE id=?`).run(
      status, clean(b.sample_status, 60), clean(b.fit_approval, 60), clean(b.testing_status, 60), clean(b.final_approval, 60), clean(b.production_status, 60),
      num(b.target_cost), num(b.price_amount), clean(b.price_currency, 3) || 'ZAR', b.price_confirmed === '1' && num(b.price_amount) ? 1 : 0, b.public === '1' ? 1 : 0, b.waitlist_open === '1' ? 1 : 0,
      clean(b.tagline, 200), clean(b.concept, 1000), clean(b.description, 3000), clean(b.colour_name, 100), hex, clean(b.material, 2000),
      JSON.stringify(lines(b.features)), JSON.stringify(lines(b.construction)), JSON.stringify(measurements), clean(b.size_basis, 100), JSON.stringify(lines(b.repair)),
      clean(b.care, 1000), clean(b.engineering_note, 1000) || null, clean(b.internal_notes, 5000), p.id);
    audit(db, req.user.id, 'product_updated', 'product', p.id, `stage ${status}`);
    flash(req, { ok: 'Saved.' }); back(res, `/admin/products/${p.id}`);
  });
  admin.post('/products/:id/techpack', editor, (req, res) => {
    const id = Number(req.params.id);
    const up = db.prepare('UPDATE techpack_sections SET status = ?, note = ?, document_id = ? WHERE id = ? AND product_id = ?');
    for (const s of db.prepare('SELECT id FROM techpack_sections WHERE product_id = ?').all(id)) {
      const st = req.body[`status_${s.id}`];
      if (st) up.run(clean(st, 30), clean(req.body[`note_${s.id}`], 500), num(req.body[`doc_${s.id}`]), s.id, id);
    }
    flash(req, { ok: 'Tech pack checklist saved.' }); back(res, `/admin/products/${id}#techpack`);
  });
  admin.get('/products/:id/techpack.txt', (req, res, next) => {
    const p = getProduct(req.params.id);
    if (!p) return next();
    const sections = db.prepare('SELECT * FROM techpack_sections WHERE product_id = ?').all(p.id);
    const bom = db.prepare('SELECT * FROM bom_items WHERE product_id = ?').all(p.id);
    const tests = db.prepare('SELECT * FROM product_tests WHERE product_id = ?').all(p.id);
    const t = [`NOCTURNE — TECHNICAL PACK SUMMARY`, `${p.name} · ${p.code} · ${CATEGORIES[p.category].label}`, `Generated ${new Date().toISOString().slice(0, 10)} — PRELIMINARY, NOT FOR PRODUCTION`, '',
      'CONCEPT', p.concept, '', 'COLOUR', `${p.colour_name} ${p.colour_hex}`, '', 'MATERIAL (intended)', p.material, '',
      'DESIGN FEATURES', ...parseJson(p.features).map((x) => `- ${x}`), '', 'CONSTRUCTION', ...parseJson(p.construction).map((x) => `- ${x}`), '',
      `MEASUREMENTS (${p.size_basis})`, ...parseJson(p.measurements).map(([k, v]) => `- ${k}: ${v}`), '', 'REPAIRABILITY', ...parseJson(p.repair).map((x) => `- ${x}`), '',
      p.engineering_note ? `ENGINEERING NOTE\n${p.engineering_note}\n` : '',
      'BILL OF MATERIALS', ...(bom.length ? bom.map((b) => `- ${b.component}: ${b.material || ''} ${b.quantity ?? ''}${b.unit ?? ''} · supplier ${b.supplier || 'TBC'} · vegan: ${b.vegan_status}`) : ['- To be completed']), '',
      'TESTING REQUIREMENTS', ...tests.map((x) => `- ${x.test}: ${x.status}`), '',
      'TECH PACK SECTION STATUS', ...sections.map((s) => `- [${s.status === 'Complete' ? 'x' : ' '}] ${s.section}${s.note ? ` — ${s.note}` : ''}`), '',
      'All materials, adhesives, finishes, labels and trims must be free of animal-derived inputs, confirmed in writing.',
      'Confidential. Designs, patterns and this document are NOCTURNE intellectual property.'];
    res.type('text/plain').set('Content-Disposition', `attachment; filename="${p.code}-techpack-summary.txt"`).send(t.join('\n'));
  });
  admin.post('/products/:id/bom', editor, (req, res) => {
    const id = Number(req.params.id), b = req.body;
    if (!clean(b.component)) { flash(req, { err: 'Component name is required.' }); return back(res, `/admin/products/${id}#bom`); }
    db.prepare(`INSERT INTO bom_items (product_id, component, material, supplier, quantity, unit, unit_cost, currency, cost_is_quote, vegan_status, recycled_pct) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
      .run(id, clean(b.component, 200), clean(b.material, 300), clean(b.supplier, 200), num(b.quantity), clean(b.unit, 20), num(b.unit_cost), clean(b.currency, 3), b.cost_is_quote === '1' ? 1 : 0, clean(b.vegan_status, 40), num(b.recycled_pct));
    back(res, `/admin/products/${id}#bom`);
  });
  admin.post('/bom/:id/delete', editor, (req, res) => {
    const row = db.prepare('SELECT product_id FROM bom_items WHERE id = ?').get(Number(req.params.id));
    db.prepare('DELETE FROM bom_items WHERE id = ?').run(Number(req.params.id));
    back(res, row ? `/admin/products/${row.product_id}#bom` : '/admin/products');
  });
  admin.post('/products/:id/tests', editor, (req, res) => {
    const id = Number(req.params.id);
    const up = db.prepare("UPDATE product_tests SET status=?, result=?, lab=?, document_id=?, updated_at=datetime('now') WHERE id=? AND product_id=?");
    const tests = db.prepare('SELECT id FROM product_tests WHERE product_id = ?').all(id);
    for (const t of tests) if (req.body[`status_${t.id}`]) up.run(clean(req.body[`status_${t.id}`], 30), clean(req.body[`result_${t.id}`], 500), clean(req.body[`lab_${t.id}`], 200), num(req.body[`doc_${t.id}`]), t.id, id);
    const st = db.prepare('SELECT status FROM product_tests WHERE product_id = ?').all(id).map((r) => r.status);
    const overall = st.some((s) => s === 'Failed') ? 'Failed' : st.every((s) => ['Passed', 'Not applicable'].includes(s)) ? 'Passed' : st.some((s) => s !== 'Not started') ? 'In progress' : 'Not started';
    db.prepare('UPDATE products SET testing_status = ? WHERE id = ?').run(overall, id);
    flash(req, { ok: `Tests saved. Overall: ${overall}.` }); back(res, `/admin/products/${id}#tests`);
  });
  admin.post('/products/:id/sustainability', editor, (req, res) => {
    const id = Number(req.params.id), b = req.body;
    db.prepare(`INSERT INTO sustainability (product_id) VALUES (?) ON CONFLICT DO NOTHING`).run(id);
    db.prepare(`UPDATE sustainability SET composition=?, material_source=?, recycled_pct=?, deadstock_pct=?, vegan_verification=?, factory_location=?, energy=?, water=?,
      certifications=?, transport=?, waste=?, durability=?, repair_options=?, end_of_life=? WHERE product_id=?`).run(
      clean(b.composition), clean(b.material_source), num(b.recycled_pct), num(b.deadstock_pct), clean(b.vegan_verification, 60), clean(b.factory_location, 300),
      clean(b.energy), clean(b.water), clean(b.certifications), clean(b.transport), clean(b.waste), clean(b.durability), clean(b.repair_options), clean(b.end_of_life), id);
    flash(req, { ok: 'Sustainability record saved.' }); back(res, `/admin/products/${id}#sustainability`);
  });
  admin.post('/claims', editor, (req, res) => {
    const b = req.body, kind = ['goal', 'in_progress', 'measured', 'verified'].includes(b.kind) ? b.kind : 'goal';
    const pid = num(b.product_id), doc = num(b.evidence_document_id);
    const dest = pid ? `/admin/products/${pid}#sustainability` : '/admin/sustainability';
    if (!clean(b.statement)) { flash(req, { err: 'Write the claim.' }); return back(res, dest); }
    if ((kind === 'measured' || kind === 'verified') && !doc) { flash(req, { err: 'Measured and verified claims need an evidence document. Upload it first, then link it.' }); return back(res, dest); }
    db.prepare('INSERT INTO claims (product_id, statement, kind, evidence_document_id, evidence_note, publish) VALUES (?,?,?,?,?,?)').run(pid, clean(b.statement, 400), kind, doc, clean(b.evidence_note, 500), b.publish === '1' ? 1 : 0);
    audit(db, req.user.id, 'claim_added', 'claim', null, kind);
    back(res, dest);
  });
  admin.post('/claims/:id/delete', editor, (req, res) => {
    const c = db.prepare('SELECT product_id FROM claims WHERE id = ?').get(Number(req.params.id));
    db.prepare('DELETE FROM claims WHERE id = ?').run(Number(req.params.id));
    back(res, c?.product_id ? `/admin/products/${c.product_id}#sustainability` : '/admin/sustainability');
  });
  admin.post('/products/:id/passports', editor, (req, res) => {
    const id = Number(req.params.id), serial = clean(req.body.serial, 40).toUpperCase();
    if (!/^[A-Z0-9-]{4,40}$/.test(serial)) { flash(req, { err: 'Serial must be 4–40 letters, digits or hyphens.' }); return back(res, `/admin/products/${id}#passport`); }
    try {
      db.prepare('INSERT INTO passports (product_id, serial, batch, country, factory, components, history, is_specimen) VALUES (?,?,?,?,?,?,?,?)').run(id, serial, clean(req.body.batch, 100),
        clean(req.body.country, 100), clean(req.body.factory, 200), '[]', JSON.stringify([{ date: new Date().toISOString().slice(0, 10), event: 'Passport issued.' }]), req.body.is_specimen === '1' ? 1 : 0);
    } catch { flash(req, { err: 'That serial already exists.' }); }
    back(res, `/admin/products/${id}#passport`);
  });
  admin.get('/passports/:id/qr.svg', async (req, res, next) => {
    const ps = db.prepare('SELECT * FROM passports WHERE id = ?').get(Number(req.params.id));
    if (!ps) return next();
    const url = `${site.baseUrl || `${req.protocol}://${req.get('host')}`}/passport/${ps.serial}`;
    const svg = await QRCode.toString(url, { type: 'svg', margin: 2, color: { dark: '#291A16', light: '#FFFFFF' } });
    res.type('image/svg+xml').set('Content-Disposition', `attachment; filename="${ps.serial}-qr.svg"`).send(svg);
  });

  // ---------- admin: manufacturers ----------
  const MFIELDS = ['name', 'country', 'city', 'website', 'contact_name', 'email', 'phone', 'specialisation', 'moq_note', 'sampling', 'sample_cost_est', 'production_cost_est', 'lead_time',
    'certifications_claimed', 'vegan_capable', 'recycled_capable', 'ethics_policy', 'subcontracting', 'environmental', 'quality_control', 'repair_capable', 'evidence', 'source',
    'verification', 'decision', 'disqualify_reason', 'last_contacted', 'notes', 'risks'];
  const SCORE_KEYS = ['score_worker', 'score_environment', 'score_traceability', 'score_craft', 'score_repair', 'score_logistics'];
  const manufacturerValues = (b) => {
    const v = Object.fromEntries(MFIELDS.map((k) => [k, clean(b[k], 3000) || null]));
    v.website = v.website && /^https?:\/\//i.test(v.website) ? v.website : null;
    v.categories = [].concat(b.categories || []).filter((c) => CATEGORIES[c]).join(',');
    v.moq = num(b.moq);
    for (const k of SCORE_KEYS) { const s = num(b[k]); v[k] = s == null ? null : Math.min(5, Math.max(0, s)); }
    v.disqualified = b.disqualified === '1' ? 1 : 0;
    if (!A.VERIFICATION.includes(v.verification)) v.verification = 'Research lead';
    if (!['Undecided', 'Shortlisted', 'Approved', 'Rejected'].includes(v.decision)) v.decision = 'Undecided';
    for (const k of ['vegan_capable', 'recycled_capable', 'repair_capable']) if (!['Unknown', 'Yes — claimed', 'Yes — verified', 'No'].includes(v[k])) v[k] = 'Unknown';
    if (v.disqualified) v.decision = 'Rejected';
    // An unverified lead cannot be approved.
    if (v.decision === 'Approved' && !['Verified', 'Approved'].includes(v.verification)) v.decision = 'Shortlisted';
    return v;
  };
  admin.get('/manufacturers', (req, res) => {
    const q = req.query, where = [], args = [];
    if (q.q) { where.push('(name LIKE ? OR city LIKE ? OR specialisation LIKE ? OR notes LIKE ?)'); args.push(...Array(4).fill(`%${q.q}%`)); }
    if (q.country) { where.push('country = ?'); args.push(q.country); }
    if (q.category) { where.push("(',' || categories || ',') LIKE ?"); args.push(`%,${q.category},%`); }
    if (num(q.moq) != null) { where.push('moq IS NOT NULL AND moq <= ?'); args.push(num(q.moq)); }
    if (q.vegan) { where.push('vegan_capable = ?'); args.push(q.vegan); }
    if (q.recycled) { where.push('recycled_capable = ?'); args.push(q.recycled); }
    if (q.verification) { where.push('verification = ?'); args.push(q.verification); }
    const list = db.prepare(`SELECT * FROM manufacturers ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY disqualified, name`).all(...args);
    const countries = db.prepare('SELECT DISTINCT country FROM manufacturers WHERE country IS NOT NULL ORDER BY country').all().map((r) => r.country);
    res.send(String(A.manufacturersList(ctx(req, { list, countries }))));
  });
  admin.get('/manufacturers/new', editor, (req, res) => res.send(String(A.manufacturerForm(ctx(req)))));
  admin.post('/manufacturers', editor, (req, res) => {
    const v = manufacturerValues(req.body);
    if (!v.name || !v.source) { flash(req, { err: 'Company name and the source of the lead are required.' }); return back(res, '/admin/manufacturers/new'); }
    const keys = Object.keys(v);
    const r = db.prepare(`INSERT INTO manufacturers (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`).run(...keys.map((k) => v[k]));
    audit(db, req.user.id, 'manufacturer_added', 'manufacturer', Number(r.lastInsertRowid), v.name);
    back(res, `/admin/manufacturers/${r.lastInsertRowid}`);
  });
  admin.get('/manufacturers/:id', (req, res, next) => {
    const m = db.prepare('SELECT * FROM manufacturers WHERE id = ?').get(Number(req.params.id));
    if (!m) return next();
    res.send(String(A.manufacturerForm(ctx(req, {
      m, comms: db.prepare('SELECT * FROM communications WHERE manufacturer_id = ? ORDER BY occurred_at DESC, id DESC').all(m.id),
      quotes: quotesFor('WHERE q.manufacturer_id = ?', m.id),
      enquiries: db.prepare('SELECT * FROM enquiries WHERE manufacturer_id = ? ORDER BY updated_at DESC').all(m.id),
      docs: docsFor('WHERE d.manufacturer_id = ?', m.id), products: db.prepare('SELECT id, code, name FROM products ORDER BY sort').all(),
    }))));
  });
  admin.post('/manufacturers/:id', editor, (req, res) => {
    const id = Number(req.params.id), v = manufacturerValues(req.body);
    if (!v.name || !v.source) { flash(req, { err: 'Company name and source are required.' }); return back(res, `/admin/manufacturers/${id}`); }
    if (req.user.role === 'editor' && v.decision === 'Approved') v.decision = 'Shortlisted';
    const keys = Object.keys(v);
    db.prepare(`UPDATE manufacturers SET ${keys.map((k) => `${k} = ?`).join(', ')}, updated_at = datetime('now') WHERE id = ?`).run(...keys.map((k) => v[k]), id);
    audit(db, req.user.id, 'manufacturer_updated', 'manufacturer', id, `${v.verification}/${v.decision}`);
    flash(req, { ok: v.decision !== clean(req.body.decision) && req.body.decision === 'Approved' ? 'Saved — but not approved: approval needs "Verified" status and an owner or admin.' : 'Saved.' });
    back(res, `/admin/manufacturers/${id}`);
  });
  admin.post('/manufacturers/:id/delete', manager, (req, res) => {
    db.prepare('DELETE FROM manufacturers WHERE id = ?').run(Number(req.params.id));
    audit(db, req.user.id, 'manufacturer_deleted', 'manufacturer', Number(req.params.id));
    back(res, '/admin/manufacturers');
  });
  admin.post('/manufacturers/:id/comms', editor, (req, res) => {
    const id = Number(req.params.id), b = req.body;
    if (!clean(b.summary)) return back(res, `/admin/manufacturers/${id}`);
    const date = /^\d{4}-\d{2}-\d{2}$/.test(b.occurred_at) ? b.occurred_at : new Date().toISOString().slice(0, 10);
    db.prepare('INSERT INTO communications (manufacturer_id, direction, channel, summary, occurred_at, user_id) VALUES (?,?,?,?,?,?)').run(id, clean(b.direction, 20), clean(b.channel, 40), clean(b.summary, 3000), date, req.user.id);
    if (b.direction !== 'Note') db.prepare('UPDATE manufacturers SET last_contacted = MAX(COALESCE(last_contacted, ?), ?) WHERE id = ?').run(date, date, id);
    back(res, `/admin/manufacturers/${id}`);
  });
  admin.post('/manufacturers/:id/quotes', editor, (req, res) => {
    const id = Number(req.params.id), b = req.body;
    if (num(b.unit_price) == null) { flash(req, { err: 'Unit price is required.' }); return back(res, `/admin/manufacturers/${id}`); }
    db.prepare('INSERT INTO quotes (manufacturer_id, product_id, kind, quantity, unit_price, currency, moq, lead_time, valid_until, is_written_quote, notes) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
      .run(id, num(b.product_id), b.kind === 'Sample' ? 'Sample' : 'Production', num(b.quantity), num(b.unit_price), clean(b.currency, 3), num(b.moq), clean(b.lead_time, 100), clean(b.valid_until, 10) || null, b.is_written_quote === '1' ? 1 : 0, clean(b.notes, 1000));
    back(res, `/admin/manufacturers/${id}`);
  });
  admin.get('/quotes', (req, res) => {
    const where = [], args = [];
    if (num(req.query.product)) { where.push('q.product_id = ?'); args.push(num(req.query.product)); }
    if (['Sample', 'Production'].includes(req.query.kind)) { where.push('q.kind = ?'); args.push(req.query.kind); }
    res.send(String(A.quotesCompare(ctx(req, { quotes: quotesFor(where.length ? 'WHERE ' + where.join(' AND ') : '', ...args), products: db.prepare('SELECT id, code, name FROM products ORDER BY sort').all() }))));
  });

  // ---------- admin: demand ----------
  admin.get('/demand', (req, res) => {
    const conv = Math.min(100, Math.max(1, Number(req.query.conv) || 20));
    const subs = db.prepare('SELECT country, interests, sizes FROM subscribers WHERE unsubscribed_at IS NULL').all();
    const count = (vals, order) => { const m = new Map(); for (const v of vals) if (v) m.set(v, (m.get(v) || 0) + 1);
      return [...m.entries()].sort((a, b) => order ? order.indexOf(a[0]) - order.indexOf(b[0]) : b[1] - a[1]); };
    const prefs = subs.map((s) => ({ ...(parseJson(s.interests) || {}), sizes: parseJson(s.sizes) || {} }));
    const interestCount = (cat) => prefs.filter((p) => (p.interests || []).includes(cat)).length;
    const latest = db.prepare('SELECT name, inputs FROM costings WHERE product_id = ? ORDER BY created_at DESC, id DESC LIMIT 1');
    const styles = db.prepare('SELECT p.id, p.code, p.name, p.category, (SELECT COUNT(*) FROM waitlist w WHERE w.product_id = p.id) waitlist FROM products p ORDER BY sort').all().map((r) => {
      const c = latest.get(r.id);
      const breakEven = c ? parseJson(c.inputs)?._result?.breakEven ?? null : null;
      const expected = Math.floor(r.waitlist * conv / 100);
      const signal = breakEven == null ? (c ? 'Not viable at costed price' : 'Not costed') : expected >= breakEven ? 'Ahead of break-even' : 'Below break-even';
      return { ...r, interest: interestCount(r.category), expected, breakEven, costingName: c?.name, signal };
    });
    res.send(String(A.demandPage(ctx(req, {
      conv, styles, members: subs.length, vote: CIRCLE_VOTE,
      countries: count(subs.map((s) => s.country)),
      interests: CIRCLE_INTERESTS.map((i) => [INTEREST_LABELS[i], interestCount(i)]),
      votes: CIRCLE_VOTE.options.map((o) => [o, prefs.filter((p) => p.vote === o).length]),
      sizes: { clothing: count(prefs.map((p) => p.sizes.clothing), CLOTHING_SIZES), shoe: count(prefs.map((p) => p.sizes.shoe), SHOE_SIZES) },
    }))));
  });

  // ---------- admin: enquiries ----------
  const enquiry = (id) => db.prepare(`SELECT e.*, m.name manufacturer_name, p.code product_code, u.name approver_name FROM enquiries e LEFT JOIN manufacturers m ON m.id = e.manufacturer_id
    LEFT JOIN products p ON p.id = e.product_id LEFT JOIN users u ON u.id = e.approved_by WHERE e.id = ?`).get(Number(id));
  admin.get('/enquiries', (req, res) => {
    const st = A.ENQUIRY_STATUSES.includes(req.query.status) ? req.query.status : null;
    res.send(String(A.enquiriesList(ctx(req, { list: db.prepare(`SELECT e.*, m.name manufacturer_name, p.code product_code FROM enquiries e LEFT JOIN manufacturers m ON m.id = e.manufacturer_id
      LEFT JOIN products p ON p.id = e.product_id ${st ? 'WHERE e.status = ?' : ''} ORDER BY e.updated_at DESC`).all(...(st ? [st] : [])) }))));
  });
  admin.get('/enquiries/new', editor, (req, res) => res.send(String(A.enquiryNew(ctx(req, {
    manufacturers: db.prepare('SELECT id, name, country FROM manufacturers WHERE disqualified = 0 ORDER BY name').all(), products: db.prepare('SELECT id, code, name FROM products ORDER BY sort').all(),
  })))));
  admin.post('/enquiries', editor, (req, res) => {
    const tpl = TEMPLATES.find((t) => t.key === req.body.template) || TEMPLATES[0];
    const m = num(req.body.manufacturer_id) ? db.prepare('SELECT * FROM manufacturers WHERE id = ?').get(num(req.body.manufacturer_id)) : null;
    const p = num(req.body.product_id) ? getProduct(req.body.product_id) : null;
    if (m?.disqualified) { flash(req, { err: 'That manufacturer is disqualified.' }); return back(res, '/admin/enquiries/new'); }
    const cat = p?.category || (m?.categories || '').split(',')[0];
    const vars = {
      contact_name: m?.contact_name || (m ? `${m.name} team` : null), manufacturer: m?.name, product_name: p?.name, style_code: p?.code,
      product_concept: p?.concept, product_material: p?.material, size_basis: p?.size_basis,
      category_label: CATEGORIES[cat]?.label, category_label_lower: CATEGORIES[cat]?.label.toLowerCase(), category_paragraph: categoryParagraph(cat),
      tests: cat ? TESTS_BY_CATEGORY[cat].join(', ') : null, sender_name: req.user.name, sender_email: getSetting(db, 'contact_email') || req.user.email,
    };
    const r = db.prepare('INSERT INTO enquiries (manufacturer_id, product_id, template, to_email, subject, body, attachments, created_by) VALUES (?,?,?,?,?,?,?,?)')
      .run(m?.id ?? null, p?.id ?? null, tpl.key, m?.email ?? null, fillTemplate(tpl.subject, vars), fillTemplate(tpl.body, vars), '[]', req.user.id);
    audit(db, req.user.id, 'enquiry_drafted', 'enquiry', Number(r.lastInsertRowid), tpl.key);
    back(res, `/admin/enquiries/${r.lastInsertRowid}`);
  });
  const enquiryDocs = (e) => docsFor('WHERE (d.product_id IS NOT NULL AND d.product_id = ?) OR (d.manufacturer_id IS NOT NULL AND d.manufacturer_id = ?)', e.product_id ?? -1, e.manufacturer_id ?? -1);
  admin.get('/enquiries/:id', (req, res, next) => {
    const e = enquiry(req.params.id);
    if (!e) return next();
    const docs = enquiryDocs(e);
    const mailto = `mailto:${encodeURIComponent(e.to_email || '')}?subject=${encodeURIComponent(e.subject)}&body=${encodeURIComponent(e.body)}`;
    res.send(String(A.enquiryDetail(ctx(req, { e, docs, missing: unfilled(e.subject + e.body), emailConfigured: emailConfigured(mail), mailto }))));
  });
  admin.post('/enquiries/:id', editor, (req, res, next) => {
    const e = enquiry(req.params.id);
    if (!e) return next();
    if (!['Draft', 'Awaiting approval'].includes(e.status)) { flash(req, { err: 'Approved or sent enquiries cannot be edited.' }); return back(res, `/admin/enquiries/${e.id}`); }
    const allowed = new Set(enquiryDocs(e).map((d) => d.id));
    const att = [].concat(req.body.attachments || []).map(Number).filter((n) => allowed.has(n));
    const to = clean(req.body.to_email, 254);
    // Editing an enquiry that was awaiting approval sends it back to draft: approval covers the exact text.
    db.prepare("UPDATE enquiries SET to_email=?, subject=?, body=?, attachments=?, status='Draft', updated_at=datetime('now') WHERE id=?").run(isEmail(to) ? to : null, clean(req.body.subject, 300), clean(req.body.body, 20000), JSON.stringify(att), e.id);
    flash(req, { ok: e.status === 'Awaiting approval' ? 'Saved. Edits return the enquiry to draft; submit it again for approval.' : 'Draft saved.' });
    back(res, `/admin/enquiries/${e.id}`);
  });
  const transition = (from, to, guard) => (req, res, next) => {
    const e = enquiry(req.params.id);
    if (!e) return next();
    if (!from.includes(e.status)) { flash(req, { err: `Not possible from "${e.status}".` }); return back(res, `/admin/enquiries/${e.id}`); }
    const problem = guard?.(e, req);
    if (problem) { flash(req, { err: problem }); return back(res, `/admin/enquiries/${e.id}`); }
    db.prepare("UPDATE enquiries SET status = ?, updated_at = datetime('now') WHERE id = ?").run(to, e.id);
    if (to === 'Approved') db.prepare("UPDATE enquiries SET approved_by = ?, approved_at = datetime('now') WHERE id = ?").run(req.user.id, e.id);
    if (to === 'Draft') db.prepare('UPDATE enquiries SET approved_by = NULL, approved_at = NULL WHERE id = ?').run(e.id);
    audit(db, req.user.id, `enquiry_${to.toLowerCase().replace(/ /g, '_')}`, 'enquiry', e.id);
    flash(req, { ok: `Enquiry is now "${to}".` }); back(res, `/admin/enquiries/${e.id}`);
  };
  const ready = (e) => unfilled(e.subject + e.body).length ? 'Fill every {{placeholder}} first.' : null;
  admin.post('/enquiries/:id/submit', editor, transition(['Draft'], 'Awaiting approval', ready));
  admin.post('/enquiries/:id/approve', manager, transition(['Awaiting approval'], 'Approved', ready));
  admin.post('/enquiries/:id/return', manager, transition(['Awaiting approval'], 'Draft'));
  admin.post('/enquiries/:id/close', editor, transition(['Sent', 'Responded'], 'Closed'));
  admin.post('/enquiries/:id/mark-sent', editor, (req, res, next) => {
    const e = enquiry(req.params.id);
    if (!e) return next();
    if (e.status !== 'Approved') { flash(req, { err: 'Only approved enquiries can be marked sent.' }); return back(res, `/admin/enquiries/${e.id}`); }
    db.prepare("UPDATE enquiries SET status='Sent', sent_at=datetime('now'), sent_via='own email client', updated_at=datetime('now') WHERE id=?").run(e.id);
    if (e.manufacturer_id) db.prepare("INSERT INTO communications (manufacturer_id, direction, channel, summary, occurred_at, user_id) VALUES (?, 'Outgoing', 'Email', ?, date('now'), ?)").run(e.manufacturer_id, `Enquiry sent: ${e.subject}`, req.user.id);
    if (e.manufacturer_id) db.prepare("UPDATE manufacturers SET last_contacted = date('now') WHERE id = ?").run(e.manufacturer_id);
    audit(db, req.user.id, 'enquiry_marked_sent', 'enquiry', e.id);
    back(res, `/admin/enquiries/${e.id}`);
  });
  admin.post('/enquiries/:id/send', editor, async (req, res, next) => {
    const e = enquiry(req.params.id);
    if (!e) return next();
    if (e.status !== 'Approved' || !e.approved_by) { flash(req, { err: 'Only enquiries approved by an owner or admin can be sent.' }); return back(res, `/admin/enquiries/${e.id}`); }
    if (!emailConfigured(mail)) { flash(req, { err: 'No email provider configured.' }); return back(res, `/admin/enquiries/${e.id}`); }
    if (!isEmail(e.to_email || '')) { flash(req, { err: 'Add a recipient email address (return to draft to edit).' }); return back(res, `/admin/enquiries/${e.id}`); }
    try {
      const attachments = [];
      for (const id of parseJson(e.attachments)) {
        const d = db.prepare('SELECT * FROM documents WHERE id = ?').get(id);
        if (d) attachments.push({ filename: d.original_name, content: await readFile(join(uploadDir, d.stored_name)) });
      }
      await sendEmail(mail, { to: e.to_email, subject: e.subject, text: e.body, replyTo: getSetting(db, 'contact_email') || req.user.email, attachments });
      db.prepare("UPDATE enquiries SET status='Sent', sent_at=datetime('now'), sent_via=?, updated_at=datetime('now') WHERE id=?").run(mail.provider, e.id);
      if (e.manufacturer_id) db.prepare("INSERT INTO communications (manufacturer_id, direction, channel, summary, occurred_at, user_id) VALUES (?, 'Outgoing', 'Email', ?, date('now'), ?)").run(e.manufacturer_id, `Enquiry sent: ${e.subject}`, req.user.id);
      audit(db, req.user.id, 'enquiry_sent', 'enquiry', e.id, mail.provider);
      flash(req, { ok: 'Sent.' });
    } catch (err) { flash(req, { err: `Not sent: ${err.message}` }); }
    back(res, `/admin/enquiries/${e.id}`);
  });
  admin.post('/enquiries/:id/respond', editor, (req, res, next) => {
    const e = enquiry(req.params.id);
    if (!e || !['Sent', 'Responded'].includes(e.status)) return next();
    db.prepare("UPDATE enquiries SET response=?, response_at=datetime('now'), status='Responded', updated_at=datetime('now') WHERE id=?").run(clean(req.body.response, 20000), e.id);
    if (e.manufacturer_id) db.prepare("INSERT INTO communications (manufacturer_id, direction, channel, summary, occurred_at, user_id) VALUES (?, 'Incoming', 'Email', ?, date('now'), ?)").run(e.manufacturer_id, `Response to: ${e.subject}`, req.user.id);
    back(res, `/admin/enquiries/${e.id}`);
  });

  // ---------- admin: costing ----------
  admin.get('/costing', (req, res) => {
    const current = num(req.query.id) ? db.prepare('SELECT * FROM costings WHERE id = ?').get(num(req.query.id)) : null;
    const fx = parseJson(getSetting(db, 'fx_rates')) || {};
    res.send(String(A.costingPage(ctx(req, { current, fx, products: db.prepare('SELECT id, code, name FROM products ORDER BY sort').all(),
      saved: db.prepare('SELECT c.*, p.code product_code FROM costings c LEFT JOIN products p ON p.id = c.product_id ORDER BY c.created_at DESC').all() }))));
  });
  admin.post('/costing', editor, (req, res) => {
    const name = clean(req.body.name, 120);
    if (!name) { flash(req, { err: 'Name the scenario.' }); return back(res, '/admin/costing'); }
    const inputs = {};
    for (const k of Object.keys(req.body)) if (/^[a-z_]+$/.test(k) && !['_csrf', 'name', 'currency', 'product_id', 'id'].includes(k)) inputs[k] = num(req.body[k]) ?? 0;
    const result = compute(inputs);
    const cur = ['ZAR', 'EUR', 'GBP', 'USD'].includes(req.body.currency) ? req.body.currency : 'ZAR';
    const payload = JSON.stringify({ ...inputs, _result: result });
    let id = num(req.body.id);
    if (id && db.prepare('SELECT id FROM costings WHERE id = ?').get(id)) db.prepare('UPDATE costings SET name=?, product_id=?, currency=?, inputs=? WHERE id=?').run(name, num(req.body.product_id), cur, payload, id);
    else id = Number(db.prepare('INSERT INTO costings (product_id, name, currency, inputs, created_by) VALUES (?,?,?,?,?)').run(num(req.body.product_id), name, cur, payload, req.user.id).lastInsertRowid);
    flash(req, { ok: `Saved. Landed cost ${result.landed} ${cur}; break-even ${result.breakEven ?? 'not reachable'} units.` });
    back(res, `/admin/costing?id=${id}`);
  });

  // ---------- admin: documents ----------
  admin.get('/documents', (req, res) => {
    const where = [], args = [], q = req.query;
    if (q.q) { where.push('(d.title LIKE ? OR d.original_name LIKE ?)'); args.push(`%${q.q}%`, `%${q.q}%`); }
    if (q.category) { where.push('d.category = ?'); args.push(q.category); }
    if (num(q.product)) { where.push('d.product_id = ?'); args.push(num(q.product)); }
    res.send(String(A.documentsIndex(ctx(req, { docs: docsFor(where.length ? 'WHERE ' + where.join(' AND ') : '', ...args),
      products: db.prepare('SELECT id, code, name FROM products ORDER BY sort').all(), manufacturers: db.prepare('SELECT id, name FROM manufacturers ORDER BY name').all() }))));
  });
  admin.post('/documents', editor, (req, res, next) => upload.single('file')(req, res, (err) => {
    if (err) { flash(req, { err: err.code === 'LIMIT_FILE_SIZE' ? 'File is larger than 25 MB.' : 'Upload failed.' }); return back(res, req.get('referer')?.includes('/admin/') ? new URL(req.get('referer')).pathname : '/admin/documents'); }
    next();
  }), async (req, res) => {
    if (!checkCsrf(req)) return res.status(403).send('Invalid or expired form token.');
    const b = req.body, f = req.file;
    const dest = num(b.product_id) ? `/admin/products/${num(b.product_id)}#documents` : num(b.manufacturer_id) ? `/admin/manufacturers/${num(b.manufacturer_id)}` : '/admin/documents';
    if (!f) { flash(req, { err: 'Choose a file of an allowed type.' }); return back(res, dest); }
    const ext = extname(f.originalname).toLowerCase();
    const stored = `${token(18)}${ext}`;
    await mkdir(uploadDir, { recursive: true });
    await writeFile(join(uploadDir, stored), f.buffer, { mode: 0o600 });
    const category = A.DOC_CATEGORIES.includes(b.category) ? b.category : 'Other';
    db.prepare('INSERT INTO documents (product_id, manufacturer_id, category, title, stored_name, original_name, mime, size, sha256, uploaded_by) VALUES (?,?,?,?,?,?,?,?,?,?)')
      .run(num(b.product_id), num(b.manufacturer_id), category, clean(b.title, 200) || f.originalname, stored, f.originalname.replace(/[^\w.\- ()]/g, '_').slice(0, 200), f.mimetype, f.size, sha256(f.buffer), req.user.id);
    audit(db, req.user.id, 'document_uploaded', 'document', null, category);
    flash(req, { ok: 'Uploaded.' }); back(res, dest);
  });
  admin.get('/documents/:id/download', async (req, res, next) => {
    const d = db.prepare('SELECT * FROM documents WHERE id = ?').get(Number(req.params.id));
    if (!d) return next();
    const ext = extname(d.stored_name);
    res.set('Content-Type', SAFE_MIME[ext] || 'application/octet-stream');
    res.set('Content-Disposition', `attachment; filename="${d.original_name.replace(/"/g, '')}"`);
    res.set('Cache-Control', 'private, no-store');
    res.send(await readFile(join(uploadDir, d.stored_name)));
  });
  admin.post('/documents/:id/delete', manager, async (req, res) => {
    const d = db.prepare('SELECT * FROM documents WHERE id = ?').get(Number(req.params.id));
    if (d) {
      db.prepare('DELETE FROM documents WHERE id = ?').run(d.id);
      await unlink(join(uploadDir, d.stored_name)).catch(() => {});
      audit(db, req.user.id, 'document_deleted', 'document', d.id, d.title);
    }
    back(res, req.get('referer') ? new URL(req.get('referer')).pathname : '/admin/documents');
  });

  // ---------- admin: tasks, sustainability, journal, audience, settings ----------
  admin.get('/tasks', (req, res) => res.send(String(A.tasksPage(ctx(req, {
    tasks: db.prepare("SELECT t.*, p.code product_code FROM tasks t LEFT JOIN products p ON p.id = t.product_id ORDER BY t.status = 'Done', CASE t.priority WHEN 'High' THEN 0 WHEN 'Normal' THEN 1 ELSE 2 END, t.due_date IS NULL, t.due_date, t.id").all(),
    products: db.prepare('SELECT id, code FROM products ORDER BY sort').all() })))));
  admin.post('/tasks', editor, (req, res) => {
    const b = req.body;
    if (clean(b.title)) db.prepare('INSERT INTO tasks (title, product_id, stage, due_date, priority, owner) VALUES (?,?,?,?,?,?)').run(clean(b.title, 300), num(b.product_id), clean(b.stage, 60), /^\d{4}-\d{2}-\d{2}$/.test(b.due_date) ? b.due_date : null, clean(b.priority, 10) || 'Normal', clean(b.owner, 100));
    back(res, '/admin/tasks');
  });
  admin.post('/tasks/:id', editor, (req, res) => {
    if (['Open', 'In progress', 'Blocked', 'Done'].includes(req.body.status)) db.prepare('UPDATE tasks SET status = ? WHERE id = ?').run(req.body.status, Number(req.params.id));
    back(res, '/admin/tasks');
  });
  admin.get('/sustainability', (req, res) => res.send(String(A.sustainabilityPage(ctx(req, {
    rows: db.prepare('SELECT p.id, p.code, s.* FROM products p LEFT JOIN sustainability s ON s.product_id = p.id ORDER BY p.sort').all(),
    claims: db.prepare('SELECT * FROM claims WHERE product_id IS NULL ORDER BY id').all(), docs: docsFor('') })))));
  admin.get('/journal', (req, res) => res.send(String(A.journalAdmin(ctx(req, { posts: db.prepare('SELECT * FROM journal ORDER BY published_at DESC').all(),
    edit: num(req.query.id) ? db.prepare('SELECT * FROM journal WHERE id = ?').get(num(req.query.id)) : null })))));
  admin.post('/journal', editor, (req, res) => {
    const b = req.body, slug = clean(b.slug, 120).toLowerCase();
    if (!clean(b.title) || !/^[a-z0-9-]+$/.test(slug)) { flash(req, { err: 'Title and a slug of lowercase letters, digits and hyphens are required.' }); return back(res, '/admin/journal'); }
    const image = /^\/img\/[\w/.-]+$/.test(b.image || '') ? b.image : null;
    const vals = [slug, clean(b.title, 200), clean(b.kicker, 60), clean(b.excerpt, 600), clean(b.body, 50000), image, b.published === '1' ? 1 : 0, /^\d{4}-\d{2}-\d{2}$/.test(b.published_at) ? b.published_at : new Date().toISOString().slice(0, 10)];
    try {
      if (num(b.id)) db.prepare("UPDATE journal SET slug=?, title=?, kicker=?, excerpt=?, body=?, image=?, published=?, published_at=?, updated_at=datetime('now') WHERE id=?").run(...vals, num(b.id));
      else db.prepare('INSERT INTO journal (slug, title, kicker, excerpt, body, image, published, published_at) VALUES (?,?,?,?,?,?,?,?)').run(...vals);
      flash(req, { ok: 'Journal entry saved.' });
    } catch { flash(req, { err: 'That slug is already used.' }); }
    back(res, '/admin/journal');
  });
  admin.get('/audience', (req, res) => res.send(String(A.audience(ctx(req, {
    subs: db.prepare('SELECT * FROM subscribers ORDER BY consent_at DESC').all(), messages: db.prepare('SELECT * FROM messages ORDER BY created_at DESC LIMIT 200').all(),
    waitlist: db.prepare('SELECT w.*, p.code FROM waitlist w JOIN products p ON p.id = w.product_id ORDER BY w.created_at DESC').all() })))));
  admin.post('/messages/:id', editor, (req, res) => {
    if (['New', 'Replied', 'Archived'].includes(req.body.status)) db.prepare('UPDATE messages SET status = ? WHERE id = ?').run(req.body.status, Number(req.params.id));
    back(res, '/admin/audience');
  });
  admin.get('/audience/subscribers.csv', manager, (req, res) => {
    const rows = db.prepare('SELECT member_no, email, first_name, country, consent_at, confirmed_at, source FROM subscribers WHERE unsubscribed_at IS NULL ORDER BY member_no').all();
    const cell = (v) => { const s = String(v ?? ''); return `"${(/^[=+\-@]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`; };
    audit(db, req.user.id, 'subscribers_exported', 'subscribers', null, `${rows.length} rows`);
    res.type('text/csv').set('Content-Disposition', 'attachment; filename="nocturne-subscribers.csv"').send(['member_no,email,first_name,country,consent_at,confirmed_at,source', ...rows.map((r) => [r.member_no, r.email, r.first_name, r.country, r.consent_at, r.confirmed_at, r.source].map(cell).join(','))].join('\n'));
  });
  admin.get('/settings', (req, res) => res.send(String(A.settingsPage(ctx(req, {
    settings: Object.fromEntries(db.prepare('SELECT key, value FROM settings').all().map((r) => [r.key, r.value])),
    users: req.user.role === 'owner' ? db.prepare('SELECT id, name, email, role, last_login, disabled FROM users ORDER BY id').all() : [], emailStatus: emailStatus(mail) })))));
  admin.post('/settings', manager, (req, res) => {
    const b = req.body;
    for (const k of ['company_legal_name', 'company_registration', 'information_officer']) setSetting(db, k, clean(b[k], 200));
    setSetting(db, 'contact_email', isEmail(b.contact_email || '') ? b.contact_email.trim() : '');
    setSetting(db, 'fx_rates', JSON.stringify({ ZAR: 1, EUR: num(b.fx_EUR), GBP: num(b.fx_GBP), USD: num(b.fx_USD), date: clean(b.fx_date, 10) || null }));
    if (req.user.role === 'owner') {
      const on = b.commerce_enabled === '1' ? '1' : '0';
      if (on !== getSetting(db, 'commerce_enabled')) audit(db, req.user.id, on === '1' ? 'commerce_enabled' : 'commerce_disabled', 'settings');
      setSetting(db, 'commerce_enabled', on);
    }
    flash(req, { ok: 'Settings saved.' }); back(res, '/admin/settings');
  });
  admin.post('/users', role('owner'), async (req, res) => {
    const b = req.body, email = clean(b.email, 254).toLowerCase(), problem = passwordProblem(b.password);
    if (!isEmail(email) || !clean(b.name) || problem || !['owner', 'admin', 'editor', 'viewer'].includes(b.role)) { flash(req, { err: problem || 'Name, valid email and role are required.' }); return back(res, '/admin/settings'); }
    try {
      db.prepare('INSERT INTO users (email, name, role, password_hash) VALUES (?,?,?,?)').run(email, clean(b.name, 100), b.role, await hashPassword(b.password));
      audit(db, req.user.id, 'user_created', 'user', null, `${email} ${b.role}`);
      flash(req, { ok: `Account created for ${email}. Share the temporary password privately; they should change it on first sign-in.` });
    } catch { flash(req, { err: 'That email already has an account.' }); }
    back(res, '/admin/settings');
  });
  admin.post('/users/:id/toggle', role('owner'), (req, res) => {
    const id = Number(req.params.id);
    if (id !== req.user.id) {
      db.prepare('UPDATE users SET disabled = 1 - disabled WHERE id = ?').run(id);
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
      audit(db, req.user.id, 'user_toggled', 'user', id);
    }
    back(res, '/admin/settings');
  });

  // ---------- errors ----------
  app.use((req, res) => {
    if (req.path.startsWith('/admin')) return res.status(404).send(String(A.adminLayout({ title: 'Not found', user: req.user, csrf: req.csrf, path: req.path, body: 'Not found.' })));
    res.status(404).send(String(P.simple({ site, path: req.path, title: 'Not found', status: '404', message: 'This page does not exist, or has moved.' })));
  });
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    console.error(err);
    if (err.type === 'entity.too.large') return res.status(413).send('Request too large.');
    res.status(500).send(String(P.simple({ site, path: req.path, title: 'Something went wrong', status: '500', message: 'The error has been logged. Please try again.' })));
  });

  app.locals.db = db;
  return app;
}
