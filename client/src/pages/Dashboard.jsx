import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth, can } from '../lib/AuthContext.jsx';
import { STATUSES, PUBLISHING_TYPES } from '../constants/bookOptions.js';

function StatTile({ label, value }) {
  return (
    <div className="card p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-gray-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold text-gray-900">{value}</div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [records, setRecords] = useState([]);
  const [activity, setActivity] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/books?pageSize=200')
      .then((res) => setRecords(res.records))
      .finally(() => setLoading(false));
    if (can(user, 'audit')) {
      api
        .get('/audit?pageSize=10')
        .then((res) => setActivity(res.entries))
        .catch(() => {});
    }
  }, [user]);

  const byStatus = STATUSES.map((s) => ({ label: s, count: records.filter((r) => r.Status === s).length }));
  const byPublishingType = PUBLISHING_TYPES.map((p) => ({
    label: p,
    count: records.filter((r) => r.PublishingType === p).length,
  }));

  return (
    <div>
      <p className="eyebrow mb-1">Overview</p>
      <h1 className="page-title mb-6">Dashboard</h1>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 mb-6">
        <StatTile label="Active Records" value={loading ? '—' : records.length} />
        {byStatus.slice(0, 3).map((s) => (
          <StatTile key={s.label} label={s.label} value={loading ? '—' : s.count} />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500">By Status</h2>
          <ul className="space-y-2 text-sm">
            {byStatus.map((s) => (
              <li key={s.label} className="flex items-center justify-between">
                <span className="text-gray-700">{s.label}</span>
                <span className="font-medium text-gray-900">{s.count}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="card p-5">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500">By Publishing Type</h2>
          <ul className="space-y-2 text-sm">
            {byPublishingType.map((p) => (
              <li key={p.label} className="flex items-center justify-between">
                <span className="text-gray-700">{p.label}</span>
                <span className="font-medium text-gray-900">{p.count}</span>
              </li>
            ))}
          </ul>
        </div>

        {can(user, 'audit') && (
          <div className="card p-5 lg:col-span-2">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">Recent Activity</h2>
              <Link to="/audit" className="text-sm text-brand-600 hover:underline">
                View full log
              </Link>
            </div>
            <ul className="divide-y divide-gray-100 text-sm">
              {activity.length === 0 && <li className="py-2 text-gray-400">No recent activity.</li>}
              {activity.map((a) => (
                <li key={a.LogID} className="py-2 flex items-center justify-between">
                  <span className="text-gray-700">
                    <span className="font-medium">{a.ActorEmail}</span> {a.Action.toLowerCase()}
                    {a.FieldChanged && a.FieldChanged !== '*' ? ` "${a.FieldChanged}"` : ''}
                  </span>
                  <span className="text-xs text-gray-400">{new Date(a.Timestamp).toLocaleString()}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
