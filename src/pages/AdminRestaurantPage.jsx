import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { adminApi, restaurantApi } from '../services/index.js';
import { useAsync } from '../hooks/useAsync.js';
import { fieldError } from '../services/api.js';
import { formatFils, parseDinarToFils } from '../utils/format.js';
import { Loading, ErrorState, EmptyState } from '../components/States.jsx';
import { Field } from '../components/Field.jsx';

export default function AdminRestaurantPage() {
  const { id } = useParams();
  const page = useAsync(async () => {
    const [restaurant, menu] = await Promise.all([restaurantApi.get(id), restaurantApi.menu(id)]);
    return { restaurant, menu };
  }, [id]);
  const [notice, setNotice] = useState(null);
  const [error, setError] = useState(null);

  async function act(action, successText) {
    setNotice(null);
    setError(null);
    try {
      await action();
      setNotice(successText);
    } catch (err) {
      setError(err.message);
    } finally {
      page.reload();
    }
  }

  if (page.loading && !page.data) return <Loading />;
  if (page.error) return <ErrorState error={page.error} onRetry={page.reload} />;

  const { restaurant, menu } = page.data;

  return (
    <section>
      <Link to="/admin/restaurants" className="muted">← كل المطاعم</Link>
      <h1>{restaurant.name}</h1>

      {notice && <div className="alert success" role="status">{notice}</div>}
      {error && <div className="alert error" role="alert">{error}</div>}

      <RestaurantEditForm restaurant={restaurant} onSave={(body) => act(() => adminApi.updateRestaurant(id, body), 'تم حفظ بيانات المطعم.')} />

      <h2>المنتجات</h2>
      <AddMenuItemForm restaurantId={id} onError={setError} onAdded={() => act(() => Promise.resolve(), 'تمت إضافة المنتج.')} />

      {menu.length === 0 && <EmptyState title="لا توجد منتجات بعد." />}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>الاسم</th>
              <th>التصنيف</th>
              <th>السعر</th>
              <th>التوفر</th>
              <th>إجراء</th>
            </tr>
          </thead>
          <tbody>
            {menu.map((item) => (
              <MenuItemEditor
                key={item.id}
                restaurantId={id}
                item={item}
                onSaved={() => act(() => Promise.resolve(), 'تم حفظ المنتج.')}
                onError={setError}
              />
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function RestaurantEditForm({ restaurant, onSave }) {
  const [form, setForm] = useState({
    name: restaurant.name,
    category: restaurant.category,
    description: restaurant.description ?? '',
    isOpen: restaurant.isOpen,
  });
  const [errors, setErrors] = useState({});

  async function handleSubmit(event) {
    event.preventDefault();
    setErrors({});
    try {
      await onSave({ name: form.name.trim(), category: form.category.trim(), description: form.description.trim(), isOpen: form.isOpen });
    } catch (err) {
      setErrors({ name: fieldError(err, 'name'), category: fieldError(err, 'category') });
    }
  }

  return (
    <form className="card form-grid" onSubmit={handleSubmit} noValidate>
      <h2 className="full">بيانات المطعم</h2>
      <Field label="الاسم" error={errors.name}>
        <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      </Field>
      <Field label="التصنيف" error={errors.category}>
        <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
      </Field>
      <Field label="الوصف">
        <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      </Field>
      <label className="check">
        <input type="checkbox" checked={form.isOpen} onChange={(e) => setForm({ ...form, isOpen: e.target.checked })} />
        <span>المطعم مفتوح للطلبات</span>
      </label>
      <p className="muted small full">فتح المطعم يتطلب منتجًا متاحًا واحدًا على الأقل. الإغلاق يمنع الطلبات الجديدة دون حذف السجل.</p>
      <div className="actions full">
        <button className="btn btn-primary" type="submit">حفظ</button>
      </div>
    </form>
  );
}

function AddMenuItemForm({ restaurantId, onAdded, onError }) {
  const [form, setForm] = useState({ name: '', category: '', price: '', available: true });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const priceFils = parseDinarToFils(form.price);
    const localErrors = {};
    if (priceFils === null || priceFils < 1) localErrors.price = 'أدخل سعرًا صحيحًا بالدينار (مثال: 4.500).';
    if (form.name.trim().length < 2) localErrors.name = 'الاسم من 2 إلى 80 حرفًا.';
    if (form.category.trim().length < 2) localErrors.category = 'التصنيف من 2 إلى 40 حرفًا.';
    setErrors(localErrors);
    if (Object.keys(localErrors).length) return;

    setSubmitting(true);
    try {
      await adminApi.createMenuItem(restaurantId, {
        name: form.name.trim(), category: form.category.trim(), priceFils, available: form.available,
      });
      setForm({ name: '', category: '', price: '', available: true });
      onAdded();
    } catch (err) {
      setErrors({ price: fieldError(err, 'priceFils') ?? (err.code === 'INVALID_PRICE' ? err.message : undefined) });
      if (err.code !== 'INVALID_PRICE') onError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="card form-grid" onSubmit={handleSubmit} noValidate>
      <h3 className="full">إضافة منتج</h3>
      <Field label="الاسم" error={errors.name}>
        <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      </Field>
      <Field label="التصنيف" error={errors.category}>
        <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
      </Field>
      <Field label="السعر (دينار)" error={errors.price}>
        <input dir="ltr" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
      </Field>
      <label className="check">
        <input type="checkbox" checked={form.available} onChange={(e) => setForm({ ...form, available: e.target.checked })} />
        <span>متوفر</span>
      </label>
      <div className="actions full">
        <button className="btn btn-primary" type="submit" disabled={submitting}>إضافة المنتج</button>
      </div>
    </form>
  );
}

// صف منتج قابل للتعديل: الاسم والتصنيف والسعر والتوفر. التعطيل بدل الحذف.
function MenuItemEditor({ restaurantId, item, onSaved, onError }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: item.name, category: item.category, price: (item.priceFils / 1000).toString() });
  const [busy, setBusy] = useState(false);

  async function save(body) {
    setBusy(true);
    try {
      await adminApi.updateMenuItem(restaurantId, item.id, body);
      setEditing(false);
      onSaved();
    } catch (err) {
      onError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function handleSave() {
    const priceFils = parseDinarToFils(form.price);
    if (priceFils === null || priceFils < 1) return onError('السعر غير صحيح.');
    save({ name: form.name.trim(), category: form.category.trim(), priceFils });
  }

  if (editing) {
    return (
      <tr>
        <td><input aria-label="اسم المنتج" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></td>
        <td><input aria-label="تصنيف المنتج" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></td>
        <td><input aria-label="سعر المنتج" dir="ltr" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></td>
        <td>{item.available ? 'متوفر' : 'غير متوفر'}</td>
        <td className="actions">
          <button className="btn btn-primary" type="button" disabled={busy} onClick={handleSave}>حفظ</button>
          <button className="btn" type="button" onClick={() => setEditing(false)}>إلغاء</button>
        </td>
      </tr>
    );
  }

  return (
    <tr className={item.available ? '' : 'row-muted'}>
      <td>{item.name}</td>
      <td>{item.category}</td>
      <td>{formatFils(item.priceFils)}</td>
      <td>{item.available ? 'متوفر' : 'غير متوفر'}</td>
      <td className="actions">
        <button className="btn" type="button" onClick={() => setEditing(true)}>تعديل</button>
        <button className="btn" type="button" disabled={busy} onClick={() => save({ available: !item.available })}>
          {item.available ? 'تعطيل' : 'تفعيل'}
        </button>
      </td>
    </tr>
  );
}
