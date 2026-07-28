import { STATUS_BADGE_CLASSES } from '../constants/bookOptions.js';

export default function Badge({ status }) {
  const cls = STATUS_BADGE_CLASSES[status] || 'bg-gray-100 text-gray-700';
  return <span className={`badge ${cls}`}>{status || '—'}</span>;
}
