// Local dev entrypoint only. On Vercel, api/index.js imports app.js directly
// as a serverless function and this file is never run.
import 'dotenv/config';
import app from './app.js';
import { ensureTabsAndHeaders } from './services/sheets.js';

const PORT = process.env.PORT || 4000;

async function start() {
  try {
    await ensureTabsAndHeaders();
    console.log('Google Sheets tabs verified.');
  } catch (err) {
    console.error('Failed to verify/create Google Sheets tabs on startup:', err.message);
  }
  app.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

start();
