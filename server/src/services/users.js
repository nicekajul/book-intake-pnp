import { readTab, findRowByKey, appendRow, updateRowByKey, TABS } from './sheets.js';

export async function getUserByEmail(email) {
  const row = await findRowByKey(TABS.USERS, 'Email', email);
  return row ? row.values : null;
}

export async function listUsers() {
  const { rows } = await readTab(TABS.USERS);
  return rows.map((r) => r.values);
}

export async function createUser(user) {
  await appendRow(TABS.USERS, user);
}

export async function updateUser(email, updates) {
  return updateRowByKey(TABS.USERS, 'Email', email, updates);
}

export function isActive(userRow) {
  return String(userRow.IsActive).toUpperCase() === 'TRUE';
}
