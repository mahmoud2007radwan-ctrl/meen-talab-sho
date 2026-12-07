// الطلب الفردي: نفس دورة الطلب، لكن لصاحبه فقط ويُؤكَّد مباشرة.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { handleApi, hydrateSeed } from '../src/mocks/engine.js';
import { validateDatabase } from '../src/mocks/storage.js';

const seed = hydrateSeed(JSON.parse(readFileSync(new URL('../public/data/db.json', import.meta.url), 'utf8')));

function setup() {
  const db = structuredClone(seed);
  const call = (method, path, body = {}, token = '') => handleApi(db, { method, path, body, token });
  const login = (name) => call('POST', '/api/auth/login', { email: `${name}@example.test`, password: 'Demo123!' }).body.data.token;
  const orderBody = (extra = {}) => ({
    restaurantId: 'r1', title: 'غدائي', pickupLocation: 'مكتبي', deliveryFeeFils: 750, note: '',
    closesAt: new Date(Date.now() + 3600e3).toISOString(),
    expectedAt: new Date(Date.now() + 7200e3).toISOString(),
    ...extra,
  });
  return { db, call, login, orderBody };
}

test('الطلب الجماعي هو النوع الافتراضي، والطلبات القديمة بلا type تُعرض كـ group', () => {
  const { call, login, orderBody } = setup();
  const o = login('omar');
  assert.equal(call('POST', '/api/group-orders', orderBody(), o).body.data.type, 'group');
  assert.equal(call('GET', '/api/group-orders/o-demo', {}, o).body.data.type, 'group');
});

test('طلب فردي كامل: إنشاء، سلة، تأكيد مباشر من Open، الصاحب يتحمل التوصيل كاملًا', () => {
  const { db, call, login, orderBody } = setup();
  const o = login('omar');
  const created = call('POST', '/api/group-orders', orderBody({ type: 'individual' }), o);
  assert.equal(created.status, 201);
  assert.equal(created.body.data.type, 'individual');
  const p = `/api/group-orders/${created.body.data.id}`;

  assert.equal(call('POST', `${p}/confirm`, {}, o).body.error.code, 'EMPTY_ORDER');
  assert.equal(call('POST', `${p}/cart/items`, { productId: 'm1', quantity: 2 }, o).status, 201);
  const confirmed = call('POST', `${p}/confirm`, {}, o);
  assert.equal(confirmed.status, 200);
  assert.equal(confirmed.body.data.status, 'Confirmed');

  const summary = call('GET', `${p}/summary`, {}, o).body.data;
  assert.equal(summary.bills.length, 1);
  assert.equal(summary.bills[0].deliveryShareFils, 750);
  assert.equal(summary.totalFils, summary.foodTotalFils + 750);
  assert.doesNotThrow(() => validateDatabase(db));
});

test('الطلب الفردي يرفض انضمام الآخرين، ويسمح لصاحبه بالرجوع عبر الرمز', () => {
  const { call, login, orderBody } = setup();
  const o = login('omar'), s = login('sara');
  const order = call('POST', '/api/group-orders', orderBody({ type: 'individual' }), o).body.data;
  const joined = call('POST', '/api/group-orders/join', { joinCode: order.joinCode }, s);
  assert.equal(joined.status, 409);
  assert.equal(joined.body.error.code, 'INDIVIDUAL_ORDER');
  assert.equal(call('POST', '/api/group-orders/join', { joinCode: order.joinCode }, o).status, 200);
  assert.equal(call('GET', `/api/group-orders/${order.id}`, {}, s).status, 403);
});

test('الطلب الجماعي ما زال يشترط الإغلاق قبل التأكيد', () => {
  const { call, login, orderBody } = setup();
  const o = login('omar');
  const p = `/api/group-orders/${call('POST', '/api/group-orders', orderBody(), o).body.data.id}`;
  call('POST', `${p}/cart/items`, { productId: 'm1', quantity: 1 }, o);
  assert.equal(call('POST', `${p}/confirm`, {}, o).body.error.code, 'INVALID_TRANSITION');
});

test('نوع غير صالح مرفوض، ولا يمكن تغيير النوع بعد الإنشاء، والفلترة حسب النوع', () => {
  const { call, login, orderBody } = setup();
  const o = login('omar');
  assert.equal(call('POST', '/api/group-orders', orderBody({ type: 'solo' }), o).status, 422);
  const order = call('POST', '/api/group-orders', orderBody({ type: 'individual' }), o).body.data;
  assert.equal(call('PATCH', `/api/group-orders/${order.id}`, { type: 'group' }, o).body.error.code, 'IMMUTABLE_FIELD');

  const individual = call('GET', '/api/group-orders?type=individual', {}, o).body.data;
  assert.deepEqual(individual.map((x) => x.id), [order.id]);
  assert.ok(call('GET', '/api/group-orders?type=group', {}, o).body.data.every((x) => x.type === 'group'));
  assert.equal(call('GET', '/api/group-orders?type=x', {}, o).status, 422);
});

test('التحقق من قاعدة البيانات يرفض نوعًا غير معروف أو طلبًا فرديًا بعدة أعضاء', () => {
  const bad = structuredClone(seed);
  bad.orders[0].type = 'solo';
  assert.throws(() => validateDatabase(bad), /نوع الطلب/);
  const many = structuredClone(seed);
  const multi = many.orders.find((o) => o.members.length > 1);
  multi.type = 'individual';
  assert.throws(() => validateDatabase(many), /عضو واحد/);
});
