import { v4 as uuidv4 } from 'uuid';
import { appendRow, appendRows, TABS } from './sheets.js';

function baseEntry(actorEmail, action, recordId) {
  return {
    LogID: uuidv4(),
    Timestamp: new Date().toISOString(),
    ActorEmail: actorEmail || '',
    Action: action,
    RecordID: recordId || '',
    FieldChanged: '',
    OldValue: '',
    NewValue: '',
    Notes: '',
  };
}

export async function logCreate(actorEmail, recordId, snapshot) {
  await appendRow(TABS.AUDIT, {
    ...baseEntry(actorEmail, 'CREATE', recordId),
    FieldChanged: '*',
    NewValue: JSON.stringify(snapshot),
    Notes: 'Record created',
  });
}

// Writes one AuditLog row per changed field. Fields present in `ignoreFields`
// (metadata like UpdatedAt/UpdatedBy) are never logged as content changes.
export async function logUpdateDiff(actorEmail, recordId, before, after, ignoreFields = []) {
  const changedFields = Object.keys(after).filter(
    (key) => !ignoreFields.includes(key) && String(before[key] ?? '') !== String(after[key] ?? '')
  );
  if (changedFields.length === 0) return;

  const entries = changedFields.map((field) => ({
    ...baseEntry(actorEmail, 'UPDATE', recordId),
    FieldChanged: field,
    OldValue: String(before[field] ?? ''),
    NewValue: String(after[field] ?? ''),
  }));
  await appendRows(TABS.AUDIT, entries);
}

export async function logDelete(actorEmail, recordId, notes = 'Soft-deleted') {
  await appendRow(TABS.AUDIT, { ...baseEntry(actorEmail, 'DELETE', recordId), Notes: notes });
}

export async function logRestore(actorEmail, recordId, notes = 'Restored from trash') {
  await appendRow(TABS.AUDIT, { ...baseEntry(actorEmail, 'RESTORE', recordId), Notes: notes });
}

export async function logPasswordReset(actorEmail, targetEmail) {
  await appendRow(TABS.AUDIT, {
    ...baseEntry(actorEmail, 'PASSWORD_RESET', targetEmail),
    Notes: `Password reset for ${targetEmail}`,
  });
}

export async function logLogin(email, success) {
  await appendRow(TABS.AUDIT, {
    ...baseEntry(email, success ? 'LOGIN' : 'LOGIN_FAILED', ''),
    Notes: success ? 'Login succeeded' : 'Login failed',
  });
}
