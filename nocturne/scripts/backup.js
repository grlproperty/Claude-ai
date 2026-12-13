// Consistent online backup: VACUUM INTO writes a clean copy of the live
// database, and the uploads folder is copied alongside it. Copy the backup
// folder off the server (to encrypted storage) — a backup on the same disk is
// not a backup. Run from cron, e.g. daily:  0 2 * * * cd /srv/nocturne && npm run backup
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, cpSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(import.meta.url), '../..');
const dbFile = process.env.DATABASE_FILE || join(ROOT, 'storage/nocturne.db');
const uploads = process.env.UPLOAD_DIR || join(ROOT, 'storage/uploads');
const outRoot = process.env.BACKUP_DIR || join(ROOT, 'backups');
const keep = Number(process.env.BACKUP_KEEP || 14);
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const dir = join(outRoot, stamp);
mkdirSync(dir, { recursive: true });
const db = new DatabaseSync(dbFile);
db.exec(`VACUUM INTO '${join(dir, 'nocturne.db').replace(/'/g, "''")}'`);
db.close();
if (existsSync(uploads)) cpSync(uploads, join(dir, 'uploads'), { recursive: true });
const all = readdirSync(outRoot).sort();
for (const old of all.slice(0, Math.max(0, all.length - keep))) rmSync(join(outRoot, old), { recursive: true, force: true });
console.log(`Backup written to ${dir}`);
