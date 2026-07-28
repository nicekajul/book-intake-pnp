// Vercel serverless function entrypoint. Every /api/* request is rewritten
// here (see vercel.json), and the Express app itself does the routing —
// nothing here needs to change when routes are added under server/src/routes.
import app from '../server/src/app.js';

export default app;
