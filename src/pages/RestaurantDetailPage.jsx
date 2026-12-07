import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { restaurantApi } from '../services/index.js';
import { useAsync } from '../hooks/useAsync.js';
import { formatFils } from '../utils/format.js';
import { Loading, EmptyState, ErrorState } from '../components/States.jsx';

export default function RestaurantDetailPage() {
  const { id } = useParams();
  const [category, setCategory] = useState('all');

  // المطعم والقائمة يجلبان معا ليش عشان  الصفحة لا تعمل بدونهما.
  const page = useAsync(async () => {
    const [restaurant, menu] = await Promise.all([restaurantApi.get(id), restaurantApi.menu(id)]);
    return { restaurant, menu };
  }, [id]);

  const categories = useMemo(
    () => [...new Set((page.data?.menu ?? []).map((item) => item.category))],
    [page.data]
  );
  const items = (page.data?.menu ?? []).filter((item) => category === 'all' || item.category === category);

  if (page.loading && !page.data) return <Loading />;
  if (page.error) return <ErrorState error={page.error} onRetry={page.reload} />;

  const { restaurant } = page.data;

  return (
    <section>
      <Link to="/" className="muted">← العودة للمطاعم</Link>
      <div className="page-head">
        <div>
          <h1>{restaurant.name}</h1>
          <p className="muted">{restaurant.category} · {restaurant.description}</p>
        </div>
        <div className="actions">
          {restaurant.isOpen ? (
            <>
              <Link className="btn btn-primary" to={`/orders/new?restaurantId=${restaurant.id}`}>
                إنشاء طلب جماعي من هنا
              </Link>
              <Link className="btn" to={`/orders/new?restaurantId=${restaurant.id}&type=individual`}>
                طلب فردي
              </Link>
            </>
          ) : (
            <span className="badge badge-closed-state">المطعم مغلق حاليًا، ولا يمكن إنشاء طلب منه</span>
          )}
        </div>
      </div>

      <div className="toolbar">
        <select aria-label="فلترة حسب التصنيف" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="all">كل التصنيفات</option>
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      {page.data.menu.length === 0 && <EmptyState title="لا توجد منتجات في هذا المطعم بعد." />}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>المنتج</th>
              <th>التصنيف</th>
              <th>السعر</th>
              <th>الحالة</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className={item.available ? '' : 'row-muted'}>
                <td>{item.name}</td>
                <td>{item.category}</td>
                <td>{formatFils(item.priceFils)}</td>
                <td>{item.available ? 'متوفر' : 'غير متوفر'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
