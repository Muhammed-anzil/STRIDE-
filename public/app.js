import { Hero, QuickView, mountStageHero, DURATIONS, EASINGS } from './hero.js?v=6';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

/* Keep 'png' until you run optimize_images.py & verify server.js serves .webp as image/webp */
const IMG_EXT = 'png';
const IMG_VER = 'v=5';

let products = [], me = {}, cart = [];
try { cart = JSON.parse(localStorage.cart || '[]'); } catch {}
let wish = []; try { wish = JSON.parse(localStorage.wish || '[]'); } catch {}

let heroCtrl = null, scrollTick = false;
let activeDrawer = null, drawerOpener = null, pendingBagAfterAuth = false;
let scrollTriggers = [];

const G = () => window.gsap || null;
const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');
if (window.gsap && window.ScrollTrigger) window.gsap.registerPlugin(window.ScrollTrigger);

const money = c => {
  const cur = (me.currency || 'inr').toUpperCase();
  return new Intl.NumberFormat(cur === 'INR' ? 'en-IN' : undefined, {
    style: 'currency',
    currency: cur,
    minimumFractionDigits: c % 100 ? 2 : 0,
    maximumFractionDigits: 2
  }).format(c / 100);
};
const toast = m => { $('toast').textContent = m; setTimeout(() => $('toast').textContent = '', 4000); };
async function api(path, body) {
  const r = await fetch('/api/' + path, body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await r.json();
  if (!r.ok) { toast(data.error); throw new Error(data.error || 'Request failed'); }
  return data;
}
const show = html => { $('body').innerHTML = html; $('toast').textContent = ''; if (!$('dlg').open) $('dlg').showModal(); };

const HEART_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.5s-7.5-4.7-9.6-9.1C.8 8 2.8 4.5 6.4 4.5c2 0 3.7 1.1 5.6 3 1.9-1.9 3.6-3 5.6-3 3.6 0 5.6 3.5 4 6.9-2.1 4.4-9.6 9.1-9.6 9.1z"/></svg>';
const TRUST_ITEMS = [
  ['<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3z"/><path d="m9 12 2 2 4-4"/></svg>', '100% Authentic', 'Verified pairs & original boxes'],
  ['<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h11v9H3z"/><path d="M14 10h4l3 3v3h-7z"/><circle cx="7.5" cy="17.5" r="1.8"/><circle cx="17.5" cy="17.5" r="1.8"/></svg>', 'Free Shipping', 'Pan-India delivery, no minimum'],
  ['<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>', 'Easy Returns', '7-day size exchange & returns'],
  ['<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M2 10h20"/><path d="M6 14h4"/></svg>', 'COD & UPI Ready', 'Cash on delivery, cards & Razorpay']
];

const BR = () => [...new Set(products.map(p => p.brand))], CT = () => [...new Set(products.map(p => p.category))];
const getHdrH = () => document.querySelector('header')?.offsetHeight || 68;
const getMaxQty = (productId, size) => {
  const p = products.find(x => x.id == productId);
  const z = p?.sizes.find(s => Number(s.size) === Number(size));
  return z ? Math.min(10, Math.max(0, Number(z.qty) || 0)) : 0;
};
const syncAccountUI = () => {
  const signedIn = !!me.user;
  $('account').textContent = signedIn ? 'Sign out' : 'Sign in';
  const ab = $('accountBtn');
  if (ab) {
    ab.classList.toggle('is-signed-in', signedIn);
    ab.setAttribute('aria-label', signedIn ? `Account (${me.user.email})` : 'Account and sign in');
  }
};
const save = () => {
  localStorage.cart = JSON.stringify(cart);
  $('cartBtn').textContent = `Bag (${cart.reduce((n, i) => n + i.qty, 0)})`;
  const wc = $('wishCount'); if (wc) wc.textContent = wish.length;
};

// Photos live in public/img/<slug>.<ext>, or the admin can set image links per product.
const imgs = p => p.images.length ? p.images : [`/img/${p.slug}.${IMG_EXT}?${IMG_VER}`];
const pic = (p, i = 0, lazy = true) => `<img src="${esc(imgs(p)[i])}" alt="${esc(p.brand + ' ' + p.name)}" data-b="${esc(p.brand)}"${lazy ? ' loading="lazy"' : ' decoding="async"'}>`;
const fallback = b => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#EAE4DA"/><path d="M60 190c0-26 22-30 50-44l40-52c14-8 20 6 34 12l66 24c30 10 54 24 54 52v8H60z" fill="#CFC6B8"/><text x="200" y="250" fill="#14110F" font-family="sans-serif" font-size="22" text-anchor="middle" letter-spacing="4">${b.replace(/[<>&]/g, '').toUpperCase()}</text></svg>`);

/* ===================================================
   MOUNT PERSISTENT RIGHT-SIDE DRAWERS (QuickView, Bag, Account)
   =================================================== */
$('qvMount').innerHTML = QuickView();
if ($('tsQvScrim')) $('tsQvScrim').style.zIndex = '1';
if ($('tsQvDrawer')) $('tsQvDrawer').style.zIndex = '2';

$('bagMount').innerHTML = `<div class="drawer-root" id="bagRoot" aria-hidden="true">
  <div class="drawer-scrim" id="bagScrim"></div>
  <aside class="drawer-panel" id="bagPanel" role="dialog" aria-modal="true" aria-label="Shopping bag" tabindex="-1">
    <div class="drawer-head">
      <span class="drawer-kicker" id="bagKicker">Bag</span>
      <button type="button" class="drawer-close" data-drawer-close aria-label="Close bag">×</button>
    </div>
    <div id="bagBody"></div>
  </aside>
</div>`;
$('acctMount').innerHTML = `<div class="drawer-root" id="acctRoot" aria-hidden="true">
  <div class="drawer-scrim" id="acctScrim"></div>
  <aside class="drawer-panel" id="acctPanel" role="dialog" aria-modal="true" aria-label="Account" tabindex="-1">
    <div class="drawer-head">
      <span class="drawer-kicker" id="acctKicker">Account</span>
      <button type="button" class="drawer-close" data-drawer-close aria-label="Close account">×</button>
    </div>
    <div id="acctBody"></div>
  </aside>
</div>`;

function openSideDrawer(name, opener) {
  heroCtrl?.closeQuickView(false);
  if (activeDrawer && activeDrawer !== name) closeSideDrawer(false);
  const root = $(`${name}Root`);
  const scrim = $(`${name}Scrim`);
  const panel = $(`${name}Panel`);
  if (!root || !panel) return;
  drawerOpener = opener || document.activeElement;
  activeDrawer = name;
  root.classList.add('is-open');
  root.setAttribute('aria-hidden', 'false');
  document.body.classList.add('is-drawer-open');
  if (scrim) scrim.style.zIndex = '1';
  panel.style.zIndex = '2';
  const g = G();
  if (!g || reduceMQ.matches) {
    if (scrim) scrim.style.opacity = '1';
    panel.style.transform = 'translate3d(0,0,0)';
  } else {
    g.killTweensOf([scrim, panel]);
    g.fromTo(scrim, { opacity: 0 }, { opacity: 1, duration: 0.34, ease: 'power2.out', overwrite: true });
    g.set(panel, { x: 0, xPercent: 100 });
    g.to(panel, { x: 0, xPercent: 0, duration: DURATIONS.drawer, ease: EASINGS.drawer, overwrite: true });
  }
  setTimeout(() => panel.querySelector('.drawer-close')?.focus(), 50);
}

function closeSideDrawer(restoreFocus = true) {
  if (!activeDrawer) return;
  const name = activeDrawer;
  activeDrawer = null;
  const root = $(`${name}Root`);
  const scrim = $(`${name}Scrim`);
  const panel = $(`${name}Panel`);
  document.body.classList.remove('is-drawer-open');
  const finish = () => {
    root?.classList.remove('is-open');
    root?.setAttribute('aria-hidden', 'true');
    if (restoreFocus && drawerOpener && typeof drawerOpener.focus === 'function') drawerOpener.focus();
  };
  const g = G();
  if (!g || reduceMQ.matches) {
    if (scrim) scrim.style.opacity = '0';
    if (panel) panel.style.transform = 'translate3d(100%,0,0)';
    finish();
    return;
  }
  g.killTweensOf([scrim, panel]);
  g.to(scrim, { opacity: 0, duration: 0.24, ease: 'power2.in', overwrite: true });
  g.to(panel, { x: 0, xPercent: 100, duration: 0.36, ease: 'power3.in', overwrite: true, onComplete: finish });
}

/* ===================================================
   SLIDE-IN BAG DRAWER
   =================================================== */
function renderBagBody() {
  const count = cart.reduce((n, i) => n + i.qty, 0);
  $('bagKicker').textContent = count ? `Bag (${count})` : 'Bag';
  if (!cart.length) {
    $('bagBody').innerHTML = `<div class="bag-empty">
      <p>Your bag is empty. Add a pair from the archive to get started.</p>
      <a class="btn" href="#/shop" data-drawer-close>Browse collection</a>
    </div>`;
    return;
  }
  const subtotal = cart.reduce((t, i) => t + i.price * i.qty, 0);
  const rows = cart.map((i, n) => {
    const p = products.find(x => x.id === i.id);
    const maxQty = getMaxQty(i.id, i.size);
    const overStock = i.qty > maxQty;
    const warn = maxQty === 0
      ? '<p class="bag-warn">Currently out of stock. Remove to continue.</p>'
      : overStock ? `<p class="bag-warn">Only ${maxQty} left in UK ${i.size}.</p>` : '';
    const imgSrc = p ? esc(imgs(p)[0]) : fallback('Stride');
    return `<div class="bag-item">
      <div class="bag-thumb"><img src="${imgSrc}" alt="${esc(i.name)}" data-b="${esc(p?.brand || 'Stride')}"></div>
      <div class="bag-item-info">
        <strong>${esc(i.name)}</strong>
        <p class="bag-item-meta">UK ${i.size} · ${money(i.price)} each</p>
        ${warn}
        <div class="bag-item-row">
          <div class="qty-step" role="group" aria-label="Quantity for ${esc(i.name)}">
            <button type="button" data-qty-step="-1" data-idx="${n}" aria-label="Decrease quantity">−</button>
            <span>${i.qty}</span>
            <button type="button" data-qty-step="1" data-idx="${n}" aria-label="Increase quantity"${i.qty >= maxQty ? ' disabled' : ''}>+</button>
          </div>
          <span class="bag-item-price">${money(i.price * i.qty)}</span>
        </div>
        <button type="button" class="bag-rm" data-remove="${n}">Remove</button>
      </div>
    </div>`;
  }).join('');

  $('bagBody').innerHTML = `<div class="bag-list">${rows}</div>
    <div class="bag-summary">
      <div class="bag-sum-row"><span>Subtotal</span><span>${money(subtotal)}</span></div>
      <div class="bag-sum-row"><span>Shipping</span><span>Free</span></div>
      <div class="bag-sum-row total"><span>Total</span><span>${money(subtotal)}</span></div>
    </div>
    <form id="pay" class="drawer-form">
      <label>Full name<input name="name" placeholder="Your full name" autocomplete="name" required></label>
      <label>Phone<input name="phone" type="tel" placeholder="10-digit mobile number" autocomplete="tel" required></label>
      <label>Delivery address<textarea name="address" placeholder="House / street, city, state, PIN code" required></textarea></label>
      <label>Payment method<select name="method">
        <option value="cod">Cash on delivery</option>
        ${me.rzpKey ? '<option value="razorpay">UPI, cards, netbanking (Razorpay)</option>' : ''}
        ${me.card ? '<option value="card">Card (Stripe)</option>' : ''}
      </select></label>
      <button type="submit" class="drawer-submit">${me.user ? 'Place order' : 'Sign in to place order'}</button>
    </form>`;
}

function cartView(opener) {
  renderBagBody();
  openSideDrawer('bag', opener);
}

/* ===================================================
   SLIDE-IN ACCOUNT / LOGIN / SIGNUP DRAWER
   =================================================== */
function renderAccountDrawer(mode = 'login', note = '') {
  if (me.user) {
    $('acctKicker').textContent = 'Account';
    $('acctBody').innerHTML = `${note ? `<p class="acct-note">${esc(note)}</p>` : ''}
      <div class="acct-card">
        <small class="drawer-kicker">Signed in as</small>
        <p class="acct-email">${esc(me.user.email)}</p>
        ${me.user.admin ? '<span class="acct-badge">Admin</span>' : ''}
      </div>
      <div class="acct-actions">
        <button type="button" id="acctOrdersBtn">${me.user.admin ? 'Orders & inventory admin' : 'View my orders'}</button>
        <button type="button" class="ghost" id="acctLogoutBtn">Sign out</button>
      </div>`;
    return;
  }

  $('acctKicker').textContent = mode === 'register' ? 'Create account' : 'Sign in';
  const noteHtml = note ? `<p class="acct-note">${esc(note)}</p>` : '';
  const formHtml = mode === 'register'
    ? `<form id="authRegisterForm" class="drawer-form" novalidate>
        <label>Email<input name="email" type="email" placeholder="you@example.com" autocomplete="email" required></label>
        <label>Password (8+ characters)<div class="pw-wrap"><input name="password" type="password" minlength="8" placeholder="Create password" autocomplete="new-password" required><button type="button" class="pw-toggle" data-pw-toggle aria-label="Show password">Show</button></div></label>
        <label>Confirm password<div class="pw-wrap"><input name="confirm" type="password" minlength="8" placeholder="Re-enter password" autocomplete="new-password" required><button type="button" class="pw-toggle" data-pw-toggle aria-label="Show password">Show</button></div></label>
        <button type="submit" class="drawer-submit">Create account</button>
      </form>`
    : `<form id="authLoginForm" class="drawer-form">
        <label>Email<input name="email" type="email" placeholder="you@example.com" autocomplete="email" required></label>
        <label>Password<div class="pw-wrap"><input name="password" type="password" minlength="8" placeholder="Your password" autocomplete="current-password" required><button type="button" class="pw-toggle" data-pw-toggle aria-label="Show password">Show</button></div></label>
        <button type="submit" class="drawer-submit">Sign in</button>
      </form>`;

  $('acctBody').innerHTML = `${noteHtml}
    <div class="acct-tabs" role="tablist" aria-label="Account access">
      <button type="button" class="acct-tab${mode === 'login' ? ' is-on' : ''}" role="tab" aria-selected="${mode === 'login'}" data-auth-tab="login">Sign in</button>
      <button type="button" class="acct-tab${mode === 'register' ? ' is-on' : ''}" role="tab" aria-selected="${mode === 'register'}" data-auth-tab="register">Create account</button>
    </div>
    <p class="acct-error" id="acctError" role="alert"></p>
    ${formHtml}`;
}

function authView(mode = 'login', note = '', opener = null) {
  renderAccountDrawer(mode, note);
  openSideDrawer('acct', opener);
}

/* ===================================================
   CATALOG, PRODUCT, ORDERS & SCROLL REVEALS
   =================================================== */
function card(p) {
  const on = p.sizes.filter(z => z.qty);
  return `<article class="card" data-id="${p.id}"><a href="#/p/${p.id}" class="ph">${pic(p)}${p.is_new ? '<em>New</em>' : ''}</a>
    <button class="wl${wish.includes(p.id) ? ' on' : ''}" data-wish="${p.id}" aria-label="Save to wishlist" aria-pressed="${wish.includes(p.id) ? 'true' : 'false'}">${HEART_SVG}</button>
    <small>${esc(p.brand)}</small><h3><a href="#/p/${p.id}">${esc(p.name)}</a></h3><b>${money(p.price)}</b>
    <div class="sz">${p.sizes.map(z => `<button class="chip${z === on[0] ? ' on' : ''}" data-size="${z.size}" ${z.qty ? '' : 'disabled'}>${z.size}</button>`).join('')}</div>
    <div class="row"><button data-add="${p.id}" ${on.length ? '' : 'disabled'}>${on.length ? 'Add to bag' : 'Sold out'}</button><button class="text-btn" data-quick="${p.id}">Quick view</button></div></article>`;
}
function detail(p) {
  const on = p.sizes.filter(z => z.qty), left = on.reduce((n, z) => n + z.qty, 0);
  return `<div class="gal"><div class="ph big">${pic(p)}</div>${imgs(p).length > 1 ? `<div class="thumbs">${imgs(p).map((_, i) => `<button data-thumb="${i}" aria-label="Photo ${i + 1}">${pic(p, i)}</button>`).join('')}</div>` : ''}</div>
    <div class="info"><small>${esc(p.brand)} · ${esc(p.category)}</small><h1>${esc(p.name)}</h1><b class="price">${money(p.price)}</b><p>${esc(p.about)}</p>
    <p class="stock">${left ? (left < 15 ? `Only ${left} pairs left` : 'In stock') : 'Sold out'}</p>
    <div class="sz">${p.sizes.map(z => `<button class="chip${z === on[0] ? ' on' : ''}" data-size="${z.size}" ${z.qty ? '' : 'disabled'}>UK ${z.size}</button>`).join('')}</div>
    <div class="row"><input type="number" min="1" max="10" value="1" aria-label="Quantity"><button data-add="${p.id}" ${left ? '' : 'disabled'}>${left ? 'Add to bag' : 'Sold out'}</button>
    <button class="text-btn" data-wish="${p.id}" data-wish-style="text">${wish.includes(p.id) ? 'Saved' : 'Save pair'}</button></div></div>`;
}
function home() {
  const newDrops = products.filter(p => p.is_new);
  const trending = products.filter(p => p.featured).slice(0, 8);
  const trust = TRUST_ITEMS.map(([ico, title, sub]) => `<div class="trust-item"><div class="trust-ico" aria-hidden="true">${ico}</div><div><strong>${title}</strong><span>${sub}</span></div></div>`).join('');
  const brands = BR().map(b => `<a class="brand-mark bm-${b.toLowerCase().replace(/[^a-z0-9]+/g, '-')}" href="#/shop?brand=${encodeURIComponent(b)}">${esc(b)}</a>`).join('');
  return `${Hero(products, money, imgs)}
    <section class="trust" aria-label="Store guarantees"><div class="trust-grid">${trust}</div></section>
    <section class="brands" id="brands" aria-label="Shop by brand"><div class="brand-grid">${brands}</div></section>
    <section class="pad light" id="new-drops"><div class="sec-head"><h2>New drops</h2><a href="#/shop?new=1">View all new</a></div><div class="grid">${newDrops.map(card).join('')}</div></section>
    <section class="pad light" id="trending"><div class="sec-head"><h2>Trending</h2><a href="#/shop">Shop all ${products.length}</a></div><div class="grid">${trending.map(card).join('')}</div></section>
    <section class="pad light" id="categories"><div class="sec-head"><h2>Categories</h2></div><div class="cats">${CT().map(c => `<a href="#/shop?cat=${encodeURIComponent(c)}">${pic(products.find(p => p.category === c))}<span>${esc(c)}</span></a>`).join('')}</div></section>
    <section class="promo"><div><h2>Every pair, curated.</h2><p>Browse all ${products.length} releases by brand, size, or price.</p></div><a class="btn" href="#/shop">Explore shop</a></section>`;
}
function shop(qs) {
  const g = k => qs.get(k) || '', f = { brand: g('brand'), cat: g('cat'), size: g('size'), max: Number(g('max')) || 0, q: g('q').toLowerCase(), sort: g('sort'), fresh: g('new') };
  const list = products.filter(p => (!f.brand || p.brand === f.brand) && (!f.cat || p.category === f.cat) && (!f.max || p.price <= f.max * 100)
    && (!f.size || p.sizes.some(z => z.size == f.size && z.qty)) && (!f.fresh || p.is_new) && `${p.brand} ${p.name} ${p.category}`.toLowerCase().includes(f.q));
  list.sort((a, b) => f.sort === 'low' ? a.price - b.price : f.sort === 'high' ? b.price - a.price : f.sort === 'new' ? b.id - a.id : b.featured - a.featured);
  const opt = (v, cur, label = v) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(label)}</option>`;
  return `<section class="pad light"><h2>${f.fresh ? 'New drops' : 'Shop all'}</h2><form id="flt" class="flt">
    <input type="search" name="q" value="${esc(g('q'))}" placeholder="Search shoes" aria-label="Search">
    <select name="brand" aria-label="Brand"><option value="">All brands</option>${BR().map(b => opt(b, f.brand)).join('')}</select>
    <select name="cat" aria-label="Category"><option value="">All categories</option>${CT().map(c => opt(c, f.cat)).join('')}</select>
    <select name="size" aria-label="Size"><option value="">Any size</option>${[6, 7, 8, 9, 10, 11].map(s => opt(s, f.size, 'UK ' + s)).join('')}</select>
    <select name="max" aria-label="Price"><option value="">Any price</option>${[5000, 10000, 15000, 20000].map(v => opt(v, f.max, 'Under ₹' + v.toLocaleString('en-IN'))).join('')}</select>
    <select name="sort" aria-label="Sort">${[['', 'Featured'], ['new', 'Newest'], ['low', 'Price: low to high'], ['high', 'Price: high to low']].map(([v, l]) => opt(v, f.sort, l)).join('')}</select>
    ${f.fresh ? '<input type="hidden" name="new" value="1">' : ''}<button>Filter</button></form>
    <p>${list.length} shoe${list.length === 1 ? '' : 's'}</p><div class="grid">${list.map(card).join('') || '<p>No shoes match. Try clearing a filter.</p>'}</div></section>`;
}
function product(id) {
  const p = products.find(x => x.id == id);
  if (!p) return '<section class="pad light"><h2>Product not found</h2><a class="btn" href="#/shop">Back to shop</a></section>';
  const rel = [...products.filter(x => x.id !== p.id && (x.category === p.category || x.brand === p.brand)), ...products.filter(x => x.id !== p.id && x.featured)]
    .filter((x, i, all) => all.indexOf(x) === i).slice(0, 4);
  return `<section class="pad light"><div class="pd" data-id="${p.id}">${detail(p)}</div></section>${rel.length ? `<section class="pad light"><h2>Related pairs</h2><div class="grid">${rel.map(card).join('')}</div></section>` : ''}`;
}

function clearScrollReveals() {
  scrollTriggers.forEach(st => st?.kill?.());
  scrollTriggers = [];
}

function initScrollReveals() {
  clearScrollReveals();
  const g = G();
  if (!g || !window.ScrollTrigger || reduceMQ.matches) return;
  const groups = [
    ['.trust-grid', '.trust-item', 0.08],
    ['.brand-grid', '.brand-mark', 0.04],
    ['#new-drops .grid', '#new-drops .card', 0.06],
    ['#trending .grid', '#trending .card', 0.06],
    ['#categories .cats', '#categories .cats a', 0.05]
  ];
  groups.forEach(([wrapSel, itemSel, stagger]) => {
    const wrap = document.querySelector(wrapSel);
    const els = document.querySelectorAll(itemSel);
    if (!wrap || !els.length) return;
    const tween = g.from(els, {
      y: 22,
      opacity: 0,
      duration: 0.62,
      stagger,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
      scrollTrigger: { trigger: wrap, start: 'top 92%', once: true }
    });
    if (tween.scrollTrigger) scrollTriggers.push(tween.scrollTrigger);
  });
  const promo = document.querySelector('.promo');
  if (promo) {
    const pt = g.from(promo, {
      y: 20,
      opacity: 0,
      duration: 0.7,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
      scrollTrigger: { trigger: promo, start: 'top 92%', once: true }
    });
    if (pt.scrollTrigger) scrollTriggers.push(pt.scrollTrigger);
  }
  requestAnimationFrame(() => window.ScrollTrigger.refresh());
}

function updateScrollFX() {
  document.documentElement.style.setProperty('--hdr-h', getHdrH() + 'px');
  const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  const bar = $('prog'); if (bar) bar.style.transform = `scaleX(${Math.min(1, scrollY / max)})`;
  document.body.classList.toggle('is-scrolled', scrollY > 40);
}

function route(top) {
  heroCtrl?.destroy();
  heroCtrl = null;
  clearScrollReveals();
  const [path, query = ''] = location.hash.slice(1).split('?'), m = /^\/p\/(\d+)$/.exec(path);
  const isHomeView = !m && path !== '/shop';
  document.body.classList.toggle('is-home', isHomeView);
  $('view').innerHTML = !products.length ? '' : m ? product(m[1]) : path === '/shop' ? shop(new URLSearchParams(query)) : home();
  if ($('showcase')) {
    heroCtrl = mountStageHero({
      products,
      getWish: () => wish,
      money,
      imgs,
      heartSvg: HEART_SVG,
      onBeforeOpenQv: () => closeSideDrawer(false)
    });
  }
  initScrollReveals();
  updateScrollFX();
  if (top) {
    const t = ['brands', 'categories', 'new-drops', 'trending'].includes(path.slice(1)) ? $(path.slice(1)) : null;
    t ? t.scrollIntoView() : scrollTo({ top: 0, behavior: 'instant' });
  }
}

const applyFilter = d => { const p = new URLSearchParams(); for (const [k, v] of Object.entries(d)) if (v) p.set(k, v); const q = p.toString(); location.hash = '#/shop' + (q ? '?' + q : ''); };
const wishView = () => show(`<h2>Saved pairs</h2>${wish.length ? `<div class="grid one">${products.filter(p => wish.includes(p.id)).map(card).join('')}</div>` : '<p>Nothing saved yet. Tap the heart on any shoe.</p>'}`);
function renderSearchList(q = '') {
  const s = q.trim().toLowerCase();
  const hits = products.filter(p => !s || `${p.brand} ${p.name} ${p.category}`.toLowerCase().includes(s)).slice(0, 8);
  const box = $('searchRes');
  if (!box) return;
  box.innerHTML = hits.length
    ? hits.map(p => `<a class="sr-item" href="#/p/${p.id}" data-sr><img src="${esc(imgs(p)[0])}" alt="${esc(p.name)}" data-b="${esc(p.brand)}"><div><small>${esc(p.brand)} · ${esc(p.category)}</small><strong>${esc(p.name)}</strong></div><b>${money(p.price)}</b></a>`).join('')
    : '<p>No matching shoes found.</p>';
}
function searchView() {
  show(`<h2>Search</h2><form id="srch"><input id="searchInput" class="search-bar" type="search" name="q" placeholder="Search Nike, Jordan, Samba, Running..." aria-label="Search shoes" autocomplete="off"></form><div id="searchRes" class="search-res"></div>`);
  renderSearchList('');
  setTimeout(() => $('searchInput')?.focus(), 20);
}

async function ordersView() {
  if (!me.user) return authView('login', 'Sign in or create an account to view your orders.');
  closeSideDrawer(false);
  const list = await api('orders');
  const stock = me.user.admin ? `<h3>Stock</h3><form id="stock"><select name="id">${products.map(p => `<option value="${p.id}">${esc(p.brand + ' ' + p.name)}</option>`).join('')}</select>
    <input name="size" type="number" min="6" max="11" placeholder="Size" required><input name="qty" type="number" min="0" placeholder="Quantity" required><button>Save stock</button></form><h3>Product details</h3><form id="prod"><select name="id">${products.map(p => `<option value="${p.id}">${esc(p.brand + ' ' + p.name)}</option>`).join('')}</select>
    <input name="price" type="number" min="1" placeholder="New price in rupees (optional)"><textarea name="images" placeholder="Photo links, one per line (https://... or /img/file.webp)"></textarea><button>Save product</button></form>` : '';
  show(`<h2>Orders</h2>${list.map(o => `<p><b>#${o.id}: ${o.status}</b>, ${money(o.total)}<br>${o.items.map(i => `${esc(i.name)} size ${i.size} × ${i.qty}`).join(', ')}<br>
    ${me.user.admin ? `${esc(o.name)}, ${esc(o.phone)}, ${esc(o.address)}<br>` : ''}
    ${o.status === 'pending' && o.method === 'razorpay' ? `<button data-pay="${o.id}">Pay now</button>` : ''}
    ${['placed', 'pending'].includes(o.status) ? `<button data-cancel="${o.id}">Cancel order</button>` : ''}
    ${me.user.admin && ['placed', 'paid', 'shipped'].includes(o.status) ? `<button data-next="${o.id}">Mark ${o.status === 'shipped' ? 'delivered' : 'shipped'}</button>` : ''}</p>`).join('') || '<p>No orders yet.</p>'}${stock}`);
}

const loadRzp = () => window.Razorpay ? Promise.resolve() : new Promise((ok, no) => {
  const s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js'; s.onload = ok;
  s.onerror = () => no(new Error('Could not load the payment window. Check your internet connection.')); document.head.append(s);
});
async function payRzp(o, who) {
  try { await loadRzp(); } catch (e) { toast(e.message); return ordersView(); }
  new window.Razorpay({ key: me.rzpKey, order_id: o.order_id, amount: o.amount, currency: o.currency, name: 'Stride', description: 'Order #' + o.id,
    prefill: { name: who.name, contact: who.phone, email: me.user.email },
    handler: async r => { try { await api('razorpay/verify', { id: o.id, ...r }); toast('Payment received'); } catch {} await refresh(); ordersView(); },
    modal: { ondismiss: () => { toast('Payment not finished. Open Orders to pay or cancel.'); ordersView(); } } }).open();
}

async function refresh(top = false) {
  me = await api('me');
  products = await api('products');
  syncAccountUI();
  route(top);
  save();
}

document.addEventListener('click', async e => {
  const el = e.target;
  if (el.id === 'bagScrim' || el.id === 'acctScrim' || el.closest('[data-drawer-close]')) {
    return closeSideDrawer();
  }
  if (el.closest('[data-sr]')) return $('dlg').close();

  const authTab = el.closest('[data-auth-tab]');
  if (authTab) {
    renderAccountDrawer(authTab.dataset.authTab);
    return $('acctPanel')?.querySelector('input[name="email"]')?.focus();
  }
  const pwToggle = el.closest('[data-pw-toggle]');
  if (pwToggle) {
    const inp = pwToggle.parentElement.querySelector('input');
    const showPw = inp.type === 'password';
    inp.type = showPw ? 'text' : 'password';
    pwToggle.textContent = showPw ? 'Hide' : 'Show';
    pwToggle.setAttribute('aria-label', showPw ? 'Hide password' : 'Show password');
    return;
  }

  const qtyBtn = el.closest('[data-qty-step]');
  if (qtyBtn) {
    const idx = Number(qtyBtn.dataset.idx);
    const delta = Number(qtyBtn.dataset.qtyStep);
    const item = cart[idx];
    if (!item) return;
    const maxQty = getMaxQty(item.id, item.size);
    const next = item.qty + delta;
    if (next < 1) {
      cart.splice(idx, 1);
    } else if (next > maxQty) {
      return toast(maxQty > 0 ? `Only ${maxQty} left in UK ${item.size}` : 'Out of stock');
    } else {
      item.qty = next;
    }
    save();
    return renderBagBody();
  }

  const addBtn = el.closest('[data-add]');
  if (addBtn) {
    const box = addBtn.closest('[data-id]'), p = products.find(x => x.id == addBtn.dataset.add), chip = box.querySelector('.chip.on');
    if (!chip) return toast('Choose a size');
    const size = Number(chip.dataset.size);
    const maxQty = getMaxQty(p.id, size);
    if (maxQty <= 0) return toast('This size is currently sold out');
    const reqQty = Math.min(10, Math.max(1, Math.floor(Number(box.querySelector('input[type=number]')?.value) || 1)));
    const found = cart.find(i => i.id === p.id && i.size === size);
    const curQty = found ? found.qty : 0;
    if (curQty >= maxQty) return toast(`Max stock (${maxQty}) already in bag for UK ${size}`);
    const newQty = Math.min(maxQty, curQty + reqQty);
    if (found) found.qty = newQty;
    else cart.push({ id: p.id, size, qty: newQty, name: `${p.brand} ${p.name}`, price: p.price });
    save();
    const fromQv = !!addBtn.closest('#tsQvRoot');
    if ($('dlg').open) $('dlg').close();
    if (fromQv) {
      heroCtrl?.closeQuickView(false);
      cartView(addBtn);
    }
    toast(curQty + reqQty > maxQty ? `Added max available (${maxQty}) for UK ${size}` : `Added ${p.name} (UK ${size}) to bag`);
    return;
  }

  const sz = el.closest('[data-size]');
  if (sz) return sz.parentElement.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === sz));
  const qv = el.closest('[data-quick]');
  if (qv) return show(`<div class="pd" data-id="${qv.dataset.quick}">${detail(products.find(x => x.id == qv.dataset.quick))}</div>`);
  const th = el.closest('[data-thumb]');
  if (th) return th.closest('.gal').querySelector('.big img').src = th.querySelector('img').src;
  const wb = el.closest('[data-wish]');
  if (wb) {
    const id = Number(wb.dataset.wish);
    wish = wish.includes(id) ? wish.filter(x => x !== id) : [...wish, id];
    localStorage.wish = JSON.stringify(wish);
    const on = wish.includes(id);
    document.querySelectorAll(`[data-wish="${id}"]`).forEach(btn => {
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', String(on));
      if (btn.dataset.wishStyle === 'text') btn.textContent = on ? 'Saved' : 'Save pair';
    });
    return save();
  }
  const rm = el.closest('[data-remove]');
  if (rm) { cart.splice(Number(rm.dataset.remove), 1); save(); return renderBagBody(); }
  const cn = el.closest('[data-cancel]');
  if (cn) { await api('cancel', { id: cn.dataset.cancel }); await refresh(); return ordersView(); }
  const py = el.closest('[data-pay]');
  if (py) { const o = (await api('orders')).find(x => x.id == py.dataset.pay); $('dlg').close(); return payRzp({ id: o.id, order_id: o.stripe_id, amount: o.total, currency: me.currency.toUpperCase() }, o); }
  const nx = el.closest('[data-next]');
  if (nx) { await api('admin/status', { id: nx.dataset.next }); return ordersView(); }

  if (el.closest('#searchBtn')) return searchView();
  if (el.closest('#cartBtn')) return cartView(el.closest('#cartBtn'));
  if (el.closest('#ordersBtn')) return ordersView();
  if (el.closest('#wishBtn')) return wishView();
  if (el.closest('#acctOrdersBtn')) return ordersView();
  if (el.closest('#close')) return $('dlg').close();
  if (el.closest('#accountBtn')) return authView('login', '', el.closest('#accountBtn'));
  if (el.closest('#acctLogoutBtn')) {
    await api('logout', {});
    await refresh();
    closeSideDrawer(false);
    return toast('Signed out');
  }
  if (el.closest('#account')) {
    if (!me.user) return authView('login', '', el.closest('#account'));
    await api('logout', {});
    await refresh();
    return toast('Signed out');
  }
});

document.addEventListener('input', e => {
  if (e.target.id === 'searchInput') renderSearchList(e.target.value);
  if (e.target.closest('#authLoginForm,#authRegisterForm')) {
    const err = $('acctError'); if (err) err.textContent = '';
  }
});

document.addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, data = Object.fromEntries(new FormData(f));
  if (f.id === 'flt') return applyFilter(data);
  if (f.id === 'srch') { $('dlg').close(); return applyFilter({ q: data.q }); }

  const button = e.submitter; if (button) button.disabled = true;
  try {
    if (f.id === 'authLoginForm') {
      const errEl = $('acctError');
      if (errEl) errEl.textContent = '';
      try {
        await api('login', { email: data.email.trim(), password: data.password });
        await refresh();
        if (pendingBagAfterAuth) {
          pendingBagAfterAuth = false;
          toast('Signed in — ready to place your order');
          cartView();
        } else {
          renderAccountDrawer('login');
          toast('Signed in');
        }
      } catch (err) {
        if (errEl) errEl.textContent = err.message || 'Sign in failed';
      }
      return;
    }
    if (f.id === 'authRegisterForm') {
      const errEl = $('acctError');
      if (errEl) errEl.textContent = '';
      if ((data.password || '').length < 8) {
        if (errEl) errEl.textContent = 'Password must be at least 8 characters.';
        return;
      }
      if (data.password !== data.confirm) {
        if (errEl) errEl.textContent = 'Passwords do not match.';
        return;
      }
      try {
        await api('register', { email: data.email.trim(), password: data.password });
        await refresh();
        if (pendingBagAfterAuth) {
          pendingBagAfterAuth = false;
          toast('Account created — ready to place your order');
          cartView();
        } else {
          renderAccountDrawer('login');
          toast('Account created');
        }
      } catch (err) {
        if (errEl) errEl.textContent = err.message || 'Could not create account';
      }
      return;
    }
    if (f.id === 'prod') {
      const im = data.images.split('\n').map(x => x.trim()).filter(Boolean);
      await api('admin/product', { id: Number(data.id), price: data.price ? Math.round(Number(data.price) * 100) : undefined, images: im.length ? im : undefined });
      await refresh(); toast('Product saved');
    }
    if (f.id === 'stock') { await api('admin/stock', data); await refresh(); toast('Stock saved'); }
    if (f.id === 'pay') {
      if (!me.user) {
        pendingBagAfterAuth = true;
        return authView('login', 'Sign in or create an account to complete your order.');
      }
      for (const item of cart) {
        const maxQty = getMaxQty(item.id, item.size);
        if (item.qty > maxQty) {
          toast(`Adjust quantity for ${item.name} (UK ${item.size}): only ${maxQty} left`);
          return;
        }
      }
      const r = await api('checkout', { ...data, cart });
      cart = []; save();
      closeSideDrawer(false);
      if (r.url) return location.assign(r.url);
      if (r.rzp) { await refresh(); return payRzp(r.rzp, data); }
      await refresh(); await ordersView(); toast('Order placed');
    }
  } finally { if (button) button.disabled = false; }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && activeDrawer) {
    e.preventDefault();
    closeSideDrawer();
  }
});
addEventListener('hashchange', () => route(true));
addEventListener('scroll', () => { if (!scrollTick) { scrollTick = true; requestAnimationFrame(() => { scrollTick = false; updateScrollFX(); }); } }, { passive: true });
addEventListener('resize', updateScrollFX, { passive: true });
document.addEventListener('error', e => {
  const i = e.target;
  if (i.tagName !== 'IMG') return;
  if (i.src.includes('.webp') && !i.dataset.pngTried) {
    i.dataset.pngTried = '1';
    i.src = i.src.replace(/\.webp(\?|$)/, '.png$1');
    return;
  }
  if (!i.dataset.fb) {
    i.dataset.fb = '1';
    i.src = fallback(i.dataset.b || 'Stride');
  }
}, true);
document.addEventListener('change', e => { if (e.target.form?.id === 'flt') applyFilter(Object.fromEntries(new FormData(e.target.form))); });

await refresh(true);
const params = new URLSearchParams(location.search);
if (params.has('paid') || params.has('orders')) ordersView();