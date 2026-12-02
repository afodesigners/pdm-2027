/* ==========================================================================
   PDM Motorsport / Media 2027 — GSAP layer

   HOW THIS FILE IS ORGANISED (read this before editing)
   ---------------------------------------------------------------------------
   1. CFG            One place for easing, durations, glitch timing.
   2. Helpers        $, $$, splitWords().
   3. Generic engine Reads data-attributes in the HTML. Most new content needs
                     NO JavaScript: just add an attribute.
                       data-reveal="fade|up|left|right|clip|line"   enter animation
                       data-stagger  (on a parent)                  children reveal in sequence
                       data-split="words" [data-scrub] [data-trigger="load|manual"]
                       data-speed="0.2"   (on figures)              scroll parallax
                       data-split="lines"                           line-by-line text reveal
                       data-float="-1|1"                            figure drifts opposite ways on scroll
                       data-count="10"                              odometer (rolling digits) number
                       data-cursor="Label"                          custom cursor grows + shows label
                       data-magnetic                                button follows cursor
                       data-glitch                                  glitch logo
   4. SECTIONS       One function per <section data-section="name">. Put
                     custom choreography (pins, scrubs, timelines) here.
   5. Boot           Everything runs inside gsap.matchMedia(), so reduced-motion
                     users get the plain page and everything cleans itself up.
   ========================================================================== */
// Prevent browser from restoring scroll position on refresh
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

(function () {
  'use strict';
  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);

  /* ---------- 1. CONFIG ---------- */
  const CFG = {
    ease: 'expo.out',
    easeInOut: 'expo.inOut',
    dur: 1.1,
    stagger: 0.09,
    start: 'top 86%',              // default ScrollTrigger start for reveals
    glitchEvery: [5, 8],           // seconds between logo glitch bursts (min, max)
    desktop: '(min-width: 821px)',
    motionOK: '(prefers-reduced-motion: no-preference)'
  };

  /* ---------- 2. HELPERS ---------- */
  const $  = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const rand = (a, b) => a + Math.random() * (b - a);

  /** Wrap every word in <span.w><span.wi>…</span></span> so each can be masked and moved. */
  function splitWords(el) {
    if (el.classList.contains('is-split')) return $$('.wi', el);
    const walk = (node) => {
      Array.from(node.childNodes).forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            const w = document.createElement('span'); w.className = 'w';
            const i = document.createElement('span'); i.className = 'wi'; i.textContent = part;
            w.appendChild(i); frag.appendChild(w);
          });
          node.replaceChild(frag, n);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
      });
    };
    walk(el);
    el.classList.add('is-split');
    return $$('.wi', el);
  }

  /* ---------- 3. GENERIC ENGINE ---------- */

  /* 3a. Enter animations for [data-reveal]. Add new looks here, then use them in HTML. */
  const REVEALS = {
    fade:  (el, o) => gsap.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: CFG.dur * 0.8, ease: 'power2.out', ...o }),
    up:    (el, o) => gsap.fromTo(el, { autoAlpha: 0, y: 44 }, { autoAlpha: 1, y: 0, duration: CFG.dur, ease: CFG.ease, ...o }),
    left:  (el, o) => gsap.fromTo(el, { autoAlpha: 0, x: -70 }, { autoAlpha: 1, x: 0, duration: CFG.dur * 1.2, ease: CFG.ease, ...o }),
    right: (el, o) => gsap.fromTo(el, { autoAlpha: 0, x: 70 }, { autoAlpha: 1, x: 0, duration: CFG.dur * 1.2, ease: CFG.ease, ...o }),
    line:  (el, o) => gsap.fromTo(el, { autoAlpha: 1, scaleX: 0 }, { scaleX: 1, duration: CFG.dur * 1.3, ease: CFG.easeInOut, ...o }),
    clip:  (el, o) => {
      const img = $('img', el);
      const tl = gsap.timeline(o);
      tl.set(el, { autoAlpha: 1 })
        .fromTo(el, { clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', duration: CFG.dur * 1.2, ease: CFG.easeInOut })
        .fromTo(img, { scale: 1.25 }, { scale: 1, duration: CFG.dur * 1.6, ease: CFG.ease }, 0);
      return tl;
    }
  };

  function initReveals() {
    // grouped (staggered) reveals
    $$('[data-stagger]').forEach((group) => {
      const items = $$('[data-reveal]', group);
      if (!items.length) return;
      const tl = gsap.timeline({ scrollTrigger: { trigger: group, start: CFG.start, once: true } });
      items.forEach((el, i) => {
        el.classList.add('is-in');
        tl.add(REVEALS[el.dataset.reveal](el, { paused: false }), i * CFG.stagger);
      });
    });
    // single reveals
    $$('[data-reveal]').forEach((el) => {
      if (el.closest('[data-stagger]')) return;
      el.classList.add('is-in');
      const tween = REVEALS[el.dataset.reveal](el, { paused: true, delay: parseFloat(el.dataset.delay || 0) });
      ScrollTrigger.create({ trigger: el, start: CFG.start, once: true, onEnter: () => tween.play() });
    });
  }

  /* 3b. Headlines & text: [data-split="words"] */
  function initSplits() {
    $$('[data-split="lines"]').forEach((el) => {
      const words = splitWords(el);
      el.style.visibility = 'visible';
      // group words into visual lines by their vertical position, then stagger per line
      let line = -1, top = null;
      const idx = words.map((w) => { const t = w.parentNode.offsetTop; if (top === null || Math.abs(t - top) > 4) { line++; top = t; } return line; });
      gsap.set(words, { yPercent: 115 });
      const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: CFG.start, once: true } });
      words.forEach((w, i) => tl.to(w, { yPercent: 0, duration: CFG.dur * 1.1, ease: CFG.ease }, idx[i] * 0.12));
    });

    $$('[data-split="words"]').forEach((el) => {
      const mode = el.dataset.trigger;           // "load" and "manual" are handled by their section
      const words = splitWords(el);
      el.style.visibility = 'visible';
      if (el.hasAttribute('data-scrub')) {
        // words light up as you scroll past (Nick Ho "About" style)
        gsap.fromTo(words, { opacity: 0.16 }, {
          opacity: 1, ease: 'none', stagger: 0.1,
          scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 45%', scrub: 0.6 }
        });
        return;
      }
      gsap.set(words, { yPercent: 115 });
      if (mode === 'load' || mode === 'manual') return;
      gsap.to(words, {
        yPercent: 0, duration: CFG.dur * 1.1, ease: CFG.ease, stagger: 0.045,
        scrollTrigger: { trigger: el, start: CFG.start, once: true }
      });
    });
  }

  /* 3c. Scroll parallax on [data-speed] figures + the inner image of .pimg */
  function initParallax() {
    $$('figure[data-speed]').forEach((fig) => {
      gsap.to(fig, { y: () => -parseFloat(fig.dataset.speed) * 160, ease: 'none',
        scrollTrigger: { trigger: fig, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    $$('[data-float]').forEach((fig) => {
      const d = parseFloat(fig.dataset.float);
      gsap.fromTo(fig, { yPercent: -18 * d }, { yPercent: 18 * d, ease: 'none',
        scrollTrigger: { trigger: fig.closest('section'), start: 'top bottom', end: 'bottom top', scrub: 1.2 } });
    });
    $$('.pimg').forEach((p) => {
      const img = $('img', p);
      gsap.fromTo(img, { yPercent: -5 }, { yPercent: 5, ease: 'none',
        scrollTrigger: { trigger: p, start: 'top bottom', end: 'bottom top', scrub: 1.2 } });
    });
  }

  /* 3d. Odometer numbers: each digit is a column of 0-9,0-9 that rolls to its value */
  function initCounters() {
    $$('[data-count]').forEach((el) => {
      const val = String(el.dataset.count);
      el.innerHTML = '';
      const cols = val.split('').map((ch) => {
        const od = document.createElement('span'); od.className = 'od'; od.setAttribute('aria-hidden', 'true');
        const col = document.createElement('span'); col.className = 'od__c';
        col.innerHTML = Array.from({ length: 20 }, (_, i) => `<b>${i % 10}</b>`).join('');
        od.appendChild(col); el.appendChild(od);
        const digit = parseInt(ch, 10);
        const fit = () => { od.style.width = col.children[10 + digit].getBoundingClientRect().width + 'px'; };
        fit(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
        return { col, to: -(10 + digit) * 5 };
      });
      gsap.set(cols.map((c) => c.col), { yPercent: 0 });
      cols.forEach((c, i) => gsap.to(c.col, { yPercent: c.to, duration: 1.8 + i * 0.25, ease: 'expo.out',
        scrollTrigger: { trigger: el, start: 'top 90%', once: true } }));
    });
  }

  /* 3i. Canvas dither cursor trail — Bayer 4×4 ordered dithering, ported from cursor-trail.framer.website */
  function initCursor() {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    document.documentElement.classList.add('has-cursor');

    // Bayer 4×4 matrix for ordered dithering
    const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    const threshold = (col, row) =>
      (BAYER[((row % 4 + 4) % 4) * 4 + ((col % 4 + 4) % 4)] + 0.5) / 16;

    const COLOR       = '#A0A0A0';   // gray
    const DOT_SIZE    = 3;           // dither cell size in px
    const TRAIL_WIDTH = 26;          // circle radius
    const FADE_DUR    = 1000;        // ms until trail fully fades
    const DENSITY     = 0.72;

    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:1001;display:block';
    document.body.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    if (!ctx) { canvas.remove(); document.documentElement.classList.remove('has-cursor'); return; }

    let W = 0, H = 0, rafId = 0, lastTime = performance.now(), lastPos = null, lastMoveTime = -Infinity;
    const g = Math.max(1, Math.round(DOT_SIZE));

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = Math.max(1, window.innerWidth);
      H = Math.max(1, window.innerHeight);
      canvas.width  = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
    }

    function clear() { ctx.clearRect(0, 0, W, H); lastPos = null; }

    function drawDot(x, y, alpha = 1) {
      const radius = Math.max(g, TRAIL_WIDTH / 2);
      const c1 = Math.floor((x - radius) / g), c2 = Math.ceil((x + radius) / g);
      const r1 = Math.floor((y - radius) / g), r2 = Math.ceil((y + radius) / g);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = COLOR;
      for (let row = r1; row <= r2; row++) {
        for (let col = c1; col <= c2; col++) {
          const px = col * g, py = row * g;
          const dx = px + g / 2 - x, dy = py + g / 2 - y;
          const dist = Math.sqrt(dx * dx + dy * dy) / radius;
          if (dist > 1) continue;
          if ((1 - dist) ** 0.72 * DENSITY * alpha >= threshold(col, row))
            ctx.fillRect(px, py, g, g);
        }
      }
    }

    function drawTrail(x, y) {
      if (!lastPos) { drawDot(x, y); lastPos = { x, y }; return; }
      const dx = x - lastPos.x, dy = y - lastPos.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const step  = Math.max(g, TRAIL_WIDTH * 0.16);
      const steps = Math.max(1, Math.ceil(dist / step));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        drawDot(lastPos.x + dx * t, lastPos.y + dy * t, 0.82 + 0.18 * t);
      }
      lastPos = { x, y };
    }

    function fade(time) {
      const elapsed = Math.min(64, time - lastTime);
      lastTime = time;
      const alpha = 1 - 0.01 ** (elapsed / Math.max(100, FADE_DUR));
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = `rgba(0,0,0,${alpha})`;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
      // Stop the loop once the trail has fully faded; restart on next cursor move
      if (time - lastMoveTime > FADE_DUR + 300) {
        ctx.clearRect(0, 0, W, H);
        lastPos = null;
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(fade);
    }

    const onMove = (e) => {
      lastMoveTime = performance.now();
      drawTrail(e.clientX, e.clientY);
      if (!rafId) { lastTime = performance.now(); rafId = requestAnimationFrame(fade); }
    };
    const onOut  = (e) => { if (!e.relatedTarget) lastPos = null; };

    resize();
    window.addEventListener('resize',       resize, { passive: true });
    window.addEventListener('pointermove',  onMove, { passive: true });
    window.addEventListener('pointerout',   onOut,  { passive: true });
    window.addEventListener('blur',         clear);
    rafId = requestAnimationFrame(fade);

    return () => {
      document.documentElement.classList.remove('has-cursor');
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize',      resize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerout',  onOut);
      window.removeEventListener('blur',        clear);
      canvas.remove();
    };
  }

  /* 3j. Smooth scroll (Lenis) wired into ScrollTrigger. Returns the instance or null. */
  function initSmoothScroll() {
    if (!window.Lenis) return null;
    const lenis = new Lenis({ lerp: 0.12, wheelMultiplier: 1.0 });
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (t) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
      const id = a.getAttribute('href'); const target = id.length > 1 && $(id);
      if (target) { e.preventDefault(); lenis.scrollTo(target, { offset: id === '#top' ? 0 : -60, duration: 1.4 }); }
    }));
    lenis._off = () => { gsap.ticker.remove(tick); lenis.destroy(); };
    return lenis;
  }

  /* 3k. Page loader: count → glitch logo centred → fly to header → hero plays. */
  function initLoader(lenis, onDone) {
    const L     = $('[data-loader]');
    const n     = $('[data-loader-count]');
    if (!L) { onDone(); return; }
    lenis && lenis.stop();

    const wrap  = $('[data-loader-logo-wrap]');
    const lLogo = $('[data-loader-logo]');
    const lBase = $('.logo__base', lLogo);
    const lR    = $('.logo__ch--r', lLogo);
    const lC    = $('.logo__ch--c', lLogo);
    const hLogo = $('a.logo[data-glitch]');

    // Hide real header logo — loader logo will hand off to it
    gsap.set(hLogo, { autoAlpha: 0 });
    gsap.set(wrap,  { autoAlpha: 0 });

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      gsap.set(hLogo, { autoAlpha: 1 });
      L.style.display = 'none';
      lenis && lenis.start();
    };

    // Glitch burst — same algorithm as initGlitch, isolated for the loader logo
    function runGlitch(onComplete) {
      lLogo.classList.add('is-glitch');
      const tl = gsap.timeline({ onComplete });
      for (let i = 0; i < 12; i++) {
        const a = rand(0, 70), b = rand(0, 70 - a * 0.5);
        tl.set(lR,    { x: rand(-9, 9),  y: rand(-2, 2), clipPath: `inset(${a}% 0 ${100 - a - rand(6, 28)}% 0)` })
          .set(lC,    { x: rand(-9, 9),  y: rand(-2, 2), clipPath: `inset(${b}% 0 ${100 - b - rand(6, 28)}% 0)` })
          .set(lBase, { x: rand(-3, 3), skewX: rand(-8, 8), opacity: rand(0.75, 1) })
          .to({}, { duration: rand(0.03, 0.075) });
      }
    }

    // FLIP: fly loader logo from its centred position to the real header logo slot
    function flyToHeader() {
      gsap.set([lR, lC, lBase], { clearProps: 'all' });
      lLogo.classList.remove('is-glitch');

      const from  = lLogo.getBoundingClientRect();
      const to    = hLogo.getBoundingClientRect();
      const dx    = to.left - from.left;
      const dy    = to.top  - from.top;
      const scale = to.width / from.width;

      gsap.to(lLogo, {
        x: dx, y: dy, scale,
        transformOrigin: '0 0',
        duration: 0.85,
        ease: 'expo.inOut',
        onComplete: () => { finish(); onDone(); }
      });
    }

    const o  = { v: 0 };
    const tl = gsap.timeline();
    tl.to(o, { v: 100, duration: 1.5, ease: 'power2.inOut', onUpdate: () => { n.textContent = Math.round(o.v); } })
      .to($('.loader__in', L), { autoAlpha: 0, duration: 0.25 }, '+=0.05')
      .to(wrap, { autoAlpha: 1, duration: 0.35 }, '<+=0.1')
      .call(() => runGlitch(flyToHeader));

    gsap.delayedCall(8, () => { if (!done) { finish(); onDone(); } }); // failsafe
  }

  /* 3l. Media agenda rows: floating image preview that follows the cursor */
  function initAgenda() {
    const rows = $$('.ag'), pv = $('.ag__pv');
    if (!pv || !matchMedia('(hover: hover) and (min-width: 821px)').matches) return;
    const imgs = $$('img', pv);
    const x = gsap.quickTo(pv, 'x', { duration: 0.6, ease: 'power3' });
    const y = gsap.quickTo(pv, 'y', { duration: 0.6, ease: 'power3' });
    const rot = gsap.quickTo(pv, 'rotation', { duration: 0.6, ease: 'power3' });
    let lastX = 0;
    window.addEventListener('pointermove', (e) => { x(e.clientX + 30); y(e.clientY - pv.offsetHeight / 2); rot(gsap.utils.clamp(-6, 6, (e.clientX - lastX) * 0.4)); lastX = e.clientX; });
    rows.forEach((r) => {
      r.addEventListener('pointerenter', () => {
        gsap.to(imgs, { opacity: (i) => (i === +r.dataset.ag ? 1 : 0), duration: 0.01 });
        gsap.to(pv, { autoAlpha: 1, clipPath: 'inset(0% 0 0 0)', duration: 0.5, ease: 'power3.out', overwrite: 'auto' });
      });
      r.addEventListener('pointerleave', () => gsap.to(pv, { autoAlpha: 0, duration: 0.3, overwrite: 'auto' }));
    });
    gsap.set(pv, { clipPath: 'inset(100% 0 0 0)' });
  }

  /* 3e. Magnetic buttons (desktop, hover devices only) */
  function initMagnetic() {
    if (!matchMedia('(hover: hover)').matches) return;
    $$('[data-magnetic]').forEach((el) => {
      const qx = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3' });
      const qy = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3' });
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        qx((e.clientX - (r.left + r.width / 2)) * 0.22);
        qy((e.clientY - (r.top + r.height / 2)) * 0.3);
      });
      el.addEventListener('pointerleave', () => { qx(0); qy(0); });
    });
  }

  /* 3f. Infinite marquee rows. Speed in seconds per loop via data-speed, reverse with data-dir="-1".
         Scroll velocity speeds them up briefly. Returns the tweens. */
  function initMarquees(selector) {
    return $$(selector).map((inner) => {
      inner.innerHTML += inner.innerHTML;       // duplicate content for a seamless loop
      const dir = parseFloat(inner.dataset.dir || 1);
      const t = dir > 0
        ? gsap.to(inner, { xPercent: -50, duration: parseFloat(inner.dataset.speed || 40), ease: 'none', repeat: -1 })
        : gsap.fromTo(inner, { xPercent: -50 }, { xPercent: 0, duration: parseFloat(inner.dataset.speed || 40), ease: 'none', repeat: -1 });
      return t;
    });
  }
  function marqueeVelocity(tweens) {
    let dcall;
    ScrollTrigger.create({
      onUpdate: (self) => {
        const boost = 1 + Math.min(5, Math.abs(self.getVelocity()) / 350);
        tweens.forEach((t) => t.timeScale(boost));
        if (dcall) dcall.kill();
        dcall = gsap.delayedCall(0.3, () => tweens.forEach((t) => gsap.to(t, { timeScale: 1, duration: 0.9 })));
      }
    });
  }

  /* 3g. Glitch logo — RGB split + sliced offsets. Works on any element with data-glitch. */
  function initGlitch() {
    $$('[data-glitch]').forEach((logo, idx) => {
      const base = $('.logo__base', logo), r = $('.logo__ch--r', logo), c = $('.logo__ch--c', logo);
      let running = false;

      function burst(long) {
        if (running) return; running = true;
        logo.classList.add('is-glitch');
        const steps = long ? 14 : 8;
        const tl = gsap.timeline({ onComplete: () => {
          gsap.set([base, r, c], { clearProps: 'all' });
          logo.classList.remove('is-glitch'); running = false;
        } });
        for (let i = 0; i < steps; i++) {
          const a = rand(0, 70), b = rand(0, 70 - a * 0.5);
          tl.set(r, { x: rand(-9, 9), y: rand(-2, 2), clipPath: `inset(${a}% 0 ${100 - a - rand(6, 28)}% 0)` })
            .set(c, { x: rand(-9, 9), y: rand(-2, 2), clipPath: `inset(${b}% 0 ${100 - b - rand(6, 28)}% 0)` })
            .set(base, { x: rand(-3, 3), skewX: rand(-8, 8), opacity: rand(0.75, 1) })
            .to({}, { duration: rand(0.03, 0.075) });
        }
      }
      logo._burst = burst;

      logo.addEventListener('pointerenter', () => burst(false));
      logo.addEventListener('focus', () => burst(false));

      // periodic burst; footer logo only fires while visible
      const loop = () => {
        gsap.delayedCall(rand(CFG.glitchEvery[0], CFG.glitchEvery[1]) + idx * 0.7, () => {
          if (logo.classList.contains('logo--xl')) {
            if (ScrollTrigger.isInViewport(logo, 0.3)) burst(true);
          } else burst(true);
          loop();
        });
      };
      loop();

      // header logo plays a longer glitch on load (hero timeline calls this too)
      if (!logo.classList.contains('logo--xl')) gsap.delayedCall(3.2, () => burst(true));
      else ScrollTrigger.create({ trigger: logo, start: 'top 90%', once: true, onEnter: () => burst(true) });
    });
  }

  /* 3h. Header: hide on scroll down, show on scroll up; mobile menu */
  function initHeader() {
    const header = $('#header'), burger = $('#burger');
    ScrollTrigger.create({
      start: 0, end: 'max',
      onUpdate: (self) => {
        if (document.body.classList.contains('menu-open')) return;
        const hide = self.direction === 1 && self.scroll() > 240;
        gsap.to(header, { yPercent: hide ? -100 : 0, duration: 0.5, ease: 'power3.out', overwrite: true });
      }
    });
    const drawer = $('#menu-drawer');
    const closeMenu = () => {
      document.body.classList.remove('menu-open');
      document.documentElement.classList.remove('menu-open');
      burger.setAttribute('aria-expanded', 'false');
      burger.setAttribute('aria-label', 'Open menu');
      if (drawer) drawer.setAttribute('aria-hidden', 'true');
    };
    burger.addEventListener('click', () => {
      const open = document.body.classList.toggle('menu-open');
      document.documentElement.classList.toggle('menu-open', open);
      burger.setAttribute('aria-expanded', open);
      burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      if (drawer) drawer.setAttribute('aria-hidden', !open);
    });
    $$('.menu-drawer__nav a').forEach((a) => a.addEventListener('click', closeMenu));
  }

  /* ---------- 4. SECTIONS ---------- */
  const state = {};   // shared between sections and boot (e.g. hero intro timeline)
  const SECTIONS = {

    /* HERO — Option 3: marquee rows + staggered driver cards */
    hero() {
      const root = $('[data-section="hero"]');
      const cards = $$('.card', root);
      const cap = $('#heroCap');
      const defaultCap = cap ? cap.textContent : '';

      // load-in timeline
      const words = $$('.hero__title .wi');
      gsap.set(words, { yPercent: 115 });
      gsap.set(cards, { yPercent: 28, autoAlpha: 0, clipPath: 'inset(100% 0 0 0)' });
      gsap.set($$('[data-hero-fade]'), { autoAlpha: 0, y: 24 });
      gsap.set($$('.mq'), { autoAlpha: 0 });

      const tl = gsap.timeline({ defaults: { ease: CFG.ease }, paused: true });
      state.heroIn = tl;
      tl.to($$('.mq'), { autoAlpha: 1, duration: 1.4, stagger: 0.2 }, 0)
        .to(cards, { yPercent: 0, autoAlpha: 1, clipPath: 'inset(0% 0 0 0)', duration: 1.5, stagger: 0.1 }, 0.25)
        .to(words, { yPercent: 0, duration: 1.3, stagger: 0.08 }, 0.7)
        .to($$('[data-hero-fade]'), { autoAlpha: 1, y: 0, duration: 1, stagger: 0.12 }, 1.1);

      // marquees
      const mq = initMarquees('.hero .mq__in');
      marqueeVelocity(mq);

      // cards: hover = colour + caption
      cards.forEach((c) => {
        c.addEventListener('pointerenter', () => {
          cards.forEach((x) => x.classList.toggle('on', x === c));
          gsap.to(cards, { opacity: (_, el) => (el === c ? 1 : 0.45), duration: 0.4, overwrite: 'auto' });
          if (cap && cap.textContent !== c.dataset.cap) {
            gsap.fromTo(cap, { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: 0.4 });
            cap.textContent = c.dataset.cap;
          }
        });
      });
      $('#heroCards').addEventListener('pointerleave', () => {
        cards.forEach((x) => x.classList.remove('on'));
        gsap.to(cards, { opacity: 1, duration: 0.4, overwrite: 'auto' });
        if (cap) cap.textContent = defaultCap;
      });

      // cards: mouse parallax (desktop pointer)
      if (matchMedia('(hover: hover) and (min-width: 821px)').matches) {
        const setters = cards.map((c) => ({
          x: gsap.quickTo(c, 'x', { duration: 1.2, ease: 'power3' }),
          y: gsap.quickTo(c, 'y', { duration: 1.2, ease: 'power3' }), d: parseFloat(c.dataset.depth || 12)
        }));
        root.addEventListener('pointermove', (e) => {
          const nx = e.clientX / innerWidth - 0.5, ny = e.clientY / innerHeight - 0.5;
          setters.forEach((s, i) => { s.x(nx * s.d * (i % 2 ? -1 : 1) * 2); s.y(ny * s.d); });
        });
      }

      // scroll out: cards drift up, title slides
      gsap.to('.hero__cards', { yPercent: -14, ease: 'none', scrollTrigger: { trigger: root, start: 'top top', end: 'bottom top', scrub: 1.5 } });
      gsap.to('.hero__title', { y: -80, ease: 'none', scrollTrigger: { trigger: root, start: 'top top', end: 'bottom top', scrub: 1.5 } });
    },

    /* BANNER — pinned: framed image opens to full bleed, headline rises */
    banner() {
      const root = $('[data-section="banner"]');
      const words = $$('.banner__txt .wi', root);
      const sub = $('[data-banner-sub]', root);

      // Simple scroll-into-view reveal — no pin, no clip-path
      gsap.set([...words, sub], { autoAlpha: 0, y: 24 });
      gsap.to(words, { autoAlpha: 1, y: 0, duration: 1, stagger: 0.07, ease: 'power3.out',
        scrollTrigger: { trigger: root, start: 'top 70%', once: true } });
      gsap.to(sub, { autoAlpha: 1, y: 0, duration: 0.8, ease: 'power3.out', delay: 0.3,
        scrollTrigger: { trigger: root, start: 'top 70%', once: true } });
    },

    /* REEL — desktop: scroll-scale cinematic  /  mobile: static fullscreen + fade-in */
    reel() {
      const root     = $('[data-section="reel"]');
      if (!root) return;
      const frame    = $('[data-reel-frame]', root);
      const eyebrow  = $('[data-reel-eyebrow]', root);
      const headline = $('[data-reel-headline]', root);
      if (!frame) return;

      const mm = gsap.matchMedia();

      // ── Desktop: shrink → grow → shrink ──────────────────────────────────
      mm.add('(min-width: 821px)', () => {
        gsap.set(frame,   { scale: 0.7, borderRadius: '20px' });
        gsap.set([eyebrow, headline], { autoAlpha: 0, y: 28 });

        const tl = gsap.timeline({
          scrollTrigger: { trigger: root, start: 'top top', end: 'bottom bottom', scrub: 1.2 }
        });
        tl.to(frame,   { scale: 1, borderRadius: '0px', ease: 'power2.inOut', duration: 4 }, 0)
          .to(eyebrow,  { autoAlpha: 1, y: 0, ease: 'power2.out', duration: 2 }, 2)
          .to(headline, { autoAlpha: 1, y: 0, ease: 'power2.out', duration: 2.5 }, 2.5)
          .to([eyebrow, headline], { autoAlpha: 0, y: -20, ease: 'power2.in', duration: 2 }, 6)
          .to(frame, { scale: 0.7, borderRadius: '20px', ease: 'power2.inOut', duration: 4 }, 7);
      });

      // ── Mobile: full-bleed static video, text fades in on scroll ─────────
      mm.add('(max-width: 820px)', () => {
        gsap.set(frame,   { scale: 1, borderRadius: '0px', clearProps: 'all' });
        gsap.set([eyebrow, headline], { autoAlpha: 0, y: 20 });
        gsap.to([eyebrow, headline], {
          autoAlpha: 1, y: 0, stagger: 0.15, duration: 0.9, ease: 'power3.out',
          scrollTrigger: { trigger: root, start: 'top 75%', once: true }
        });
      });
    },

    /* ALWAYS — mouse-parallax depth on the right image + list-item hover zoom */
    always() {
      const root = $('[data-section="always"]');
      if (!root) return;
      const img  = $('.always__r img', root);
      const list = $$('.always__list li', root);
      if (!img) return;

      if (!matchMedia('(hover: hover) and (min-width: 821px)').matches) return;

      const qx = gsap.quickTo(img, 'x', { duration: 1.6, ease: 'power3' });
      const qy = gsap.quickTo(img, 'y', { duration: 1.6, ease: 'power3' });

      root.addEventListener('pointermove', (e) => {
        const r = root.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width  - 0.5;
        const ny = (e.clientY - r.top)  / r.height - 0.5;
        qx(nx * -24);
        qy(ny * -16);
      });
      root.addEventListener('pointerleave', () => { qx(0); qy(0); });

      list.forEach((li) => {
        li.addEventListener('pointerenter', () =>
          gsap.to(img, { scale: 1.06, duration: 0.9, ease: 'power2.out', overwrite: 'auto' }));
        li.addEventListener('pointerleave', () =>
          gsap.to(img, { scale: 1,    duration: 1.3, ease: 'power2.out', overwrite: 'auto' }));
      });
    },

    /* KIT — category ticker that skews with scroll speed */
    kit() {
      const t = initMarquees('.tags__in');
      marqueeVelocity(t);
      const skew = gsap.quickTo('.tags__in', 'skewX', { duration: 0.4, ease: 'power3' });
      ScrollTrigger.create({ onUpdate: (s) => skew(gsap.utils.clamp(-8, 8, s.getVelocity() / -300)) });
    },

    /* VIDEOGRAPHY — infinite drag carousel + 5s preview autoplay + fullscreen modal */
    videography() {
      const root      = $('[data-section="videography"]');
      if (!root) return;

      /* ── pill tab bar ── */
      const tabBar  = $('.vg__tabbar', root);
      const vgTabs  = $$('.vg__tab', root);
      const pill    = $('.vg__pill', root);
      const panels  = $$('[data-vgpanel]', root);
      let activeTab = 0;

      function slidePill(idx, instant) {
        const t  = vgTabs[idx];
        const br = tabBar.getBoundingClientRect();
        const tr = t.getBoundingClientRect();
        gsap.to(pill, { x: tr.left - br.left - 4, width: tr.width,
          duration: instant ? 0 : 0.42, ease: 'power3.out' });
      }
      slidePill(0, true);

      function switchVgTab(idx) {
        if (idx === activeTab) return;
        vgTabs.forEach((t, i) => {
          t.classList.toggle('is-active', i === idx);
          t.setAttribute('aria-selected', i === idx ? 'true' : 'false');
        });
        slidePill(idx);

        const from = panels[activeTab];
        const to   = panels[idx];
        const toItems = $$('.svc__item', to);

        gsap.to(from, { autoAlpha: 0, y: -10, duration: 0.22, ease: 'power2.in',
          onComplete() {
            from.hidden = true;
            gsap.set(from, { y: 0 });
            to.hidden = false;
            gsap.set(to, { autoAlpha: 0, y: 14 });
            gsap.to(to, { autoAlpha: 1, y: 0, duration: 0.32, ease: 'power3.out',
              onComplete: () => ScrollTrigger.refresh() });
            if (idx === 1) initPhGallery();
            if (idx === 2) initGfxLightbox();
            if (toItems.length) {
              gsap.fromTo(toItems,
                { y: 22, autoAlpha: 0 },
                { y: 0, autoAlpha: 1, stagger: 0.045, duration: 0.48, ease: 'power3.out' }
              );
            }
          }
        });
        activeTab = idx;
      }

      vgTabs.forEach((t, i) => t.addEventListener('click', () => switchVgTab(i)));
      window.addEventListener('resize', () => slidePill(activeTab, true));

      /* ── graphics lightbox (lazy-init on first tab activation) ── */
      let gfxLbReady = false;
      function initGfxLightbox() {
        if (gfxLbReady) return;
        gfxLbReady = true;
        const lb      = $('[data-gfx-lightbox]', root);
        if (!lb) return;
        // position:fixed breaks inside GSAP-transformed parents — move to body
        document.body.appendChild(lb);
        const lbImg   = $('[data-gfx-lb-img]');
        const lbClose = $('[data-gfx-lb-close]');
        const lbPrev  = $('[data-gfx-lb-prev]');
        const lbNext  = $('[data-gfx-lb-next]');
        const lbCount = $('[data-gfx-lb-count]');

        const gfxItems = $$('.svc__item', panels[2]);
        const gfxSrcs  = gfxItems.map((el) => { const i = el.querySelector('img'); return { src: i ? i.src : '', alt: i ? i.alt : '' }; });
        let gfxIdx = 0;

        const blockScroll = (e) => e.preventDefault();
        const lockScroll = () => {
          document.body.classList.add('lb-open');
          if (state.lenis) state.lenis.stop();
          lb.addEventListener('wheel',     blockScroll, { passive: false });
          lb.addEventListener('touchmove', blockScroll, { passive: false });
        };
        const unlockScroll = () => {
          document.body.classList.remove('lb-open');
          if (state.lenis) state.lenis.start();
          lb.removeEventListener('wheel',     blockScroll);
          lb.removeEventListener('touchmove', blockScroll);
        };

        const showAt = (idx) => {
          gfxIdx = (idx + gfxSrcs.length) % gfxSrcs.length;
          const { src, alt } = gfxSrcs[gfxIdx];
          lbImg.style.opacity = '0';
          lbImg.onload = () => { lbImg.style.opacity = '1'; };
          lbImg.src = src;
          lbImg.alt = alt;
          if (lbCount) lbCount.textContent = `${gfxIdx + 1} / ${gfxSrcs.length}`;
        };
        const open = (idx) => {
          showAt(idx);
          lb.classList.add('is-open');
          lb.setAttribute('aria-hidden', 'false');
          lockScroll();
        };
        const close = () => {
          lb.classList.remove('is-open');
          lb.setAttribute('aria-hidden', 'true');
          unlockScroll();
          setTimeout(() => { if (!lb.classList.contains('is-open')) lbImg.src = ''; }, 400);
        };

        gfxItems.forEach((item, i) => item.addEventListener('click', () => open(i)));
        if (lbClose) lbClose.addEventListener('click', (e) => { e.stopPropagation(); close(); });
        if (lbPrev)  lbPrev.addEventListener('click',  (e) => { e.stopPropagation(); showAt(gfxIdx - 1); });
        if (lbNext)  lbNext.addEventListener('click',  (e) => { e.stopPropagation(); showAt(gfxIdx + 1); });
        lb.addEventListener('click', (e) => { if (e.target === lb) close(); });
        document.addEventListener('keydown', (e) => {
          if (!lb.classList.contains('is-open')) return;
          if (e.key === 'ArrowLeft')  { e.preventDefault(); showAt(gfxIdx - 1); }
          if (e.key === 'ArrowRight') { e.preventDefault(); showAt(gfxIdx + 1); }
          if (e.key === 'Escape')     close();
        });
      }

      /* ── photography mixed-orientation grid ── */
      let phReady = false;
      function initPhGallery() {
        if (phReady) return;
        phReady = true;

        const grid      = $('[data-ph-grid]', root);
        const pLightbox = $('[data-ph-lightbox]', root);
        if (pLightbox) document.body.appendChild(pLightbox);
        const pLbImg   = pLightbox && pLightbox.querySelector('.ph__lb-img');
        const pLbClose = pLightbox && pLightbox.querySelector('.ph__lb-close');
        if (!grid) return;

        // Alternating H(landscape,span-2) + V(portrait,span-1) layout
        // sequence creates editorial rhythm: [H V] [V H] [H V] [V H] …
        const SRCS = [
          { src:'assets/img/ph-h-pitwall.webp',     alt:'Pit wall action during race weekend',           h:true  },
          { src:'assets/img/p-car-track.jpg',       alt:'Formula car cornering at circuit',               h:false },
          { src:'assets/img/p-cockpit-dark.jpg',    alt:'Driver in cockpit, dramatic low-key lighting',   h:false },
          { src:'assets/img/ph-h-paddock.webp',      alt:'Paddock life and team atmosphere',               h:true  },
          { src:'assets/img/ph-h-garage.webp',       alt:'Team in garage, pre-race preparation',           h:true  },
          { src:'assets/img/p-race-duel.jpg',       alt:'Two Formula cars racing side by side',           h:false },
          { src:'assets/img/p-cockpit-orange.jpg',  alt:'Driver in orange Formula car cockpit',           h:false },
          { src:'assets/img/ph-h-team-work.webp',    alt:'Team working together during race weekend',      h:true  },
          { src:'assets/img/ph-h-cockpit-prep.webp', alt:'Cockpit preparation and driver helmet fitting',  h:true  },
          { src:'assets/img/p-car-overhead.jpg',    alt:'Formula car viewed from above in pit lane',      h:false },
          { src:'assets/img/p-car-dusk.jpg',        alt:'Formula car rear view at golden hour',           h:false },
          { src:'assets/img/ph-h-formation.webp',    alt:'Cars lined up on the grid formation lap',        h:true  },
          { src:'assets/img/ph-h-race-start.webp',   alt:'Race start moment as cars leave the line',          h:true  },
          { src:'assets/img/p-driver-red.jpg',      alt:'Driver in red race suit, paddock portrait',      h:false },
          { src:'assets/img/p-car-rear.jpg',        alt:'Formula car rear at circuit with grandstands',   h:false },
          { src:'assets/img/ph-h-battle.webp',       alt:'Side by side battle through the corner',         h:true  },
          { src:'assets/img/ph-h-celebration.jpg',  alt:'Team and driver celebrating after the race',     h:true  },
          { src:'assets/img/p-car-var.jpg',         alt:'Formula car exiting pit lane',                   h:false },
          { src:'assets/img/p-team-media.jpg',      alt:'PDM media team photographing in the paddock',    h:false },
          { src:'assets/img/ph-h-podium.webp',       alt:'Podium moment, trophy in hand',                  h:true  },
          { src:'assets/img/p-car-display.jpg',     alt:'Formula car on display in paddock hospitality',  h:false },
          { src:'assets/img/p-mechanic.jpg',        alt:'Mechanic working on Formula car at pit wall',    h:false },
        ];
        const N = SRCS.length;

        // Build grid items
        SRCS.forEach(({ src, alt, h }, idx) => {
          const item = document.createElement('figure');
          item.className = `ph-gi${h ? ' ph-gi--h' : ' ph-gi--v'}`;
          const img = document.createElement('img');
          img.src = src; img.alt = alt;
          img.loading = idx < 6 ? 'eager' : 'lazy';
          img.decoding = 'async';
          item.appendChild(img);
          grid.appendChild(item);
          item.addEventListener('click', () => openLightbox(idx));
        });

        // Lightbox
        const pLbPrev  = pLightbox && $('[data-ph-lb-prev]', pLightbox);
        const pLbNext  = pLightbox && $('[data-ph-lb-next]', pLightbox);
        const pLbCount = pLightbox && $('[data-ph-lb-count]', pLightbox);
        let phLbIdx = 0;
        const blockScroll = (e) => e.preventDefault();

        function showLightbox(idx) {
          if (!pLightbox || !pLbImg) return;
          phLbIdx = (idx + N) % N;
          pLbImg.style.opacity = '0';
          pLbImg.onload = () => { pLbImg.style.opacity = '1'; };
          pLbImg.src = SRCS[phLbIdx].src;
          pLbImg.alt = SRCS[phLbIdx].alt;
          if (pLbCount) pLbCount.textContent = `${phLbIdx + 1} / ${N}`;
        }
        function openLightbox(idx) {
          if (!pLightbox) return;
          showLightbox(idx);
          pLightbox.setAttribute('aria-hidden', 'false');
          pLightbox.classList.add('is-open');
          document.body.classList.add('lb-open');
          if (state.lenis) state.lenis.stop();
          pLightbox.addEventListener('wheel',     blockScroll, { passive: false });
          pLightbox.addEventListener('touchmove', blockScroll, { passive: false });
        }
        function closeLightbox() {
          if (!pLightbox) return;
          pLightbox.classList.remove('is-open');
          pLightbox.setAttribute('aria-hidden', 'true');
          document.body.classList.remove('lb-open');
          if (state.lenis) state.lenis.start();
          pLightbox.removeEventListener('wheel',     blockScroll);
          pLightbox.removeEventListener('touchmove', blockScroll);
        }
        if (pLbClose) pLbClose.addEventListener('click', (e) => { e.stopPropagation(); closeLightbox(); });
        if (pLbPrev)  pLbPrev.addEventListener('click',  (e) => { e.stopPropagation(); showLightbox(phLbIdx - 1); });
        if (pLbNext)  pLbNext.addEventListener('click',  (e) => { e.stopPropagation(); showLightbox(phLbIdx + 1); });
        if (pLightbox) pLightbox.addEventListener('click', (e) => { if (e.target === pLightbox) closeLightbox(); });
        document.addEventListener('keydown', (e) => {
          if (!pLightbox || !pLightbox.classList.contains('is-open')) return;
          if (e.key === 'ArrowLeft')  { e.preventDefault(); showLightbox(phLbIdx - 1); }
          if (e.key === 'ArrowRight') { e.preventDefault(); showLightbox(phLbIdx + 1); }
          if (e.key === 'Escape') closeLightbox();
        });
      }
      /* ── end pill tab bar ── */

      const trackWrap = $('[data-vg-wrap]', root);
      const cards     = $$('.vg__card', root);
      const arrowL    = $('.vg__arr--l', root);
      const arrowR    = $('.vg__arr--r', root);
      const N         = cards.length;
      if (N === 0) return;

      /* inject muted preview <video> into each card thumb */
      const previewVids = cards.map(card => {
        const src = card.dataset.video;
        if (!src) return null;
        const v = document.createElement('video');
        v.className   = 'vg__preview';
        v.src         = src;
        v.muted       = true;
        v.playsInline = true;
        v.preload     = 'metadata';
        card.querySelector('.vg__thumb').prepend(v);
        return v;
      });

      /* 5-second loop preview for the center (active) card */
      let previewTimer = null;
      let activeIdx    = -1;
      let sectionLive  = false;

      function playPreview(idx) {
        const v = previewVids[idx];
        if (!v) return;
        cards[idx].classList.add('is-previewing');
        v.currentTime = 0;
        v.play().catch(() => {});
        clearTimeout(previewTimer);
        const loop = () => { v.currentTime = 0; v.play().catch(() => {}); previewTimer = setTimeout(loop, 5000); };
        previewTimer = setTimeout(loop, 5000);
      }

      function stopPreview(idx) {
        clearTimeout(previewTimer);
        const v = previewVids[idx];
        if (v) { v.pause(); v.currentTime = 0; }
        cards[idx]?.classList.remove('is-previewing');
      }

      function switchPreview(newIdx) {
        if (newIdx === activeIdx) return;
        if (activeIdx >= 0) stopPreview(activeIdx);
        activeIdx = newIdx;
        if (sectionLive) playPreview(newIdx);
      }

      /* build fullscreen modal once, append to body */
      const modal = document.createElement('div');
      modal.className = 'vg-modal';
      modal.setAttribute('hidden', '');
      modal.innerHTML =
        '<div class="vg-modal__bd"></div>' +
        '<div class="vg-modal__box"><video class="vg-modal__vid" playsinline controls></video></div>' +
        '<button class="vg-modal__close" aria-label="Close video">' +
        '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">' +
        '<path d="M1.5 1.5l15 15M16.5 1.5l-15 15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
        '</svg></button>';
      document.body.appendChild(modal);

      const mVid   = modal.querySelector('.vg-modal__vid');
      const mBd    = modal.querySelector('.vg-modal__bd');
      const mClose = modal.querySelector('.vg-modal__close');
      const mBox   = modal.querySelector('.vg-modal__box');
      let modalOpen = false;

      function openModal(src) {
        if (modalOpen) return;
        modalOpen = true;
        mVid.src = src;
        modal.removeAttribute('hidden');
        document.body.classList.add('vg-modal-open');
        gsap.set(mBox, { scale: 0.88, autoAlpha: 0 });
        gsap.set(mBd,  { autoAlpha: 0 });
        gsap.to(mBd,  { autoAlpha: 1, duration: 0.35, ease: 'power2.out' });
        gsap.to(mBox, { scale: 1, autoAlpha: 1, duration: 0.45, ease: 'expo.out' });
        mVid.play().catch(() => {});
      }

      function closeModal() {
        if (!modalOpen) return;
        modalOpen = false;
        gsap.to(mBox, { scale: 0.88, autoAlpha: 0, duration: 0.28, ease: 'power2.in' });
        gsap.to(mBd,  { autoAlpha: 0, duration: 0.28, ease: 'power2.in',
          onComplete() { modal.setAttribute('hidden', ''); mVid.pause(); mVid.src = ''; document.body.classList.remove('vg-modal-open'); }
        });
      }

      mClose.addEventListener('click', closeModal);
      mBd.addEventListener('click', closeModal);
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modalOpen) closeModal(); });
      state.openVideoModal = openModal;

      /* carousel layout */
      let containerW = 0, cardW = 0, spacing = 0, totalW = 0;

      function measure() {
        containerW = trackWrap.offsetWidth;
        cardW      = cards[0].offsetWidth;
        spacing    = cardW + Math.round(containerW * 0.042);
        totalW     = spacing * N;
      }

      const proxy = { x: 0 };

      function layoutCards(x) {
        const cx = containerW / 2;
        cards.forEach((card, i) => {
          let rel = ((i * spacing - x % totalW) % totalW + totalW) % totalW;
          if (rel > totalW / 2) rel -= totalW;
          const lx = cx + rel - cardW / 2;
          const d  = Math.abs(rel) / spacing;
          gsap.set(card, {
            x:        lx,
            yPercent: -50,
            scale:    Math.max(0.72, 1 - d * 0.1),
            opacity:  Math.max(0.28, 1 - d * 0.24),
            zIndex:   Math.round(100 - d * 20),
          });
        });
        const ai = (((Math.round(x / spacing) % N) + N) % N);
        cards.forEach((c, i) => c.classList.toggle('is-active', i === ai));
        switchPreview(ai);
      }

      function snapTo(x, instant = false) {
        const target = Math.round(x / spacing) * spacing;
        if (instant) { proxy.x = target; layoutCards(target); return; }
        gsap.to(proxy, { x: target, duration: 0.92, ease: 'expo.out', overwrite: true,
          onUpdate: () => layoutCards(proxy.x) });
      }

      /* drag + tap detection */
      let isDrag = false, startCX = 0, startPX = 0, vx = 0, lx = 0, lt = 0;
      let dragDelta = 0, downTarget = null;

      trackWrap.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        isDrag = true; startCX = e.clientX; startPX = proxy.x;
        dragDelta = 0; downTarget = e.target;
        vx = 0; lx = e.clientX; lt = performance.now();
        trackWrap.classList.add('is-dragging');
        trackWrap.setPointerCapture(e.pointerId);
        gsap.killTweensOf(proxy);
      });

      trackWrap.addEventListener('pointermove', (e) => {
        if (!isDrag) return;
        dragDelta = Math.abs(e.clientX - startCX);
        const now = performance.now(), dt = now - lt;
        if (dt > 0) vx = (e.clientX - lx) / dt * 16;
        lx = e.clientX; lt = now;
        proxy.x = startPX - (e.clientX - startCX);
        layoutCards(proxy.x);
      });

      trackWrap.addEventListener('pointerup', () => {
        if (!isDrag) return;
        const wasTap = dragDelta < 8;
        isDrag = false;
        trackWrap.classList.remove('is-dragging');
        const advance = Math.abs(vx) > 4 ? (vx < 0 ? 1 : -1) : 0;
        snapTo(proxy.x + advance * spacing * 0.55);
        if (wasTap) {
          const card = downTarget?.closest('.vg__card');
          if (card?.dataset.video) openModal(card.dataset.video);
        }
      });

      trackWrap.addEventListener('pointercancel', () => {
        if (!isDrag) return;
        isDrag = false;
        trackWrap.classList.remove('is-dragging');
        snapTo(proxy.x);
      });

      if (arrowL) arrowL.addEventListener('click', () => snapTo(proxy.x - spacing));
      if (arrowR) arrowR.addEventListener('click', () => snapTo(proxy.x + spacing));

      trackWrap.setAttribute('tabindex', '0');
      trackWrap.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft')  snapTo(proxy.x - spacing);
        if (e.key === 'ArrowRight') snapTo(proxy.x + spacing);
      });

      window.addEventListener('resize', () => { measure(); layoutCards(proxy.x); }, { passive: true });

      /* start/stop preview as section enters or leaves the viewport */
      const io = new IntersectionObserver(([entry]) => {
        sectionLive = entry.isIntersecting;
        if (sectionLive && activeIdx >= 0) playPreview(activeIdx);
        else stopPreview(activeIdx);
      }, { threshold: 0.25 });
      io.observe(root);

      /* initial reveal */
      gsap.set(trackWrap, { autoAlpha: 0 });
      ScrollTrigger.create({
        trigger: root, start: 'top 72%', once: true,
        onEnter: () => {
          measure(); snapTo(0, true);
          gsap.to(trackWrap, { autoAlpha: 1, duration: 0.9, ease: 'power2.out',
            onComplete: () => ScrollTrigger.refresh() });
        },
      });

      measure(); snapTo(0, true);
    },

    /* AMBASSADORS — GSAP-pinned horizontal scroll (desktop); native overflow scroll (mobile) */
    ambassadors() {
      const root = $('[data-section="ambassadors"]');
      if (!root) return;
      const track = $('.amb__track', root);
      const cards = $$('.amb__card', root);

      const mm = gsap.matchMedia();

      mm.add(CFG.desktop, () => {
        // Pin the section; translate the track left as user scrolls down
        const travelDist = () => track.scrollWidth - document.documentElement.clientWidth;

        const tween = gsap.to(track, {
          x: () => -travelDist(),
          ease: 'none',
        });

        // Size cards to the height left under the heading, so photo + series + name +
        // achievements + IG are all on screen the moment the section pins (e.g. 13" MacBook Air)
        const wrap = $('.amb__track-wrap', root);
        const fit = () => {
          const wrapTop = wrap.getBoundingClientRect().top - root.getBoundingClientRect().top;
          const padB = parseFloat(getComputedStyle(track).paddingBottom) || 0;
          let w = Math.min(420, Math.max(240, window.innerWidth * 0.28));
          for (let i = 0; i < 2; i++) { // info height depends on card width, so settle twice
            root.style.setProperty('--amb-card-w', w + 'px');
            const info = Math.max(...cards.map((c) => $('.amb__info', c).offsetHeight));
            const photoH = window.innerHeight - wrapTop - padB - info;
            w = Math.max(200, Math.min(420, window.innerWidth * 0.28, photoH * 0.75));
          }
          root.style.setProperty('--amb-card-w', w + 'px');
        };
        fit();
        ScrollTrigger.addEventListener('refreshInit', fit);

        ScrollTrigger.create({
          trigger: root,
          animation: tween,
          pin: true,
          scrub: 1,
          start: 'top top',
          end: () => '+=' + travelDist(),
          invalidateOnRefresh: true,
        });

        // stagger cards in as section enters the viewport
        gsap.set(cards, { autoAlpha: 0, y: 28 });
        ScrollTrigger.create({
          trigger: root, start: 'top 80%', once: true,
          onEnter: () => gsap.to(cards, { autoAlpha: 1, y: 0, duration: 1, stagger: 0.1, ease: CFG.ease }),
        });

        return () => {
          ScrollTrigger.removeEventListener('refreshInit', fit);
          root.style.removeProperty('--amb-card-w');
        };
      });

      mm.add('(max-width: 820px)', () => {
        // Mobile: native swipe row, staggered reveal
        gsap.set(cards, { autoAlpha: 0, y: 28 });
        ScrollTrigger.create({
          trigger: root, start: 'top 76%', once: true,
          onEnter: () => gsap.to(cards, { autoAlpha: 1, y: 0, duration: 0.9, stagger: 0.1, ease: CFG.ease }),
        });
      });
    },

    /* CONTACT — validation, submit feedback. POSTs to the Worker at /api/contact (emails via Resend). */
    contact() {
      const form = $('#form'), msg = $('#formMsg'), btn = $('button[type="submit"]', form);
      let sending = false;
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        let ok = true;
        $$('#f-name,#f-email', form).forEach((i) => {
          const bad = !i.value.trim() || (i.type === 'email' && !/^\S+@\S+\.\S+$/.test(i.value));
          i.closest('.fld').classList.toggle('err', bad); if (bad) ok = false;
        });
        if (!ok) {
          msg.style.color = '#ff5d73'; msg.textContent = 'Please add your name and a valid email.';
          gsap.fromTo(form, { x: -8 }, { x: 0, duration: 0.6, ease: 'elastic.out(1,.3)' }); return;
        }
        if (sending) return;
        sending = true; btn.disabled = true;
        msg.style.color = ''; msg.textContent = 'Sending…';
        try {
          const res = await fetch('/api/contact', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(Object.fromEntries(new FormData(form))),
          });
          if (!res.ok || !(await res.json()).ok) throw new Error('send failed');
          msg.textContent = 'Thanks. We’ll be in touch about your season.';
          form.reset();
        } catch {
          msg.style.color = '#ff5d73';
          msg.textContent = 'Sorry, that didn’t send. Please email info@pdmedia.co.uk.';
        } finally {
          gsap.fromTo(msg, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.6 });
          sending = false; btn.disabled = false;
        }
      });
    },

  };

  /* ---------- 5. BOOT ---------- */
  const mm = gsap.matchMedia();

  mm.add(CFG.motionOK, () => {
    const lenis = initSmoothScroll();
    state.lenis = lenis;
    const offCursor = initCursor();
    initHeader();
    initSplits();
    initReveals();
    initParallax();
    initCounters();
    initMagnetic();
    initGlitch();
    initAgenda();
    Object.keys(SECTIONS).forEach((name) => { if ($(`[data-section="${name}"]`)) SECTIONS[name](); });
    ScrollTrigger.refresh();
    initLoader(lenis, () => state.heroIn && state.heroIn.play());
    // images change layout once loaded
    window.addEventListener('load', () => ScrollTrigger.refresh());
    return () => { lenis && lenis._off && lenis._off(); offCursor && offCursor(); };
  });

  // Reduced motion: show everything as a normal static page, keep the form + menu working
  mm.add('(prefers-reduced-motion: reduce)', () => {
    document.documentElement.classList.remove('js');
    SECTIONS.contact();
    const burger = $('#burger');
    burger.addEventListener('click', () => {
      const open = document.body.classList.toggle('menu-open');
      burger.setAttribute('aria-expanded', open);
    });
  });
})();

/* ============================= Route Map (Leaflet) ============================= */
(function () {
  if (typeof L === 'undefined' || !document.getElementById('rm-map')) return;

  const CITIES = [
    { id:'montreal',  name:'Montreal',  cat:'Americas',    region:'Quebec, Canada',           coords:'45.5017° N, 73.5673° W', lat:45.5017,  lng:-73.5673, img:'assets/img/map-montreal.webp', pos:'50% 50%' },
    { id:'london',    name:'London',    cat:'Europe',      region:'United Kingdom',           coords:'51.5074° N, 0.1278° W',  lat:51.5074,  lng:-0.1278,  img:'assets/img/map-london.webp', pos:'50% 68%' },
    { id:'monaco',    name:'Monaco',    cat:'Europe',      region:'Principality of Monaco',   coords:'43.7384° N, 7.4246° E',  lat:43.7384,  lng:7.4246,   img:'assets/img/map-monaco.webp', pos:'50% 70%' },
    { id:'monza',     name:'Monza',     cat:'Europe',      region:'Italy',                    coords:'45.6156° N, 9.2811° E',  lat:45.6156,  lng:9.2811,   img:'assets/img/map-monza.webp', pos:'50% 45%' },
    { id:'barcelona', name:'Barcelona', cat:'Europe',      region:'Spain',                    coords:'41.3851° N, 2.1734° E',  lat:41.3851,  lng:2.1734,   img:'assets/img/map-barcelona.webp', pos:'50% 80%' },
    { id:'dubai',     name:'Dubai',     cat:'Middle East', region:'UAE',                      coords:'25.2048° N, 55.2708° E', lat:25.2048,  lng:55.2708,  img:'assets/img/map-dubai.webp', pos:'50% 95%' },
    { id:'macau',     name:'Macau',     cat:'Asia',        region:'Macau SAR, China',         coords:'22.1987° N, 113.5439° E',lat:22.1987,  lng:113.5439, img:'assets/img/map-macau.webp', pos:'50% 38%' },
    { id:'melbourne', name:'Melbourne', cat:'Oceania',     region:'Australia',                coords:'37.8136° S, 144.9631° E',lat:-37.8136, lng:144.9631, img:'assets/img/map-melbourne.webp', pos:'50% 40%' },
  ];

  /* touch devices (iPad, phones): the map is scroll-driven, so it must never swallow a swipe */
  const isTouch = window.matchMedia('(hover: none), (pointer: coarse)').matches;

  /* ---- init map ---- */
  const map = L.map('rm-map', {
    center: [20, 40],
    zoom: 2,
    zoomControl: false,
    scrollWheelZoom: false,
    dragging: !isTouch,
    touchZoom: false,
    doubleClickZoom: !isTouch,
    attributionControl: true
  });

  /* Esri dark gray canvas — free, no API key required in production */
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
    attribution: 'Tiles &copy; Esri',
    maxZoom: 16,
    updateWhenZooming: false, /* don't fetch tiles mid-flight: smoother flyTo, fewer requests */
    keepBuffer: 4
  }).addTo(map);

  if (!isTouch) L.control.zoom({ position: 'topright' }).addTo(map);

  /* ---- mobile city stack (vertical scroll, no map) ---- */
  const stackEl = document.getElementById('rm-city-stack');
  if (stackEl) {
    CITIES.forEach((c, i) => {
      const card = document.createElement('div');
      card.className = 'rm-city-card';
      card.innerHTML = `
        <div class="rm-city-card__photo">
          <img src="${c.img}" alt="${c.name}" loading="lazy" decoding="async">
          <span class="rm-city-card__num">${String(i + 1).padStart(2, '0')}</span>
        </div>
        <div class="rm-city-card__body">
          <div class="rm-city-card__row">
            <p class="rm-city-card__name">${c.name}</p>
            <span class="rm-city-card__cat">${c.cat}</span>
          </div>
          <p class="rm-city-card__region">${c.region}</p>
          <p class="rm-city-card__coords">${c.coords}</p>
        </div>`;
      /* set via CSSOM: CSP blocks inline style="" attributes */
      card.querySelector('img').style.objectPosition = c.pos || '50% 50%';
      stackEl.appendChild(card);
    });
  }

  /* ---- ghost route (full overview) ---- */
  const routeCoords = CITIES.map(c => [c.lat, c.lng]);
  const routeLine = L.polyline(routeCoords, {
    color: '#00aeef',
    weight: 1.5,
    opacity: 0.18
  }).addTo(map);

  /* extra bottom padding keeps the last stops clear of the footer fade */
  const FIT = { paddingTopLeft: [70, 90], paddingBottomRight: [70, 220] };
  map.fitBounds(routeLine.getBounds(), FIT);

  /* ---- popup card builder ---- */
  function cardHTML(c, stopNum) {
    return `
      <div class="rm-card__photo">
        <img src="${c.img}" alt="${c.name}" style="object-position:${c.pos||'50% 50%'}" loading="lazy">
        <span class="rm-card__stop">${stopNum}</span>
        <button class="rm-card__photo-close" onclick="(function(b){var p=b.closest('.leaflet-popup');if(p){var cb=p.querySelector('.leaflet-popup-close-button');if(cb)cb.click();}})(this)" aria-label="Close">
          <svg width="11" height="11" viewBox="0 0 11 11" fill="none"><path d="M1 1l9 9M10 1L1 10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
        </button>
      </div>
      <div class="rm-card__body">
        <div class="rm-card__row1">
          <p class="rm-card__city">${c.name}</p>
          <span class="rm-card__cat">${c.cat}</span>
        </div>
        <p class="rm-card__region">${c.region}</p>
        <p class="rm-card__coords">${c.coords}</p>
        <div class="rm-card__stats">
          <span class="rm-card__stat">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><circle cx="7" cy="7" r="5.5" stroke="currentColor" stroke-width="1.3"/><circle cx="7" cy="7" r="2" fill="currentColor"/></svg>
            PDM Coverage
          </span>
          <span class="rm-card__stat">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M2 10.5l2.5-4L7 9l2-2.5L12 10.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>
            Season 2027
          </span>
        </div>
      </div>`;
  }

  /* ---- markers ---- */
  const markerRefs = [];

  CITIES.forEach((c, i) => {
    const stopNum = i + 1;
    const isPhoto = i === 0;
    const sz = isPhoto ? 52 : 36;
    const iconHtml = isPhoto
      ? `<div class="rm-photo-marker"><img src="${c.img}" alt="${c.name}" loading="lazy"></div>`
      : `<div class="rm-num-marker">${stopNum}</div>`;

    const icon = L.divIcon({
      className: '',
      html: iconHtml,
      iconSize: [sz, sz],
      iconAnchor: [sz / 2, sz / 2],
      popupAnchor: [0, -(sz / 2 + 8)]
    });

    const marker = L.marker([c.lat, c.lng], { icon, title: c.name });
    marker.addTo(map);
    markerRefs.push(marker);
  });

  /* ---- per-segment progress lines (animated in as stops are reached) ---- */
  const segStates = CITIES.slice(0, -1).map(() => ({ opacity: 0 }));
  const segments  = CITIES.slice(0, -1).map((c, i) =>
    L.polyline([[c.lat, c.lng], [CITIES[i + 1].lat, CITIES[i + 1].lng]], {
      color: '#00aeef', weight: 2.5, opacity: 0
    }).addTo(map)
  );

  /* ---- custom centered card overlay ---- */
  const overlayEl     = document.getElementById('rm-card-overlay');
  const cardImg       = overlayEl && overlayEl.querySelector('#rm-card-img');
  const cardStopBadge = overlayEl && overlayEl.querySelector('#rm-card-stop-badge');
  const cardCityName  = overlayEl && overlayEl.querySelector('#rm-card-city-name');
  const cardCatName   = overlayEl && overlayEl.querySelector('#rm-card-cat-name');
  const cardRegion    = overlayEl && overlayEl.querySelector('#rm-card-region-text');
  const cardCoords    = overlayEl && overlayEl.querySelector('#rm-card-coords-text');

  function showCard(idx) {
    const c = CITIES[idx];
    if (cardStopBadge) cardStopBadge.textContent = String(idx + 1).padStart(2, '0');
    if (cardCityName)  cardCityName.textContent  = c.name;
    if (cardCatName)   cardCatName.textContent   = c.cat;
    if (cardRegion)    cardRegion.textContent     = c.region;
    if (cardCoords)    cardCoords.textContent     = c.coords;
    /* set src here (not in HTML) so the image loads on-demand, not on page load */
    if (cardImg) { cardImg.alt = c.name; cardImg.style.objectPosition = c.pos || '50% 50%'; if (cardImg.dataset.src !== c.img) { cardImg.src = c.img; cardImg.dataset.src = c.img; } }
    if (overlayEl) { overlayEl.setAttribute('aria-hidden', 'false'); overlayEl.classList.add('is-open'); }
  }

  function hideCard() {
    if (overlayEl) { overlayEl.classList.remove('is-open'); overlayEl.setAttribute('aria-hidden', 'true'); }
  }

  overlayEl && overlayEl.querySelector('#rm-card-close')?.addEventListener('click', () => {
    hideCard();
    stateCardOpen = false;
  });

  /* ---- GSAP scroll tour — two-phase per city (fly+show, hide) ---- */
  const hudEl   = document.getElementById('rm-hud');
  const hudNum  = hudEl && hudEl.querySelector('.rm-hud__num');
  const hudCity = hudEl && hudEl.querySelector('.rm-hud__city');

  let stateCity      = -1;
  let stateCardOpen  = false;
  let openTimer      = null;
  let pendingMoveEnd = null;

  function clearPending() {
    if (openTimer)      { clearTimeout(openTimer); openTimer = null; }
    if (pendingMoveEnd) { map.off('moveend', pendingMoveEnd); pendingMoveEnd = null; }
  }

  function handleMapState(cityIdx, shouldOpen) {
    const cityChanged = cityIdx !== stateCity;
    const cardChanged = shouldOpen !== stateCardOpen;
    if (!cityChanged && !cardChanged) return;

    /* ---- new city ---- */
    if (cityChanged) {
      const isFirst = stateCity < 0;
      stateCity = cityIdx;
      const c = CITIES[cityIdx];

      clearPending();
      hideCard();
      map.flyTo([c.lat, c.lng], 7, { duration: 0.85, animate: true });

      /* marker active states */
      markerRefs.forEach((m, i) => {
        const el = m.getElement();
        if (!el) return;
        const dot = el.querySelector('.rm-num-marker, .rm-photo-marker');
        if (dot) dot.classList.toggle('is-active', i === cityIdx);
      });

      /* route segment progress */
      segments.forEach((seg, i) => {
        const target = i < cityIdx ? 0.9 : 0;
        gsap.to(segStates[i], {
          opacity: target, duration: 0.45, ease: 'power2.out', overwrite: true,
          onUpdate() { seg.setStyle({ opacity: segStates[i].opacity }); }
        });
      });

      /* HUD */
      if (hudEl) {
        if (hudNum) hudNum.textContent = String(cityIdx + 1).padStart(2, '0');
        if (isFirst) {
          if (hudCity) hudCity.textContent = c.name.toUpperCase();
          gsap.to(hudEl, { opacity: 1, duration: 0.5 });
        } else if (hudCity) {
          gsap.to(hudCity, {
            opacity: 0, y: -8, duration: 0.15, ease: 'power1.in',
            onComplete() {
              hudCity.textContent = c.name.toUpperCase();
              gsap.to(hudCity, { opacity: 1, y: 0, duration: 0.25, ease: 'power2.out' });
            }
          });
        }
      }
    }

    /* ---- show / hide card ---- */
    if (cityChanged || cardChanged) {
      stateCardOpen = shouldOpen;
      if (shouldOpen) {
        clearPending();
        if (cityChanged) {
          /* wait for fly to finish, then show centered card */
          pendingMoveEnd = function onMoveEnd() {
            pendingMoveEnd = null;
            if (stateCity === cityIdx && stateCardOpen) showCard(cityIdx);
          };
          map.once('moveend', pendingMoveEnd);
        } else {
          openTimer = setTimeout(() => {
            if (stateCity === cityIdx && stateCardOpen) showCard(cityIdx);
            openTimer = null;
          }, 60);
        }
      } else {
        clearPending();
        hideCard();
      }
    }
  }

  function resetTour() {
    clearPending();
    hideCard();
    stateCity     = -1;
    stateCardOpen = false;
    if (hudEl) gsap.to(hudEl, { opacity: 0, duration: 0.3 });
    markerRefs.forEach(m => {
      const el = m.getElement();
      if (!el) return;
      el.querySelector('.rm-num-marker, .rm-photo-marker')?.classList.remove('is-active');
    });
    segments.forEach((seg, i) => { segStates[i].opacity = 0; seg.setStyle({ opacity: 0 }); });
    map.fitBounds(routeLine.getBounds(), FIT);
  }

  /* map tour above 820px (same breakpoint as the rest of the site), city stack below.
     gsap.matchMedia rebuilds/reverts it live, so rotating an iPad or resizing a window
     never leaves the pinned tour running under the mobile layout (or vice versa). */
  gsap.matchMedia().add('(min-width: 821px)', () => {
    map.invalidateSize();   /* the map was display:none below 821px, so Leaflet's size is stale */
    resetTour();
    ScrollTrigger.create({
      trigger: '#route-map',
      start: 'top top',
      /* 8 cities × 300svh on desktop; half that on touch so swiping through doesn't feel stuck */
      end: isTouch ? '+=1200%' : '+=2400%',
      pin: true,
      invalidateOnRefresh: true,
      onUpdate(self) {
        const raw   = self.progress * 8;
        const city  = Math.min(Math.floor(raw), 7);
        const local = raw - city;
        handleMapState(city, local < 0.65);
      },
      onLeaveBack: resetTour
    });
    return () => { clearPending(); hideCard(); stateCity = -1; stateCardOpen = false; };
  });

  /* rotation / resize within the desktop range (e.g. iPad portrait 834 → landscape 1194):
     the breakpoint doesn't change, so resync Leaflet's size after ScrollTrigger re-lays out the pin */
  ScrollTrigger.addEventListener('refresh', () => {
    if (!document.getElementById('rm-map').offsetWidth) return;
    map.invalidateSize({ pan: false });
    if (stateCity >= 0) map.setView([CITIES[stateCity].lat, CITIES[stateCity].lng], 7, { animate: false });
    else map.fitBounds(routeLine.getBounds(), FIT);
  });
}());
