import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, toQueryString } from '../lib/api.js';
import { useAuth, can } from '../lib/AuthContext.jsx';
import { LANGUAGES, GENRES, TARGET_AUDIENCES, PUBLISHING_TYPES, STATUSES } from '../constants/bookOptions.js';
import Badge from '../components/Badge.jsx';

const PAGE_SIZE = 20;

function exportCsv(records) {
  if (records.length === 0) return;
  const headers = Object.keys(records[0]);
  const escape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.join(','), ...records.map((r) => headers.map((h) => escape(r[h])).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `book-intake-export-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function BookList() {
  const { user } = useAuth();
  const [records, setRecords] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [q, setQ] = useState('');
  const [filters, setFilters] = useState({
    language: '',
    genre: '',
    targetAudience: '',
    publishingType: '',
    status: '',
  });
  const [sortBy, setSortBy] = useState('CreatedAt');
  const [sortDir, setSortDir] = useState('desc');

  const query = useMemo(
    () => ({
      q,
      ...filters,
      page,
      pageSize: PAGE_SIZE,
      sortBy,
      sortDir,
    }),
    [q, filters, page, sortBy, sortDir]
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .get(`/books${toQueryString(query)}`)
      .then((res) => {
        if (cancelled) return;
        setRecords(res.records);
        setTotal(res.total);
        setError('');
      })
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [query]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const toggleSort = (field) => {
    if (sortBy === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir('asc');
    }
    setPage(1);
  };

  const updateFilter = (key, value) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  };

  const columns = [
    { key: 'BookTitle', label: 'Title' },
    { key: 'AuthorName', label: 'Author' },
    { key: 'Genre', label: 'Genre' },
    { key: 'TargetAudience', label: 'Target Audience' },
    { key: 'PublishingType', label: 'Publishing Type' },
    { key: 'Status', label: 'Status' },
    { key: 'CreatedAt', label: 'Created' },
  ];

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <p className="eyebrow mb-1">Intake Records</p>
          <h1 className="page-title">Books</h1>
        </div>
        <div className="flex gap-2">
          <button className="btn-secondary" onClick={() => exportCsv(records)} disabled={records.length === 0}>
            Export CSV
          </button>
          {can(user, 'edit') && (
            <Link to="/books/new" className="btn-primary">
              New Intake
            </Link>
          )}
        </div>
      </div>

      <div className="card p-4 mb-4 space-y-3">
        <input
          className="input"
          placeholder="Search title, author, genre…"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
        />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <select className="input" value={filters.language} onChange={(e) => updateFilter('language', e.target.value)}>
            <option value="">All Languages</option>
            {LANGUAGES.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
          <select className="input" value={filters.genre} onChange={(e) => updateFilter('genre', e.target.value)}>
            <option value="">All Genres</option>
            {GENRES.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
          <select
            className="input"
            value={filters.targetAudience}
            onChange={(e) => updateFilter('targetAudience', e.target.value)}
          >
            <option value="">All Audiences</option>
            {TARGET_AUDIENCES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select
            className="input"
            value={filters.publishingType}
            onChange={(e) => updateFilter('publishingType', e.target.value)}
          >
            <option value="">All Publishing Types</option>
            {PUBLISHING_TYPES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <select className="input" value={filters.status} onChange={(e) => updateFilter('status', e.target.value)}>
            <option value="">All Statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

      <div className="card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className="cursor-pointer select-none whitespace-nowrap px-4 py-3 hover:text-gray-700"
                  onClick={() => toggleSort(col.key)}
                >
                  {col.label}
                  {sortBy === col.key && <span className="ml-1">{sortDir === 'asc' ? '↑' : '↓'}</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading && (
              <tr>
                <td colSpan={columns.length} className="px-4 py-8 text-center text-gray-400">
                  Loading…
                </td>
              </tr>
            )}
            {!loading && records.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="px-4 py-8 text-center text-gray-400">
                  No records match your search.
                </td>
              </tr>
            )}
            {!loading &&
              records.map((r) => (
                <tr key={r.RecordID} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <Link to={`/books/${r.RecordID}`} className="font-medium text-brand-700 hover:underline">
                      {r.BookTitle}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-gray-700">{r.AuthorName}</td>
                  <td className="px-4 py-3 text-gray-700">{r.Genre}</td>
                  <td className="px-4 py-3 text-gray-700">{r.TargetAudience}</td>
                  <td className="px-4 py-3 text-gray-700">{r.PublishingType}</td>
                  <td className="px-4 py-3">
                    <Badge status={r.Status} />
                  </td>
                  <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                    {r.CreatedAt ? new Date(r.CreatedAt).toLocaleDateString() : ''}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex items-center justify-between text-sm text-gray-600">
        <span>
          {total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total}
        </span>
        <div className="flex gap-2">
          <button className="btn-secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Previous
          </button>
          <button className="btn-secondary" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
