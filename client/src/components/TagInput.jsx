import { useState } from 'react';

export default function TagInput({ value, onChange, max = 3, placeholder = 'Add a tag and press Enter' }) {
  const [draft, setDraft] = useState('');
  const tags = value ? value.split(',').map((t) => t.trim()).filter(Boolean) : [];

  const addTag = () => {
    const t = draft.trim();
    if (!t || tags.length >= max || tags.includes(t)) return;
    onChange([...tags, t].join(', '));
    setDraft('');
  };

  const removeTag = (tag) => {
    onChange(tags.filter((t) => t !== tag).join(', '));
  };

  return (
    <div>
      <div className="flex flex-wrap gap-1.5 mb-1.5">
        {tags.map((tag) => (
          <span key={tag} className="badge bg-brand-50 text-brand-700 gap-1">
            {tag}
            <button
              type="button"
              onClick={() => removeTag(tag)}
              className="text-brand-500 hover:text-brand-800"
              aria-label={`Remove ${tag}`}
            >
              ×
            </button>
          </span>
        ))}
      </div>
      <input
        className="input"
        value={draft}
        disabled={tags.length >= max}
        placeholder={tags.length >= max ? `Max ${max} reached` : placeholder}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            addTag();
          }
        }}
        onBlur={addTag}
      />
    </div>
  );
}
