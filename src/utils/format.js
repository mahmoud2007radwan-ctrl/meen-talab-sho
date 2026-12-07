// كل المبالغ في قاعدة البيانات بالفلس (عدد صحيح). 1 دينار = 1000 فلس.

export function formatFils(fils) {
  return `${(Number(fils) / 1000).toFixed(3)} دينار`;
}

// يحوّل نص مثل "4.5" أو "1,250" إلى فلس. يرجع null إذا كان الإدخال غير صالح.
export function parseDinarToFils(text) {
  const normalized = String(text ?? '').trim().replace(/،/g, '.').replace(/,/g, '.');
  if (!/^\d+(\.\d{1,3})?$/.test(normalized)) return null;
  return Math.round(parseFloat(normalized) * 1000);
}

export function formatDateTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('ar', { dateStyle: 'medium', timeStyle: 'short' });
}

// قيمة مناسبة لحقل datetime-local (بالوقت المحلي للمستخدم).
export function toLocalInputValue(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  const offsetMs = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

// نعيد القيمة المحلية من حقل datetime-local إلى ISO مع المنطقة الزمنية.
export function fromLocalInputValue(value) {
  return value ? new Date(value).toISOString() : null;
}

export const STATUS_LABELS = {
  Open: 'مفتوح',
  Locked: 'مغلق للتعديل',
  Confirmed: 'مؤكد',
  'Out for Delivery': 'في الطريق',
  Delivered: 'تم التوصيل',
  Cancelled: 'ملغى',
};
