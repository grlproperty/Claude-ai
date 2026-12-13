// SQLite through Node's built-in driver: one file, no native build step, and
// `VACUUM INTO` gives consistent online backups. Move to Postgres when the
// site needs more than one server instance (see README → Scaling).
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { PRODUCTS, TESTS_BY_CATEGORY, TECH_PACK_SECTIONS } from './data/collection.js';
import { JOURNAL_SEED } from './data/journal.js';
import { LEADS } from './data/leads.js';
import { CAPE_TOWN_DRAFTS } from './data/drafts.js';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner','admin','editor','viewer')),
  password_hash TEXT NOT NULL, created_at TEXT DEFAULT (datetime('now')), last_login TEXT, disabled INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  csrf TEXT NOT NULL, expires_at INTEGER NOT NULL, created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
  category TEXT NOT NULL, tagline TEXT, concept TEXT, description TEXT,
  colour_name TEXT, colour_hex TEXT, colour_alt_hex TEXT, colour_decision TEXT,
  material TEXT, features TEXT, construction TEXT, measurements TEXT, size_basis TEXT,
  repair TEXT, care TEXT, engineering_note TEXT,
  status INTEGER NOT NULL DEFAULT 1,
  sample_status TEXT DEFAULT 'Not requested', fit_approval TEXT DEFAULT 'Not started',
  testing_status TEXT DEFAULT 'Not started', final_approval TEXT DEFAULT 'Not approved',
  production_status TEXT DEFAULT 'Not scheduled',
  price_amount REAL, price_currency TEXT DEFAULT 'ZAR', price_confirmed INTEGER DEFAULT 0,
  target_cost REAL, public INTEGER DEFAULT 1, waitlist_open INTEGER DEFAULT 1,
  internal_notes TEXT, sort INTEGER DEFAULT 0, updated_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS techpack_sections (
  id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  section TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'Not started', note TEXT, document_id INTEGER,
  UNIQUE(product_id, section)
);
CREATE TABLE IF NOT EXISTS bom_items (
  id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  component TEXT NOT NULL, material TEXT, supplier TEXT, quantity REAL, unit TEXT,
  unit_cost REAL, currency TEXT DEFAULT 'ZAR', cost_is_quote INTEGER DEFAULT 0,
  vegan_status TEXT DEFAULT 'Unverified', recycled_pct REAL, notes TEXT
);
CREATE TABLE IF NOT EXISTS product_tests (
  id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  test TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'Not started', result TEXT, lab TEXT, document_id INTEGER, updated_at TEXT
);
CREATE TABLE IF NOT EXISTS sustainability (
  product_id INTEGER PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
  composition TEXT, material_source TEXT, recycled_pct REAL, deadstock_pct REAL,
  vegan_verification TEXT DEFAULT 'Not verified', factory_location TEXT, energy TEXT, water TEXT,
  certifications TEXT, transport TEXT, waste TEXT, durability TEXT, repair_options TEXT, end_of_life TEXT
);
CREATE TABLE IF NOT EXISTS claims (
  id INTEGER PRIMARY KEY, product_id INTEGER REFERENCES products(id) ON DELETE CASCADE,
  statement TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('goal','in_progress','measured','verified')),
  evidence_document_id INTEGER, evidence_note TEXT, publish INTEGER DEFAULT 0, created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS manufacturers (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, country TEXT, city TEXT, website TEXT,
  contact_name TEXT, email TEXT, phone TEXT, categories TEXT, specialisation TEXT,
  moq INTEGER, moq_note TEXT, sampling TEXT, sample_cost_est TEXT, production_cost_est TEXT, lead_time TEXT,
  certifications_claimed TEXT, vegan_capable TEXT DEFAULT 'Unknown', recycled_capable TEXT DEFAULT 'Unknown',
  ethics_policy TEXT, subcontracting TEXT, environmental TEXT, quality_control TEXT, repair_capable TEXT DEFAULT 'Unknown',
  evidence TEXT, source TEXT, verification TEXT NOT NULL DEFAULT 'Research lead',
  decision TEXT NOT NULL DEFAULT 'Undecided', disqualified INTEGER DEFAULT 0, disqualify_reason TEXT,
  score_worker REAL, score_environment REAL, score_traceability REAL, score_craft REAL, score_repair REAL, score_logistics REAL,
  last_contacted TEXT, notes TEXT, risks TEXT, created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS communications (
  id INTEGER PRIMARY KEY, manufacturer_id INTEGER NOT NULL REFERENCES manufacturers(id) ON DELETE CASCADE,
  direction TEXT NOT NULL, channel TEXT, summary TEXT NOT NULL, occurred_at TEXT NOT NULL, user_id INTEGER
);
CREATE TABLE IF NOT EXISTS enquiries (
  id INTEGER PRIMARY KEY, manufacturer_id INTEGER REFERENCES manufacturers(id) ON DELETE SET NULL,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL, template TEXT, to_email TEXT,
  subject TEXT NOT NULL, body TEXT NOT NULL, attachments TEXT,
  status TEXT NOT NULL DEFAULT 'Draft', created_by INTEGER, approved_by INTEGER, approved_at TEXT,
  sent_at TEXT, sent_via TEXT, response TEXT, response_at TEXT,
  created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS quotes (
  id INTEGER PRIMARY KEY, manufacturer_id INTEGER NOT NULL REFERENCES manufacturers(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL, kind TEXT NOT NULL DEFAULT 'Production',
  quantity INTEGER, unit_price REAL, currency TEXT, moq INTEGER, lead_time TEXT, valid_until TEXT,
  is_written_quote INTEGER DEFAULT 0, document_id INTEGER, notes TEXT, created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS documents (
  id INTEGER PRIMARY KEY, product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  manufacturer_id INTEGER REFERENCES manufacturers(id) ON DELETE SET NULL,
  category TEXT NOT NULL, title TEXT NOT NULL, stored_name TEXT NOT NULL, original_name TEXT, mime TEXT,
  size INTEGER, sha256 TEXT, uploaded_by INTEGER, created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS tasks (
  id INTEGER PRIMARY KEY, title TEXT NOT NULL, product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  stage TEXT, due_date TEXT, priority TEXT DEFAULT 'Normal', status TEXT DEFAULT 'Open', owner TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS costings (
  id INTEGER PRIMARY KEY, product_id INTEGER REFERENCES products(id) ON DELETE SET NULL, name TEXT NOT NULL,
  currency TEXT NOT NULL, inputs TEXT NOT NULL, created_by INTEGER, created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS subscribers (
  id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, consent_text TEXT NOT NULL, consent_at TEXT NOT NULL,
  confirmed_at TEXT, token TEXT NOT NULL, source TEXT, unsubscribed_at TEXT
);
CREATE TABLE IF NOT EXISTS waitlist (
  id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  email TEXT NOT NULL, size TEXT, consent_at TEXT NOT NULL, token TEXT NOT NULL, created_at TEXT DEFAULT (datetime('now')),
  UNIQUE(product_id, email)
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY, topic TEXT NOT NULL, name TEXT, email TEXT NOT NULL, organisation TEXT,
  body TEXT NOT NULL, status TEXT DEFAULT 'New', created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS journal (
  id INTEGER PRIMARY KEY, slug TEXT UNIQUE NOT NULL, title TEXT NOT NULL, kicker TEXT, excerpt TEXT, body TEXT,
  image TEXT, published INTEGER DEFAULT 0, published_at TEXT, updated_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS passports (
  id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  serial TEXT UNIQUE NOT NULL, batch TEXT, country TEXT, factory TEXT, produced_on TEXT,
  components TEXT, history TEXT, is_specimen INTEGER DEFAULT 1, created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS audit (
  id INTEGER PRIMARY KEY, user_id INTEGER, action TEXT NOT NULL, entity TEXT, entity_id INTEGER, detail TEXT,
  at TEXT DEFAULT (datetime('now'))
);
`;

export const DEFAULT_SETTINGS = {
  commerce_enabled: '0', // Never switch on before legal, tax, fulfilment and support are approved.
  display_currency: 'ZAR',
  fx_rates: JSON.stringify({ ZAR: 1, EUR: null, GBP: null, USD: null, note: 'Enter rates yourself; no live feed is connected.' }),
  contact_email: '',
  company_legal_name: '',
  company_registration: '',
  information_officer: '',
};

export function openDb(file) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  db.exec(SCHEMA);
  migrate(db);
  seed(db);
  return db;
}

// Additive migrations for databases created by earlier versions.
function migrate(db) {
  const cols = (t) => new Set(db.prepare(`PRAGMA table_info(${t})`).all().map((c) => c.name));
  const sub = cols('subscribers');
  for (const [c, type] of [['member_no', 'INTEGER'], ['country', 'TEXT'], ['interests', 'TEXT'], ['sizes', 'TEXT'], ['first_name', 'TEXT']]) {
    if (!sub.has(c)) db.exec(`ALTER TABLE subscribers ADD COLUMN ${c} ${type}`);
  }
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS subscribers_member_no ON subscribers(member_no)');
}

function seed(db) {
  const insertSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) insertSetting.run(k, v);

  const count = db.prepare('SELECT COUNT(*) c FROM products').get().c;
  if (count === 0) {
    const ins = db.prepare(`INSERT INTO products (code, slug, name, category, tagline, concept, description, colour_name, colour_hex,
      colour_alt_hex, colour_decision, material, features, construction, measurements, size_basis, repair, care, engineering_note, sort)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
    const tp = db.prepare('INSERT INTO techpack_sections (product_id, section) VALUES (?, ?)');
    const tst = db.prepare('INSERT INTO product_tests (product_id, test) VALUES (?, ?)');
    const sus = db.prepare('INSERT INTO sustainability (product_id, composition, repair_options, end_of_life) VALUES (?, ?, ?, ?)');
    PRODUCTS.forEach((p, i) => {
      const r = ins.run(p.code, p.slug, p.name, p.category, p.tagline, p.concept, p.description, p.colour.name, p.colour.hex,
        p.colour.altHex ?? null, p.colour.decision ?? null, p.material, JSON.stringify(p.features), JSON.stringify(p.construction),
        JSON.stringify(p.measurements), p.sizeBasis, JSON.stringify(p.repair), p.care, p.engineeringNote ?? null, i + 1);
      const id = Number(r.lastInsertRowid);
      for (const s of TECH_PACK_SECTIONS) tp.run(id, s);
      for (const t of TESTS_BY_CATEGORY[p.category]) tst.run(id, t);
      sus.run(id, 'Intended: ' + p.material, p.repair.join('; '), 'Plan to be written: take-back, repair, resale or material recovery.');
    });
    seedTasks(db);
    seedClaims(db);
  }
  if (!getSetting(db, 'leads_seeded')) {
    if (db.prepare('SELECT COUNT(*) c FROM manufacturers').get().c === 0) {
      for (const l of LEADS) {
        const keys = Object.keys(l);
        db.prepare(`INSERT INTO manufacturers (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`).run(...keys.map((k) => l[k]));
      }
    }
    setSetting(db, 'leads_seeded', '1');
  }
  if (!getSetting(db, 'cape_town_drafts_seeded')) {
    const m = db.prepare('SELECT id FROM manufacturers WHERE name = ?');
    const p = db.prepare('SELECT id FROM products WHERE code = ?');
    const ins = db.prepare("INSERT INTO enquiries (manufacturer_id, product_id, template, subject, body, attachments, status) VALUES (?,?,'initial',?,?,'[]','Draft')");
    for (const d of CAPE_TOWN_DRAFTS) {
      const mid = m.get(d.manufacturer)?.id;
      if (mid) ins.run(mid, p.get(d.product)?.id ?? null, d.subject, d.body);
    }
    setSetting(db, 'cape_town_drafts_seeded', '1');
  }
  if (db.prepare('SELECT COUNT(*) c FROM journal').get().c === 0) {
    const ins = db.prepare('INSERT INTO journal (slug, title, kicker, excerpt, body, image, published, published_at) VALUES (?,?,?,?,?,?,?,?)');
    for (const j of JOURNAL_SEED) ins.run(j.slug, j.title, j.kicker, j.excerpt, j.body, j.image, 1, j.date);
  }
  if (db.prepare('SELECT COUNT(*) c FROM passports').get().c === 0) {
    const p = db.prepare("SELECT id FROM products WHERE code = 'N001-BA-001'").get();
    if (p) db.prepare(`INSERT INTO passports (product_id, serial, batch, country, factory, components, history, is_specimen)
      VALUES (?, 'SPECIMEN-0001', 'Not yet produced', 'Not yet decided', 'Not yet selected', ?, ?, 1)`)
      .run(p.id, JSON.stringify(['Outer: to be confirmed', 'Lining: to be confirmed', 'Hardware: to be confirmed', 'Strap: to be confirmed']),
        JSON.stringify([{ date: '2026-12-13', event: 'Specimen passport created to test the format. No product exists yet.' }]));
  }
}

function seedTasks(db) {
  const t = db.prepare('INSERT INTO tasks (title, stage, priority) VALUES (?, ?, ?)');
  [
    ['Decide the primary logo: serif wordmark (brief) or the bold sans mark supplied', 'Stage 1 — Brand foundations', 'High'],
    ['Confirm the brand colour list (boards include Butter Yellow and Powder Blue; brief does not)', 'Stage 1 — Brand foundations', 'High'],
    ['Commission original emblem artwork and run a trademark search for NOCTURNE (ZA, EU, UK, US)', 'Stage 1 — Brand foundations', 'High'],
    ['Confirm font licences (Cormorant Garamond, Bodoni Moda, Jost are OFL; Satoshi needs ITF licence review)', 'Stage 1 — Brand foundations', 'Normal'],
    ['Brief a technical designer for flats and tech packs, starting with the Sable Top and Eclipse Bag', 'Stage 1 — Brand foundations', 'High'],
    ['Set the launch budget ceiling and production quantity per style', 'Stage 1 — Brand foundations', 'High'],
    ['Contact Desserto, MIRUM and MycoWorks for current specs, composition, coatings and MOQ', 'Stage 2 — Materials', 'Normal'],
    ['Build a shortlist of South African sampling and cut-and-sew units', 'Stage 2 — Manufacturers', 'High'],
    ['Research Portuguese footwear manufacturers with vegan construction experience', 'Stage 2 — Manufacturers', 'Normal'],
    ['Register the company and appoint an Information Officer (POPIA)', 'Stage 4 — Legal', 'Normal'],
  ].forEach((r) => t.run(...r));
}

function seedClaims(db) {
  const c = db.prepare('INSERT INTO claims (product_id, statement, kind, evidence_note, publish) VALUES (NULL, ?, ?, ?, 1)');
  [
    ['Zero animal-derived materials, including hidden components such as glues, finishes and labels.', 'goal', 'Policy adopted. Requires written supplier verification per component.'],
    ['Full traceability of major materials and components.', 'goal', 'No baseline yet.'],
    ['A repair plan for every product.', 'in_progress', 'Repair features are specified in each concept; service partners not yet appointed.'],
    ['No intentional destruction of unsold stock.', 'goal', 'Policy commitment.'],
    ['Reduce virgin fossil-derived textile inputs over time.', 'goal', 'Target to be set after a baseline is measured.'],
  ].forEach((r) => c.run(...r));
}

export function getSetting(db, key) {
  return db.prepare('SELECT value FROM settings WHERE key = ?').get(key)?.value ?? null;
}
export function setSetting(db, key, value) {
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, String(value));
}
export function audit(db, userId, action, entity, entityId, detail) {
  db.prepare('INSERT INTO audit (user_id, action, entity, entity_id, detail) VALUES (?,?,?,?,?)')
    .run(userId ?? null, action, entity ?? null, entityId ?? null, detail ? String(detail).slice(0, 500) : null);
}
