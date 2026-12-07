// اختبار تكامل: يشغّل دورة الطلب الكاملة عبر محرك المحاكاة نفسه، بدون متصفح.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { handleApi, hydrateSeed } from '../src/mocks/engine.js';

const here = dirname(fileURLToPath(import.meta.url));
const seed = hydrateSeed(JSON.parse(readFileSync(join(here, '../public/data/db.json'), 'utf8')));

function makeClient(db) {
  return (method, path, body = {}, token = '') => handleApi(db, { method, path: 'http://localhost' + path, body, token });
}

test('دورة الطلب الكاملة: إنشاء، سلة، إغلاق، تأكيد، دفع، توصيل', () => {
  const db = structuredClone(seed);
  const call = makeClient(db);
  const login = call('POST', '/api/auth/login', { email: 'omar@example.test', password: 'Demo123!' });
  const token = login.body.data.token;

  const created = call('POST', '/api/group-orders', {
    restaurantId: 'r1', title: 'اختبار', closesAt: new Date(Date.now() + 3600e3).toISOString(),
    expectedAt: new Date(Date.now() + 7200e3).toISOString(), pickupLocation: 'مكتب', deliveryFeeFils: 1000, note: '',
  }, token);
  assert.equal(created.status, 201);
  const orderId = created.body.data.id;

  assert.equal(call('POST', `/api/group-orders/${orderId}/cart/items`, { productId: 'm1', quantity: 2, note: '' }, token).status, 201);
  const cart = call('GET', `/api/group-orders/${orderId}/cart`, {}, token).body.data;
  assert.equal(cart.quantity, 2);
  assert.equal(cart.foodTotalFils, 9000);

  assert.equal(call('POST', `/api/group-orders/${orderId}/lock`, {}, token).status, 200);
  assert.equal(call('POST', `/api/group-orders/${orderId}/confirm`, {}, token).status, 200);
  const summary = call('GET', `/api/group-orders/${orderId}/summary`, {}, token).body.data;
  const omarBill = summary.bills.find((b) => b.userId === 'u1');
  assert.equal(omarBill.foodTotalFils, 9000);
  assert.equal(omarBill.deliveryShareFils, 1000);

  assert.equal(call('PATCH', `/api/group-orders/${orderId}/members/u1/payment`, { paid: true }, token).status, 200);
  assert.equal(call('PATCH', `/api/group-orders/${orderId}/status`, { status: 'Out for Delivery' }, token).status, 200);
  assert.equal(call('PATCH', `/api/group-orders/${orderId}/status`, { status: 'Delivered' }, token).status, 200);
});

test('الانضمام برمز ثم الحساب الشخصي للمشارك', () => {
  const db = structuredClone(seed);
  const call = makeClient(db);
  const token = call('POST', '/api/auth/login', { email: 'sara@example.test', password: 'Demo123!' }).body.data.token;

  assert.equal(call('POST', '/api/group-orders/join', { joinCode: 'TEAM01' }, token).status, 200);
  assert.equal(call('GET', '/api/group-orders/o-demo/bill', {}, token).status, 200);
});

test('الصلاحيات: العضو لا يضيف مطعمًا، والمنظّم لا يعدّل سلة غيره', () => {
  const db = structuredClone(seed);
  const call = makeClient(db);
  const memberToken = call('POST', '/api/auth/login', { email: 'sara@example.test', password: 'Demo123!' }).body.data.token;

  assert.equal(call('POST', '/api/admin/restaurants', { name: 'x', category: 'y', isOpen: false }, memberToken).status, 403);
  assert.equal(call('POST', '/api/group-orders/o-demo/lock', {}, memberToken).status, 403);
});

test('بعد تعطيل المنتج لا يمكن إضافته للسلة', () => {
  const db = structuredClone(seed);
  const call = makeClient(db);
  const token = call('POST', '/api/auth/login', { email: 'omar@example.test', password: 'Demo123!' }).body.data.token;
  call('PATCH', '/api/admin/restaurants/r1/menu/m2', { available: false }, call('POST', '/api/auth/login', { email: 'admin@example.test', password: 'Demo123!' }).body.data.token);
  assert.equal(call('POST', '/api/group-orders/o-demo/cart/items', { productId: 'm2', quantity: 1, note: '' }, token).status, 409);
});
