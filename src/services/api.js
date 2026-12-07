import axios from 'axios';

// مفتاح الـ token في sessionStorage. المحاكاة فقط؛ لا تحفظ كلمة المرور أبدًا.
export const TOKEN_KEY = 'meen-talab-sho.token';

// خطأ موحّد لكل طلبات الـ API، فتستطيع الواجهة قراءة code وmessage وfields.
export class ApiError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

// AuthContext يسجّل دالة هنا لتنظيف الجلسة عند انتهائها في أي مكان.
let onUnauthorized = null;
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

export const http = axios.create({ baseURL: '/api', timeout: 15000 });

http.interceptors.request.use((config) => {
  const token = sessionStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

http.interceptors.response.use(
  // كل النجاحات ترجع بالشكل { data: ... }. نُرجع data مباشرة.
  (response) => response.data.data,
  (error) => {
    const status = error.response?.status ?? 0;
    const body = error.response?.data?.error;

    if (body?.code === 'UNAUTHENTICATED' && onUnauthorized) onUnauthorized();

    const message =
      body?.message ??
      (status === 0 ? 'تعذر الاتصال بالمحاكاة. تأكد من تشغيل npm run dev ثم افتح localhost.' : 'حدث خطأ غير متوقع.');

    return Promise.reject(new ApiError(status, body?.code ?? 'NETWORK_ERROR', message, body?.fields));
  }
);

// قراءة رسالة خطأ حقل معيّن (مثل name أو email) إن أرجعها الخادم.
export function fieldError(error, name) {
  return error?.fields?.[name] ?? undefined;
}
