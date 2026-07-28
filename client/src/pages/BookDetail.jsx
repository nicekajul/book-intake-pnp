import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth, can } from '../lib/AuthContext.jsx';
import { useToast } from '../lib/ToastContext.jsx';
import Badge from '../components/Badge.jsx';
import { STATUSES, STATUS_BADGE_CLASSES } from '../constants/bookOptions.js';

function Field({ label, value, multiline }) {
  return (
    <div className="border-b border-gray-100 py-3 last:border-0">
      <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">{label}</dt>
      <dd className={`mt-1 text-sm text-gray-900 ${multiline ? 'whitespace-pre-wrap' : ''}`}>{value || '—'}</dd>
    </div>
  );
}

export default function BookDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  const [record, setRecord] = useState(null);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [statusSaving, setStatusSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .get(`/books/${id}`)
      .then((res) => !cancelled && setRecord(res.record))
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [id]);

  const handleDelete = async () => {
    if (!window.confirm('Move this record to Trash?')) return;
    setDeleting(true);
    try {
      await api.delete(`/books/${id}`);
      toast.success('Record moved to Trash.');
      navigate('/books');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const handleStatusChange = async (newStatus) => {
    if (!record || newStatus === record.Status) return;
    setStatusSaving(true);
    try {
      const res = await api.put(`/books/${id}`, {
        Status: newStatus,
        expectedUpdatedAt: record.UpdatedAt,
      });
      setRecord(res.record);
      toast.success(`Status changed to "${newStatus}".`);
    } catch (err) {
      if (err.status === 409) {
        toast.error('Someone else edited this record since you loaded it. Refresh and try again.');
      } else {
        toast.error(err.message);
      }
    } finally {
      setStatusSaving(false);
    }
  };

  const handleClone = async () => {
    if (!record) return;
    try {
      const { RecordID, CreatedAt, CreatedBy, UpdatedAt, UpdatedBy, DeletedAt, DeletedBy, IsDeleted, ...fields } =
        record;
      const res = await api.post('/books', { ...fields, BookTitle: `${fields.BookTitle} (Copy)`, Status: 'Draft' });
      toast.success('Record duplicated as a new Draft.');
      navigate(`/books/${res.record.RecordID}`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (error) {
    return <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>;
  }
  if (!record) {
    return <div className="text-gray-400">Loading…</div>;
  }

  return (
    <div>
      <div className="mb-6 flex items-start justify-between print:hidden">
        <div>
          <Link to="/books" className="text-sm text-gray-500 hover:text-gray-700">
            ← Back to records
          </Link>
          <h1 className="page-title mt-2">{record.BookTitle}</h1>
          <div className="mt-2">
            {can(user, 'edit') ? (
              <select
                className={`badge border-0 pr-6 cursor-pointer ${STATUS_BADGE_CLASSES[record.Status] || 'bg-gray-100 text-gray-700'}`}
                value={record.Status}
                disabled={statusSaving}
                onChange={(e) => handleStatusChange(e.target.value)}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            ) : (
              <Badge status={record.Status} />
            )}
          </div>
        </div>
        <div className="flex gap-2">
          <button className="btn-secondary" onClick={() => window.print()}>
            Print
          </button>
          {can(user, 'edit') && (
            <button className="btn-secondary" onClick={handleClone}>
              Duplicate
            </button>
          )}
          {can(user, 'edit') && (
            <Link to={`/books/${id}/edit`} className="btn-secondary">
              Edit
            </Link>
          )}
          {can(user, 'delete') && (
            <button className="btn-danger" onClick={handleDelete} disabled={deleting}>
              Delete
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-500">Book Details</h2>
          <dl>
            <Field label="Title of Book" value={record.BookTitle} />
            <Field label="Sub-title" value={record.Subtitle} />
            <Field label="Language" value={record.Language} />
            <Field label="Genre" value={record.Genre} />
            <Field label="Sub-categories" value={record.Subcategories} />
            <Field label="Target Audience" value={record.TargetAudience} />
            <Field label="Type of Publishing" value={record.PublishingType} />
            <Field label="Trim Size" value={record.TrimSize} />
          </dl>
        </div>
        <div className="card p-5">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-500">Author</h2>
          <dl>
            <Field label="Name of Author" value={record.AuthorName} />
            <Field label="Pen Name" value={record.PenName} />
            <Field label="Name of Contributor" value={record.ContributorName} />
          </dl>
        </div>
        <div className="card p-5 lg:col-span-3">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-500">Narrative</h2>
          <dl>
            <Field label="About the Book" value={record.AboutTheBook} multiline />
            <Field label="About the Author" value={record.AboutTheAuthor} multiline />
            <Field label="Author Instructions" value={record.AuthorInstructions} multiline />
          </dl>
        </div>
        <div className="card p-5 lg:col-span-3 print:hidden">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-500">Record Info</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 text-sm">
            <div>
              <div className="text-xs text-gray-500">Created</div>
              <div>{record.CreatedAt ? new Date(record.CreatedAt).toLocaleString() : '—'}</div>
              <div className="text-xs text-gray-400">{record.CreatedBy}</div>
            </div>
            <div>
              <div className="text-xs text-gray-500">Last updated</div>
              <div>{record.UpdatedAt ? new Date(record.UpdatedAt).toLocaleString() : '—'}</div>
              <div className="text-xs text-gray-400">{record.UpdatedBy}</div>
            </div>
            <div>
              <div className="text-xs text-gray-500">Record ID</div>
              <div className="font-mono text-xs">{record.RecordID}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
