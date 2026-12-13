import { createApp } from './app.js';

const port = Number(process.env.PORT) || 3000;
const app = createApp();
const server = app.listen(port, () => {
  console.log(`NOCTURNE running at http://localhost:${port}`);
  const users = app.locals.db.prepare('SELECT COUNT(*) c FROM users').get().c;
  if (!users) console.log('No team accounts yet. Create the owner with:  npm run create-admin -- you@example.com "Your Name"');
});
const stop = () => server.close(() => { app.locals.db.close(); process.exit(0); });
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
