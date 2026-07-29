import { useEffect, useState } from 'react';
import { api, toQueryString } from '../lib/api.js';

const ACTIONS = ['CREATE', 'UPDATE', 'DELETE', 'RESTORE', 'LOGIN', 'LOGIN_FAILED', 'PASSWORD_RESET'];

export default function AuditLog() {
  const [entries, setEntries] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ actor: '', action: '', recordId: '', from: '', to: '' });

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .get(`/audit${toQueryString({ ...filters, pageSize: 100 })}`)
      .then((res) => {
        if (cancelled) return;
        setEntries(res.entries);
        setTotal(res.total);
        setError('');
      })
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [filters]);

  const update = (key, value) => setFilters((f) => ({ ...f, [key]: value }));

  return (
    <div>
      <p className="eyebrow mb-1">Admin</p>
      <h1 className="page-title mb-6">Audit Log</h1>

      <div className="card p-4 mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <input
          className="input"
          placeholder="Actor email"
          value={filters.actor}
          onChange={(e) => update('actor', e.target.value)}
        />
        <select className="input" value={filters.action} onChange={(e) => update('action', e.target.value)}>
          <option value="">All Actions</option>
          {ACTIONS.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
        <input
          className="input"
          placeholder="Record ID"
          value={filters.recordId}
          onChange={(e) => update('recordId', e.target.value)}
        />
        <input type="date" className="input" value={filters.from} onChange={(e) => update('from', e.target.value)} />
        <input type="date" className="input" value={filters.to} onChange={(e) => update('to', e.target.value)} />
      </div>

      {error && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

      <div className="card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
            <tr>
              <th className="px-4 py-3 whitespace-nowrap">Timestamp</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Record</th>
              <th className="px-4 py-3">Field</th>
              <th className="px-4 py-3">Old Value</th>
              <th className="px-4 py-3">New Value</th>
              <th className="px-4 py-3">Notes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-gray-400">
                  Loading…
                </td>
              </tr>
            )}
            {!loading && entries.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-gray-400">
                  No matching audit entries.
                </td>
              </tr>
            )}
            {!loading &&
              entries.map((e) => (
                <tr key={e.LogID} className="hover:bg-gray-50">
                  <td className="px-4 py-3 whitespace-nowrap text-gray-500">
                    {e.Timestamp ? new Date(e.Timestamp).toLocaleString() : ''}
                  </td>
                  <td className="px-4 py-3 text-gray-700">{e.ActorEmail}</td>
                  <td className="px-4 py-3">
                    <span className="badge bg-gray-100 text-gray-700">{e.Action}</span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-gray-500">{e.RecordID?.slice(0, 8)}</td>
                  <td className="px-4 py-3 text-gray-700">{e.FieldChanged}</td>
                  <td className="px-4 py-3 max-w-[200px] truncate text-gray-500" title={e.OldValue}>
                    {e.OldValue}
                  </td>
                  <td className="px-4 py-3 max-w-[200px] truncate text-gray-500" title={e.NewValue}>
                    {e.NewValue}
                  </td>
                  <td className="px-4 py-3 text-gray-500">{e.Notes}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-gray-400">Showing {entries.length} of {total} entries.</p>
    </div>
  );
}
