import { useCallback, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';
import { orderApi, restaurantApi } from '../services/index.js';
import { useAsync } from '../hooks/useAsync.js';
import { fetchCart, selectCartErrorForOrder, selectCartForOrder } from '../store/cartSlice.js';
import { Loading, ErrorState } from '../components/States.jsx';
import {
  OrderHeader, MenuPanel, CartPanel, BillPanel, MembersPanel, OrganizerPanel,
} from '../components/order/OrderSections.jsx';

// نجلب كل ما تحتاجه الصفحة في دفعة واحدة. الحساب يختلف: المنظّم يرى الملخص، والمشارك يرى حسابه.
async function fetchOrderBundle(id) {
  const order = await orderApi.get(id);
  const [members, restaurant, menu, finance] = await Promise.all([
    orderApi.members(id),
    restaurantApi.get(order.restaurantId),
    restaurantApi.menu(order.restaurantId),
    (order.isOrganizer ? orderApi.summary(id) : orderApi.bill(id))
      .then((value) => ({ value }))
      .catch((error) => ({ error })),
  ]);
  return { order, members, restaurant, menu, finance };
}

export default function OrderDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const cart = useSelector(selectCartForOrder(id));
  const cartError = useSelector(selectCartErrorForOrder(id));

  const page = useAsync(() => fetchOrderBundle(id), [id]);
  const [notice, setNotice] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    await page.reload();
    dispatch(fetchCart(id));
  }, [page.reload, dispatch, id]);

  useEffect(() => {
    dispatch(fetchCart(id));
  }, [id, dispatch]);

  // موعد الإغلاق: نعيد الجلب عند الوصول إليه. الخادم يغلق الطلب تلقائيًا عند أول استدعاء بعده.
  const order = page.data?.order;
  useEffect(() => {
    if (!order || order.status !== 'Open') return undefined;
    const msLeft = new Date(order.closesAt).getTime() - Date.now();
    if (msLeft <= 0) return undefined;
    const timer = setTimeout(refresh, msLeft + 300);
    return () => clearTimeout(timer);
  }, [order?.status, order?.closesAt, refresh]);

  // كل فعل يمر من هنا: يعرض رسالة نجاح أو خطأ، ثم يحدث البيانات من الخادم.
  // يرجع true عند النجاح، ليقرر المستدعي مثلًا إغلاق نموذجه أو إبقاءه.
  async function run(action, successText) {
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      await action();
      setNotice(successText);
      return true;
    } catch (err) {
      setActionError(err.message);
      return false;
    } finally {
      setBusy(false);
      await refresh();
    }
  }

  // أي تغيير في السلة يحدّث الطلب كله:] المشاركون وحالة hasItems والحساب.
  function onCartChanged(text) {
    setActionError(null);
    setNotice(text);
    refresh();
  }

  if (page.loading && !page.data) return <Loading />;
  if (page.error) return <ErrorState error={page.error} onRetry={refresh} />;

  const { members, restaurant, menu, finance } = page.data;
  const isOpen = order.status === 'Open';
  const canEditCart = isOpen && restaurant.isOpen;
  const closedReason = !isOpen
    ? 'الطلب لم يعد مفتوحًا، لذلك لا يمكن تعديل السلال.'
    : 'المطعم مغلق حاليًا، لذلك لا يمكن تعديل السلال.';

  return (
    <section>
      <OrderHeader order={order} />

      {notice && <div className="alert success" role="status">{notice}</div>}
      {actionError && <div className="alert error" role="alert">{actionError}</div>}

      <div className="detail-grid">
        <MenuPanel
          orderId={id}
          menu={menu}
          canEdit={canEditCart}
          closedReason={closedReason}
          onChanged={onCartChanged}
        />
        <CartPanel
          orderId={id}
          cart={cart}
          error={cartError}
          onRetry={() => dispatch(fetchCart(id))}
          canEdit={canEditCart}
          onChanged={onCartChanged}
        />
        {!order.isOrganizer && finance.value && <BillPanel bill={finance.value} status={order.status} />}
        {!order.isOrganizer && finance.error && (
          <div className="alert warn">تعذر عرض الحساب: {finance.error.message}</div>
        )}
        {order.type !== 'individual' && <MembersPanel
          orderId={id}
          members={members}
          canLeave={!order.isOrganizer && isOpen}
          onLeft={() => navigate('/orders', { replace: true })}
        />}
        {order.isOrganizer && (
          <OrganizerPanel
            order={order}
            summary={finance.value}
            busy={busy}
            run={run}
          />
        )}
      </div>
    </section>
  );
}
