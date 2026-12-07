import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="auth-page">
      <div className="card auth-card">
        <h1>الصفحة غير موجودة</h1>
        <Link className="btn btn-primary" to="/">العودة للرئيسية</Link>
      </div>
    </div>
  );
}
