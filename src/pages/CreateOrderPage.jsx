import { useEffect, useReducer } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { orderApi, restaurantApi } from '../services/index.js';
import { useAsync } from '../hooks/useAsync.js';
import { ApiError } from '../services/api.js';
import { fromLocalInputValue, parseDinarToFils, toLocalInputValue } from '../utils/format.js';
import { Loading, ErrorState } from '../components/States.jsx';
import { Field } from '../components/Field.jsx';

// حالة النموذج كلها في reducer واحد، ولا نسخ من المستخدم أو السلة هنا.
const initialForm = {
  orderType: 'group',
  restaurantId: '',
  title: '',
  closesAt: '',
  expectedAt: '',
  pickupLocation: '',
  deliveryFee: '',
  note: '',
};

// الطلب الفردي لا ينتظر أحدًا: نملأ له مواعيد قريبة وعنوانًا افتراضيًا، ويبقى تعديلها ممكنًا.
function individualDefaults(values) {
  const inMinutes = (m) => toLocalInputValue(new Date(Date.now() + m * 60000).toISOString());
  return {
    title: values.title || 'طلب فردي',
    closesAt: values.closesAt || inMinutes(30),
    expectedAt: values.expectedAt || inMinutes(60),
  };
}

function initState(searchParams) {
  const orderType = searchParams.get('type') === 'individual' ? 'individual' : 'group';
  let values = { ...initialForm, orderType, restaurantId: searchParams.get('restaurantId') ?? '' };
  if (orderType === 'individual') values = { ...values, ...individualDefaults(values) };
  return { values, errors: {}, submitting: false, submitError: null };
}

function formReducer(state, action) {
  switch (action.type) {
    case 'setOrderType': {
      let values = { ...state.values, orderType: action.value };
      if (action.value === 'individual') values = { ...values, ...individualDefaults(values) };
      return { ...state, values, errors: {} };
    }
    case 'change':
      return { ...state, values: { ...state.values, [action.field]: action.value }, errors: { ...state.errors, [action.field]: undefined } };
    case 'setErrors':
      return { ...state, errors: action.errors };
    case 'submitStart':
      return { ...state, submitting: true, submitError: null };
    case 'submitError':
      return { ...state, submitting: false, submitError: action.message, errors: { ...state.errors, ...action.fields } };
    case 'submitDone':
      return { ...state, submitting: false };
    default:
      return state;
  }
}

// التحقق المحلي قبل الإرسال، بنفس حدود الخادم. الخادم يبقى المرجع النهائي.
function validate(values) {
  const errors = {};
  const title = values.title.trim();
  const pickupLocation = values.pickupLocation.trim();
  const fee = parseDinarToFils(values.deliveryFee);
  if (!values.restaurantId) errors.restaurantId = 'اختر مطعمًا.';
  if (title.length < 3 || title.length > 80) errors.title = 'عنوان الطلب من 3 إلى 80 حرفًا.';
  if (!values.closesAt) errors.closesAt = 'حدد وقت إغلاق الطلب.';
  else if (new Date(values.closesAt) <= new Date()) errors.closesAt = 'وقت الإغلاق يجب أن يكون في المستقبل.';
  if (!values.expectedAt) errors.expectedAt = 'حدد وقت الاستلام المتوقع.';
  else if (values.closesAt && new Date(values.expectedAt) <= new Date(values.closesAt)) errors.expectedAt = 'وقت الاستلام يجب أن يكون بعد وقت الإغلاق.';
  if (pickupLocation.length < 3 || pickupLocation.length > 160) errors.pickupLocation = 'مكان الاستلام من 3 إلى 160 حرفًا.';
  if (fee === null) errors.deliveryFee = 'أدخل رسوم توصيل صحيحة (حتى 3 منازل).';
  else if (fee > 100000) errors.deliveryFee = 'رسوم التوصيل لا تتجاوز 100 دينار.';
  if (values.note.trim().length > 300) errors.note = 'الملاحظة حتى 300 حرف.';
  return errors;
}

export default function CreateOrderPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const restaurants = useAsync(() => restaurantApi.list(), []);

  const [state, dispatch] = useReducer(formReducer, searchParams, initState);
  const { values, errors, submitting, submitError } = state;
  const isIndividual = values.orderType === 'individual';

  // نفضّل المطعم المفتوح عند عدم اختيار أي مطعم.
  useEffect(() => {
    if (!values.restaurantId && restaurants.data?.length) {
      const firstOpen = restaurants.data.find((r) => r.isOpen);
      if (firstOpen) dispatch({ type: 'change', field: 'restaurantId', value: firstOpen.id });
    }
  }, [restaurants.data, values.restaurantId]);

  function update(field) {
    return (event) => dispatch({ type: 'change', field, value: event.target.value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const localErrors = validate(values);
    if (Object.keys(localErrors).length > 0) {
      dispatch({ type: 'setErrors', errors: localErrors });
      return;
    }

    dispatch({ type: 'submitStart' });
    try {
      const order = await orderApi.create({
        type: values.orderType,
        restaurantId: values.restaurantId,
        title: values.title.trim(),
        closesAt: fromLocalInputValue(values.closesAt),
        expectedAt: fromLocalInputValue(values.expectedAt),
        pickupLocation: values.pickupLocation.trim(),
        deliveryFeeFils: parseDinarToFils(values.deliveryFee),
        note: values.note.trim(),
      });
      dispatch({ type: 'submitDone' });
      navigate(`/orders/${order.id}`);
    } catch (err) {
      const fields = err instanceof ApiError ? { ...err.fields } : {};
      // أخطاء الخادم تخص حقولًا بأسماء الـ API؛ نربطها بحقول النموذج.
      if (err.code === 'INVALID_FEE') fields.deliveryFee = err.message;
      if (err.code === 'INVALID_DEADLINE') fields.closesAt = err.message;
      if (err.code === 'INVALID_DELIVERY_TIME') fields.expectedAt = err.message;
      dispatch({ type: 'submitError', message: err.message, fields });
    }
  }

  if (restaurants.loading && !restaurants.data) return <Loading />;
  if (restaurants.error) return <ErrorState error={restaurants.error} onRetry={restaurants.reload} />;

  const minLocal = toLocalInputValue(new Date().toISOString());

  return (
    <section className="narrow">
      <h1>{isIndividual ? 'طلب فردي جديد' : 'طلب جماعي جديد'}</h1>
      <p className="muted">
        {isIndividual
          ? 'طلب لك وحدك: تختار منتجاتك ثم تؤكده مباشرة، ورسوم التوصيل عليك كاملة.'
          : 'بعد الإنشاء ستحصل على رمز انضمام تشاركه مع زملائك.'}
      </p>

      <form className="card form-grid" onSubmit={handleSubmit} noValidate>
        <fieldset className="type-switch full">
          <legend>نوع الطلب</legend>
          <label>
            <input type="radio" name="orderType" value="group" checked={!isIndividual}
              onChange={() => dispatch({ type: 'setOrderType', value: 'group' })} />
            جماعي
          </label>
          <label>
            <input type="radio" name="orderType" value="individual" checked={isIndividual}
              onChange={() => dispatch({ type: 'setOrderType', value: 'individual' })} />
            فردي
          </label>
        </fieldset>
        <Field label="المطعم" error={errors.restaurantId}>
          <select value={values.restaurantId} onChange={update('restaurantId')}>
            <option value="">اختر مطعمًا</option>
            {restaurants.data.map((r) => (
              <option key={r.id} value={r.id} disabled={!r.isOpen}>
                {r.name}{r.isOpen ? '' : ' (مغلق)'}
              </option>
            ))}
          </select>
        </Field>
        <Field label="عنوان الطلب" error={errors.title}>
          <input value={values.title} onChange={update('title')} placeholder={isIndividual ? 'غدائي' : 'غداء الفريق'} />
        </Field>
        <Field label={isIndividual ? 'آخر موعد لتأكيد الطلب' : 'وقت إغلاق الطلب'} error={errors.closesAt}>
          <input type="datetime-local" min={minLocal} value={values.closesAt} onChange={update('closesAt')} />
        </Field>
        <Field label="وقت الاستلام المتوقع" error={errors.expectedAt}>
          <input type="datetime-local" min={values.closesAt || minLocal} value={values.expectedAt} onChange={update('expectedAt')} />
        </Field>
        <Field label="مكان الاستلام" error={errors.pickupLocation}>
          <input value={values.pickupLocation} onChange={update('pickupLocation')} placeholder="مكتب الاستقبال" />
        </Field>
        <Field label="رسوم التوصيل (دينار)" error={errors.deliveryFee} hint={isIndividual ? 'تُضاف كاملة إلى حسابك. مثال: 1.500' : 'تُقسم على من يطلب. مثال: 1 أو 1.500'}>
          <input dir="ltr" inputMode="decimal" value={values.deliveryFee} onChange={update('deliveryFee')} />
        </Field>
        <Field label="ملاحظة (اختيارية)" error={errors.note}>
          <textarea rows={2} value={values.note} onChange={update('note')} />
        </Field>

        {submitError && <div className="alert error full" role="alert">{submitError}</div>}

        <div className="actions full">
          <button className="btn btn-primary" type="submit" disabled={submitting}>
            {submitting ? 'جارٍ الإنشاء…' : isIndividual ? 'إنشاء الطلب الفردي' : 'إنشاء الطلب'}
          </button>
        </div>
      </form>
    </section>
  );
}
