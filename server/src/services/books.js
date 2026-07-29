import { v4 as uuidv4 } from 'uuid';
import { readTab, appendRow, updateRowByKey, findRowByKey, TABS } from './sheets.js';

const TRUE = 'TRUE';
const FALSE = 'FALSE';

export async function listBooks({
  q,
  language,
  genre,
  targetAudience,
  publishingType,
  status,
  dateFrom,
  dateTo,
  includeDeleted = false,
  page = 1,
  pageSize = 25,
  sortBy = 'CreatedAt',
  sortDir = 'desc',
}) {
  const { rows } = await readTab(TABS.BOOKS);
  let records = rows.map((r) => r.values);

  records = records.filter((r) => (includeDeleted ? true : String(r.IsDeleted).toUpperCase() !== TRUE));

  if (language) records = records.filter((r) => r.Language === language);
  if (genre) records = records.filter((r) => r.Genre === genre);
  if (targetAudience) records = records.filter((r) => r.TargetAudience === targetAudience);
  if (publishingType) records = records.filter((r) => r.PublishingType === publishingType);
  if (status) records = records.filter((r) => r.Status === status);

  if (dateFrom) {
    const from = new Date(dateFrom).getTime();
    records = records.filter((r) => r.CreatedAt && new Date(r.CreatedAt).getTime() >= from);
  }
  if (dateTo) {
    const to = new Date(dateTo).getTime();
    records = records.filter((r) => r.CreatedAt && new Date(r.CreatedAt).getTime() <= to);
  }

  if (q) {
    const needle = q.toLowerCase();
    const searchFields = [
      'AuthorName',
      'PenName',
      'ContributorName',
      'BookTitle',
      'Subtitle',
      'Genre',
      'Language',
      'Subcategories',
      'Status',
    ];
    records = records.filter((r) =>
      searchFields.some((f) => String(r[f] || '').toLowerCase().includes(needle))
    );
  }

  records.sort((a, b) => {
    const av = String(a[sortBy] ?? '');
    const bv = String(b[sortBy] ?? '');
    const cmp = av.localeCompare(bv, undefined, { numeric: true });
    return sortDir === 'asc' ? cmp : -cmp;
  });

  const total = records.length;
  const start = (page - 1) * pageSize;
  const pageRecords = records.slice(start, start + pageSize);

  return { total, page, pageSize, records: pageRecords };
}

export async function getBookById(id) {
  const row = await findRowByKey(TABS.BOOKS, 'RecordID', id);
  return row ? row.values : null;
}

export async function createBook(fields, actorEmail) {
  const now = new Date().toISOString();
  const record = {
    RecordID: uuidv4(),
    AuthorName: fields.AuthorName || '',
    PenName: fields.PenName || '',
    ContributorName: fields.ContributorName || '',
    BookTitle: fields.BookTitle || '',
    Subtitle: fields.Subtitle || '',
    Language: fields.Language || 'English',
    Genre: fields.Genre || '',
    Subcategories: fields.Subcategories || '',
    TargetAudience: fields.TargetAudience || '',
    PublishingType: fields.PublishingType || '',
    TrimSize: fields.TrimSize || '',
    AboutTheBook: fields.AboutTheBook || '',
    AboutTheAuthor: fields.AboutTheAuthor || '',
    AuthorInstructions: fields.AuthorInstructions || '',
    Status: fields.Status || 'Draft',
    IsDeleted: false,
    CreatedAt: now,
    CreatedBy: actorEmail,
    UpdatedAt: now,
    UpdatedBy: actorEmail,
    DeletedAt: '',
    DeletedBy: '',
  };
  await appendRow(TABS.BOOKS, record);
  return record;
}

export async function updateBook(id, fields, actorEmail) {
  const now = new Date().toISOString();
  const updated = await updateRowByKey(TABS.BOOKS, 'RecordID', id, {
    ...fields,
    UpdatedAt: now,
    UpdatedBy: actorEmail,
  });
  return updated;
}

export async function softDeleteBook(id, actorEmail) {
  const now = new Date().toISOString();
  return updateRowByKey(TABS.BOOKS, 'RecordID', id, {
    IsDeleted: true,
    DeletedAt: now,
    DeletedBy: actorEmail,
    UpdatedAt: now,
    UpdatedBy: actorEmail,
  });
}

export async function restoreBook(id, actorEmail) {
  const now = new Date().toISOString();
  return updateRowByKey(TABS.BOOKS, 'RecordID', id, {
    IsDeleted: false,
    DeletedAt: '',
    DeletedBy: '',
    UpdatedAt: now,
    UpdatedBy: actorEmail,
  });
}

export async function listTrash() {
  const { rows } = await readTab(TABS.BOOKS);
  return rows.map((r) => r.values).filter((r) => String(r.IsDeleted).toUpperCase() === TRUE);
}
