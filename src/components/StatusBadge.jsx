import { STATUS_LABELS } from '../utils/format.js';

export function StatusBadge({ status }) {
  const className = `badge badge-${status.replace(/\s+/g, '-').toLowerCase()}`;
  return <span className={className}>{STATUS_LABELS[status] ?? status}</span>;
}
