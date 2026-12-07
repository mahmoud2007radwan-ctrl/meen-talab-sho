import { useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi, restaurantApi } from '../services/index.js';
import { useAsync } from '../hooks/useAsync.js';
import { fieldError } from '../services/api.js';
import { Loading, ErrorState, EmptyState } from '../components/States.jsx';
import { Field } from '../components/Field.jsx';

export default function AdminRestaurantsPage() {
  const restaurants = useAsync(() => restaurantApi.list(), []);
  const [form, setForm] = useState({ name: '', category: '', description: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleCreate(event) {
    event.preventDefault();
    setServerError(null);
    setNotice(null);
    setErrors({});
    setSubmitting(true);
    try {
      // المطعم يُنشأ مغلقًا دائمًا. يُفتح بعد إضافة منتج متاح.
      await adminApi.createRestaurant({ ...form, name: form.name.trim(), category: form.category.trim(), isOpen: false });
      setNotice('تمت إضافة المطعم مغلقًا. أضف منتجاته ثم افتحه.');
      setForm({ name: '', category: '', description: '' });
      restaurants.reload();
    } catch (err) {
      setErrors({ name: fieldError(err, 'name'), category: fieldError(err, 'category'), description: fieldError(err, 'description') });
      setServerError(err.code === 'RESTAURANT_EXISTS' ? 'يوجد مطعم بهذا الاسم.' : err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section>
      <h1>إدارة المطاعم</h1>
      <p className="muted">الأعضاء يختارون من هذه القائمة. المطعم سجل بيانات فقط ولا يملك حسابًا.</p>

      <form className="card form-grid" onSubmit={handleCreate} noValidate>
        <h2 className="full">إضافة مطعم</h2>
        <Field label="اسم المطعم" error={errors.name}>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label="التصنيف" error={errors.category}>
          <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
        </Field>
        <Field label="الوصف (اختياري)" error={errors.description}>
          <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
        {serverError && <div className="alert error full" role="alert">{serverError}</div>}
        {notice && <div className="alert success full" role="status">{notice}</div>}
        <div className="actions full">
          <button className="btn btn-primary" type="submit" disabled={submitting}>
            {submitting ? 'جارٍ الإضافة…' : 'إضافة مغلقًا'}
          </button>
        </div>
      </form>

      {restaurants.loading && !restaurants.data && <Loading />}
      {restaurants.error && <ErrorState error={restaurants.error} onRetry={restaurants.reload} />}
      {restaurants.data && restaurants.data.length === 0 && <EmptyState title="لا توجد مطاعم بعد." />}

      <div className="grid">
        {(restaurants.data ?? []).map((r) => (
          <Link key={r.id} to={`/admin/restaurants/${r.id}`} className="card restaurant-card">
            <div className="row-between">
              <h2>{r.name}</h2>
              <span className={`badge ${r.isOpen ? 'badge-open-state' : 'badge-closed-state'}`}>{r.isOpen ? 'مفتوح' : 'مغلق'}</span>
            </div>
            <p className="muted">{r.category}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}
