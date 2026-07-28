# Book Intake & Management Tool

Internal tool for collecting, viewing, searching, editing, and deleting book intake
records. Google Sheets is the source of truth; the Express server is the only thing
that ever talks to it, via a small Google Apps Script Web App bound to the sheet.

## Architecture

- `client/` — React 18 + Vite + Tailwind CSS + React Router. Talks only to `/api/*`
  (proxied to the Express server in dev).
- `server/` — Express API + auth layer. Reads/writes the spreadsheet by calling a
  Google Apps Script Web App over HTTP. Issues JWTs in an httpOnly cookie.
- `appsscript/Code.gs` — the script you paste into the Sheet's script editor. It
  exposes a tiny JSON RPC (`doPost`) that reads/writes rows by header name and is
  the only thing that ever touches the spreadsheet directly.

The client never talks to Google directly, and the server never holds Google
credentials — no service account, no GCP project, no key files.

## 1. Set up the Google Sheet + Apps Script

1. Create a Google Sheet (or use an existing one). You can start from a blank
   spreadsheet — the script creates the `Books`, `Users`, and `AuditLog` tabs and
   their header rows automatically the first time it runs.
2. In the Sheet, go to **Extensions > Apps Script**.
3. Delete the placeholder code and paste in the contents of `appsscript/Code.gs`
   from this repo.
4. In the Apps Script editor, go to **Project Settings > Script Properties** and
   add a property named `SHARED_SECRET` with a long random value (e.g. generate
   one with `openssl rand -hex 24`). This is the shared secret the Express server
   will send on every request — keep it private.
5. Click **Deploy > New deployment**, choose type **Web app**, and set:
   - **Execute as:** Me
   - **Who has access:** Anyone
   (Anyone-with-the-link is required for the Express server to reach it, but
   every request is checked against `SHARED_SECRET`, so it's not actually open.)
6. Copy the deployment's **Web app URL** (ends in `/exec`) — you'll need it in the
   next step.

If you edit `Code.gs` later, use **Deploy > Manage deployments > Edit > New
version** so the `/exec` URL picks up the change (redeploying a new deployment
changes the URL).

## 2. Configure environment variables

```bash
cd server
cp .env.example .env
```

Fill in `.env`:

| Variable | Value |
| --- | --- |
| `APPS_SCRIPT_URL` | The `/exec` Web app URL from step 1 |
| `APPS_SCRIPT_SECRET` | The same value you set as `SHARED_SECRET` in step 1 |
| `JWT_SECRET` | A long random string (e.g. `openssl rand -hex 32`) |
| `CLIENT_ORIGIN` | `http://localhost:5173` in dev |

Never commit `.env` — it's gitignored.

## 3. Install & run

```bash
# server
cd server
npm install
npm run dev        # http://localhost:4000

# client (separate terminal)
cd client
npm install
npm run dev         # http://localhost:5173
```

On server startup it calls the Apps Script to verify/create the `Books`, `Users`,
and `AuditLog` tabs and their header rows if missing.

## 4. Create your first Admin login

```bash
cd server
npm run seed:admin -- --email you@example.com --password "a-strong-password" --name "Your Name"
```

This bcrypt-hashes the password and writes (or updates) an Admin row in the `Users`
tab via the Apps Script. Log in at `http://localhost:5173/login` with those
credentials.

## Roles

| Capability | Viewer | Editor | Admin |
| --- | :---: | :---: | :---: |
| View & search records | ✅ | ✅ | ✅ |
| Create / edit / delete records | ❌ | ✅ | ✅ |
| View Trash & restore | ❌ | ❌ | ✅ |
| View audit log | ❌ | ❌ | ✅ |
| Manage users | ❌ | ❌ | ✅ |

Admins can add users and change roles from the **Users** screen in the app — no
need to run the seed script again except for the very first Admin.

## Auditing

Every create, field-level edit, soft-delete, restore, and login attempt is logged
to the `AuditLog` tab (append-only, viewable at `/audit` for Admins).

## Building for production

```bash
cd client && npm run build   # outputs client/dist
cd server && npm start
```

Serve `client/dist` behind whatever static host / reverse proxy you use, and point
it at the Express server's `/api` routes. Set `NODE_ENV=production` on the server
so auth cookies are marked `secure`.

## Deploying to Vercel

The repo is set up as a single Vercel project that serves the built client as a
static site and the Express API as one serverless function:

- `api/index.js` — the serverless entrypoint; it just imports the Express app
  from `server/src/app.js`. All routing still happens inside Express, so
  adding a route under `server/src/routes/` doesn't require touching this file.
- `vercel.json` — installs both `client/` and `server/`'s dependencies, builds
  only the client (`client/dist`), and rewrites every `/api/*` request to the
  one serverless function so the client and API share a single domain.

To deploy:

1. In the [Vercel dashboard](https://vercel.com/new), import this GitHub repo.
   Leave the Root Directory as the repo root — `vercel.json` handles the rest.
2. Under **Project Settings > Environment Variables**, add:
   - `APPS_SCRIPT_URL`
   - `APPS_SCRIPT_SECRET`
   - `JWT_SECRET`
   - `JWT_EXPIRES_IN` (e.g. `8h`)
   - `BCRYPT_ROUNDS` (e.g. `12`)
   - `CLIENT_ORIGIN` — set this to your Vercel deployment's URL (e.g.
     `https://your-project.vercel.app`) once you know it. Since the client and
     API share one domain on Vercel, requests are same-origin either way, but
     it's still used for the CORS header.
3. Deploy. On the first deploy you won't know the final URL yet for
   `CLIENT_ORIGIN` — deploy once, copy the assigned `.vercel.app` URL, set the
   env var, and redeploy (or add your custom domain and use that instead).

**Known limitation:** `express-rate-limit`'s login rate limiter keeps its
counters in memory. On Vercel, each serverless invocation can run in a fresh,
isolated instance, so the limit is enforced per-instance rather than
globally — it still throttles a single attacker hammering one warm instance,
but isn't a hard global cap the way it is in the single-process local/VM
deployment. If you need a strict global limit in production, swap the limiter
for one backed by an external store (e.g. Upstash Redis).

## Troubleshooting

- **"Apps Script returned a non-JSON response"** — the deployment URL is wrong,
  or the deployment isn't set to "Execute as: Me" / "Who has access: Anyone".
  Visiting the `/exec` URL directly in a browser should return
  `{"ok":true,"data":"Book Intake Apps Script API is running."}`.
- **"Unauthorized"** — `APPS_SCRIPT_SECRET` in `.env` doesn't match the
  `SHARED_SECRET` script property.
- Changes to `Code.gs` don't show up — you edited the script but didn't create a
  **new version** of the existing deployment (or created a new deployment, which
  has a different URL — update `.env` if so).
