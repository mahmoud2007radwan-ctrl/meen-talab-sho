// شارة نوع الطلب. الطلبات القديمة بلا type تُعامل كطلب جماعي.
export function OrderTypeBadge({ type }) {
  const individual = type === 'individual';
  return <span className={`badge ${individual ? 'badge-individual' : 'badge-group'}`}>{individual ? 'فردي' : 'جماعي'}</span>;
}
