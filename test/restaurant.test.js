import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ensureRestaurantData, upsertRestaurantTable, upsertMenuItem, upsertRecipe, createRestaurantOrder, updateRestaurantOrderStatus, payRestaurantOrder } from '../src/restaurant.js';

function fixture() {
  const data = { settings: { taxRate: 14 }, products: [{ id: 'tomato', name: 'طماطم', stock: 20, cost: 5 }], moves: [], auditLogs: [] };
  ensureRestaurantData(data);
  return data;
}

test('restaurant setup creates tables, menu items and recipes with validation', () => {
  const data = fixture();
  const table = upsertRestaurantTable(data, { name: 'طاولة 1', seats: 4 });
  const menu = upsertMenuItem(data, { name: 'بيتزا', price: 100 });
  const recipe = upsertRecipe(data, { menuItemId: menu.id, ingredients: [{ productId: 'tomato', qty: 0.5 }] });
  assert.equal(table.status, 'available');
  assert.equal(recipe.ingredients[0].qty, 0.5);
  assert.throws(() => upsertRestaurantTable(data, { name: 'طاولة 1' }), /مستخدم/);
  assert.throws(() => upsertRecipe(data, { menuItemId: menu.id, ingredients: [{ productId: 'missing', qty: 1 }] }), /مكونات/);
});

test('restaurant order sends to kitchen, consumes recipe stock once and occupies table', () => {
  const data = fixture();
  const table = upsertRestaurantTable(data, { name: 'طاولة 2' });
  const menu = upsertMenuItem(data, { name: 'بيتزا', price: 100 });
  upsertRecipe(data, { menuItemId: menu.id, ingredients: [{ productId: 'tomato', qty: 0.5 }] });
  const order = createRestaurantOrder(data, { serviceType: 'dine_in', tableId: table.id, items: [{ menuItemId: menu.id, qty: 2 }] });
  assert.equal(order.status, 'preparing');
  assert.equal(order.stockConsumed, true);
  assert.equal(data.products[0].stock, 19);
  assert.equal(table.status, 'occupied');
  assert.throws(() => createRestaurantOrder(data, { serviceType: 'dine_in', tableId: table.id, items: [{ menuItemId: menu.id, qty: 1 }] }), /مشغولة/);
  assert.throws(() => updateRestaurantOrderStatus(data, order.id, 'preparing'), /لا يمكن/);
});

test('restaurant checks all recipe stock before consuming and supports kitchen lifecycle and payments', () => {
  const data = fixture();
  const menu = upsertMenuItem(data, { name: 'وجبة', price: 50 });
  upsertRecipe(data, { menuItemId: menu.id, ingredients: [{ productId: 'tomato', qty: 2 }] });
  assert.throws(() => createRestaurantOrder(data, { items: [{ menuItemId: menu.id, qty: 11 }] }), /غير كافٍ/);
  assert.equal(data.products[0].stock, 20, 'failed order must not partially consume stock');
  const order = createRestaurantOrder(data, { items: [{ menuItemId: menu.id, qty: 2 }], sendToKitchen: false });
  assert.equal(order.status, 'new');
  updateRestaurantOrderStatus(data, order.id, 'preparing');
  assert.equal(data.products[0].stock, 16);
  updateRestaurantOrderStatus(data, order.id, 'ready');
  updateRestaurantOrderStatus(data, order.id, 'served');
  const payment = payRestaurantOrder(data, order.id, { amount: 30, method: 'cash' });
  assert.equal(payment.remaining, 84);
  assert.equal(order.paymentStatus, 'partial');
  assert.throws(() => updateRestaurantOrderStatus(data, order.id, 'closed'), /تحصيل كامل/);
  payRestaurantOrder(data, order.id, { amount: 84, method: 'card' });
  assert.equal(order.paymentStatus, 'paid');
  updateRestaurantOrderStatus(data, order.id, 'closed');
  assert.equal(order.status, 'closed');
});

test('restaurant HTTP routes require authentication and persist a complete basic order flow', async (t) => {
  const fs = await import('node:fs');
  const os = await import('node:os');
  const path = await import('node:path');
  const { createApp } = await import('../src/app.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dukkan-restaurant-'));
  const app = createApp({ dataDir: dir, env: {} });
  const base = `http://127.0.0.1:${await app.start(0)}`;
  t.after(async () => { await app.stop(); fs.rmSync(dir, { recursive: true, force: true }); });
  const call = async (url, { method = 'GET', body, cookie } = {}) => {
    const response = await fetch(base + url, { method, headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
    return { status: response.status, body: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] };
  };
  assert.equal((await call('/api/erp/restaurant/overview')).status, 401);
  const setup = await call('/api/setup', { method: 'POST', body: { businessName: 'مطعم تجريبي', password: 'secure-pass-123' } });
  const owner = setup.cookie;
  const table = await call('/api/erp/restaurant/tables', { method: 'POST', cookie: owner, body: { name: 'طاولة 1', seats: 4 } });
  assert.equal(table.status, 201);
  const menu = await call('/api/erp/restaurant/menu', { method: 'POST', cookie: owner, body: { name: 'وجبة', price: 50 } });
  assert.equal(menu.status, 201);
  const order = await call('/api/erp/restaurant/orders', { method: 'POST', cookie: owner, body: { serviceType: 'dine_in', tableId: table.body.item.id, items: [{ menuItemId: menu.body.item.id, qty: 2 }] } });
  assert.equal(order.status, 201);
  const payment = await call(`/api/erp/restaurant/orders/${order.body.item.id}/payments`, { method: 'POST', cookie: owner, body: { amount: 100, method: 'cash' } });
  assert.equal(payment.status, 201);
  assert.equal(payment.body.remaining, 0);
  const overview = await call('/api/erp/restaurant/overview', { cookie: owner });
  assert.equal(overview.body.activeOrders, 1);
  assert.equal(overview.body.orders[0].paymentStatus, 'paid');
});
