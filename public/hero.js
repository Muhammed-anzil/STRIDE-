const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/* ===================================================
   CONSTANTS: TONES, DURATIONS & EASINGS
   =================================================== */
export const DEFAULT_TONE = '#F2EDE4';

export const TONES = [
  { slug: 'air-force-1-07', color: 'Triple White', swatch: '#F0ECE4', tone: '#EDE9E2' },
  { slug: 'superstar', color: 'Cloud White', swatch: '#EAE7E0', tone: '#E8E5DF' },
  { slug: 'club-c-85', color: 'Chalk Cream', swatch: '#E7DFD0', tone: '#EAE3D6' },
  { slug: 'chuck-taylor-all-star', color: 'Parchment', swatch: '#E5D8CA', tone: '#EDE1D8' },
  { slug: 'ultraboost-light', color: 'Crystal White', swatch: '#DCE3EA', tone: '#E3E8EE' },
  { slug: 'gel-kayano-14', color: 'Metallic Silver', swatch: '#C6CCD3', tone: '#E0E4E7' },
  { slug: '574', color: 'Core Grey', swatch: '#989CA3', tone: '#DFDFDC' },
  { slug: '6-inch-premium-boot', color: 'Wheat Nubuck', swatch: '#C68C3D', tone: '#EADBC3' },
  { slug: 'pegasus-41', color: 'Signal Orange', swatch: '#DC6540', tone: '#F0DCD2' },
  { slug: 'air-jordan-1-high', color: 'Chicago Red', swatch: '#BC3236', tone: '#EDD5D3' },
  { slug: 'suede-classic', color: 'Peacoat Navy', swatch: '#2E4F7D', tone: '#D6DEE8' },
  { slug: 'adilette', color: 'Royal Navy', swatch: '#3A5F8F', tone: '#D8E1EC' },
  { slug: 'dunk-low', color: 'Black / White', swatch: '#353740', tone: '#E4E2DF' },
  { slug: 'chuck-70-high', color: 'Obsidian Canvas', swatch: '#2A2C34', tone: '#DEDCD8' },
  { slug: 'old-skool', color: 'Classic Black', swatch: '#25272F', tone: '#DCDCD8' },
  { slug: 'samba-og', color: 'Black / Gum', swatch: '#3D3128', tone: '#E5DCD0' },
  { slug: 'metcon-9', color: 'Matte Black', swatch: '#212229', tone: '#DAD7D2' },
  { slug: 'victori-one', color: 'Triple Black', swatch: '#18191E', tone: '#E1D8DA' }
];

export const DURATIONS = {
  bloom: 0.9,
  wordOut: 0.34,
  wordIn: 0.62,
  wordStagger: 0.032,
  captionOut: 0.22,
  captionIn: 0.56,
  charStagger: 0.02,
  odometer: 0.58,
  shoeOut: 0.42,
  shoeIn: 0.82,
  drawer: 0.5,
  reducedFade: 0.26,
  introTotal: 2.0,
  autoSlide: 2000
};

export const EASINGS = {
  bloom: 'power3.inOut',
  wordOut: 'power2.in',
  wordIn: 'power3.out',
  textIn: 'power3.out',
  shoeOut: 'power2.in',
  shoeIn: 'back.out(1.35)',
  odometer: 'power3.inOut',
  drawer: 'power3.out',
  idle: 'sine.inOut'
};

function orderStageItems(products) {
  const ordered = TONES.map(meta => {
    const p = products.find(x => x.slug === meta.slug);
    return p ? { p, meta } : null;
  }).filter(Boolean);
  for (const p of products) {
    if (!ordered.some(x => x.p.id === p.id)) {
      ordered.push({
        p,
        meta: { slug: p.slug, color: p.brand, swatch: '#3A3532', tone: DEFAULT_TONE }
      });
    }
  }
  return ordered;
}

function splitMaskedChars(text, cls = 'ts-ch') {
  return String(text).split(' ').map(word =>
    `<span class="ts-word">${[...word].map(ch =>
      `<span class="ts-mask"><span class="${cls}">${esc(ch)}</span></span>`
    ).join('')}</span>`
  ).join('<span class="ts-space">&nbsp;</span>');
}

function buildOdometerStrip() {
  return Array.from({ length: 10 }, (_, d) => `<span class="ts-digit">${d}</span>`).join('');
}

/* ===================================================
   COMPONENT 1: BackgroundWord
   =================================================== */
export function BackgroundWord(brand) {
  const upper = brand.toUpperCase();
  const len = upper.replace(/\s+/g, '').length;
  const wordCls = len >= 10 ? ' is-long' : len >= 8 ? ' is-mid' : '';
  return `<div class="ts-word-layer${wordCls}" id="tsBgWord" aria-hidden="true">
    <div class="ts-word-parallax" id="tsWordParallax">
      <div class="ts-word-inner" id="tsWordInner">${splitMaskedChars(upper, 'ts-wch')}</div>
    </div>
  </div>`;
}

/* ===================================================
   COMPONENT 2: Stage
   =================================================== */
export function Stage(first, imgs) {
  const { p, meta } = first;
  const src = esc(imgs(p)[0]);
  const alt = esc(`${p.brand} ${p.name} in ${meta.color}`);
  return `<div class="ts-stage" id="tsStage">
    <div class="ts-shoe-rig" id="tsShoeRig">
      <div class="ts-shoe-out-layer" id="tsShoeOut" aria-hidden="true"></div>
      <div class="ts-shoe-current" id="tsShoeCurrent">
        <div class="ts-shoe-float" id="tsShoeFloat">
          <div class="ts-shoe-tilt" id="tsShoeTilt">
            <img id="tsShoeImg" src="${src}" alt="${alt}" data-b="${esc(p.brand)}" draggable="false" decoding="async" fetchpriority="high">
          </div>
        </div>
      </div>
      <div class="ts-shadow" id="tsShadow" aria-hidden="true"></div>
    </div>
  </div>`;
}

/* ===================================================
   COMPONENT 3: Caption
   =================================================== */
export function Caption(first, total, money) {
  const { p } = first;
  const totalStr = String(total).padStart(2, '0');
  return `<div class="ts-caption" id="tsCaption">
    <div class="ts-counter" aria-label="Slide 1 of ${total}">
      <span class="ts-odo" aria-hidden="true">
        <span class="ts-odo-col"><span class="ts-odo-strip" id="tsOdoTens">${buildOdometerStrip()}</span></span>
        <span class="ts-odo-col"><span class="ts-odo-strip" id="tsOdoOnes">${buildOdometerStrip()}</span></span>
      </span>
      <span class="ts-counter-sep" aria-hidden="true">/</span>
      <span class="ts-counter-tot" aria-hidden="true">${totalStr}</span>
    </div>
    <h1 class="ts-title" id="tsTitle">${splitMaskedChars(p.name)}</h1>
    <p class="ts-price" id="tsPrice">${splitMaskedChars(money(p.price))}</p>
  </div>`;
}

/* ===================================================
   COMPONENT 4: PairRail
   =================================================== */
export function PairRail(items, money, imgs) {
  const totalStr = String(items.length).padStart(2, '0');
  const dots = items.map(({ p, meta }, i) =>
    `<button type="button"
      class="ts-dot${i === 0 ? ' is-on' : ''}"
      data-ts-idx="${i}"
      aria-label="${esc(`Pair ${String(i + 1).padStart(2, '0')}: ${p.brand} ${p.name}, ${money(p.price)}`)}"
      aria-current="${i === 0 ? 'true' : 'false'}"
      data-thumb="${esc(imgs(p)[0])}"
      data-label="${esc(`${p.brand} ${p.name}`)}"
      data-swatch="${meta.swatch}">
      <span class="ts-dot-core"></span>
    </button>`
  ).join('');
  return `<div class="ts-rail-wrap" id="tsRailWrap">
    <p class="ts-hint" id="tsHint" aria-hidden="true"><span class="ts-hint-desk">Drag or &larr; &rarr;</span><span class="ts-hint-mob">Swipe to explore</span></p>
    <div class="ts-rail-preview" id="tsRailPreview" aria-hidden="true">
      <img id="tsRailThumbImg" src="${esc(imgs(items[0].p)[0])}" alt="">
      <span id="tsRailThumbLabel"></span>
    </div>
    <div class="ts-rail" id="tsRail" role="group" aria-label="Jump to any of the ${items.length} pairs">${dots}</div>
    <div class="ts-mobile-counter" id="tsMobileCounter" aria-hidden="true">01 / ${totalStr}</div>
  </div>`;
}

/* ===================================================
   COMPONENT 5: QuickView (Slide-in right drawer)
   =================================================== */
export function QuickView() {
  return `<div class="drawer-root ts-qv" id="tsQvRoot" aria-hidden="true">
    <div class="drawer-scrim" id="tsQvScrim"></div>
    <aside class="drawer-panel ts-qv-drawer" id="tsQvDrawer" role="dialog" aria-modal="true" aria-labelledby="tsQvTitle" tabindex="-1">
      <div class="drawer-head">
        <span class="drawer-kicker">Quick view</span>
        <button type="button" class="drawer-close" id="tsQvClose" aria-label="Close quick view">&times;</button>
      </div>
      <div class="ts-qv-body" id="tsQvBody"></div>
    </aside>
  </div>`;
}

/* ===================================================
   HERO MARKUP SHELL
   =================================================== */
export function Hero(products, money, imgs) {
  const items = orderStageItems(products);
  if (!items.length) return '';
  const first = items[0];
  return `<section class="ts-hero" id="showcase" aria-roledescription="carousel" aria-label="The Stage sneaker showcase" style="--ts-tone:${first.meta.tone}">
    <div class="ts-bg-base" id="tsBgBase" style="background-color:${first.meta.tone}" aria-hidden="true"></div>
    <div class="ts-bg-bloom" id="tsBgBloom" aria-hidden="true"></div>
    <div class="ts-vignette" aria-hidden="true"></div>
    <div class="ts-cursor-light" id="tsCursorLight" aria-hidden="true"></div>
    ${BackgroundWord(first.p.brand)}
    ${Stage(first, imgs)}
    <div class="ts-hud">
      ${Caption(first, items.length, money)}
      ${PairRail(items, money, imgs)}
      <div class="ts-cta-group" id="tsCta">
        <a class="ts-view-btn" id="tsViewBtn" href="#/p/${first.p.id}">View pair</a>
        <button type="button" class="ts-qv-link" id="tsQuickBtn" data-ts-qv="${first.p.id}">Quick view</button>
      </div>
    </div>
    <div class="sr-only" id="tsLive" aria-live="polite"></div>
  </section>`;
}

/* ===================================================
   THE STAGE CONTROLLER (GSAP + Auto-Slide + Fallback)
   =================================================== */
export function mountStageHero({ products, getWish, money, imgs, heartSvg, onBeforeOpenQv }) {
  const sec = document.getElementById('showcase');
  if (!sec) return null;
  const items = orderStageItems(products);
  if (!items.length) return null;

  const G = () => window.gsap || null;
  const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');
  const header = document.getElementById('siteHeader');

  const bgBase = document.getElementById('tsBgBase');
  const bgBloom = document.getElementById('tsBgBloom');
  const cursorLight = document.getElementById('tsCursorLight');

  const bgWord = document.getElementById('tsBgWord');
  const wordParallax = document.getElementById('tsWordParallax');
  const wordInner = document.getElementById('tsWordInner');

  const stage = document.getElementById('tsStage');
  const shoeRig = document.getElementById('tsShoeRig');
  const shoeOut = document.getElementById('tsShoeOut');
  const shoeCurrent = document.getElementById('tsShoeCurrent');
  const shoeFloat = document.getElementById('tsShoeFloat');
  const shoeTilt = document.getElementById('tsShoeTilt');
  const shoeImg = document.getElementById('tsShoeImg');
  const shadow = document.getElementById('tsShadow');

  const caption = document.getElementById('tsCaption');
  const counterWrap = caption.querySelector('.ts-counter');
  const odoTens = document.getElementById('tsOdoTens');
  const odoOnes = document.getElementById('tsOdoOnes');
  const titleEl = document.getElementById('tsTitle');
  const priceEl = document.getElementById('tsPrice');
  const mobCount = document.getElementById('tsMobileCounter');

  const ctaGroup = document.getElementById('tsCta');
  const viewBtn = document.getElementById('tsViewBtn');
  const quickBtn = document.getElementById('tsQuickBtn');

  const railWrap = document.getElementById('tsRailWrap');
  const rail = document.getElementById('tsRail');
  const dots = [...rail.querySelectorAll('.ts-dot')];
  const hint = document.getElementById('tsHint');
  const preview = document.getElementById('tsRailPreview');
  const thumbImg = document.getElementById('tsRailThumbImg');
  const thumbLabel = document.getElementById('tsRailThumbLabel');
  const live = document.getElementById('tsLive');

  const qvRoot = document.getElementById('tsQvRoot');
  const qvScrim = document.getElementById('tsQvScrim');
  const qvDrawer = document.getElementById('tsQvDrawer');
  const qvClose = document.getElementById('tsQvClose');
  const qvBody = document.getElementById('tsQvBody');

  const n = items.length;
  const preloaded = new Set();
  let active = 0;
  let isAnimating = false;
  let qvOpen = false;
  let qvOpener = null;
  let idleTween = null;
  let shadowIdleTween = null;
  let introTl = null;
  let swapTl = null;
  let bloomTween = null;
  let lastWheelAt = 0;
  let suppressClickUntil = 0;
  let autoTimer = 0;
  let hoveringUi = false;

  let dragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragDx = 0;
  let dragMoved = false;

  const setOdometer = (idx, immediate = false) => {
    const num = idx + 1;
    const tens = Math.floor(num / 10);
    const ones = num % 10;
    const g = G();
    if (mobCount) mobCount.textContent = `${String(num).padStart(2, '0')} / ${String(n).padStart(2, '0')}`;
    if (counterWrap) counterWrap.setAttribute('aria-label', `Slide ${num} of ${n}`);
    if (!g || immediate || reduceMQ.matches) {
      odoTens.style.transform = `translate3d(0,-${tens * 10}%,0)`;
      odoOnes.style.transform = `translate3d(0,-${ones * 10}%,0)`;
      return;
    }
    g.to(odoTens, { yPercent: -tens * 10, duration: DURATIONS.odometer, ease: EASINGS.odometer, overwrite: true });
    g.to(odoOnes, { yPercent: -ones * 10, duration: DURATIONS.odometer, ease: EASINGS.odometer, overwrite: true });
  };

  const preloadNeighbors = idx => {
    [idx, (idx + 1) % n, (idx - 1 + n) % n].forEach(i => {
      const src = imgs(items[i].p)[0];
      if (preloaded.has(src)) return;
      preloaded.add(src);
      const im = new Image();
      im.decoding = 'async';
      im.src = src;
    });
  };

  const updateWordSizeClass = brand => {
    const len = brand.replace(/\s+/g, '').length;
    bgWord.classList.toggle('is-long', len >= 10);
    bgWord.classList.toggle('is-mid', len >= 8 && len < 10);
  };

  const startIdleFloat = () => {
    const g = G();
    idleTween?.kill();
    shadowIdleTween?.kill();
    if (!g || reduceMQ.matches) {
      if (shoeFloat) shoeFloat.style.transform = '';
      if (shadow) shadow.style.transform = '';
      return;
    }
    idleTween = g.to(shoeFloat, { y: -7, duration: 2.8, ease: EASINGS.idle, yoyo: true, repeat: -1 });
    shadowIdleTween = g.to(shadow, { scaleX: 0.92, opacity: 0.72, duration: 2.8, ease: EASINGS.idle, yoyo: true, repeat: -1 });
  };

  const g0 = G();
  const quickTiltX = g0 ? g0.quickTo(shoeTilt, 'rotationY', { duration: 0.55, ease: 'power3.out' }) : null;
  const quickTiltY = g0 ? g0.quickTo(shoeTilt, 'rotationX', { duration: 0.55, ease: 'power3.out' }) : null;
  const quickLift = g0 ? g0.quickTo(shoeTilt, 'y', { duration: 0.45, ease: 'power3.out' }) : null;
  const quickScale = g0 ? g0.quickTo(shoeTilt, 'scale', { duration: 0.45, ease: 'power3.out' }) : null;
  const quickShadowX = g0 ? g0.quickTo(shadow, 'x', { duration: 0.55, ease: 'power3.out' }) : null;
  const quickShadowY = g0 ? g0.quickTo(shadow, 'y', { duration: 0.55, ease: 'power3.out' }) : null;
  const quickWordX = g0 ? g0.quickTo(wordParallax, 'x', { duration: 0.85, ease: 'power3.out' }) : null;
  const quickWordY = g0 ? g0.quickTo(wordParallax, 'y', { duration: 0.85, ease: 'power3.out' }) : null;
  const quickLightX = g0 ? g0.quickTo(cursorLight, 'x', { duration: 0.5, ease: 'power2.out' }) : null;
  const quickLightY = g0 ? g0.quickTo(cursorLight, 'y', { duration: 0.5, ease: 'power2.out' }) : null;

  const resetParallax = () => {
    if (!G()) return;
    quickTiltX?.(0);
    quickTiltY?.(0);
    quickLift?.(0);
    quickScale?.(1);
    quickShadowX?.(0);
    quickShadowY?.(0);
    quickWordX?.(0);
    quickWordY?.(0);
    G().to(cursorLight, { opacity: 0, duration: 0.4, ease: 'power2.out' });
  };

  const runBloom = (nextTone, onDone) => {
    const g = G();
    if (!g || reduceMQ.matches) {
      bgBase.style.backgroundColor = nextTone;
      sec.style.setProperty('--ts-tone', nextTone);
      onDone?.();
      return;
    }
    bloomTween?.kill();
    const secRect = sec.getBoundingClientRect();
    const rigRect = shoeRig.getBoundingClientRect();
    const cx = (((rigRect.left + rigRect.width / 2) - secRect.left) / Math.max(1, secRect.width)) * 100;
    const cy = (((rigRect.top + rigRect.height / 2) - secRect.top) / Math.max(1, secRect.height)) * 100;
    const origin = `${cx.toFixed(1)}% ${cy.toFixed(1)}%`;

    bgBloom.style.backgroundColor = nextTone;
    bgBloom.style.opacity = '1';
    bgBloom.style.clipPath = `circle(0% at ${origin})`;

    const proxy = { r: 0 };
    bloomTween = g.to(proxy, {
      r: 155,
      duration: DURATIONS.bloom,
      ease: EASINGS.bloom,
      onUpdate: () => {
        bgBloom.style.clipPath = `circle(${proxy.r.toFixed(2)}% at ${origin})`;
      },
      onComplete: () => {
        bgBase.style.backgroundColor = nextTone;
        sec.style.setProperty('--ts-tone', nextTone);
        bgBloom.style.opacity = '0';
        bgBloom.style.clipPath = `circle(0% at ${origin})`;
        onDone?.();
      }
    });
  };

  const canAutoSlide = () => {
    if (reduceMQ.matches || n < 2 || isAnimating || qvOpen || dragging || hoveringUi) return false;
    if (document.hidden || document.body.classList.contains('is-drawer-open')) return false;
    if (document.getElementById('dlg')?.open) return false;
    const rect = sec.getBoundingClientRect();
    return rect.bottom > 80 && rect.top < innerHeight - 80;
  };

  const stopAuto = () => {
    if (autoTimer) {
      clearInterval(autoTimer);
      autoTimer = 0;
    }
  };

  const startAuto = () => {
    stopAuto();
    if (reduceMQ.matches || n < 2) return;
    autoTimer = setInterval(() => {
      if (canAutoSlide()) goTo(active + 1, { fromAuto: true });
    }, DURATIONS.autoSlide);
  };

  const goTo = async (nextIdx, { fromAuto = false } = {}) => {
    const target = ((nextIdx % n) + n) % n;
    if (isAnimating || target === active) return;
    isAnimating = true;
    if (!fromAuto) {
      hint?.classList.add('is-hidden');
      startAuto();
    }

    const dir = ((target - active + n) % n) <= n / 2 ? 1 : -1;
    const prevItem = items[active];
    const nextItem = items[target];
    const { p, meta } = nextItem;
    const nextSrc = imgs(p)[0];
    const g = G();

    active = target;
    dots.forEach((d, i) => {
      const on = i === active;
      d.classList.toggle('is-on', on);
      d.setAttribute('aria-current', on ? 'true' : 'false');
    });
    viewBtn.href = `#/p/${p.id}`;
    quickBtn.dataset.tsQv = p.id;
    if (live) live.textContent = `${String(active + 1).padStart(2, '0')} of ${n}: ${p.brand} ${p.name}, ${money(p.price)}`;

    const loader = new Image();
    loader.decoding = 'async';
    loader.src = nextSrc;
    await Promise.race([
      loader.decode ? loader.decode().catch(() => {}) : Promise.resolve(),
      new Promise(r => setTimeout(r, 220))
    ]);

    if (!g || reduceMQ.matches) {
      bgBase.style.backgroundColor = meta.tone;
      sec.style.setProperty('--ts-tone', meta.tone);
      updateWordSizeClass(p.brand);
      wordInner.innerHTML = splitMaskedChars(p.brand.toUpperCase(), 'ts-wch');
      titleEl.innerHTML = splitMaskedChars(p.name);
      priceEl.innerHTML = splitMaskedChars(money(p.price));
      setOdometer(active, true);
      delete shoeImg.dataset.fb;
      delete shoeImg.dataset.pngTried;
      shoeImg.src = nextSrc;
      shoeImg.alt = `${p.brand} ${p.name} in ${meta.color}`;
      shoeImg.dataset.b = p.brand;
      if (g) {
        g.fromTo([shoeCurrent, wordInner, titleEl, priceEl], { opacity: 0 }, {
          opacity: 1,
          duration: DURATIONS.reducedFade,
          ease: 'power1.out',
          onComplete: () => { isAnimating = false; }
        });
      } else {
        isAnimating = false;
      }
      preloadNeighbors(active);
      return;
    }

    swapTl?.kill();
    runBloom(meta.tone);
    setOdometer(active, false);

    const outClone = shoeImg.cloneNode(false);
    outClone.removeAttribute('id');
    outClone.alt = '';
    outClone.src = imgs(prevItem.p)[0];
    shoeOut.innerHTML = '';
    shoeOut.appendChild(outClone);

    swapTl = g.timeline({
      onComplete: () => {
        shoeOut.innerHTML = '';
        shoeCurrent.style.willChange = 'auto';
        wordInner.style.willChange = 'auto';
        isAnimating = false;
        preloadNeighbors(active);
      }
    });

    shoeCurrent.style.willChange = 'transform, opacity';
    wordInner.style.willChange = 'transform, opacity';

    swapTl.fromTo(outClone, { x: 0, y: 0, rotation: 0, opacity: 1, filter: 'blur(0px)' }, {
      x: dir * -110,
      y: 28,
      rotation: dir * 12,
      opacity: 0,
      filter: 'blur(10px)',
      duration: DURATIONS.shoeOut,
      ease: EASINGS.shoeOut
    }, 0);
    swapTl.to(shadow, { scaleX: 0.42, opacity: 0, duration: 0.24, ease: 'power2.in' }, 0);
    swapTl.to(wordInner.querySelectorAll('.ts-wch'), {
      yPercent: -108,
      opacity: 0,
      duration: DURATIONS.wordOut,
      ease: EASINGS.wordOut,
      stagger: 0.018
    }, 0);
    swapTl.to(caption.querySelectorAll('.ts-ch'), {
      yPercent: -105,
      opacity: 0,
      duration: DURATIONS.captionOut,
      ease: 'power2.in',
      stagger: 0.008
    }, 0);

    swapTl.call(() => {
      delete shoeImg.dataset.fb;
      delete shoeImg.dataset.pngTried;
      shoeImg.src = nextSrc;
      shoeImg.alt = `${p.brand} ${p.name} in ${meta.color}`;
      shoeImg.dataset.b = p.brand;
      g.set(shoeCurrent, { x: dir * 24, y: -118, rotation: dir * -6, opacity: 0, filter: 'blur(4px)' });

      updateWordSizeClass(p.brand);
      wordInner.innerHTML = splitMaskedChars(p.brand.toUpperCase(), 'ts-wch');
      g.set(wordInner.querySelectorAll('.ts-wch'), { yPercent: 112, opacity: 0 });

      titleEl.innerHTML = splitMaskedChars(p.name);
      priceEl.innerHTML = splitMaskedChars(money(p.price));
      g.set(caption.querySelectorAll('.ts-ch'), { yPercent: 115, opacity: 0 });

      g.to(wordInner.querySelectorAll('.ts-wch'), {
        yPercent: 0, opacity: 1, duration: DURATIONS.wordIn, ease: EASINGS.wordIn, stagger: DURATIONS.wordStagger
      });
      g.to(shoeCurrent, {
        x: 0, y: 0, rotation: 0, opacity: 1, filter: 'blur(0px)', duration: DURATIONS.shoeIn, ease: EASINGS.shoeIn
      });
      g.to(shadow, {
        scaleX: 1, opacity: 0.9, duration: 0.65, delay: 0.14, ease: 'power3.out'
      });
      g.to(titleEl.querySelectorAll('.ts-ch'), {
        yPercent: 0, opacity: 1, duration: DURATIONS.captionIn, ease: EASINGS.textIn, stagger: DURATIONS.charStagger, delay: 0.08
      });
      g.to(priceEl.querySelectorAll('.ts-ch'), {
        yPercent: 0, opacity: 1, duration: DURATIONS.captionIn, ease: EASINGS.textIn, stagger: DURATIONS.charStagger, delay: 0.2
      });
    }, null, 0.24);
  };

  const runIntro = () => {
    const g = G();
    setOdometer(0, true);
    preloadNeighbors(0);
    if (!g || reduceMQ.matches) {
      startIdleFloat();
      startAuto();
      return;
    }
    const wordChars = wordInner.querySelectorAll('.ts-wch');
    const titleChars = titleEl.querySelectorAll('.ts-ch');
    const priceChars = priceEl.querySelectorAll('.ts-ch');

    g.set(wordChars, { opacity: 0, yPercent: 28 });
    g.set(shoeCurrent, { y: -120, opacity: 0, rotation: -5 });
    g.set(shadow, { scaleX: 0.3, opacity: 0 });
    g.set([titleChars, priceChars], { yPercent: 112, opacity: 0 });
    g.set(counterWrap, { opacity: 0, y: 12 });
    g.set([header, ctaGroup, railWrap], { opacity: 0 });

    introTl = g.timeline({
      onComplete: () => {
        g.set([header, ctaGroup, railWrap], { clearProps: 'opacity' });
        startIdleFloat();
        startAuto();
      }
    });

    introTl
      .to(wordChars, { opacity: 1, yPercent: 0, duration: 0.65, ease: 'power3.out', stagger: 0.03 }, 0)
      .to(shoeCurrent, { y: 0, opacity: 1, rotation: 0, duration: 0.85, ease: EASINGS.shoeIn }, 0.35)
      .to(shadow, { scaleX: 1, opacity: 0.9, duration: 0.72, ease: 'power3.out' }, 0.48)
      .to(counterWrap, { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out' }, 0.85)
      .to(titleChars, { yPercent: 0, opacity: 1, duration: 0.55, ease: EASINGS.textIn, stagger: DURATIONS.charStagger }, 0.92)
      .to(priceChars, { yPercent: 0, opacity: 1, duration: 0.48, ease: EASINGS.textIn, stagger: DURATIONS.charStagger }, 1.12)
      .to([header, ctaGroup, railWrap], { opacity: 1, duration: 0.6, ease: 'power2.out' }, 1.35);
  };

  /* Quick View right-side drawer (with multi-photo dots when images.length > 1) */
  const renderQuickViewContent = ({ p, meta }) => {
    const wish = getWish();
    const on = p.sizes.filter(z => z.qty);
    const left = on.reduce((t, z) => t + z.qty, 0);
    const saved = wish.includes(p.id);
    const allImgs = imgs(p);
    const qvDots = allImgs.length > 1
      ? `<div class="ts-qv-dots" role="group" aria-label="Product photos">${allImgs.map((src, i) =>
          `<button type="button" class="ts-qv-dot${i === 0 ? ' is-on' : ''}" data-ts-qv-img="${esc(src)}" aria-label="View photo ${i + 1}" aria-pressed="${i === 0 ? 'true' : 'false'}"></button>`
        ).join('')}</div>`
      : '';

    qvBody.innerHTML = `<div class="ts-qv-content" data-id="${p.id}">
      <div class="ts-qv-stage-wrap">
        <div class="ts-qv-stage" style="background-color:${meta.tone}">
          <img id="tsQvImg" src="${esc(allImgs[0])}" alt="${esc(p.brand + ' ' + p.name)}" data-b="${esc(p.brand)}">
        </div>
        ${qvDots}
      </div>
      <div class="ts-qv-meta">
        <small class="ts-qv-brand">${esc(p.brand)} &middot; ${esc(p.category)}</small>
        <div class="ts-qv-title-row">
          <h2 id="tsQvTitle">${esc(p.name)}</h2>
          <button type="button" class="ts-qv-heart${saved ? ' on' : ''}" data-wish="${p.id}" aria-label="Save to wishlist" aria-pressed="${saved ? 'true' : 'false'}">${heartSvg}</button>
        </div>
        <p class="ts-qv-price">${esc(money(p.price))}</p>
        <p class="ts-qv-color"><span class="ts-qv-swatch" style="background:${meta.swatch}" aria-hidden="true"></span><span>${esc(meta.color)}</span><span class="ts-qv-stock">${left ? (left < 15 ? ` · Only ${left} left` : ' · In stock') : ' · Sold out'}</span></p>
        <p class="ts-qv-label">Select UK size</p>
        <div class="sz ts-qv-sizes">${p.sizes.map(z => `<button type="button" class="chip${z === on[0] ? ' on' : ''}" data-size="${z.size}" ${z.qty ? '' : 'disabled'}>UK ${z.size}</button>`).join('')}</div>
        <div class="ts-qv-actions">
          <button type="button" class="ts-qv-add" data-add="${p.id}" ${on.length ? '' : 'disabled'}>${on.length ? 'Add to bag' : 'Sold out'}</button>
          <a class="ts-qv-full" href="#/p/${p.id}" data-ts-qv-close>Full details</a>
        </div>
      </div>
    </div>`;
  };

  const openQuickView = (idx, opener) => {
    const item = items[idx];
    if (!item || !qvRoot) return;
    onBeforeOpenQv?.();
    qvOpener = opener || document.activeElement;
    renderQuickViewContent(item);
    qvOpen = true;
    qvRoot.classList.add('is-open');
    qvRoot.setAttribute('aria-hidden', 'false');
    document.body.classList.add('is-qv-open');
    const g = G();
    if (!g || reduceMQ.matches) {
      qvScrim.style.opacity = '1';
      qvDrawer.style.transform = 'translateX(0%)';
    } else {
      g.fromTo(qvScrim, { opacity: 0 }, { opacity: 1, duration: 0.34, ease: 'power2.out', overwrite: true });
      g.fromTo(qvDrawer, { xPercent: 100 }, { xPercent: 0, duration: DURATIONS.drawer, ease: EASINGS.drawer, overwrite: true });
    }
    setTimeout(() => qvClose?.focus(), 60);
  };

  const closeQuickView = (restoreFocus = true) => {
    if (!qvOpen || !qvRoot) return;
    qvOpen = false;
    document.body.classList.remove('is-qv-open');
    const finish = () => {
      qvRoot.classList.remove('is-open');
      qvRoot.setAttribute('aria-hidden', 'true');
      if (restoreFocus && qvOpener && typeof qvOpener.focus === 'function') qvOpener.focus();
    };
    const g = G();
    if (!g || reduceMQ.matches) {
      qvScrim.style.opacity = '0';
      qvDrawer.style.transform = 'translateX(100%)';
      finish();
      return;
    }
    g.to(qvScrim, { opacity: 0, duration: 0.24, ease: 'power2.in', overwrite: true });
    g.to(qvDrawer, { xPercent: 100, duration: 0.36, ease: 'power3.in', overwrite: true, onComplete: finish });
  };

  /* Event Handlers */
  const onPointerMove = e => {
    if (qvOpen || document.body.classList.contains('is-drawer-open')) return;
    const rect = sec.getBoundingClientRect();
    if (dragging) {
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      if (!dragMoved && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
        dragMoved = true;
        stage.classList.add('is-dragging');
        if (stage.setPointerCapture) {
          try { stage.setPointerCapture(e.pointerId); } catch {}
        }
      }
      if (dragMoved) {
        dragDx = dx;
        if (G()) G().set(shoeCurrent, { x: dx * 0.28, rotation: dx * 0.025 });
      }
      return;
    }
    if (!G() || reduceMQ.matches || e.pointerType === 'touch') return;
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const nx = (px / Math.max(1, rect.width)) * 2 - 1;
    const ny = (py / Math.max(1, rect.height)) * 2 - 1;

    quickLightX?.(px - 260);
    quickLightY?.(py - 260);
    G().to(cursorLight, { opacity: 1, duration: 0.35, overwrite: 'auto' });

    if (!isAnimating) {
      quickTiltX?.(nx * 10);
      quickTiltY?.(-ny * 8);
      quickLift?.(-10 + ny * 3);
      quickScale?.(1.03);
      quickShadowX?.(-nx * 16);
      quickShadowY?.(-ny * 6);
      quickWordX?.(-nx * 24);
      quickWordY?.(-ny * 12);
    }
  };

  const onPointerDown = e => {
    if (qvOpen || document.body.classList.contains('is-drawer-open') || (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse')) return;
    dragging = true;
    dragMoved = false;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    dragDx = 0;
  };

  const onPointerUp = e => {
    if (!dragging) return;
    dragging = false;
    if (dragMoved) {
      stage.classList.remove('is-dragging');
      if (stage.releasePointerCapture) {
        try { stage.releasePointerCapture(e.pointerId); } catch {}
      }
      suppressClickUntil = Date.now() + 100;
      if (Math.abs(dragDx) >= 42) {
        goTo(active + (dragDx < 0 ? 1 : -1));
      } else if (G()) {
        G().to(shoeCurrent, { x: 0, rotation: 0, duration: 0.4, ease: 'power3.out' });
      }
      dragMoved = false;
      dragDx = 0;
    }
  };

  /* Only horizontal swipes (deltaX) and Shift+wheel step shoes; normal vertical scroll stays free */
  const onWheel = e => {
    if (qvOpen || document.body.classList.contains('is-drawer-open')) return;
    const absX = Math.abs(e.deltaX);
    const absY = Math.abs(e.deltaY);
    if (!(absX > absY || e.shiftKey)) return;
    const raw = absX > absY ? e.deltaX : e.deltaY;
    if (!raw) return;
    e.preventDefault();
    if (performance.now() - lastWheelAt > 360) {
      lastWheelAt = performance.now();
      goTo(active + (raw > 0 ? 1 : -1));
    }
  };

  const onClick = e => {
    if (Date.now() < suppressClickUntil) {
      e.preventDefault();
      return;
    }
    const dot = e.target.closest('[data-ts-idx]');
    if (dot) return goTo(Number(dot.dataset.tsIdx));
    const qvTrigger = e.target.closest('[data-ts-qv]');
    if (qvTrigger) return openQuickView(active, qvTrigger);
  };

  const onRailOver = e => {
    const dot = e.target.closest('.ts-dot');
    if (!dot || matchMedia('(max-width:768px)').matches) return;
    thumbImg.src = dot.dataset.thumb;
    thumbLabel.textContent = dot.dataset.label;
    const wrapRect = railWrap.getBoundingClientRect();
    const dotRect = dot.getBoundingClientRect();
    const left = Math.max(54, Math.min(wrapRect.width - 54, dotRect.left + dotRect.width / 2 - wrapRect.left));
    preview.style.left = `${left}px`;
    preview.classList.add('is-on');
  };
  const onRailOut = e => {
    if (!e.relatedTarget || !rail.contains(e.relatedTarget)) preview.classList.remove('is-on');
  };

  const onQvClick = e => {
    if (e.target === qvScrim || e.target.closest('#tsQvClose') || e.target.closest('[data-ts-qv-close]')) {
      closeQuickView();
      return;
    }
    const imgDot = e.target.closest('[data-ts-qv-img]');
    if (imgDot) {
      const qImg = qvBody.querySelector('#tsQvImg');
      if (qImg && qImg.getAttribute('src') !== imgDot.dataset.tsQvImg) {
        delete qImg.dataset.fb;
        delete qImg.dataset.pngTried;
        qImg.src = imgDot.dataset.tsQvImg;
      }
      qvBody.querySelectorAll('.ts-qv-dot').forEach(b => {
        const on = b === imgDot;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', String(on));
      });
    }
  };

  const onKeyDown = e => {
    if (e.key === 'Escape' && qvOpen) {
      e.preventDefault();
      return closeQuickView();
    }
    const dlg = document.getElementById('dlg');
    if (qvOpen || dlg?.open || document.body.classList.contains('is-drawer-open') || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
    const rect = sec.getBoundingClientRect();
    if (rect.bottom < 80 || rect.top > innerHeight - 80) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); goTo(active + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(active - 1); }
    else if (e.key === 'Home') { e.preventDefault(); goTo(0); }
    else if (e.key === 'End') { e.preventDefault(); goTo(n - 1); }
  };

  const onUiEnter = () => { hoveringUi = true; };
  const onUiLeave = () => { hoveringUi = false; };

  sec.addEventListener('pointermove', onPointerMove);
  sec.addEventListener('pointerleave', resetParallax);
  stage.addEventListener('pointerdown', onPointerDown);
  stage.addEventListener('pointerup', onPointerUp);
  stage.addEventListener('pointercancel', onPointerUp);
  sec.addEventListener('wheel', onWheel, { passive: false });
  sec.addEventListener('click', onClick);
  rail.addEventListener('pointerover', onRailOver);
  rail.addEventListener('pointerout', onRailOut);
  railWrap.addEventListener('pointerenter', onUiEnter);
  railWrap.addEventListener('pointerleave', onUiLeave);
  ctaGroup.addEventListener('pointerenter', onUiEnter);
  ctaGroup.addEventListener('pointerleave', onUiLeave);
  qvRoot?.addEventListener('click', onQvClick);
  document.addEventListener('keydown', onKeyDown);

  runIntro();

  return {
    closeQuickView,
    destroy() {
      stopAuto();
      introTl?.kill();
      swapTl?.kill();
      bloomTween?.kill();
      idleTween?.kill();
      shadowIdleTween?.kill();
      document.body.classList.remove('is-qv-open');
      sec.removeEventListener('pointermove', onPointerMove);
      sec.removeEventListener('pointerleave', resetParallax);
      stage.removeEventListener('pointerdown', onPointerDown);
      stage.removeEventListener('pointerup', onPointerUp);
      stage.removeEventListener('pointercancel', onPointerUp);
      sec.removeEventListener('wheel', onWheel);
      sec.removeEventListener('click', onClick);
      rail.removeEventListener('pointerover', onRailOver);
      rail.removeEventListener('pointerout', onRailOut);
      railWrap.removeEventListener('pointerenter', onUiEnter);
      railWrap.removeEventListener('pointerleave', onUiLeave);
      ctaGroup.removeEventListener('pointerenter', onUiEnter);
      ctaGroup.removeEventListener('pointerleave', onUiLeave);
      qvRoot?.removeEventListener('click', onQvClick);
      document.removeEventListener('keydown', onKeyDown);
    }
  };
}