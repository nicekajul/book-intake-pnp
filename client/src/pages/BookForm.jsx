import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useToast } from '../lib/ToastContext.jsx';
import TagInput from '../components/TagInput.jsx';
import {
  LANGUAGES,
  GENRES,
  TARGET_AUDIENCES,
  PUBLISHING_TYPES,
  TRIM_SIZES,
  STATUSES,
} from '../constants/bookOptions.js';

const emptyForm = {
  AuthorName: '',
  PenName: '',
  ContributorName: '',
  BookTitle: '',
  Subtitle: '',
  Language: 'English',
  Genre: '',
  Subcategories: '',
  TargetAudience: '',
  PublishingType: '',
  TrimSize: '',
  AboutTheBook: '',
  AboutTheAuthor: '',
  AuthorInstructions: '',
  Status: 'Draft',
};

function draftKey(id) {
  return `book-intake-draft-${id || 'new'}`;
}

export default function BookForm({ mode }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const isEdit = mode === 'edit';

  const [form, setForm] = useState(emptyForm);
  const [languageOther, setLanguageOther] = useState('');
  const [genreOther, setGenreOther] = useState('');
  const [trimCustom, setTrimCustom] = useState('');
  const [expectedUpdatedAt, setExpectedUpdatedAt] = useState(null);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);
  const [conflict, setConflict] = useState(null);

  useEffect(() => {
    if (!isEdit) {
      const saved = localStorage.getItem(draftKey());
      if (saved) {
        try {
          setForm(JSON.parse(saved));
        } catch {
          /* ignore corrupt draft */
        }
      }
      return;
    }
    api.get(`/books/${id}`).then((res) => {
      const r = res.record;
      setForm({
        AuthorName: r.AuthorName,
        PenName: r.PenName,
        ContributorName: r.ContributorName,
        BookTitle: r.BookTitle,
        Subtitle: r.Subtitle,
        Language: LANGUAGES.includes(r.Language) ? r.Language : 'Other',
        Genre: GENRES.includes(r.Genre) ? r.Genre : 'Other',
        Subcategories: r.Subcategories,
        TargetAudience: r.TargetAudience,
        PublishingType: r.PublishingType,
        TrimSize: TRIM_SIZES.includes(r.TrimSize) ? r.TrimSize : 'Custom…',
        AboutTheBook: r.AboutTheBook,
        AboutTheAuthor: r.AboutTheAuthor,
        AuthorInstructions: r.AuthorInstructions,
        Status: r.Status,
      });
      if (!LANGUAGES.includes(r.Language)) setLanguageOther(r.Language);
      if (!GENRES.includes(r.Genre)) setGenreOther(r.Genre);
      if (!TRIM_SIZES.includes(r.TrimSize)) setTrimCustom(r.TrimSize);
      setExpectedUpdatedAt(r.UpdatedAt);
      setLoading(false);
    });
  }, [id, isEdit]);

  useEffect(() => {
    if (isEdit) return;
    localStorage.setItem(draftKey(), JSON.stringify(form));
  }, [form, isEdit]);

  const update = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const finalLanguage = form.Language === 'Other' ? languageOther : form.Language;
  const finalGenre = form.Genre === 'Other' ? genreOther : form.Genre;
  const finalTrimSize = form.TrimSize === 'Custom…' ? trimCustom : form.TrimSize;

  const validate = () => {
    const errs = {};
    if (!form.AuthorName.trim()) errs.AuthorName = 'Author name is required';
    if (!form.BookTitle.trim()) errs.BookTitle = 'Book title is required';
    if (!form.TargetAudience) errs.TargetAudience = 'Target audience is required';
    if (!form.PublishingType) errs.PublishingType = 'Publishing type is required';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const buildPayload = () => ({
    ...form,
    Language: finalLanguage,
    Genre: finalGenre,
    TrimSize: finalTrimSize,
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    setConflict(null);
    try {
      if (isEdit) {
        const res = await api.put(`/books/${id}`, { ...buildPayload(), expectedUpdatedAt });
        toast.success('Record updated.');
        navigate(`/books/${res.record.RecordID}`);
      } else {
        const res = await api.post('/books', buildPayload());
        localStorage.removeItem(draftKey());
        toast.success('Record created.');
        navigate(`/books/${res.record.RecordID}`);
      }
    } catch (err) {
      if (err.status === 409) {
        setConflict(err.data);
      } else {
        toast.error(err.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="text-gray-400">Loading…</div>;

  return (
    <div className="max-w-3xl">
      <p className="eyebrow mb-1">{isEdit ? 'Edit Record' : 'New Intake'}</p>
      <h1 className="page-title mb-6">{isEdit ? form.BookTitle : 'Book Intake Form'}</h1>

      {conflict && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {conflict.error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="card p-6 space-y-6">
        <section className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">Author</h2>
          <div>
            <label className="label">Name of Author *</label>
            <input className="input" value={form.AuthorName} onChange={(e) => update('AuthorName', e.target.value)} />
            {errors.AuthorName && <p className="mt-1 text-xs text-red-600">{errors.AuthorName}</p>}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Pen Name</label>
              <input className="input" value={form.PenName} onChange={(e) => update('PenName', e.target.value)} />
            </div>
            <div>
              <label className="label">Name of Contributor (if applicable)</label>
              <input
                className="input"
                value={form.ContributorName}
                onChange={(e) => update('ContributorName', e.target.value)}
              />
            </div>
          </div>
        </section>

        <section className="space-y-4 border-t border-gray-100 pt-6">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">Book</h2>
          <div>
            <label className="label">Title of Book *</label>
            <input className="input" value={form.BookTitle} onChange={(e) => update('BookTitle', e.target.value)} />
            {errors.BookTitle && <p className="mt-1 text-xs text-red-600">{errors.BookTitle}</p>}
          </div>
          <div>
            <label className="label">Sub-title</label>
            <input className="input" value={form.Subtitle} onChange={(e) => update('Subtitle', e.target.value)} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Language</label>
              <select className="input" value={form.Language} onChange={(e) => update('Language', e.target.value)}>
                {LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
              {form.Language === 'Other' && (
                <input
                  className="input mt-2"
                  placeholder="Enter language"
                  value={languageOther}
                  onChange={(e) => setLanguageOther(e.target.value)}
                />
              )}
            </div>
            <div>
              <label className="label">Genre</label>
              <select className="input" value={form.Genre} onChange={(e) => update('Genre', e.target.value)}>
                <option value="">Select genre</option>
                {GENRES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
              {form.Genre === 'Other' && (
                <input
                  className="input mt-2"
                  placeholder="Enter genre"
                  value={genreOther}
                  onChange={(e) => setGenreOther(e.target.value)}
                />
              )}
            </div>
          </div>

          <div>
            <label className="label">Sub-categories (choose up to 3)</label>
            <TagInput value={form.Subcategories} onChange={(v) => update('Subcategories', v)} max={3} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Target Audience *</label>
              <select
                className="input"
                value={form.TargetAudience}
                onChange={(e) => update('TargetAudience', e.target.value)}
              >
                <option value="">Select audience</option>
                {TARGET_AUDIENCES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              {errors.TargetAudience && <p className="mt-1 text-xs text-red-600">{errors.TargetAudience}</p>}
            </div>
            <div>
              <label className="label">Type of Publishing *</label>
              <select
                className="input"
                value={form.PublishingType}
                onChange={(e) => update('PublishingType', e.target.value)}
              >
                <option value="">Select type</option>
                {PUBLISHING_TYPES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              {errors.PublishingType && <p className="mt-1 text-xs text-red-600">{errors.PublishingType}</p>}
            </div>
          </div>

          <div>
            <label className="label">Trim Size</label>
            <select className="input" value={form.TrimSize} onChange={(e) => update('TrimSize', e.target.value)}>
              <option value="">Select trim size</option>
              {TRIM_SIZES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            {form.TrimSize === 'Custom…' && (
              <input
                className="input mt-2"
                placeholder="Enter custom trim size"
                value={trimCustom}
                onChange={(e) => setTrimCustom(e.target.value)}
              />
            )}
          </div>

          {isEdit && (
            <div>
              <label className="label">Status</label>
              <select className="input" value={form.Status} onChange={(e) => update('Status', e.target.value)}>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          )}
        </section>

        <section className="space-y-4 border-t border-gray-100 pt-6">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">Narrative</h2>
          <div>
            <label className="label">About the Book</label>
            <textarea
              className="input min-h-[100px]"
              value={form.AboutTheBook}
              onChange={(e) => update('AboutTheBook', e.target.value)}
            />
          </div>
          <div>
            <label className="label">About the Author</label>
            <textarea
              className="input min-h-[100px]"
              value={form.AboutTheAuthor}
              onChange={(e) => update('AboutTheAuthor', e.target.value)}
            />
          </div>
          <div>
            <label className="label">Author Instructions</label>
            <textarea
              className="input min-h-[100px]"
              value={form.AuthorInstructions}
              onChange={(e) => update('AuthorInstructions', e.target.value)}
            />
          </div>
        </section>

        <div className="flex justify-end gap-2 border-t border-gray-100 pt-6">
          <button type="button" className="btn-secondary" onClick={() => navigate(-1)}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Record'}
          </button>
        </div>
      </form>
    </div>
  );
}
