import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useToast } from '../lib/ToastContext.jsx';
import Badge from '../components/Badge.jsx';

export default function Trash() {
  const toast = useToast();
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    api
      .get('/books/trash')
      .then((res) => setRecords(res.records))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const handleRestore = async (id) => {
    try {
      await api.post(`/books/${id}/restore`);
      toast.success('Record restored.');
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div>
      <p className="eyebrow mb-1">Admin</p>
      <h1 className="page-title mb-6">Trash</h1>

      {error && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

      <div className="card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
            <tr>
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">Author</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Deleted At</th>
              <th className="px-4 py-3">Deleted By</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                  Loading…
                </td>
              </tr>
            )}
            {!loading && records.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                  Trash is empty.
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
                  <td className="px-4 py-3">
                    <Badge status={r.Status} />
                  </td>
                  <td className="px-4 py-3 text-gray-500">{r.DeletedAt ? new Date(r.DeletedAt).toLocaleString() : ''}</td>
                  <td className="px-4 py-3 text-gray-500">{r.DeletedBy}</td>
                  <td className="px-4 py-3 text-right">
                    <button className="btn-secondary" onClick={() => handleRestore(r.RecordID)}>
                      Restore
                    </button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
