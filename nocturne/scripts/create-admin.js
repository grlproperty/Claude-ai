// Creates a team account from the command line. The first account should be
// the owner. The password is read from the terminal (never from arguments, so
// it does not land in shell history) or from NOCTURNE_ADMIN_PASSWORD for
// automated provisioning.
//   npm run create-admin -- owner@example.com "Full Name" [owner|admin|editor|viewer]
import { createInterface } from 'node:readline';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from '../src/db.js';
import { hashPassword, passwordProblem, isEmail } from '../src/lib/security.js';

const ROOT = resolve(fileURLToPath(import.meta.url), '../..');
const [email, name, role = 'owner'] = process.argv.slice(2);
if (!isEmail(email || '') || !name || !['owner', 'admin', 'editor', 'viewer'].includes(role)) {
  console.error('Usage: npm run create-admin -- email "Full Name" [owner|admin|editor|viewer]');
  process.exit(1);
}
async function ask(q) {
  if (process.env.NOCTURNE_ADMIN_PASSWORD) return process.env.NOCTURNE_ADMIN_PASSWORD;
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  rl._writeToOutput = (s) => { if (s.startsWith(q)) process.stdout.write(s); };
  return new Promise((r) => rl.question(q, (a) => { rl.close(); process.stdout.write('\n'); r(a); }));
}
const pw = await ask('Password (12+ characters): ');
const problem = passwordProblem(pw);
if (problem) { console.error(problem); process.exit(1); }
const db = openDb(process.env.DATABASE_FILE || join(ROOT, 'storage/nocturne.db'));
try {
  db.prepare('INSERT INTO users (email, name, role, password_hash) VALUES (?,?,?,?)').run(email.toLowerCase(), name, role, await hashPassword(pw));
  console.log(`Created ${role} account for ${email}. Sign in at /admin/login.`);
} catch (e) {
  console.error(e.message.includes('UNIQUE') ? 'That email already has an account.' : e.message);
  process.exit(1);
}
