import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomBytes, createHmac, timingSafeEqual } from 'node:crypto';
import { db, hash, verify, tx } from './db.js';

const { STRIPE_API = 'https://api.stripe.com/v1/', PORT = 3000, BASE_URL = `http://localhost:${PORT}`, STRIPE_SECRET_KEY: KEY, STRIPE_WEBHOOK_SECRET: HOOK, CURRENCY = 'inr',
  RAZORPAY_API = 'https://api.razorpay.com/v1/', RAZORPAY_KEY_ID: RZP_ID, RAZORPAY_KEY_SECRET: RZP_SECRET, RAZORPAY_WEBHOOK_SECRET: RZP_HOOK } = process.env;
const fail = (msg, code = 400) => { throw Object.assign(new Error(msg), { code }); };
const q = (sql, ...a) => db.prepare(sql).all(...a);
const one = (sql, ...a) => db.prepare(sql).get(...a);
const run = (sql, ...a) => db.prepare(sql).run(...a);

async function stripe(path, form) {
  const r = await fetch(STRIPE_API + path, {
    method: form ? 'POST' : 'GET', body: form && new URLSearchParams(form),
    headers: { Authorization: `Bearer ${KEY}` } });
  const data = await r.json();
  if (!r.ok) fail(data.error?.message || 'Payment service error', 502);
  return data;
}

async function rzp(path, body) {
  const r = await fetch(RAZORPAY_API + path, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body),
    headers: { Authorization: 'Basic ' + Buffer.from(`${RZP_ID}:${RZP_SECRET}`).toString('base64'), 'Content-Type': 'application/json' } });
  const data = await r.json();
  if (!r.ok) fail(data.error?.description || 'Payment service error', 502);
  return data;
}

// For both gateways the orders.stripe_id column holds the gateway's own order or session id.
const cancel = id => tx(() => {
  if (!run("UPDATE orders SET status='cancelled' WHERE id=? AND status IN ('pending','placed','paid')", id).changes) return;
  for (const i of q('SELECT * FROM items WHERE order_id=?', id))
    run('UPDATE stock SET qty=qty+? WHERE product_id=? AND size=?', i.qty, i.product_id, i.size);
});

// Confirm unpaid card orders with Stripe; release stock once a session expires.
async function reconcile() {
  for (const o of q("SELECT * FROM orders WHERE status='pending'")) {
    try {
      if (!o.stripe_id) { if (Date.now() - o.created > 36e5) cancel(o.id); continue; }
      if (o.method === 'razorpay') {
        const r = await rzp('orders/' + o.stripe_id);
        if (r.status === 'paid') run("UPDATE orders SET status='paid' WHERE id=? AND status='pending'", o.id);
        else if (Date.now() - o.created > 18e5) cancel(o.id); // unpaid for 30 minutes
        continue;
      }
      const s = await stripe('checkout/sessions/' + o.stripe_id);
      if (s.payment_status === 'paid') run("UPDATE orders SET status='paid' WHERE id=? AND status='pending'", o.id);
      else if (s.status === 'expired') cancel(o.id);
    } catch (e) { console.error(e.message); }
  }
}
setInterval(reconcile, 60000);

async function checkout(user, b) {
  const { name, phone, address, method, cart } = b;
  if (![name, phone, address].every(v => typeof v === 'string' && v.trim() && v.length < 300)) fail('Fill in name, phone and address');
  if (!['cod', 'card', 'razorpay'].includes(method)) fail('Choose a payment method');
  if ((method === 'card' && !KEY) || (method === 'razorpay' && !(RZP_ID && RZP_SECRET))) fail('That payment method is not set up. Choose another one.');
  if (!Array.isArray(cart) || !cart.length || cart.length > 20) fail('Your cart is empty');
  const order = tx(() => {
    const lines = cart.map(c => {
      if (!Number.isInteger(c.qty) || c.qty < 1 || c.qty > 10) fail('Quantity must be 1 to 10');
      const p = one('SELECT * FROM products WHERE id=?', Number(c.id)) || fail('Product not found');
      if (!run('UPDATE stock SET qty=qty-? WHERE product_id=? AND size=? AND qty>=?', c.qty, p.id, Number(c.size), c.qty).changes)
        fail(`${p.name} size ${c.size} does not have enough stock`);
      return { ...p, name: [p.brand, p.name].filter(Boolean).join(' '), size: Number(c.size), qty: c.qty };
    });
    const total = lines.reduce((t, l) => t + l.price * l.qty, 0);
    const id = Number(run('INSERT INTO orders(user_id,total,method,status,name,phone,address,created) VALUES(?,?,?,?,?,?,?,?)',
      user.id, total, method, method === 'cod' ? 'placed' : 'pending', name, phone, address, Date.now()).lastInsertRowid);
    for (const l of lines) run('INSERT INTO items VALUES(?,?,?,?,?,?)', id, l.id, l.size, l.qty, l.price, l.name);
    return { id, lines, total };
  });
  if (method === 'cod') return { id: order.id };
  try {
    if (method === 'razorpay') {
      const cur = CURRENCY.toUpperCase();
      const r = await rzp('orders', { amount: order.total, currency: cur, receipt: 'order_' + order.id });
      run('UPDATE orders SET stripe_id=? WHERE id=?', r.id, order.id);
      return { id: order.id, rzp: { id: order.id, order_id: r.id, amount: order.total, currency: cur } };
    }
    const form = { mode: 'payment', customer_email: user.email, expires_at: Math.floor(Date.now() / 1000) + 1860,
      success_url: `${BASE_URL}/?paid=${order.id}`, cancel_url: `${BASE_URL}/?orders=1` };
    order.lines.forEach((l, i) => Object.assign(form, {
      [`line_items[${i}][quantity]`]: l.qty,
      [`line_items[${i}][price_data][currency]`]: CURRENCY,
      [`line_items[${i}][price_data][unit_amount]`]: l.price,
      [`line_items[${i}][price_data][product_data][name]`]: `${l.name}, size ${l.size}` }));
    const s = await stripe('checkout/sessions', form);
    run('UPDATE orders SET stripe_id=? WHERE id=?', s.id, order.id);
    return { id: order.id, url: s.url };
  } catch (e) { cancel(order.id); throw e; }
}

// Stripe tells us about payments directly, so orders update even if the customer closes the tab.
function webhook(req, raw) {
  const sig = Object.fromEntries((req.headers['stripe-signature'] || '').split(',').map(p => p.split('=')));
  const good = HOOK && sig.t && sig.v1 && Math.abs(Date.now() / 1000 - Number(sig.t)) < 300 &&
    sig.v1.length === 64 && timingSafeEqual(Buffer.from(sig.v1), Buffer.from(createHmac('sha256', HOOK).update(`${sig.t}.${raw}`).digest('hex')));
  if (!good) fail('Bad signature');
  const ev = JSON.parse(raw), obj = ev.data?.object;
  const o = obj && one("SELECT * FROM orders WHERE stripe_id=? AND status='pending'", obj.id);
  if (o && ['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(ev.type) && obj.payment_status === 'paid')
    run("UPDATE orders SET status='paid' WHERE id=?", o.id);
  else if (o && ['checkout.session.expired', 'checkout.session.async_payment_failed'].includes(ev.type)) cancel(o.id);
  return { received: true };
}

function rzpHook(req, raw) {
  const sig = String(req.headers['x-razorpay-signature'] || '');
  const want = RZP_HOOK ? createHmac('sha256', RZP_HOOK).update(raw).digest('hex') : '';
  if (!want || sig.length !== 64 || !timingSafeEqual(Buffer.from(sig), Buffer.from(want))) fail('Bad signature');
  const ev = JSON.parse(raw), id = ev.payload?.payment?.entity?.order_id || ev.payload?.order?.entity?.id;
  if (id && ['payment.captured', 'order.paid'].includes(ev.event))
    run("UPDATE orders SET status='paid' WHERE stripe_id=? AND method='razorpay' AND status='pending'", id);
  return { received: true };
}

const attempts = new Map();
setInterval(() => attempts.clear(), 600000);
function signIn(res, id) {
  const token = randomBytes(32).toString('hex');
  run('INSERT INTO sessions VALUES(?,?,?)', token, id, Date.now() + 6048e5);
  res.setHeader('Set-Cookie', `sid=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800${BASE_URL.startsWith('https') ? '; Secure' : ''}`);
  return { ok: true };
}

async function api(req, res, path, body) {
  const token = /(?:^|; )sid=(\w+)/.exec(req.headers.cookie || '')?.[1] || '';
  const user = one('SELECT u.id,u.email,u.admin FROM sessions s JOIN users u ON u.id=s.user_id WHERE token=? AND expires>?', token, Date.now());
  const need = () => user || fail('Sign in first', 401);
  const admin = () => need().admin || fail('Admins only', 403);
  const route = `${req.method} ${path}`;
  if (route === 'GET /api/products')
    return q('SELECT * FROM products').map(p => ({ ...p, images: JSON.parse(p.images || '[]'), sizes: q('SELECT size,qty FROM stock WHERE product_id=?', p.id) }));
  if (route === 'GET /api/me') return { user: user || null, card: !!KEY, rzpKey: RZP_ID && RZP_SECRET ? RZP_ID : null, currency: CURRENCY };
  if (route === 'POST /api/register' || route === 'POST /api/login') {
    const ip = req.socket.remoteAddress, n = (attempts.get(ip) || 0) + 1;
    attempts.set(ip, n);
    if (n > 20) fail('Too many tries. Wait 10 minutes.', 429);
    const email = String(body.email || '').trim().toLowerCase(), pw = String(body.password || '');
    const found = one('SELECT * FROM users WHERE email=?', email);
    if (path === '/api/login') return found && verify(pw, found.pass) ? signIn(res, found.id) : fail('Wrong email or password', 401);
    if (!/^\S+@\S+\.\S+$/.test(email) || pw.length < 8) fail('Use a valid email and at least 8 characters');
    if (found) fail('That email already has an account');
    return signIn(res, run('INSERT INTO users(email,pass) VALUES(?,?)', email, hash(pw)).lastInsertRowid);
  }
  if (route === 'POST /api/logout') { run('DELETE FROM sessions WHERE token=?', token); return { ok: true }; }
  if (route === 'POST /api/checkout') return checkout(need(), body);
  if (route === 'POST /api/razorpay/verify') {
    need();
    const o = one("SELECT * FROM orders WHERE id=? AND user_id=? AND method='razorpay'", Number(body.id), user.id) || fail('Order not found', 404);
    const sig = String(body.razorpay_signature || ''), want = createHmac('sha256', RZP_SECRET).update(`${o.stripe_id}|${body.razorpay_payment_id}`).digest('hex');
    if (body.razorpay_order_id !== o.stripe_id || sig.length !== 64 || !timingSafeEqual(Buffer.from(sig), Buffer.from(want))) fail('Payment could not be verified');
    if (!run("UPDATE orders SET status='paid' WHERE id=? AND status='pending'", o.id).changes && o.status !== 'paid')
      fail('This order was already cancelled. Contact us for a refund.');
    return { ok: true };
  }
  if (route === 'GET /api/orders') {
    need(); await reconcile();
    const rows = user.admin ? q('SELECT * FROM orders ORDER BY id DESC') : q('SELECT * FROM orders WHERE user_id=? ORDER BY id DESC', user.id);
    return rows.map(o => ({ ...o, items: q('SELECT * FROM items WHERE order_id=?', o.id) }));
  }
  if (route === 'POST /api/cancel') {
    need();
    const o = one('SELECT * FROM orders WHERE id=?', Number(body.id));
    if (!o || (!user.admin && o.user_id !== user.id)) fail('Order not found', 404);
    if (!['placed', 'pending'].includes(o.status)) fail('This order can no longer be cancelled here');
    if (o.method === 'razorpay' && o.stripe_id && (await rzp('orders/' + o.stripe_id)).status === 'paid') {
      run("UPDATE orders SET status='paid' WHERE id=?", o.id); fail('This order is already paid');
    }
    if (o.method === 'card' && o.stripe_id) {
      const st = await stripe('checkout/sessions/' + o.stripe_id);
      if (st.payment_status === 'paid') { run("UPDATE orders SET status='paid' WHERE id=?", o.id); fail('This order is already paid'); }
      if (st.status === 'open') await stripe(`checkout/sessions/${o.stripe_id}/expire`, {});
    }
    cancel(o.id); return { ok: true };
  }
  if (route === 'POST /api/admin/status') {
    admin();
    const next = { placed: 'shipped', paid: 'shipped', shipped: 'delivered' };
    const o = one('SELECT * FROM orders WHERE id=?', Number(body.id));
    if (!o || !next[o.status]) fail('Order cannot move forward');
    run('UPDATE orders SET status=? WHERE id=?', next[o.status], o.id); return { ok: true };
  }
  if (route === 'POST /api/admin/product') {
    admin();
    const id = Number(body.id);
    one('SELECT id FROM products WHERE id=?', id) || fail('Product not found', 404);
    if (body.price !== undefined) {
      if (!Number.isInteger(body.price) || body.price < 100) fail('Price must be at least 1');
      run('UPDATE products SET price=? WHERE id=?', body.price, id);
    }
    if (body.images !== undefined) {
      const im = body.images;
      if (!Array.isArray(im) || im.length > 6 || !im.every(u => typeof u === 'string' && u.length < 500 && /^(https:\/\/\S+|\/img\/[\w.-]+)$/.test(u)))
        fail('Images must be https links or /img/ files (max 6)');
      run('UPDATE products SET images=? WHERE id=?', JSON.stringify(im), id);
    }
    return { ok: true };
  }
  if (route === 'POST /api/admin/stock') {
    admin();
    const qty = Number(body.qty);
    if (!Number.isInteger(qty) || qty < 0) fail('Stock must be 0 or more');
    run('UPDATE stock SET qty=? WHERE product_id=? AND size=?', qty, Number(body.id), Number(body.size)); return { ok: true };
  }
  fail('Not found', 404);
}

const files = { '/': ['index.html', 'text/html'], '/app.js': ['app.js', 'text/javascript'], '/hero.js': ['hero.js', 'text/javascript'], '/style.css': ['style.css', 'text/css'] };
createServer(async (req, res) => {
  const path = req.url.split('?')[0];
  res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('X-Frame-Options', 'DENY'); res.setHeader('Referrer-Policy', 'same-origin');
  try {
    if (path.startsWith('/img/')) {
      const type = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', avif: 'image/avif' }[path.split('.').pop()];
      if (!type || !/^\/img\/[\w.-]+$/.test(path) || path.includes('..')) fail('Not found', 404);
      res.setHeader('Content-Type', type); res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.end(await readFile(new URL('./public' + path, import.meta.url)).catch(() => fail('Not found', 404)));
    }
    if (files[path]) {
      res.setHeader('Content-Type', files[path][1] + '; charset=utf-8');
      return res.end(await readFile(new URL('./public/' + files[path][0], import.meta.url)));
    }
    let raw = '';
    for await (const c of req) { raw += c; if (raw.length > (path.endsWith('-webhook') ? 1e6 : 1e4)) fail('Request too large', 413); }
    const hook = { '/api/stripe-webhook': webhook, '/api/razorpay-webhook': rzpHook }[path];
    if (req.method === 'POST' && hook) {
      res.setHeader('Content-Type', 'application/json');
      return res.end(JSON.stringify(hook(req, raw)));
    }
    if (req.method === 'POST' && !req.headers['content-type']?.startsWith('application/json')) fail('Send JSON', 415);
    let body; try { body = JSON.parse(raw || '{}') || {}; } catch { fail('Invalid JSON'); }
    const out = await api(req, res, path, body);
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(out));
  } catch (e) {
    if (!e.code) console.error(e);
    res.statusCode = Number.isInteger(e.code) ? e.code : 500;
    res.end(JSON.stringify({ error: res.statusCode === 500 ? 'Something went wrong' : e.message }));
  }
}).listen(PORT, '0.0.0.0', () => console.log('Shop running at ' + BASE_URL));