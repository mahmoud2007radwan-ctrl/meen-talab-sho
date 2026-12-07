import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { fieldError } from '../services/api.js';
import { Field } from '../components/Field.jsx';

// قواعد التحقق المحلية تطابق قواعد الخادم لكن الخادم يبقى المرجع النهائي.
function validate(form) {
  const errors = {};
  if (form.name.trim().length < 2 || form.name.trim().length > 60) errors.name = 'الاسم من 2 إلى 60 حرفًا.';
  if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) errors.email = 'أدخل بريدًا إلكترونيًا صالحًا.';
  if (form.password.length < 8 || form.password.length > 72) errors.password = 'كلمة المرور من 8 إلى 72 حرفًا.';
  return errors;
}

export default function RegisterPage() {
  const { register } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const localErrors = validate(form);
    setErrors(localErrors);
    setServerError(null);
    if (Object.keys(localErrors).length > 0) return;

    setSubmitting(true);
    try {
      await register({ name: form.name.trim(), email: form.email.trim(), password: form.password });
      setDone(true);
    } catch (err) {
      setErrors({ email: fieldError(err, 'email'), name: fieldError(err, 'name'), password: fieldError(err, 'password') });
      setServerError(err.code === 'EMAIL_EXISTS' ? 'هذا البريد مسجّل مسبقًا.' : err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="auth-page">
        <div className="card auth-card">
          <h1>تم إنشاء الحساب</h1>
          <p>يمكنك الآن تسجيل الدخول بالبيانات التي أدخلتها.</p>
          <Link className="btn btn-primary" to="/login">الانتقال لتسجيل الدخول</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-page">
      <form className="card auth-card" onSubmit={handleSubmit} noValidate>
        <h1>إنشاء حساب</h1>
        <Field label="الاسم" error={errors.name}>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label="البريد الإلكتروني" error={errors.email}>
          <input type="email" dir="ltr" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Field>
        <Field label="كلمة المرور" error={errors.password} hint="من 8 إلى 72 حرفًا">
          <input type="password" dir="ltr" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </Field>
        {serverError && <div className="alert error" role="alert">{serverError}</div>}
        <button className="btn btn-primary" type="submit" disabled={submitting}>
          {submitting ? 'جارٍ الإنشاء…' : 'إنشاء الحساب'}
        </button>
        <p className="muted">
          لديك حساب؟ <Link to="/login">تسجيل الدخول</Link>
        </p>
      </form>
    </div>
  );
}

