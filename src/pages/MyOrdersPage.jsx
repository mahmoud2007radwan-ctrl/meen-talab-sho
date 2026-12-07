import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { orderApi } from '../services/index.js';
import { useAsync } from '../hooks/useAsync.js';
import { formatDateTime, STATUS_LABELS } from '../utils/format.js';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { OrderTypeBadge } from '../components/OrderTypeBadge.jsx';
import { Loading, EmptyState, ErrorState } from '../components/States.jsx';

export default function MyOrdersPage() {
  const navigate = useNavigate();
  const [role, setRole] = useState('all');
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState(null);
  const [joining, setJoining] = useState(false);

  // الفلاتر تُرسل للخادم، فيُعاد الجلب تلقائيًا عند تغيير أي منها.
  const orders = useAsync(
    () => orderApi.list({ role, ...(status ? { status } : {}), ...(type ? { type } : {}) }),
    [role, status, type]
  );

  async function handleJoin(event) {
    event.preventDefault();
    const code = joinCode.trim().toUpperCase();
    if (!code) return setJoinError('أدخل رمز الانضمام.');
    setJoining(true);
    setJoinError(null);
    try {
      const order = await orderApi.join(code);
      navigate(`/orders/${order.id}`);
    } catch (err) {
      setJoinError(err.code === 'INVALID_JOIN_CODE' ? 'رمز الانضمام غير صحيح.' : err.message);
    } finally {
      setJoining(false);
    }
  }

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>طلباتي</h1>
          <p className="muted">الطلبات التي أنشأتها أو شاركت فيها.</p>
        </div>
        <Link className="btn btn-primary" to="/orders/new">طلب جديد</Link>
      </div>

      <form className="card join-box" onSubmit={handleJoin}>
        <label className="field">
          <span>الانضمام لطلب برمز</span>
          <div className="inline">
            <input dir="ltr" placeholder="TEAM01" value={joinCode} onChange={(e) => setJoinCode(e.target.value)} />
            <button className="btn" type="submit" disabled={joining}>انضمام</button>
          </div>
        </label>
        {joinError && <div className="alert error" role="alert">{joinError}</div>}
      </form>

      <div className="toolbar">
        <select aria-label="نوع المشاركة" value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="all">كل طلباتي</option>
          <option value="organizer">طلبات أنشأتها</option>
          <option value="member">طلبات شاركت فيها</option>
        </select>
        <select aria-label="الحالة" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">كل الحالات</option>
          {Object.entries(STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <select aria-label="نوع الطلب" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">كل الأنواع</option>
          <option value="group">جماعي</option>
          <option value="individual">فردي</option>
        </select>
        <button className="btn" type="button" onClick={orders.reload}>تحديث</button>
      </div>

      {orders.loading && !orders.data && <Loading />}
      {orders.error && <ErrorState error={orders.error} onRetry={orders.reload} />}
      {orders.data && orders.data.length === 0 && (
        <EmptyState title="لا توجد طلبات مطابقة">أنشئ طلبًا جديدًا أو انضم برمز من زميل.</EmptyState>
      )}

      <div className="grid">
        {(orders.data ?? []).map((order) => (
          <Link key={order.id} to={`/orders/${order.id}`} className="card order-card">
            <div className="row-between">
              <h2>{order.title}</h2>
              <span className="actions">
                <OrderTypeBadge type={order.type} />
                <StatusBadge status={order.status} />
              </span>
            </div>
            <p className="muted">{order.restaurantName}</p>
            <p>
              إغلاق: {formatDateTime(order.closesAt)}
            </p>
            <p className="muted small">
              {order.type === 'individual' ? (
                'طلبك الشخصي'
              ) : (
                <>{order.isOrganizer ? 'أنت المنظّم' : 'مشارك'} · {order.memberCount} أعضاء · رمز: <bdi dir="ltr">{order.joinCode}</bdi></>
              )}
            </p>
          </Link>
        ))}
      </div>
    </section>
  );
}
