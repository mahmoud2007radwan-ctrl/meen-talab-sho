import { useEffect, useState } from 'react';
import { orderApi } from '../../services/index.js';
import { formatDateTime, formatFils, fromLocalInputValue, parseDinarToFils, toLocalInputValue } from '../../utils/format.js';
import { StatusBadge } from '../StatusBadge.jsx';
import { OrderTypeBadge } from '../OrderTypeBadge.jsx';
import { EmptyState, ErrorState } from '../States.jsx';
import { Field } from '../Field.jsx';

// كل الأقسام تستقبل البيانات كـ props، وتنفّذ الأفعال وتستدعي onChanged بعد النجاح.

export function OrderHeader({ order }) {
  const individual = order.type === 'individual';
  return (
    <div className="card order-header">
      <div className="row-between">
        <div>
          <h1>{order.title}</h1>
          <p className="muted">{order.restaurantName} · {individual ? 'طلبك الشخصي' : order.isOrganizer ? 'أنت المنظّم' : 'مشارك'}</p>
        </div>
        <div className="actions">
          <OrderTypeBadge type={order.type} />
          <StatusBadge status={order.status} />
        </div>
      </div>
      <dl className="facts">
        <div><dt>{individual ? 'آخر موعد للتأكيد' : 'الإغلاق'}</dt><dd>{formatDateTime(order.closesAt)}</dd></div>
        <div><dt>الاستلام المتوقع</dt><dd>{formatDateTime(order.expectedAt)}</dd></div>
        <div><dt>مكان الاستلام</dt><dd>{order.pickupLocation}</dd></div>
        <div><dt>رسوم التوصيل</dt><dd>{formatFils(order.deliveryFeeFils)}</dd></div>
        {/* الطلب الفردي لا يقبل الانضمام، فلا نعرض الرمز ولا عدد الأعضاء. */}
        {!individual && <div><dt>رمز الانضمام</dt><dd><code dir="ltr">{order.joinCode}</code></dd></div>}
        {!individual && <div><dt>الأعضاء</dt><dd>{order.memberCount}</dd></div>}
      </dl>
      {order.note && <p className="muted">ملاحظة: {order.note}</p>}
    </div>
  );
}

// قائمة المطعم مع إضافة منتج للسلة. الإضافة تُعطّل إذا كان الطلب أو المطعم غير مفتوح.
export function MenuPanel({ orderId, menu, canEdit, closedReason, onChanged }) {
  const available = menu.filter((item) => item.available);

  return (
    <div className="card">
      <h2>أضف إلى سلتي</h2>
      {!canEdit && <p className="alert warn">{closedReason}</p>}
      {menu.length === 0 && <EmptyState title="لا توجد منتجات في قائمة هذا المطعم." />}
      <ul className="menu-list">
        {available.map((item) => (
          <MenuItemRow key={item.id} item={item} disabled={!canEdit} orderId={orderId} onChanged={onChanged} />
        ))}
      </ul>
      {menu.some((item) => !item.available) && (
        <p className="muted small">المنتجات غير المتوفرة لا تظهر هنا ولا يمكن إضافتها.</p>
      )}
    </div>
  );
}

function MenuItemRow({ item, disabled, orderId, onChanged }) {
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function handleAdd() {
    if (quantity < 1 || quantity > 10) return setError('الكمية من 1 إلى 10.');
    setBusy(true);
    setError(null);
    try {
      await orderApi.addItem(orderId, { productId: item.id, quantity, note: note.trim() });
      setNote('');
      setQuantity(1);
      onChanged('تمت الإضافة إلى سلتك.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="menu-row">
      <div>
        <strong>{item.name}</strong>
        <div className="muted small">{item.category} · {formatFils(item.priceFils)}</div>
      </div>
      <div className="menu-controls">
        <input
          type="number" min="1" max="10" dir="ltr" aria-label={`كمية ${item.name}`}
          value={quantity} disabled={disabled}
          onChange={(e) => setQuantity(Number(e.target.value))}
        />
        <input
          placeholder="ملاحظة" aria-label={`ملاحظة ${item.name}`} value={note} disabled={disabled}
          onChange={(e) => setNote(e.target.value)}
        />
        <button className="btn" type="button" disabled={disabled || busy} onClick={handleAdd}>إضافة</button>
      </div>
      {error && <small className="field-error">{error}</small>}
    </li>
  );
}

// سلة المستخدم وحده في هذا الطلب. كل سطر يمكن تعديل كميته وملاحظته أو حذفه.
export function CartPanel({ orderId, cart, error, onRetry, canEdit, onChanged }) {
  // إذا فشل الجلب نعرض الخطأ مع إعادة المحاولة، بدل البقاء على "جارٍ التحميل".
  if (error && !cart) {
    return <div className="card"><h2>سلتي</h2><ErrorState error={{ message: error }} onRetry={onRetry} /></div>;
  }
  if (!cart) return <div className="card"><h2>سلتي</h2><p className="muted">جارٍ تحميل السلة…</p></div>;

  return (
    <div className="card">
      <div className="row-between">
        <h2>سلتي</h2>
        <span className="muted">{cart.quantity} عنصر · {formatFils(cart.foodTotalFils)}</span>
      </div>
      {cart.items.length === 0 && <EmptyState title="سلتك فارغة في هذا الطلب." />}
      <ul className="menu-list">
        {cart.items.map((item) => (
          <CartItemRow key={item.id} orderId={orderId} item={item} canEdit={canEdit} onChanged={onChanged} />
        ))}
      </ul>
    </div>
  );
}

function CartItemRow({ orderId, item, canEdit, onChanged }) {
  const [quantity, setQuantity] = useState(item.quantity);
  const [note, setNote] = useState(item.note ?? '');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  // إذا تغيّرت السلة من تحديث آخر، نعرض القيم الجديدة.
  useEffect(() => {
    setQuantity(item.quantity);
    setNote(item.note ?? '');
  }, [item.quantity, item.note]);

  async function handleSave() {
    if (quantity < 1 || quantity > 10) return setError('الكمية من 1 إلى 10.');
    setBusy(true);
    setError(null);
    try {
      await orderApi.updateItem(orderId, item.id, { quantity, note: note.trim() });
      onChanged('تم حفظ التعديل.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove() {
    setBusy(true);
    setError(null);
    try {
      await orderApi.removeItem(orderId, item.id);
      onChanged('تم حذف المنتج من سلتك.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="menu-row">
      <div>
        <strong>{item.name}</strong>
        <div className="muted small">{formatFils(item.unitPriceFils)} للقطعة · المجموع {formatFils(item.lineTotalFils)}</div>
      </div>
      <div className="menu-controls">
        <input
          type="number" min="1" max="10" dir="ltr" aria-label={`كمية ${item.name}`}
          value={quantity} disabled={!canEdit || busy}
          onChange={(e) => setQuantity(Number(e.target.value))}
        />
        <input
          placeholder="ملاحظة" aria-label={`ملاحظة ${item.name}`} value={note} disabled={!canEdit || busy}
          onChange={(e) => setNote(e.target.value)}
        />
        <button className="btn" type="button" disabled={!canEdit || busy} onClick={handleSave}>حفظ</button>
        <button className="btn btn-danger" type="button" disabled={!canEdit || busy} onClick={handleRemove}>حذف</button>
      </div>
      {error && <small className="field-error">{error}</small>}
    </li>
  );
}

// حساب المشارك الشخصي. الأرقام تقديرية حتى يؤكّد المنظّم الطلب.
export function BillPanel({ bill, status }) {
  if (!bill) return null;
  const estimated = status === 'Open' || status === 'Locked';

  return (
    <div className="card">
      <h2>حسابي</h2>
      {estimated && <p className="muted small">هذه أرقام تقديرية حتى يتم تأكيد الطلب.</p>}
      {bill.items.length === 0 ? (
        <p className="muted">لم تضف شيئًا بعد، لذلك لا تدفع توصيلًا.</p>
      ) : (
        <ul className="plain-list">
          {bill.items.map((item) => (
            <li key={item.id} className="row-between">
              <span>{item.name} × {item.quantity}</span>
              <span>{formatFils(item.lineTotalFils)}</span>
            </li>
          ))}
        </ul>
      )}
      <dl className="facts">
        <div><dt>الطعام</dt><dd>{formatFils(bill.foodTotalFils)}</dd></div>
        <div><dt>حصتي من التوصيل</dt><dd>{formatFils(bill.deliveryShareFils)}</dd></div>
        <div><dt>الإجمالي</dt><dd><strong>{formatFils(bill.totalFils)}</strong></dd></div>
        <div><dt>حالة الدفع</dt><dd>{bill.paid ? 'مدفوع' : 'غير مدفوع'}</dd></div>
      </dl>
    </div>
  );
}

export function MembersPanel({ orderId, members, canLeave, onLeft }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function handleLeave() {
    if (!window.confirm('هل تريد مغادرة هذا الطلب؟ ستُحذف سلتك فيه.')) return;
    setBusy(true);
    setError(null);
    try {
      await orderApi.leave(orderId);
      onLeft();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="card">
      <div className="row-between">
        <h2>المشاركون</h2>
        {canLeave && (
          <button className="btn btn-danger" type="button" disabled={busy} onClick={handleLeave}>مغادرة الطلب</button>
        )}
      </div>
      {error && <div className="alert error" role="alert">{error}</div>}
      <ul className="plain-list">
        {members.map((m) => (
          <li key={m.userId} className="row-between">
            <span>
              {m.name}
              {m.isOrganizer && <span className="badge badge-open">المنظّم</span>}
            </span>
            <span className="muted small">{m.hasItems ? 'أضاف طلبًا' : 'لم يضف بعد'}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// لوحة المنظّم: إجراءات حسب الحالة، وتعديل البيانات، وتسجيل الدفع.
export function OrganizerPanel({ order, summary, busy, run }) {
  const { id, status } = order;
  const individual = order.type === 'individual';
  const [reopenForm, setReopenForm] = useState({ closesAt: '', expectedAt: '' });
  const [showReopen, setShowReopen] = useState(false);

  function cancelOrder() {
    if (window.confirm('هل تريد إلغاء الطلب؟ لا يمكن إعادة فتحه بعد الإلغاء.')) {
      run(() => orderApi.setStatus(id, 'Cancelled'), 'تم إلغاء الطلب.');
    }
  }

  function confirmOrder() {
    if (window.confirm('تأكيد الطلب سيثبّت الأسعار والحصص. متابعة؟')) {
      run(() => orderApi.confirm(id), 'تم تأكيد الطلب.');
    }
  }

  return (
    <div className="card organizer-panel">
      <h2>{individual ? 'إدارة طلبي' : 'لوحة المنظّم'}</h2>

      <div className="actions">
        {status === 'Open' && individual && (
          <>
            {/* الطلب الفردي يُؤكَّد مباشرة؛ الخادم يسمح بذلك للنوع individual فقط. */}
            <button className="btn btn-primary" type="button" disabled={busy} onClick={confirmOrder}>تأكيد الطلب</button>
            <button className="btn btn-danger" type="button" disabled={busy} onClick={cancelOrder}>إلغاء الطلب</button>
          </>
        )}
        {status === 'Open' && !individual && (
          <>
            <button className="btn btn-primary" type="button" disabled={busy} onClick={() => run(() => orderApi.lock(id), 'تم إغلاق الطلب.')}>
              إغلاق الطلب الآن
            </button>
            <button className="btn btn-danger" type="button" disabled={busy} onClick={cancelOrder}>إلغاء الطلب</button>
          </>
        )}
        {status === 'Locked' && (
          <>
            <button className="btn btn-primary" type="button" disabled={busy} onClick={confirmOrder}>تأكيد الطلب</button>
            <button className="btn" type="button" disabled={busy} onClick={() => setShowReopen(!showReopen)}>إعادة فتح</button>
            <button className="btn btn-danger" type="button" disabled={busy} onClick={cancelOrder}>إلغاء الطلب</button>
          </>
        )}
        {status === 'Confirmed' && (
          <button className="btn btn-primary" type="button" disabled={busy} onClick={() => run(() => orderApi.setStatus(id, 'Out for Delivery'), 'الطلب في الطريق.')}>
            تحديث: الطلب في الطريق
          </button>
        )}
        {status === 'Out for Delivery' && (
          <button className="btn btn-primary" type="button" disabled={busy} onClick={() => run(() => orderApi.setStatus(id, 'Delivered'), 'تم تسجيل التوصيل.')}>
            تم التوصيل
          </button>
        )}
      </div>

      {showReopen && status === 'Locked' && (
        <form
          className="form-grid inline-form"
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await run(
              () => orderApi.reopen(id, {
                closesAt: fromLocalInputValue(reopenForm.closesAt),
                ...(reopenForm.expectedAt ? { expectedAt: fromLocalInputValue(reopenForm.expectedAt) } : {}),
              }),
              'تمت إعادة فتح الطلب.'
            );
            // عند الفشل يبقى النموذج مفتوحًا بالقيم المدخلة ليصححها المستخدم.
            if (ok) {
              setShowReopen(false);
              setReopenForm({ closesAt: '', expectedAt: '' });
            }
          }}
        >
          <Field label="وقت إغلاق جديد">
            <input type="datetime-local" required value={reopenForm.closesAt} onChange={(e) => setReopenForm({ ...reopenForm, closesAt: e.target.value })} />
          </Field>
          <Field label="وقت استلام جديد (اختياري)">
            <input type="datetime-local" value={reopenForm.expectedAt} onChange={(e) => setReopenForm({ ...reopenForm, expectedAt: e.target.value })} />
          </Field>
          <button className="btn btn-primary" type="submit" disabled={busy}>حفظ وإعادة الفتح</button>
        </form>
      )}

      {status === 'Open' && (
        <EditOrderForm order={order} busy={busy} run={run} />
      )}

      <h3>{individual ? 'الحساب' : 'الحسابات'}</h3>
      {!summary && <p className="muted">لا توجد حسابات بعد.</p>}
      {/* جدول الدفع لكل مشارك يخص الطلب الجماعي؛ في الفردي يكفي الإجمالي. */}
      {summary && !individual && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>المشارك</th>
                <th>الطعام</th>
                <th>التوصيل</th>
                <th>الإجمالي</th>
                <th>الدفع</th>
              </tr>
            </thead>
            <tbody>
              {summary.bills.map((bill) => {
                const canMarkPayment = bill.totalFils > 0 && ['Confirmed', 'Out for Delivery', 'Delivered'].includes(status);
                return (
                  <tr key={bill.userId}>
                    <td>{bill.name}</td>
                    <td>{formatFils(bill.foodTotalFils)}</td>
                    <td>{formatFils(bill.deliveryShareFils)}</td>
                    <td>{formatFils(bill.totalFils)}</td>
                    <td>
                      {canMarkPayment ? (
                        <button
                          className={`btn ${bill.paid ? '' : 'btn-primary'}`}
                          type="button"
                          disabled={busy}
                          onClick={() => run(() => orderApi.setPayment(id, bill.userId, !bill.paid), 'تم تحديث حالة الدفع.')}
                        >
                          {bill.paid ? 'مدفوع (إلغاء)' : 'تسجيل الدفع'}
                        </button>
                      ) : (
                        <span className="muted small">{bill.totalFils > 0 ? 'بعد التأكيد' : '—'}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {summary && (
        <dl className="facts">
          <div><dt>الطعام</dt><dd>{formatFils(summary.foodTotalFils)}</dd></div>
          <div><dt>التوصيل</dt><dd>{formatFils(summary.deliveryFeeFils)}</dd></div>
          <div><dt>الإجمالي الكلي</dt><dd><strong>{formatFils(summary.totalFils)}</strong></dd></div>
          {summary.isFinal && !individual && (
            <>
              <div><dt>المدفوع</dt><dd>{formatFils(summary.paidTotalFils)}</dd></div>
              <div><dt>المتبقي</dt><dd>{formatFils(summary.unpaidTotalFils)}</dd></div>
            </>
          )}
        </dl>
      )}
      {summary && !summary.isFinal && <p className="muted small">الأرقام تقديرية حتى تأكيد الطلب.</p>}
    </div>
  );
}

// تعديل بيانات الطلب، ومسموح فقط والطلب Open.
function EditOrderForm({ order, busy, run }) {
  const [form, setForm] = useState({
    title: order.title,
    pickupLocation: order.pickupLocation,
    note: order.note ?? '',
    closesAt: toLocalInputValue(order.closesAt),
    expectedAt: toLocalInputValue(order.expectedAt),
    deliveryFee: (order.deliveryFeeFils / 1000).toString(),
  });
  const [error, setError] = useState(null);

  function handleSubmit(event) {
    event.preventDefault();
    const fee = parseDinarToFils(form.deliveryFee);
    if (fee === null) return setError('رسوم التوصيل غير صحيحة.');
    setError(null);
    run(
      () => orderApi.update(order.id, {
        title: form.title.trim(),
        pickupLocation: form.pickupLocation.trim(),
        note: form.note.trim(),
        closesAt: fromLocalInputValue(form.closesAt),
        expectedAt: fromLocalInputValue(form.expectedAt),
        deliveryFeeFils: fee,
      }),
      'تم حفظ بيانات الطلب.'
    );
  }

  return (
    <details className="edit-box">
      <summary>تعديل بيانات الطلب</summary>
      <form className="form-grid" onSubmit={handleSubmit} noValidate>
        <Field label="العنوان"><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
        <Field label="مكان الاستلام"><input value={form.pickupLocation} onChange={(e) => setForm({ ...form, pickupLocation: e.target.value })} /></Field>
        <Field label="وقت الإغلاق"><input type="datetime-local" value={form.closesAt} onChange={(e) => setForm({ ...form, closesAt: e.target.value })} /></Field>
        <Field label="وقت الاستلام"><input type="datetime-local" value={form.expectedAt} onChange={(e) => setForm({ ...form, expectedAt: e.target.value })} /></Field>
        <Field label="رسوم التوصيل (دينار)" error={error}><input dir="ltr" value={form.deliveryFee} onChange={(e) => setForm({ ...form, deliveryFee: e.target.value })} /></Field>
        <Field label="ملاحظة"><textarea rows={2} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field>
        <div className="actions full">
          <button className="btn btn-primary" type="submit" disabled={busy}>حفظ التعديلات</button>
        </div>
      </form>
    </details>
  );
}
