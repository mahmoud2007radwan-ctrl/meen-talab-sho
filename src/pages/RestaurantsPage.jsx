import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { restaurantApi } from '../services/index.js';
import { useAsync } from '../hooks/useAsync.js';
import { Loading, EmptyState, ErrorState } from '../components/States.jsx';

export default function RestaurantsPage() {
  const restaurants = useAsync(() => restaurantApi.list(), []);
  const [search, setSearch] = useState('');

  // البحث محلي على الاسم والتصنيف. لا نطلب الخادم عند كل حرف.
  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (restaurants.data ?? []).filter(
      (r) => !query || r.name.toLowerCase().includes(query) || r.category.toLowerCase().includes(query)
    );
  }, [restaurants.data, search]);

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>المطاعم</h1>
          <p className="muted">اختر مطعمًا لتشوف قائمته، أو أنشئ طلبًا جماعيًا منه.</p>
        </div>
        <button className="btn" type="button" onClick={restaurants.reload}>تحديث</button>
      </div>

      <input
        className="search"
        type="search"
        placeholder="ابحث بالاسم أو التصنيف…"
        aria-label="البحث في المطاعم"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      {restaurants.loading && !restaurants.data && <Loading />}
      {restaurants.error && <ErrorState error={restaurants.error} onRetry={restaurants.reload} />}

      {restaurants.data && visible.length === 0 && (
        <EmptyState title="لا توجد مطاعم مطابقة">جرّب كلمة بحث أخرى.</EmptyState>
      )}

      <div className="grid">
        {visible.map((restaurant) => (
          <Link key={restaurant.id} to={`/restaurants/${restaurant.id}`} className="card restaurant-card">
            <div className="row-between">
              <h2>{restaurant.name}</h2>
              <span className={`badge ${restaurant.isOpen ? 'badge-open-state' : 'badge-closed-state'}`}>
                {restaurant.isOpen ? 'مفتوح' : 'مغلق'}
              </span>
            </div>
            <p className="muted">{restaurant.category}</p>
            <p>{restaurant.description}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}
