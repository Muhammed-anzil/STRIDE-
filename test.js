// End-to-end API test with a fake Stripe. Run: node test.js
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { createHmac } from 'node:crypto';
import assert from 'node:assert/strict';

const DB = '/tmp/stride-test.db'; for (const x of ['', '-wal', '-shm']) rmSync(DB + x, { force: true });
const sessions = {}, rz = {}; let n = 0, rn = 0, failNext = false, failRz = false;
const fake = createServer((req, res) => {
  if (req.url.startsWith('/rzp/')) {
    const id = req.url.split('/')[3]; res.setHeader('Content-Type', 'application/json');
    if (req.method === 'POST') {
      if (failRz) { failRz = false; res.statusCode = 500; return res.end('{"error":{"description":"boom"}}'); }
      rz['order_' + ++rn] = { status: 'created' }; return res.end(JSON.stringify({ id: 'order_' + rn, status: 'created' }));
    }
    return res.end(JSON.stringify({ id, ...rz[id] }));
  }
  const [, , , , id, act] = req.url.split('/'); res.setHeader('Content-Type', 'application/json');
  if (req.method === 'POST' && !id) {
    if (failNext) { failNext = false; res.statusCode = 500; return res.end('{"error":{"message":"boom"}}'); }
    sessions['cs_' + ++n] = { status: 'open', payment_status: 'unpaid' }; return res.end(JSON.stringify({ id: 'cs_' + n, url: 'https://pay.test/' + n }));
  }
  if (act === 'expire') { sessions[id].status = 'expired'; return res.end('{}'); }
  res.end(JSON.stringify({ id, ...sessions[id] }));
}).listen(4010);
const server = spawn('node', ['server.js'], { env: { ...process.env, PORT: 3100, BASE_URL: 'http://localhost:3100', DB_FILE: DB,
  STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_WEBHOOK_SECRET: 'whsec_test', RAZORPAY_KEY_ID: 'rzp_test_x', RAZORPAY_KEY_SECRET: 'rzpsecret', RAZORPAY_WEBHOOK_SECRET: 'rzphook', RAZORPAY_API: 'http://localhost:4010/rzp/', STRIPE_API: 'http://localhost:4010/v1/', ADMIN_EMAIL: 'admin@shop.test', ADMIN_PASSWORD: 'adminpass1' }, stdio: 'inherit' });
await new Promise(r => setTimeout(r, 1500));

const client = () => { let cookie = '';
  return async (path, body) => {
    const r = await fetch('http://localhost:3100/api/' + path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', cookie }, body: body && JSON.stringify(body) });
    cookie = r.headers.getSetCookie()[0]?.split(';')[0] || cookie;
    return { status: r.status, data: await r.json() };
  }; };
const [anon, u, admin] = [client(), client(), client()];
const ship = { name: 'Asha', phone: '999', address: '1 Main St' };
const qty = async (id, size) => (await anon('products')).data.find(p => p.id === id).sizes.find(s => s.size === size).qty;
let passed = 0; const ok = (name, cond) => { assert.ok(cond, name); console.log('pass:', name); passed++; };

try {
  const prods = (await anon('products')).data;
  ok('catalogue loads with brands and 6 sizes each', prods.length >= 4 && prods.every(p => p.brand && p.sizes.length === 6));
  ok('checkout needs sign in', (await anon('checkout', { ...ship, method: 'cod', cart: [{ id: 1, size: 8, qty: 1 }] })).status === 401);
  ok('weak password rejected', (await u('register', { email: 'a@b.co', password: 'short' })).status === 400);
  ok('register works', (await u('register', { email: 'a@b.co', password: 'password1' })).status === 200);
  ok('duplicate email rejected', (await anon('register', { email: 'A@b.co', password: 'password1' })).status === 400);
  ok('wrong password rejected', (await anon('login', { email: 'a@b.co', password: 'nope-nope' })).status === 401);
  ok('me shows user', (await u('me')).data.user.email === 'a@b.co');

  const cod = await u('checkout', { ...ship, method: 'cod', cart: [{ id: 1, size: 8, qty: 2, price: 1 }] });
  ok('COD order placed', cod.status === 200);
  ok('stock reduced by 2', await qty(1, 8) === 8);
  const mine = (await u('orders')).data;
  ok('server ignores client price', mine[0].total === 2 * prods[0].price);
  ok('cancel COD restores stock', (await u('cancel', { id: cod.data.id })).status === 200 && await qty(1, 8) === 10);
  ok('cancel twice rejected', (await u('cancel', { id: cod.data.id })).status === 400);

  ok('non-admin cannot edit stock', (await u('admin/stock', { id: 2, size: 7, qty: 1 })).status === 403);
  ok('admin login', (await admin('login', { email: 'admin@shop.test', password: 'adminpass1' })).status === 200);
  await admin('admin/stock', { id: 2, size: 7, qty: 1 });
  const over = await u('checkout', { ...ship, method: 'cod', cart: [{ id: 2, size: 7, qty: 2 }] });
  ok('oversell blocked, stock unchanged', over.status === 400 && await qty(2, 7) === 1);
  ok('bad size blocked', (await u('checkout', { ...ship, method: 'cod', cart: [{ id: 2, size: 99, qty: 1 }] })).status === 400);
  ok('missing address blocked', (await u('checkout', { name: 'x', phone: '1', address: ' ', method: 'cod', cart: [{ id: 1, size: 8, qty: 1 }] })).status === 400);

  const card = await u('checkout', { ...ship, method: 'card', cart: [{ id: 3, size: 9, qty: 1 }] });
  ok('card order returns payment url', card.data.url?.startsWith('https://pay.test/') && await qty(3, 9) === 9);
  ok('unpaid card order is pending', (await u('orders')).data.find(o => o.id === card.data.id).status === 'pending');
  sessions.cs_1.payment_status = 'paid'; sessions.cs_1.status = 'complete';
  ok('paid card order becomes paid', (await u('orders')).data.find(o => o.id === card.data.id).status === 'paid');
  ok('paid order cannot be cancelled', (await u('cancel', { id: card.data.id })).status === 400);

  const card2 = await u('checkout', { ...ship, method: 'card', cart: [{ id: 4, size: 6, qty: 3 }] });
  sessions.cs_2.status = 'expired';
  const o2 = (await u('orders')).data.find(o => o.id === card2.data.id);
  ok('expired card order cancelled, stock restored', o2.status === 'cancelled' && await qty(4, 6) === 10);

  failNext = true;
  const bad = await u('checkout', { ...ship, method: 'card', cart: [{ id: 4, size: 7, qty: 1 }] });
  ok('Stripe failure rolls back stock', bad.status === 502 && await qty(4, 7) === 10);

  const card3 = await u('checkout', { ...ship, method: 'card', cart: [{ id: 4, size: 8, qty: 1 }] });
  ok('customer can cancel unpaid card order', (await u('cancel', { id: card3.data.id })).status === 200 && sessions.cs_3.status === 'expired' && await qty(4, 8) === 10);

  const cod2 = await u('checkout', { ...ship, method: 'cod', cart: [{ id: 1, size: 9, qty: 1 }] });
  ok('admin sees all orders', (await admin('orders')).data.length >= 4);
  ok('admin ships then delivers', (await admin('admin/status', { id: cod2.data.id })).status === 200 && (await admin('admin/status', { id: cod2.data.id })).status === 200);
  ok('delivered order cannot advance', (await admin('admin/status', { id: cod2.data.id })).status === 400);

  const sign = (s, secret = 'rzpsecret') => createHmac('sha256', secret).update(s).digest('hex');
  ok('me exposes Razorpay key', (await u('me')).data.rzpKey === 'rzp_test_x');
  const r1 = await u('checkout', { ...ship, method: 'razorpay', cart: [{ id: 3, size: 6, qty: 1 }] });
  ok('Razorpay order created and stock held', r1.data.rzp.order_id === 'order_1' && r1.data.rzp.amount === prods[2].price && await qty(3, 6) === 9);
  const pay = { id: r1.data.id, razorpay_order_id: 'order_1', razorpay_payment_id: 'pay_1' };
  ok('bad Razorpay signature rejected', (await u('razorpay/verify', { ...pay, razorpay_signature: sign('order_1|pay_1', 'wrong') })).status === 400);
  ok("other users can't verify my order", (await admin('razorpay/verify', { ...pay, razorpay_signature: sign('order_1|pay_1') })).status === 404);
  ok('good signature marks order paid', (await u('razorpay/verify', { ...pay, razorpay_signature: sign('order_1|pay_1') })).status === 200 && (await u('orders')).data.find(o => o.id === r1.data.id).status === 'paid');
  const r2 = await u('checkout', { ...ship, method: 'razorpay', cart: [{ id: 3, size: 7, qty: 1 }] });
  const rhook = (event, body = JSON.stringify({ event, payload: { payment: { entity: { order_id: 'order_2' } } } }), secret = 'rzphook') =>
    fetch('http://localhost:3100/api/razorpay-webhook', { method: 'POST', headers: { 'x-razorpay-signature': sign(body, secret) }, body });
  ok('Razorpay webhook with bad signature rejected', (await rhook('payment.captured', undefined, 'wrong')).status === 400);
  ok('Razorpay webhook marks order paid', (await rhook('payment.captured')).status === 200 && (await u('orders')).data.find(o => o.id === r2.data.id).status === 'paid');
  const r3 = await u('checkout', { ...ship, method: 'razorpay', cart: [{ id: 3, size: 8, qty: 1 }] });
  rz.order_3.status = 'paid';
  ok('reconcile finds a paid Razorpay order', (await u('orders')).data.find(o => o.id === r3.data.id).status === 'paid');
  const r4 = await u('checkout', { ...ship, method: 'razorpay', cart: [{ id: 3, size: 10, qty: 1 }] });
  ok('customer can cancel unpaid Razorpay order', (await u('cancel', { id: r4.data.id })).status === 200 && await qty(3, 10) === 10);
  failRz = true;
  ok('Razorpay failure rolls back stock', (await u('checkout', { ...ship, method: 'razorpay', cart: [{ id: 3, size: 6, qty: 1 }] })).status === 502 && await qty(3, 6) === 9);

  const hook = (type, id, pay = 'paid', good = true) => {
    const raw = JSON.stringify({ type, data: { object: { id, payment_status: pay } } }), ts = Math.floor(Date.now() / 1000);
    const v1 = createHmac('sha256', good ? 'whsec_test' : 'wrong').update(`${ts}.${raw}`).digest('hex');
    return fetch('http://localhost:3100/api/stripe-webhook', { method: 'POST', headers: { 'stripe-signature': `t=${ts},v1=${v1}` }, body: raw });
  };
  const w1 = await u('checkout', { ...ship, method: 'card', cart: [{ id: 1, size: 10, qty: 1 }] });
  ok('webhook with bad signature rejected', (await hook('checkout.session.completed', 'cs_4', 'paid', false)).status === 400);
  ok('webhook marks order paid', (await hook('checkout.session.completed', 'cs_4')).status === 200 && (await u('orders')).data.find(o => o.id === w1.data.id).status === 'paid');
  const w2 = await u('checkout', { ...ship, method: 'card', cart: [{ id: 1, size: 11, qty: 2 }] });
  await hook('checkout.session.expired', 'cs_5', 'unpaid');
  ok('webhook expiry cancels and restocks', (await u('orders')).data.find(o => o.id === w2.data.id).status === 'cancelled' && await qty(1, 11) === 10);

  ok('non-admin cannot edit products', (await u('admin/product', { id: 1, price: 5000 })).status === 403);
  ok('admin updates price and photos', (await admin('admin/product', { id: 1, price: 500000, images: ['https://example.com/a.jpg', '/img/x.png'] })).status === 200
    && (await anon('products')).data[0].price === 500000 && (await anon('products')).data[0].images.length === 2);
  ok('unsafe photo link rejected', (await admin('admin/product', { id: 1, images: ['javascript:alert(1)'] })).status === 400);

  const bj = await fetch('http://localhost:3100/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{oops' });
  ok('malformed JSON gives 400', bj.status === 400);
  const home = await fetch('http://localhost:3100/'), css = await fetch('http://localhost:3100/style.css');
  ok('static files served', home.status === 200 && css.headers.get('content-type').includes('css') && (await fetch('http://localhost:3100/server.js')).status === 404);
  await u('logout', {});
  ok('logout ends session', (await u('orders')).status === 401);
  console.log(`\nAll ${passed} checks passed`);
} catch (e) { console.error('\nFAILED:', e.message); process.exitCode = 1; }
server.kill(); fake.close();
