// حالات الانتظار والفراغ والخطأ مع زر Retry، تُستخدم في كل الصفحات.

export function Loading({ text = 'جارٍ التحميل…' }) {
  return <div className="state" role="status">{text}</div>;
}

export function EmptyState({ title, children }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      {children && <p>{children}</p>}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="alert error" role="alert">
      <p>{error?.message ?? 'حدث خطأ .'}</p>
      {onRetry && (
        <button className="btn" type="button" onClick={onRetry}>
          إعادة المحاولة
        </button>
      )}
    </div>
  );
}
