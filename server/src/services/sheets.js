// All spreadsheet access goes through a Google Apps Script Web App bound to the
// sheet (see /appsscript/Code.gs). The script does the actual Sheets reads/writes
// and exposes a tiny JSON RPC over HTTP; this module is just the client for it.
// A shared secret (APPS_SCRIPT_SECRET) is sent on every call and checked by the
// script, since Apps Script web apps deployed for "Anyone" have no other auth.

export const TABS = {
  BOOKS: 'Books',
  USERS: 'Users',
  AUDIT: 'AuditLog',
};

function getUrl() {
  const url = process.env.APPS_SCRIPT_URL;
  if (!url) throw new Error('APPS_SCRIPT_URL is not configured');
  return url;
}

function getSecret() {
  const secret = process.env.APPS_SCRIPT_SECRET;
  if (!secret) throw new Error('APPS_SCRIPT_SECRET is not configured');
  return secret;
}

const RETRY_DELAYS_MS = [300, 900];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Apps Script Web Apps occasionally return a Google-generated "page not found"
// HTML error (not from our script) instead of JSON — a transient routing/cold-start
// hiccup on Google's side, not a real failure of the request. Since that response
// means our script's doPost never ran, it's always safe to retry, including writes.
async function callScriptOnce(action, payload) {
  const res = await fetch(getUrl(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret: getSecret(), action, payload }),
  });

  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    const err = new Error(
      `Apps Script returned a non-JSON response (HTTP ${res.status}). Check the deployment URL and that it's deployed as a Web App. Response: ${text.slice(0, 200)}`
    );
    err.transient = true;
    throw err;
  }

  if (!json.ok) {
    throw new Error(json.error || `Apps Script action "${action}" failed`);
  }
  return json.data;
}

async function callScript(action, payload = {}) {
  let lastErr;
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    try {
      return await callScriptOnce(action, payload);
    } catch (err) {
      lastErr = err;
      if (!err.transient || attempt === RETRY_DELAYS_MS.length) throw err;
      await sleep(RETRY_DELAYS_MS[attempt]);
    }
  }
  throw lastErr;
}

export async function ensureTabsAndHeaders() {
  await callScript('ensureTabsAndHeaders');
}

// Returns { headers, rows } where rows is an array of
// { values: {headerName: value}, rowNumber } — rowNumber is 1-indexed sheet row,
// used only internally to target writes; callers must key logic off RecordID/Email/etc, never rowNumber.
export async function readTab(tab) {
  return callScript('readTab', { tab });
}

export async function appendRow(tab, obj) {
  await callScript('appendRow', { tab, row: obj });
}

export async function appendRows(tab, objs) {
  if (objs.length === 0) return;
  await callScript('appendRows', { tab, rows: objs });
}

// Finds the current row by matching keyColumn === keyValue and overwrites it
// entirely. The Apps Script re-reads the sheet fresh on every call, so a stale
// cached row number can never clobber the wrong row.
export async function updateRowByKey(tab, keyColumn, keyValue, updatedObj) {
  return callScript('updateRowByKey', { tab, keyColumn, keyValue, updates: updatedObj });
}

export async function findRowByKey(tab, keyColumn, keyValue) {
  return callScript('findRowByKey', { tab, keyColumn, keyValue });
}
