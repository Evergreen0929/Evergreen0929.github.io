/* Code as VideoEdit showcase page.
   1 language switch  2 text that settles out of changing characters  3 videos that settle out of code characters
   4 lazy, synchronised playback  5 the opening sequence  6 process panels and the enlarged view
   Drawing: characters are stamped from a pre-rendered sheet and only the cells that change are redrawn. */
(() => {
'use strict';
const root = document.documentElement;
const Q = new URLSearchParams(location.search);
const RM = Q.has('still');      // the animations play whatever the system's reduce-motion setting says; ?still turns them off
const NOISE = 'abcdefghijklmnopqrstuvwxyz0123456789{}[]()<>=+-*/;:._#$%&|^~!?';
const WIDE = '｛｝［］（）＜＞＝＋－＊／；：＃＄％＆｜０１２３４５６７８９';
const RAMP = " .`'-:,;~=+*<>!?/|()[]{}iltfjxvczsuonaeykhdbpqgmw#%&$@8BWM";   // light to dense
const DENSE = '#@$%&8BWM';
const CJK = /[\u2E80-\u9FFF\uFF00-\uFFEF\u3000-\u303F]/;
const pick = s => s[(Math.random() * s.length) | 0];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const $$ = (s, e = document) => Array.from(e.querySelectorAll(s));
const tile = code => (code > 32 && code < 127 ? code - 32 : 0);            // place of a character on the sheet; 0 = blank
const rndTile = s => s.charCodeAt((Math.random() * s.length) | 0) - 32;
let CODE = ['def render(t):'];
try { CODE = JSON.parse(document.getElementById('cav-code').textContent); } catch (e) {}
const monoFam = () => getComputedStyle(document.body).getPropertyValue('--mono').trim() || 'monospace';

/* ---------- 1 language */
/* English unless the address says ?lang=zh or the visitor has picked Chinese with the switch; only that pick is remembered
   (under a key of its own: what earlier versions stored on every visit is not read) */
function setLang(l, keep) {
  root.dataset.lang = l;
  if (keep) { try { localStorage.setItem('cav-lang-pick', l); } catch (e) {} }
  $$('[data-setlang]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.setlang === l)));
}
let lang0 = Q.get('lang');
if (!lang0) { try { lang0 = localStorage.getItem('cav-lang-pick'); } catch (e) {} }
if (lang0 !== 'en' && lang0 !== 'zh') lang0 = 'en';
setLang(lang0, false);
$$('[data-setlang]').forEach(b => b.addEventListener('click', () => setLang(b.dataset.setlang, true)));

/* ---------- 2 text scramble: every character keeps its place and width, a code glyph flickers over it until it settles */
function prep(el) {
  if (el._chars) return el._chars;
  const chars = [], nodes = [];
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) nodes.push(w.currentNode);
  for (const n of nodes) {
    if (!n.nodeValue.trim()) continue;
    const frag = document.createDocumentFragment();
    const parts = n.nodeValue.match(/[\u2E80-\u9FFF\uFF00-\uFFEF\u3000-\u303F]|[^\s\u2E80-\u9FFF\uFF00-\uFFEF\u3000-\u303F]+|\s+/g) || [];
    for (const part of parts) {
      if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); continue; }
      const word = document.createElement('span');
      word.className = 'sw';
      for (const ch of part) {
        const c = document.createElement('span'), f = document.createElement('span'), g = document.createElement('span');
        const wide = CJK.test(ch);
        c.className = wide ? 'sc w' : 'sc'; f.className = 'sf'; g.className = 'sg';
        f.textContent = ch; g.setAttribute('aria-hidden', 'true');
        c.append(f, g); word.appendChild(c);
        chars.push({ c, g, wide });
      }
      frag.appendChild(word);
    }
    n.parentNode.replaceChild(frag, n);
  }
  el._chars = chars;
  return chars;
}
function scramble(el, o = {}) {
  const dur = o.dur ?? 650, order = o.order || 'lr';
  const chars = prep(el);
  el.classList.remove('done');
  if (RM || !chars.length) { el.classList.add('done'); return Promise.resolve(); }
  const n = chars.length, st = Math.min(o.stagger ?? 24, (o.span ?? 1100) / n);
  chars.forEach((x, i) => {
    x.end = (order === 'rand' ? Math.random() * n : i) * st + dur * (0.45 + Math.random() * 0.55);
    x.next = 0; x.live = true;
    x.c.classList.add('on');
    x.g.textContent = pick(x.wide ? WIDE : NOISE);
  });
  el.classList.add('scr');
  const t0 = performance.now();
  return new Promise(res => {
    const tick = now => {
      const t = now - t0;
      let live = 0;
      for (const x of chars) {
        if (!x.live) continue;
        if (t >= x.end) { x.c.classList.remove('on'); x.live = false; continue; }
        live++;
        if (t >= x.next) { x.g.textContent = pick(x.wide ? WIDE : NOISE); x.next = t + 45 + Math.random() * 70; }
      }
      if (live) requestAnimationFrame(tick);
      else { el.classList.remove('scr'); el.classList.add('done'); res(); }
    };
    requestAnimationFrame(tick);
  });
}
/* a block of code: one line after another */
function scrambleLines(pre, per = 42) {
  $$('.ln', pre).forEach((l, i) => setTimeout(() => scramble(l, { dur: 260, stagger: 5, span: 240 }), i * per));
}

/* ---------- character sheet: every printable ASCII character once per variant, in tiles of cw x ch device pixels */
const sheets = new Map();
function sheet(fam, fs, cw, ch, variants) {
  const key = [fam, fs, cw, ch, JSON.stringify(variants)].join('/');
  let s = sheets.get(key);
  if (s) return s;
  s = document.createElement('canvas');
  s.width = 95 * cw; s.height = variants.length * ch;
  const x = s.getContext('2d');
  x.font = `${fs}px ${fam}`; x.textAlign = 'center'; x.textBaseline = 'middle';
  variants.forEach(([fg, bg, alpha], v) => {
    for (let i = 0; i < 95; i++) {
      const tx = i * cw, ty = v * ch;
      x.save(); x.beginPath(); x.rect(tx, ty, cw, ch); x.clip();
      if (bg) { x.fillStyle = bg; x.fillRect(tx, ty, cw, ch); }
      x.globalAlpha = alpha ?? 1; x.fillStyle = fg;
      x.fillText(String.fromCharCode(32 + i), tx + cw / 2, ty + ch / 2 + fs * 0.05);
      x.restore();
    }
  });
  sheets.set(key, s);
  return s;
}

/* ---------- 3 glyph video: a canvas over the video shows code, then the picture as characters, then gives way to the video.
   Per frame: the video is read at one pixel per cell; the character shapes live in a mask canvas that is touched only where
   a cell's character changes; colour is laid over the whole mask in one go. */
class GV {
  constructor(w) {
    this.w = w; w._gv = this;
    this.v = w.querySelector('video');
    this.c = document.createElement('canvas');
    this.c.className = 'gv-c'; this.c.setAttribute('aria-hidden', 'true');
    w.appendChild(this.c);
    this.ctx = this.c.getContext('2d');
    this.m = document.createElement('canvas'); this.mx = this.m.getContext('2d');
    this.s = document.createElement('canvas'); this.sx = this.s.getContext('2d', { willReadFrequently: true });
    this.k = document.createElement('canvas'); this.kx = this.k.getContext('2d');      // colour of each cell's character
    this.u = document.createElement('canvas'); this.ux = this.u.getContext('2d');      // wash under each cell
    this.mode = w.dataset.gv || 'mono';            // mono | chroma | develop (ink first, colour bleeds in)
    this.order = w.dataset.gvOrder || 'scan';      // scan | lr | center | random
    this.poster = null;
    if (this.v && this.v.poster) { const im = new Image(); im.onload = () => { this.poster = im; }; im.src = this.v.poster; }
    this.seed = (Math.random() * CODE.length) | 0;
    this.state = 'wait';
  }
  layout() {
    const r = this.w.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    const fs = +this.w.dataset.gvSize || Math.max(7, Math.min(12, r.width / 68));
    const fsD = Math.round(fs * dpr), cw = Math.max(3, Math.round(fs * 0.6 * dpr)), ch = Math.max(4, Math.round(fs * 1.06 * dpr));
    const cols = Math.max(4, Math.ceil(r.width * dpr / cw)), rows = Math.max(3, Math.ceil(r.height * dpr / ch));
    Object.assign(this, { cw, ch, cols, rows, W: cols * cw, H: rows * ch, cssW: r.width });
    for (const c of [this.c, this.m]) { c.width = this.W; c.height = this.H; }
    this.c.style.width = this.W / dpr + 'px'; this.c.style.height = this.H / dpr + 'px';
    for (const c of [this.s, this.k, this.u]) { c.width = cols; c.height = rows; }
    this.kd = this.kx.createImageData(cols, rows); this.ud = this.ux.createImageData(cols, rows);
    this.sheet = sheet(monoFam(), fsD, cw, ch, [['#fff']]);
    this.shown = new Int16Array(cols * rows).fill(-1);
    const cs = getComputedStyle(this.w);
    this.bg = cs.getPropertyValue('--gv-bg').trim() || '#000';
    this.dark = cs.getPropertyValue('--gv-dark').trim() !== '0';
    const ink = cs.getPropertyValue('--gv-ink').trim().match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
    this.ink = ink ? [parseInt(ink[1], 16), parseInt(ink[2], 16), parseInt(ink[3], 16)] : (this.dark ? [232, 232, 232] : [20, 20, 20]);
  }
  plan(t0, t1) {
    const { cols, rows } = this, n = cols * rows, cx = cols / 2, cy = rows / 2, md = Math.hypot(cx, cy * 2);
    this.app = new Float32Array(n); this.lock = new Float32Array(n);
    this.nz = new Uint8Array(n); this.nx = new Float32Array(n); this.cc = new Uint8Array(n);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const line = CODE[(r + this.seed + ((c / 64) | 0) * 11) % CODE.length], cc = c % 64;
      this.cc[i] = cc < line.length ? tile(line.charCodeAt(cc)) : 0;
      this.app[i] = t0 * ((i / n) * 0.7 + Math.random() * 0.3);
      const k = this.order === 'lr' ? c / cols : this.order === 'center' ? Math.hypot(c - cx, (r - cy) * 2) / md
        : this.order === 'random' ? Math.random() : r / rows;
      this.lock[i] = t0 + t1 * (k * 0.7 + Math.random() * 0.3);
      this.nz[i] = rndTile(NOISE);
    }
  }
  sample() {
    const src = (this.v && this.v.readyState >= 2 && this.v.videoWidth) ? this.v : this.poster;
    if (!src) return null;
    try { this.sx.drawImage(src, 0, 0, this.cols, this.rows); return this.sx.getImageData(0, 0, this.cols, this.rows).data; }
    catch (e) { return null; }
  }
  draw(t) {
    const { cols, rows, cw, ch, mx, shown, ink } = this, d = this.sample(), L = RAMP.length, n = cols * rows;
    const K = this.kd.data, U = this.ud.data, f = this.dark ? 1.22 : 0.7, g = this.dark ? 0.8 : 1.1, st = this.sheet;
    for (let i = 0; i < n; i++) {
      const j = i * 4;
      let want = -1, ka = 0, ua = 0;
      if (t >= this.app[i]) {
        if (d && t >= this.lock[i]) {
          const R = d[j], G = d[j + 1], B = d[j + 2], lum = (0.299 * R + 0.587 * G + 0.114 * B) / 255;
          let gi = Math.min(L - 1, (Math.pow(this.dark ? lum : 1 - lum, g) * L) | 0);
          if (gi) {
            const cur = shown[i] - 100;                    // a settled cell keeps its character through small changes
            if (cur > 0 && Math.abs(cur - gi) < 3) gi = cur;
            want = 100 + gi;
            const k = this.mode === 'chroma' ? 1 : this.mode === 'develop' ? Math.min(1, (t - this.lock[i]) / 520) : 0;
            K[j] = ink[0] + (Math.min(255, R * f) - ink[0]) * k; K[j + 1] = ink[1] + (Math.min(255, G * f) - ink[1]) * k;
            K[j + 2] = ink[2] + (Math.min(255, B * f) - ink[2]) * k; ka = 255;
            U[j] = R; U[j + 1] = G; U[j + 2] = B; ua = 77 * k;
          }
        } else {
          // still code: the script's own characters, more and more of them flickering as the cell's turn comes
          let c = this.cc[i];
          const near = this.lock[i] - t < 420;
          if (t < this.nx[i]) c = this.nz[i];
          else if (Math.random() < (near ? 0.22 : 0.02)) { this.nz[i] = rndTile(NOISE); this.nx[i] = t + 70 + Math.random() * 90; c = this.nz[i]; }
          if (c) { want = c; K[j] = ink[0]; K[j + 1] = ink[1]; K[j + 2] = ink[2]; ka = 128; }
        }
      }
      K[j + 3] = ka; U[j + 3] = ua;
      if (want !== shown[i]) {
        const x = (i % cols) * cw, y = ((i / cols) | 0) * ch;
        mx.clearRect(x, y, cw, ch);
        if (want >= 0) mx.drawImage(st, (want >= 100 ? RAMP.charCodeAt(want - 100) - 32 : want) * cw, 0, cw, ch, x, y, cw, ch);
        shown[i] = want;
      }
    }
    this.kx.putImageData(this.kd, 0, 0); this.ux.putImageData(this.ud, 0, 0);
    const x = this.ctx;
    x.imageSmoothingEnabled = false;
    x.globalCompositeOperation = 'copy'; x.drawImage(this.m, 0, 0);                              // the character shapes
    x.globalCompositeOperation = 'source-in'; x.drawImage(this.k, 0, 0, cols, rows, 0, 0, this.W, this.H);        // take their colours
    x.globalCompositeOperation = 'destination-over'; x.drawImage(this.u, 0, 0, cols, rows, 0, 0, this.W, this.H); // wash behind
    x.fillStyle = this.bg; x.fillRect(0, 0, this.W, this.H);                                       // ground behind that
    x.globalCompositeOperation = 'source-over';
  }
  /* run once: code -> characters of the picture -> video.  live: stay as characters until reveal() */
  run(o = {}) {
    if (RM) { this.finish(); return Promise.resolve(); }
    if (this.state === 'run') return this._p;
    const t0 = o.t0 ?? 420, t1 = o.t1 ?? 1050, t2 = o.t2 ?? 520, hold = o.hold ?? 260;
    this.layout(); this.plan(t0, t1);
    this.c.classList.remove('off', 'out', 'lens'); this.c.style.clipPath = '';
    this.state = 'run'; this.live = !!o.live; this._lens = false;
    const start = performance.now();
    let last = 0, stop = null;
    this._p = new Promise(res => {
      const tick = now => {
        if (this.state !== 'run') return res();
        const t = now - start;
        if (now - last > 30) { this.draw(t); last = now; }
        // The fade never waits for the network: under the canvas is the video's poster, the very frame the characters
        // were read from, until the video itself can play.
        if (!this.live && stop === null && t > t0 + t1 + hold) { stop = t + t2; this.c.classList.add('out'); }
        if (stop !== null && t > stop) { this.finish(); return res(); }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    return this._p;
  }
  reveal() { this.live = false; }
  cover() {
    if (RM) return;
    this.state = 'wait'; this._lens = false;
    this.c.classList.remove('off', 'out', 'lens'); this.c.style.clipPath = '';
    this.ctx.clearRect(0, 0, this.c.width, this.c.height);
  }
  finish() { this.state = 'done'; this.c.classList.add('off'); this.c.classList.remove('out'); }
}

/* ---------- 4 videos: load near the viewport, play while visible, keep the videos of one .sync group together */
function load(v) { if (!v.getAttribute('src') && v.dataset.src) { v.src = v.dataset.src; v.load(); } }
function groupOf(v) {
  const g = v.closest('.sync') || v;
  if (!g._vs) { g._vs = g === v ? [v] : $$('video', g); g._free = g === v || g.hasAttribute('data-free'); g._vis = false; }
  return g;
}
function startGroup(g) {
  const vs = g._vs;
  vs.forEach(load);
  if (RM) { vs.forEach(v => { v.controls = true; }); return; }
  const go = () => {
    if (!g._vis) return;
    if (!g._free) { const t = vs[0].currentTime; vs.forEach((v, i) => { if (i && Math.abs(v.currentTime - t) > 0.05) v.currentTime = t; }); }
    vs.forEach(v => { const p = v.play(); if (p) p.catch(() => {}); });
  };
  if (!g._free && !g._bound) {
    g._bound = true;
    vs[0].addEventListener('timeupdate', () => {
      const t = vs[0].currentTime;
      for (let i = 1; i < vs.length; i++) if (!vs[i].seeking && Math.abs(vs[i].currentTime - t) > 0.2) vs[i].currentTime = t;
    });
  }
  if (g._free || vs.every(v => v.readyState >= 3)) return go();
  let gone = false;
  const start = () => { if (!gone) { gone = true; vs.forEach(v => v.removeEventListener('canplay', on)); go(); } };
  const on = () => { if (vs.every(v => v.readyState >= 3)) start(); };
  vs.forEach(v => v.addEventListener('canplay', on));
  setTimeout(start, 4000);          // a slow clip does not hold the others still: they start, it joins when it can
}
const groups = new Set();
$$('video.lz').forEach(v => groups.add(groupOf(v)));
if ('IntersectionObserver' in window) {
  const near = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target._vs.forEach(load); near.unobserve(e.target); } }), { rootMargin: '500px 0px' });
  const seen = new IntersectionObserver(es => es.forEach(e => {
    const g = e.target;
    g._vis = e.isIntersecting;
    if (g._vis) startGroup(g); else g._vs.forEach(v => v.pause());
  }), { threshold: 0.12 });
  groups.forEach(g => { near.observe(g); seen.observe(g); });
} else groups.forEach(g => { g._vis = true; startGroup(g); });

/* ---------- auto triggers on scroll */
const gvs = $$('.gv').map(w => new GV(w));
function onSeen(els, fn, th) {
  if (!('IntersectionObserver' in window)) { els.forEach(fn); return; }
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); fn(e.target); } }), { threshold: th });
  els.forEach(e => io.observe(e));
}
onSeen($$('[data-scramble]:not([data-scramble="manual"])'), el => scramble(el, { dur: +el.dataset.dur || 600 }), 0.4);
onSeen($$('pre[data-lines]:not([data-lines="manual"])'), el => scrambleLines(el), 0.15);
onSeen($$('.gv:not([data-gv-manual])'), w => w._gv.run(), 0.25);

/* ---------- the code demo: the script appears line by line, then "runs": the result settles out of its characters */
function stopStudy(st) { (st._ts || []).forEach(clearTimeout); st._ts = []; }
function playStudy(st) {
  stopStudy(st);
  const pre = st.querySelector('pre[data-lines]'), res = st.querySelector('.gv[data-gv-manual]'), per = 46;
  const ls = pre ? $$('.ln', pre) : [], g = res && res._gv;
  st.classList.remove('ran');
  if (RM) { ls.forEach(l => l.classList.add('done')); st.classList.add('ran'); if (g) g.run(); return; }
  ls.forEach(l => { prep(l); l.classList.remove('done', 'scr'); });
  if (g) { g.c.classList.remove('off', 'out'); g.ctx.clearRect(0, 0, g.c.width, g.c.height); }     // the result is covered again until the script has "run"
  st._ts = ls.map((l, i) => setTimeout(() => scramble(l, { dur: 260, stagger: 5, span: 240 }), i * per));
  st._ts.push(setTimeout(() => { st.classList.add('ran'); if (g) g.run({ t0: 520, t1: 1300 }); }, ls.length * per + 500));
}
onSeen($$('[data-study]:not([hidden]) .codefig'), fig => playStudy(fig.closest('[data-study]')), 0.3);
/* several examples: a tab shows its example and plays it (the tab of the example on show plays it again) */
$$('[data-demo]').forEach(b => b.addEventListener('click', () => {
  $$('[data-demo]').forEach(x => x.setAttribute('aria-selected', String(x === b)));
  $$('[data-study]').forEach(st => {
    const on = st.id === 'demo-' + b.dataset.demo;
    if (!on) stopStudy(st);
    st.hidden = !on;
    if (on) playStudy(st);
  });
}));

/* ---------- the denoising loop of a text-to-video case: the track fills to the step where the agent steps in, the two
   estimates light up, then the track runs to the end and the corrected result settles out of its characters */
onSeen($$('[data-loop]'), lp => {
  const res = lp.querySelector('.gv[data-gv-manual]');
  if (RM) { lp.classList.add('run', 'go'); if (res && res._gv) res._gv.run(); return; }
  lp.classList.add('run');
  setTimeout(() => lp.classList.add('go'), 2300);
  setTimeout(() => { if (res && res._gv) res._gv.run({ t0: 380, t1: 1000 }); }, 3300);
}, 0.3);

/* ---------- sub-sections are closed until their header is clicked */
function setFold(b, open) {
  const p = document.getElementById(b.getAttribute('aria-controls'));
  b.setAttribute('aria-expanded', String(open));
  if (p) p.hidden = !open;
}
$$('[data-fold]').forEach(b => b.addEventListener('click', () => setFold(b, b.getAttribute('aria-expanded') !== 'true')));
$$('[data-fold-all]').forEach(b => b.addEventListener('click', () => {
  const open = b.getAttribute('aria-pressed') !== 'true';
  b.setAttribute('aria-pressed', String(open));
  $$('[data-fold]', b.closest('section') || document).forEach(f => setFold(f, open));
}));
function openFor(id) {                       // a link to a sub-section, or to something inside one, opens it first
  const el = id && document.getElementById(id);
  const f = el && el.closest('.fold');
  const b = f && f.querySelector('[data-fold]');
  if (b && b.getAttribute('aria-expanded') !== 'true') setFold(b, true);
  return el;
}
$$('[data-open]').forEach(a => a.addEventListener('click', () => openFor(a.dataset.open)));
if (location.hash.length > 1) { const el = openFor(decodeURIComponent(location.hash.slice(1))); if (el) setTimeout(() => el.scrollIntoView(), 60); }

/* ---------- a case's process: the button unfolds the summary below it */
$$('[data-flow]').forEach(b => b.addEventListener('click', () => {
  const p = document.getElementById(b.getAttribute('aria-controls')), open = b.getAttribute('aria-expanded') !== 'true';
  b.setAttribute('aria-expanded', String(open));
  if (p) p.hidden = !open;
}));

/* ---------- click a video: the clips of its group, large and together */
const zoom = document.querySelector('.zoom');
function zoomClose() {
  if (!zoom || zoom.hidden) return;
  $$('video', zoom).forEach(v => { v.pause(); v.removeAttribute('src'); v.load(); });
  zoom.querySelector('.zoom-in').textContent = '';
  zoom.hidden = true; document.body.classList.remove('zoomed');
}
function zoomOpen(fr) {
  const g = fr.closest('.sync') || fr.closest('.vbox') || fr, box = zoom.querySelector('.zoom-in');
  const frames = g.classList.contains('frame') ? [g] : $$('.frame', g);
  const items = [];                 // a compare frame holds two clips, source over result: both are shown, source first
  frames.forEach(f => {
    if (f.hasAttribute('data-cmp')) items.push([f, f.querySelector('.cmp-src'), f.querySelector('.cmp-l.s')], [f, f.querySelector('.cmp-out'), f.querySelector('.cmp-l.o')]);
    else items.push([f, f.querySelector('video'), f.parentNode.querySelector('figcaption')]);
  });
  box.textContent = '';
  box.style.setProperty('--n', items.length);
  const vs = items.map(([f, v0, cap0]) => {
    const fig = document.createElement('figure'), v = document.createElement('video');
    let cap = cap0;
    if (cap && cap.tagName !== 'FIGCAPTION') { cap = document.createElement('figcaption'); cap.innerHTML = cap0.innerHTML; if (cap0.classList.contains('o')) fig.className = 'res'; }
    v.muted = true; v.loop = true; v.playsInline = true; v.poster = v0.poster; v.src = v0.dataset.src || v0.currentSrc;
    if (f.style.aspectRatio) v.style.aspectRatio = f.style.aspectRatio;
    fig.appendChild(v);
    if (cap) fig.appendChild(cap.cloneNode(true));
    box.appendChild(fig);
    return v;
  });
  zoom.hidden = false; document.body.classList.add('zoomed');
  let gone = false;
  const go = () => { if (gone) return; gone = true; vs.forEach(v => { v.currentTime = 0; const p = v.play(); if (p) p.catch(() => {}); }); };
  vs.forEach(v => v.addEventListener('canplay', () => { if (vs.every(x => x.readyState >= 3)) go(); }));
  setTimeout(go, 3000);
  if (vs.length > 1 && !g.hasAttribute('data-free')) vs[0].addEventListener('timeupdate', () => {
    for (let i = 1; i < vs.length; i++) if (!vs[i].seeking && Math.abs(vs[i].currentTime - vs[0].currentTime) > 0.2) vs[i].currentTime = vs[0].currentTime;
  });
}
if (zoom) {
  document.addEventListener('click', e => {
    const fr = e.target.closest && e.target.closest('main .frame');
    if (fr && fr._dragged) { fr._dragged = false; return; }          // the end of a drag on a compare frame is not a click
    if (fr && !zoom.contains(fr)) zoomOpen(fr);
  });
  zoom.addEventListener('click', e => { if (!e.target.closest('figure')) zoomClose(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') zoomClose(); });
}

/* ---------- category filter */
$$('.filters').forEach(box => {
  const scope = box.closest('section') || document;
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-filter]');
    if (!b) return;
    $$('[data-filter]', box).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    $$('[data-cat]', scope).forEach(c => { c.hidden = b.dataset.filter !== 'all' && c.dataset.cat !== b.dataset.filter; });
  });
});

/* ---------- 5 hero sequences */
const hero = document.querySelector('.hero');
const tpl = 'a';
const heroText = () => $$('[data-scramble="manual"]', hero);
const heroGV = () => $$('.gv[data-gv-manual]', hero).map(w => w._gv);

/* ---------- before / after in one frame: the source lies over the result and is cut off at x (0..1 from the left), so
   the source shows left of x and the result right of it. A thin line stands at x. Towards the line both videos turn into
   characters: a canvas over the frame darkens the picture near the line and draws it there as code characters in the
   picture's own colours, fading out with the distance from the line. The line sweeps across once (source -> result),
   comes to rest in the middle, and follows the pointer while it is over the frame. */
const cmps = [];
class Cmp {
  constructor(f) {
    this.f = f; f._cmp = this; this.x = 1; this.tw = 0; this.busy = false; this.over = false; this.idleId = 0;
    this.tx = 1; this.fid = 0; this.fdone = null;
    this.c = f.querySelector('canvas.cmp-fx'); this.ctx = this.c.getContext('2d');
    this.vOut = f.querySelector('.cmp-out'); this.vSrc = f.querySelector('.cmp-src');
    this.o = document.createElement('canvas'); this.ox = this.o.getContext('2d');           // the coloured characters of one frame
    this.m = document.createElement('canvas'); this.mx = this.m.getContext('2d');           // white characters on the cell grid
    this.k = document.createElement('canvas'); this.kx = this.k.getContext('2d');           // one pixel per cell: its colour
    this.qS = document.createElement('canvas'); this.qO = document.createElement('canvas'); // each video at one pixel per cell
    this.W = 0; this.cols = 0; this.rows = 0; this.hS = false; this.hO = false;
    this.set(1);
    const at = e => { const r = f.getBoundingClientRect(); return Math.min(0.97, Math.max(0.03, (e.clientX - r.left) / r.width)); };
    let down = null;
    f.addEventListener('pointermove', e => {
      if (this.busy) return;
      if (e.pointerType === 'mouse') { this.follow(at(e)); return; }
      if (down && Math.abs(e.clientX - down.x) > 6) { down.moved = true; f._dragged = true; this.idleId++; this.follow(at(e)); }
    });
    f.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') down = { x: e.clientX, moved: false }; });
    const up = () => { if (down && !down.moved) f._dragged = false; else if (down && !this.busy) this.idle(2600); down = null; };
    f.addEventListener('pointerup', up);
    f.addEventListener('pointercancel', up);
    f.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { this.over = true; this.idleId++; } });
    f.addEventListener('pointerleave', e => {
      if (e.pointerType !== 'mouse') return;
      this.over = false;
      if (!this.busy) this.follow(0.5, () => { if (!this.over) this.idle(1800); });
    });
  }
  /* the line glides after the pointer with a little inertia, never jumps: each frame it covers a share of what is left
     to its goal; a new pointer position only moves the goal */
  follow(tx, done) {
    this.tx = tx; this.fdone = done || null;
    if (this.fid && this.fid === this.tw) return;
    const id = this.fid = ++this.tw;
    let last = performance.now();
    const step = now => {
      if (id !== this.tw) return;
      const k = 1 - Math.exp(-Math.min(64, now - last) / 90);
      last = now;
      const nx = this.x + (this.tx - this.x) * k;
      if (Math.abs(this.tx - nx) < 0.0012) {
        this.set(this.tx); this.fid = 0; this.tw++;
        const d = this.fdone; this.fdone = null;
        if (d) d();
        return;
      }
      this.set(nx);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  /* left alone, the band drifts slowly to one side and the other, so that source and result are each seen nearly whole
     (also where there is no pointer to move it with) */
  async idle(wait) {
    const id = ++this.idleId;
    if (RM) return;
    await sleep(wait);
    while (id === this.idleId && !this.over && !this.busy) {
      for (const [x, ms, hold] of [[0.84, 2600, 1000], [0.16, 3800, 1700], [0.5, 2200, 2600]]) {
        if (id !== this.idleId || this.over || this.busy) return;
        if (!(await this.to(x, ms))) return;
        await sleep(hold);
      }
    }
  }
  set(x) {
    this.x = x;
    this.f.style.setProperty('--x', x.toFixed(4));
    this.f.classList.toggle('no-src', x < 0.2);
    this.f.classList.toggle('no-out', x > 0.8);
    this.draw();
  }
  get edge() { return this.W ? this.D / this.W : 0.2; }        // how far outside the frame the line has to be for a clean picture
  layout() {                         // the cell grid and the white characters on it; again when the frame changes size
    const r = this.c.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    const dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
    if (W === this.W && H === this.H) return true;
    this.W = W; this.H = H; this.dpr = dpr;
    this.cw = 6.1 * dpr; this.ch = 11 * dpr;
    this.cols = Math.ceil(W / this.cw); this.rows = Math.ceil(H / this.ch);
    this.D = Math.max(16, 0.075 * r.width) * dpr;              // half-width of the zone in which the picture is characters: kept narrow
    for (const c of [this.c, this.o, this.m]) { c.width = W; c.height = H; }
    for (const c of [this.k, this.qS, this.qO]) { c.width = this.cols; c.height = this.rows; }
    const text = CODE.join('').replace(/\s+/g, '') || NOISE, x = this.mx;
    x.clearRect(0, 0, W, H);
    x.font = '500 ' + (9.6 * dpr) + 'px ' + monoFam(); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff';
    for (let rr = 0; rr < this.rows; rr++) for (let cc = 0; cc < this.cols; cc++) {
      x.fillText(text[(rr * this.cols + cc + rr * 7) % text.length], (cc + 0.5) * this.cw, (rr + 0.5) * this.ch);
    }
    this.hS = this.hO = false;
    return true;
  }
  sample(v, q) {                     // the video at one pixel per cell, cropped as the frame crops it (object-fit: cover)
    if (!v || v.readyState < 2 || !v.videoWidth) return false;
    const vw = v.videoWidth, vh = v.videoHeight, k = Math.max(this.W / vw, this.H / vh);
    try {                            // the cell grid reaches a little past the frame: take the matching part of the video
      q.getContext('2d').drawImage(v, (vw - this.W / k) / 2, (vh - this.H / k) / 2, this.cols * this.cw / k, this.rows * this.ch / k, 0, 0, this.cols, this.rows);
      return true;
    } catch (e) { return false; }
  }
  tick(now) {                        // a few times a second: the colours of the cells follow the videos, a few characters change
    const r = this.f.getBoundingClientRect();
    if (!r.height || r.bottom < 0 || r.top > innerHeight || !this.layout()) return;
    this.hS = this.sample(this.vSrc, this.qS) || this.hS;
    this.hO = this.sample(this.vOut, this.qO) || this.hO;
    const x = this.mx, n = Math.max(2, (this.cols * this.rows * 0.012) | 0);
    for (let i = 0; i < n; i++) {
      const cc = (Math.random() * this.cols) | 0, rr = (Math.random() * this.rows) | 0;
      x.clearRect(cc * this.cw, rr * this.ch, this.cw, this.ch);
      x.fillText(pick(NOISE), (cc + 0.5) * this.cw, (rr + 0.5) * this.ch);
    }
    this.draw();
  }
  fade(x, X, a1) {                   // across the zone: nothing at its rims, a1 at the line
    const g = x.createLinearGradient(X - this.D, 0, X + this.D, 0);
    for (let i = 0; i <= 12; i++) {
      const t = i / 12, d = 1 - Math.abs(2 * t - 1), e = d * d * (3 - 2 * d);
      g.addColorStop(t, 'rgba(10,12,13,' + (a1 * e).toFixed(3) + ')');
    }
    return g;
  }
  /* near the line the picture is drawn in characters, in its own colours: each cell keeps the colour the video has there,
     a tone darker, and its character is the same colour a tone lighter; nothing black is laid over the video */
  draw() {
    if (!this.W) return;
    const W = this.W, H = this.H, X = this.x * W, D = this.D, c = this.ctx, o = this.ox, cols = this.cols, rows = this.rows;
    const gw = cols * this.cw, gh = rows * this.ch;
    c.clearRect(0, 0, W, H);
    if (X < -D || X > W + D || !(this.hS || this.hO)) return;
    const qS = this.hS ? this.qS : this.qO, qO = this.hO ? this.qO : this.qS;
    const x0 = Math.max(0, Math.floor(X - D)), x1 = Math.min(W, Math.ceil(X + D)), xm = Math.min(x1, Math.max(x0, X));
    c.imageSmoothingEnabled = true;                // the source's colours left of the line, the result's right of it
    for (const [q, a, b] of [[qS, x0, xm], [qO, xm, x1]]) {
      if (b - a < 0.5) continue;
      c.save(); c.beginPath(); c.rect(a, 0, b - a, H); c.clip();
      c.drawImage(q, 0, 0, cols, rows, 0, 0, gw, gh);
      c.restore();
    }
    c.fillStyle = 'rgba(8,10,11,.12)';
    c.fillRect(x0, 0, x1 - x0, H);
    const split = Math.max(0, Math.min(cols, Math.round(X / this.cw))), k = this.kx;
    k.drawImage(qS, 0, 0);
    if (split < cols) k.drawImage(qO, split, 0, cols - split, rows, split, 0, cols - split, rows);
    o.globalCompositeOperation = 'copy';
    o.drawImage(this.m, 0, 0);
    o.globalCompositeOperation = 'source-in';
    o.imageSmoothingEnabled = false;
    o.drawImage(this.k, 0, 0, cols, rows, 0, 0, gw, gh);
    o.globalCompositeOperation = 'source-atop';
    o.fillStyle = 'rgba(255,255,255,.5)';
    o.fillRect(x0, 0, x1 - x0, H);
    c.drawImage(this.o, x0, 0, x1 - x0, H, x0, 0, x1 - x0, H);
    c.globalCompositeOperation = 'destination-in'; // all of it fades out away from the line
    c.fillStyle = this.fade(c, X, 1);
    c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'source-over';
  }
  stop() { this.tw++; }
  to(x1, ms) {
    const id = ++this.tw, x0 = this.x, t0 = performance.now();
    return new Promise(res => {
      const step = now => {
        if (id !== this.tw) return res(false);
        const k = Math.min(1, (now - t0) / ms), e = k * k * (3 - 2 * k);
        this.set(x0 + (x1 - x0) * e);
        if (k < 1) requestAnimationFrame(step); else res(true);
      };
      requestAnimationFrame(step);
    });
  }
  reset() { this.idleId++; this.stop(); this.busy = false; this.set(RM ? 0.5 : 1 + this.edge + 0.02); }      // the whole source, the line outside
  async sweep() {                    // the code passes over the source and leaves the result, then both stay in view
    if (RM) { this.set(0.5); return; }
    this.idleId++;
    this.busy = true;
    const ok = await this.to(-this.edge - 0.02, 1700);         // all the way across: the whole result, the line outside
    if (ok) { await sleep(900); await this.to(0.5, 900); }
    this.busy = false;
    if (ok && !this.over) this.idle(2600);
  }
}
$$('[data-cmp]').forEach(f => cmps.push(new Cmp(f)));
if (cmps.length) {
  setInterval(() => { if (!document.hidden) cmps.forEach(c => c.tick()); }, 90);
  window.addEventListener('resize', () => cmps.forEach(c => { c.W = 0; }));
}
const heroCmp = () => cmps.filter(c => hero && hero.contains(c.f));

/* A: the whole hero is a field of changing characters -> they settle into the script -> the title forms out of them.
   Two canvases on one grid: the code below, the title's lit cells above. Fades are done by the browser (opacity), so a
   frame only redraws the cells whose character changed. */
const T_DIM = 2100, T_TITLE = 3650, T_END = 4500;
class Field {
  constructor(h) {
    this.h = h; this.run_id = 0;
    this.b = h.querySelector('canvas.field'); this.bx = this.b.getContext('2d');
    this.t = h.querySelector('canvas.field-top'); this.tx = this.t.getContext('2d');
    this.veil = h.querySelector('.veil');
  }
  layout() {
    const r = this.h.getBoundingClientRect();
    let dpr = Math.min(2, window.devicePixelRatio || 1);
    if (r.width * r.height * dpr * dpr > 5.5e6) dpr = Math.max(1, Math.sqrt(5.5e6 / (r.width * r.height)));
    const fs = r.width < 720 ? 10 : 13;
    const fsD = Math.round(fs * dpr), cw = Math.round(fs * 0.6 * dpr), ch = Math.round(fs * 1.38 * dpr);
    const cols = Math.ceil(r.width * dpr / cw), rows = Math.ceil(r.height * dpr / ch), n = cols * rows;
    Object.assign(this, { cw, ch, cols, rows, cssW: cw / dpr, cssH: ch / dpr });
    for (const c of [this.b, this.t]) {
      c.width = cols * cw; c.height = rows * ch;
      c.style.width = cols * cw / dpr + 'px'; c.style.height = rows * ch / dpr + 'px';
    }
    const cs = getComputedStyle(this.h);
    const ink = cs.getPropertyValue('--field-ink').trim() || '#a9b2ab', hot = cs.getPropertyValue('--accent').trim() || '#c5f53c';
    const bg = cs.getPropertyValue('--bg').trim() || '#0a0c0d';
    // rows of the sheet: 0 unsettled, 1 code, 2 title cell (lit block, character cut out dark), 3 spark
    this.sheet = sheet(monoFam(), fsD, cw, ch, [[ink, null, 0.72], [ink], [bg, hot], [ink]]);
    this.cc = new Uint8Array(n); this.nz = new Uint8Array(n); this.dn = new Uint8Array(n);
    this.nx = new Float32Array(n); this.nx2 = new Float32Array(n);
    this.app = new Float32Array(n); this.lk = new Float32Array(n); this.lt = new Float32Array(n);
    this.mask = new Uint8Array(n);
    this.sb = new Int16Array(n).fill(-1); this.st = new Int16Array(n).fill(-1);
    for (let y = 0; y < rows; y++) for (let c = 0; c < cols; c++) {
      const i = y * cols + c, line = CODE[(y + ((c / 70) | 0) * 13) % CODE.length], cc = c % 70;
      this.cc[i] = cc < line.length ? tile(line.charCodeAt(cc)) : 0;
      this.nz[i] = rndTile(NOISE); this.dn[i] = rndTile(DENSE);
      this.app[i] = Math.random() * 520;
      this.lk[i] = 760 + (y / rows) * 900 + Math.random() * 380;
      this.lt[i] = T_DIM + (c / cols) * 700 + Math.random() * 260;
    }
    // which cells belong to the title: the title's own lines, drawn with its own font at cell resolution
    const m = document.createElement('canvas');
    m.width = cols; m.height = rows;
    const mx = m.getContext('2d', { willReadFrequently: true });
    mx.setTransform(1 / this.cssW, 0, 0, 1 / this.cssH, 0, 0);
    mx.fillStyle = '#fff';
    let thin = false;
    $$('.title .tl', this.h).forEach(l => {
      const b = l.getBoundingClientRect(), s = getComputedStyle(l);
      thin = thin || +s.fontWeight < 600;
      mx.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
      if ('fontStretch' in mx && /%$/.test(s.fontStretch)) {
        const p = parseFloat(s.fontStretch);
        mx.fontStretch = p <= 78 ? 'condensed' : p <= 90 ? 'semi-condensed' : p >= 110 ? 'semi-expanded' : 'normal';
      }
      if ('letterSpacing' in mx) mx.letterSpacing = s.letterSpacing === 'normal' ? '0px' : s.letterSpacing;
      const mt = mx.measureText(l.textContent), px = parseFloat(s.fontSize);
      const asc = mt.fontBoundingBoxAscent || px * 0.93, desc = mt.fontBoundingBoxDescent || px * 0.25;
      mx.textBaseline = 'alphabetic';
      mx.fillText(l.textContent, b.left - r.left, b.top - r.top + (b.height - asc - desc) / 2 + asc);
    });
    const md = mx.getImageData(0, 0, cols, rows).data;
    const cut = thin ? 40 : 84;                 // the hairlines of a light face cover less of a cell
    for (let i = 0; i < n; i++) this.mask[i] = md[i * 4 + 3] > cut ? 1 : 0;
    // below the title the code gives way to the running text: a veil of the ground colour, faded in at the end
    const q0 = $$('.quiet', this.h)[0];
    if (this.veil && q0) this.veil.style.top = Math.max(0, q0.getBoundingClientRect().top - r.top - 5 * this.cssH) + 'px';
  }
  put(x, layer, shown, i, want) {
    if (want === shown[i]) return;
    const { cw, ch, cols } = this, px = (i % cols) * cw, py = ((i / cols) | 0) * ch;
    x.clearRect(px, py, cw, ch);
    if (want > 0) x.drawImage(this.sheet, (want & 127) * cw, (want >> 7) * ch, cw, ch, px, py, cw, ch);
    shown[i] = want;
  }
  draw(t) {
    const n = this.cc.length, title = t < T_TITLE + 750;
    for (let i = 0; i < n; i++) {
      let want = -1;
      if (t >= this.app[i]) {
        if (t >= this.lk[i]) want = 128 + this.cc[i];
        else {
          if (t >= this.nx[i]) { this.nz[i] = rndTile(NOISE); this.nx[i] = t + 60 + Math.random() * 90; }
          want = this.nz[i];
        }
      }
      this.put(this.bx, 0, this.sb, i, want);
      if (!this.mask[i]) continue;
      let top = -1;
      if (title && t >= this.lt[i]) {
        if (t < this.lt[i] + 240 && t >= this.nx2[i]) { this.dn[i] = rndTile(DENSE); this.nx2[i] = t + 55; }
        top = 256 + this.dn[i];
      }
      this.put(this.tx, 1, this.st, i, top);
    }
  }
  /* after the sequence: a few cells keep changing, brighter than the code around them */
  idle() {
    const id = this.run_id, n = this.cc.length;
    let on = [];
    this.h.classList.add('idle');             // the upper canvas is clear by now and comes back to full strength
    const step = () => {
      if (id !== this.run_id) return;
      if (this.vis !== false) {
        on.forEach(i => { this.put(this.tx, 1, this.st, i, -1); this.put(this.bx, 0, this.sb, i, 128 + this.cc[i]); });
        on = [];
        for (let k = 0; k < Math.max(6, n / 260); k++) {
          const i = (Math.random() * n) | 0;
          on.push(i); this.put(this.bx, 0, this.sb, i, -1); this.put(this.tx, 1, this.st, i, 384 + rndTile(NOISE));
        }
      }
      setTimeout(step, 110);
    };
    step();
  }
  run(onTitle) {
    const id = ++this.run_id;
    this.h.classList.remove('dim', 'titled', 'ready', 'idle');
    this.layout();
    if (RM) { this.draw(1e6); this.h.classList.add('dim'); onTitle(); return Promise.resolve(); }
    const start = performance.now();
    let dim = false, told = false;
    return new Promise(res => {
      const tick = now => {
        if (id !== this.run_id) return res();
        const t = now - start;
        this.draw(t);
        if (!dim && t > T_DIM) { dim = true; this.h.classList.add('dim'); }
        if (!told && t > T_TITLE) { told = true; onTitle(); }
        if (t > T_END) { this.draw(1e6); this.idle(); return res(); }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }
  still() { this.run_id++; this.layout(); this.draw(1e6); this.h.classList.add('dim', 'titled', 'ready'); this.idle(); }
}

const HERO = {
  async a() {
    const f = hero._field || (hero._field = new Field(hero));
    await f.run(() => {
      hero.classList.add('titled');
      heroText().forEach((el, i) => setTimeout(() => scramble(el, { dur: 520 }), 250 + i * 220));
      setTimeout(() => hero.classList.add('ready'), 500);
      heroGV().forEach((g, i) => setTimeout(() => g.run({ t0: 380, t1: 900 }), 700 + i * 170));
      heroCmp().forEach((c, i) => setTimeout(() => c.sweep(), 1500 + i * 150));
    });
  },
};
let playing = false;
async function play() {
  if (!hero || !HERO[tpl] || playing) return;
  playing = true;
  heroText().forEach(el => el.classList.remove('done', 'scr'));
  heroGV().forEach(g => g.cover());
  heroCmp().forEach(c => c.reset());
  try { await HERO[tpl](); } catch (e) { console.error(e); hero.classList.add('dim', 'titled', 'ready'); heroText().forEach(el => el.classList.add('done')); heroGV().forEach(g => g.finish()); heroCmp().forEach(c => c.set(0.5)); }
  playing = false;
}
$$('[data-replay]').forEach(b => b.addEventListener('click', () => { window.scrollTo({ top: 0 }); play(); }));
if (hero && 'IntersectionObserver' in window) new IntersectionObserver(es => { if (hero._field) hero._field.vis = es[0].isIntersecting; }).observe(hero);
let rz = 0, lastW = window.innerWidth;
window.addEventListener('resize', () => {
  clearTimeout(rz);
  rz = setTimeout(() => { const f = hero && hero._field; if (f && !playing && window.innerWidth !== lastW) { lastW = window.innerWidth; f.still(); } }, 200);
});

/* ---------- 6 fonts: wait for the faces the canvases and the title need */
function fontsReady() {
  if (!document.fonts || !document.fonts.load) return Promise.resolve();
  const want = [document.fonts.load(`12px ${monoFam()}`), ...$$('.title .tl').map(l => {
    const s = getComputedStyle(l);
    return document.fonts.load(`${s.fontStyle} ${s.fontWeight} 40px ${s.fontFamily}`);
  })];
  return Promise.race([Promise.all(want).then(() => document.fonts.ready), sleep(2500)]);
}
/* ?fps : frames per second and the longest frame of the last second, bottom left */
if (Q.has('fps')) {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;left:10px;bottom:10px;z-index:99;padding:5px 9px;font:12px/1.3 ui-monospace,Menlo,monospace;background:rgba(0,0,0,.78);color:#fff';
  document.body.appendChild(el);
  let last = 0, n = 0, worst = 0, t0 = 0;
  const tick = t => {
    if (last) { n++; worst = Math.max(worst, t - last); }
    if (t - t0 >= 1000) { el.textContent = `${Math.round(n * 1000 / (t - t0))} fps · longest frame ${worst.toFixed(0)} ms`; n = 0; worst = 0; t0 = t; }
    last = t; requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

fontsReady().then(() => { root.classList.add('fx'); play(); });
window.CAV = { play, scramble, gvs };
})();
