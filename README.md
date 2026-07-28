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
