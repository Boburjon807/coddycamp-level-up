(() => {
gsap.registerPlugin(ScrollTrigger);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => t * t * (3 - 2 * t);
const touch = matchMedia('(hover:none)').matches;
document.body.classList.add('booting');

/* ---------------- smooth scroll ---------------- */
const lenis = new Lenis({ lerp: 0.09 });
lenis.stop();
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add(t => lenis.raf(t * 1000));
gsap.ticker.lagSmoothing(0);

/* ---------------- frames from the video ---------------- */
const N = 300, HERO_A = 222, HERO_B = 299;
const frames = new Array(N);
let loaded = 0;
function load(i) {
  return new Promise(r => {
    const im = new Image();
    im.onload = im.onerror = () => {
      frames[i] = im; loaded++;
      const p = Math.round(loaded / N * 100);
      $('#bootPct').textContent = p; $('#bootFill').style.width = p + '%';
      r();
    };
    im.src = `assets/frames/f${String(i).padStart(3, '0')}.webp`;
  });
}
function loadAll() {
  const order = [];
  for (let i = HERO_A; i <= HERO_B; i++) order.push(i);
  for (let i = 0; i < HERO_A; i++) order.push(i);
  let k = 0;
  return Promise.all(Array.from({ length: 8 }, async () => { while (k < order.length) await load(order[k++]); }));
}
const near = i => { if (frames[i]) return frames[i]; for (let d = 1; d < 40; d++) { if (frames[i - d]) return frames[i - d]; if (frames[i + d]) return frames[i + d]; } };
function cover(ctx, im, w, h) {
  if (!im || !im.naturalWidth) return false;
  const ir = im.naturalWidth / im.naturalHeight, cr = w / h;
  let dw, dh; if (ir > cr) { dh = h; dw = h * ir; } else { dw = w; dh = w / ir; }
  ctx.drawImage(im, (w - dw) / 2, (h - dh) / 2, dw, dh); return true;
}
function fit(c) { const r = c.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); c.width = Math.max(2, r.width * d); c.height = Math.max(2, r.height * d); }

const heroC = $('#heroCanvas'), heroX = heroC.getContext('2d');
let hf = HERO_A, hd = 1, hacc = 0;
const walkC = $('#walkCanvas'), walkX = walkC.getContext('2d');
let wTarget = 0, wCur = 0, wDrawn = -1;

/* ---------------- procedural pixel skyline layers ---------------- */
function rand(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
function skyline({ seed, w = 1600, h = 600, minH, maxH, fill, win, winRate, stroke }) {
  const R = rand(seed); let x = 0, s = '';
  while (x < w) {
    const bw = 50 + Math.floor(R() * 90), bh = minH + Math.floor(R() * (maxH - minH));
    const y = h - bh;
    s += `<rect x="${x}" y="${y}" width="${bw}" height="${bh}" fill="${fill}" ${stroke ? `stroke="${stroke}" stroke-width="4"` : ''}/>`;
    if (R() > .6) s += `<rect x="${x + bw / 2 - 3}" y="${y - 26}" width="6" height="26" fill="${stroke || fill}"/>`;
    if (win) for (let wy = y + 14; wy < h - 20; wy += 22) for (let wx = x + 10; wx < x + bw - 14; wx += 18) if (R() < winRate) s += `<rect x="${wx}" y="${wy}" width="8" height="10" fill="${win}"/>`;
    x += bw + Math.floor(R() * 8);
  }
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' shape-rendering='crispEdges'>${s}</svg>`)}")`;
}
function buildSkyline() {
  const vh = innerHeight;
  const set = (id, o, size) => { const el = $(id); el.style.backgroundImage = skyline(o); el.style.backgroundSize = `auto ${size}px`; };
  set('#layerFar',   { seed: 11, minH: 140, maxH: 380, fill: '#F2B8A2', win: '#FFE2CF', winRate: .25 }, vh * .62);
  set('#layerMid',   { seed: 23, minH: 120, maxH: 330, fill: '#B9A6FF', win: '#E8E0FF', winRate: .3 }, vh * .52);
  set('#layerNear',  { seed: 37, minH: 100, maxH: 300, fill: '#7B5CFF', win: '#C6F432', winRate: .22, stroke: '#111' }, vh * .44);
  set('#layerFront', { seed: 51, minH: 60, maxH: 210, fill: '#111111', win: '#FF5B2E', winRate: .18 }, vh * .34);
}

/* ---------------- hero title letters ---------------- */
$$('.hero-title .row').forEach(r => { r.innerHTML = [...r.textContent].map(c => `<span class="ch">${c}</span>`).join(''); });
const chars = $$('.hero-title .ch');
const scatter = chars.map(() => ({ x: (Math.random() - .5) * 600, y: -200 - Math.random() * 500, r: (Math.random() - .5) * 120 }));

/* ---------------- mouse ---------------- */
const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth - .5; mouse.y = e.clientY / innerHeight - .5; });

/* ---------------- main tick ---------------- */
const pls = $$('.pl'), stickers = $$('.st');
let heroP = 0;
gsap.ticker.add((time, dms) => {
  const dt = dms / 1000;
  mouse.sx += (mouse.x - mouse.sx) * .07; mouse.sy += (mouse.y - mouse.sy) * .07;

  // hero parallax: each layer moves by its own depth (scroll + mouse)
  const sy = Math.min(scrollY, innerHeight * 1.2);
  pls.forEach(l => { const s = +l.dataset.speed; l.style.transform = `translate3d(${-mouse.sx * 80 * s}px, ${sy * (1 - s) * .6}px, 0)`; });
  $('#heroTitle').style.transform = `translate3d(${-mouse.sx * 30}px, ${sy * .35 - mouse.sy * 20}px, 0)`;
  $('#heroConsole').style.transform = `translate3d(${-mouse.sx * 60}px, ${-sy * .25 - mouse.sy * 30}px, 0) rotate(${mouse.sx * 10}deg)`;
  stickers.forEach((s, i) => { const k = +s.dataset.speed; s.style.translate = `${-mouse.sx * 90 * k}px ${-sy * k * .8 - mouse.sy * 60 * k}px`; s.style.rotate = `${Math.sin(time * 1.5 + i) * 6 + sy * .05 * (i % 2 ? 1 : -1)}deg`; });
  if (titleReady) chars.forEach((c, i) => { const s = scatter[i], p = heroP; c.style.transform = `translate(${s.x * p}px, ${s.y * p}px) rotate(${s.r * p}deg)`; });

  // hero mini console loop
  hacc += dt;
  if (hacc > 1 / 12) { hacc = 0; hf += hd; if (hf >= HERO_B || hf <= HERO_A) hd *= -1; heroX.clearRect(0, 0, heroC.width, heroC.height); cover(heroX, near(hf), heroC.width, heroC.height); }

  // walk scrub
  wCur += (wTarget - wCur) * .2;
  const f = Math.round(wCur);
  if (f !== wDrawn) {
    const im = near(f);
    if (im) {
      wDrawn = f; walkX.clearRect(0, 0, walkC.width, walkC.height); cover(walkX, im, walkC.width, walkC.height);
      const sec = f / (N - 1) * 73.6;
      $('#osdTime').textContent = `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
    }
  }
});

/* ---------------- scroll scenes ---------------- */
let titleReady = false;
function scenes() {
  ScrollTrigger.create({ trigger: '#start', start: 'top top', end: 'bottom top', scrub: true, onUpdate: s => heroP = ease(s.progress) });

  // tapes move with scroll direction
  $$('.tape-in').forEach((t, i) => {
    t.innerHTML = t.innerHTML.repeat(4);
    let x = 0;
    gsap.ticker.add(() => {
      const v = lenis.velocity || 0, dir = i ? 1 : -1;
      x += dir * (1.2 + Math.abs(v) * .4) * (v < 0 ? -1 : 1);
      const w = t.scrollWidth / 4; if (x < -w) x += w; if (x > 0) x -= w;
      t.style.transform = `translateX(${x}px)`;
    });
  });

  // text fills like a progress bar
  ScrollTrigger.create({ trigger: '.fill-text', start: 'top 80%', end: 'bottom 40%', scrub: true, onUpdate: s => $('.fill-text').style.setProperty('--p', (s.progress * 100).toFixed(1) + '%') });

  // WALK: device lands from a 3D tilt, the video plays with scroll, then the screen takes over
  const quests = $$('#questLog li');
  ScrollTrigger.create({
    trigger: '#walk', start: 'top top', end: 'bottom bottom', scrub: true,
    onUpdate: s => {
      const p = s.progress;
      const land = ease(clamp(p / .12));
      const zoom = ease(clamp((p - .88) / .1));
      const zMax = Math.max(innerWidth / $('#device').offsetWidth, innerHeight / $('#device').offsetHeight) * 1.3;
      $('#device').style.transform = `rotateX(${(1 - land) * 55}deg) rotateZ(${(1 - land) * -18}deg) translateY(${(1 - land) * 120}px) scale(${(.7 + land * .3) * (1 + zoom * (zMax - 1))})`;
      const sp = clamp((p - .06) / .82);
      wTarget = sp * (N - 1);
      let cur = 0;
      quests.forEach((li, i) => {
        const at = +li.dataset.at, nx = quests[i + 1] ? +quests[i + 1].dataset.at : 9;
        li.classList.toggle('done', sp >= nx || p > .9);
        li.classList.toggle('now', sp >= at && sp < nx && p <= .9);
        if (sp >= at) cur = i;
      });
      $('#osdStage').textContent = 'STAGE ' + (cur + 1);
      $('#questLog').style.opacity = 1 - zoom;
      $('.quest-head').style.opacity = 1 - zoom;
      const done = clamp((p - .93) / .05);
      $('#questDone').style.opacity = done;
      $('#questDone b').style.transform = `scale(${.6 + done * .4})`;
    }
  });

  // SCORE cards: thrown in tilted, straighten as you scroll
  $$('.score').forEach((sc, i) => {
    gsap.fromTo(sc, { y: 160 + i * 40, rotate: [-14, 10, -8, 12][i], scale: .85 },
      { y: 0, rotate: [-2, 1.5, -1, 2][i], scale: 1, ease: 'none', scrollTrigger: { trigger: '#stats', start: 'top bottom', end: 'center center', scrub: 1 } });
  });
  ScrollTrigger.create({
    trigger: '#stats', start: 'top 55%', once: true,
    onEnter: () => $$('.count').forEach(el => { const o = { v: 0 }; gsap.to(o, { v: +el.dataset.to, duration: 2, ease: 'power3.out', onUpdate: () => el.textContent = Math.round(o.v).toLocaleString('ru-RU') }); })
  });

  // COURSES: the deck fans out
  const cards = $$('.card');
  ScrollTrigger.create({
    trigger: '#courses', start: 'top top', end: 'bottom bottom', scrub: true,
    onUpdate: s => {
      const p = ease(clamp(s.progress / .6)), mob = innerWidth < 700;
      const spread = mob ? innerWidth * .26 : Math.min(360, innerWidth * .26);
      cards.forEach((c, i) => {
        const k = i - 1;
        const flip = clamp((s.progress - .6 - i * .1) / .15);
        c.style.transform = `translate(${k * spread * p}px, ${Math.abs(k) * 40 * p + (1 - p) * i * -8}px) rotate(${k * 12 * p + (1 - p) * (i - 1) * 4}deg) scale(${mob ? .74 + .0 * p : 1}) translateY(${-flip * 20}px)`;
        c.style.zIndex = k === 0 ? 3 : 2;
      });
    }
  });

  // WHY: stacking cards shrink as the next one covers them
  const pc = $$('.pcard');
  pc.forEach((c, i) => {
    c.style.setProperty('--i', i);
    if (!pc[i + 1]) return;
    gsap.to(c, { scale: .9, rotate: i % 2 ? 1.5 : -1.5, ease: 'none', scrollTrigger: { trigger: pc[i + 1], start: 'top bottom', end: 'top 30%', scrub: true } });
  });

  // MENTORS pop
  gsap.from('.char', { y: 80, opacity: 0, stagger: .08, duration: .7, ease: 'back.out(2)', scrollTrigger: { trigger: '.select', start: 'top 80%' } });

  // CHAT: messages arrive one by one
  const tl = gsap.timeline({ paused: true });
  $$('.msg').forEach((m, i) => tl.to(m, { opacity: 1, y: 0, scale: 1, duration: .45, ease: 'back.out(2)' }, i * .7));
  ScrollTrigger.create({ trigger: '#chat', start: 'top 55%', onEnter: () => tl.play(), onLeaveBack: () => tl.reverse() });

  // MAP: walk the level path
  ScrollTrigger.create({ trigger: '#map', start: 'top top', end: 'bottom bottom', scrub: true, onUpdate: s => moveHero(s.progress) });

  // GO: confetti when the final level opens
  ScrollTrigger.create({ trigger: '#go', start: 'top 50%', onEnter: () => confetti(140) });

  // levels / XP
  $$('.lv').forEach(sec => ScrollTrigger.create({ trigger: sec, start: 'top 50%', end: 'bottom 50%', onToggle: s => s.isActive && setLevel(sec) }));
  ScrollTrigger.create({ start: 0, end: 'max', onUpdate: s => { const xp = Math.round(s.progress * 9999); $('#xpNum').textContent = xp.toLocaleString('ru-RU'); $('#xpFill').style.width = (s.progress * 100) + '%'; } });

  ScrollTrigger.refresh();
}

/* ---------------- level toast ---------------- */
let curLv = 1, booted = false;
function setLevel(sec) {
  const lv = +sec.dataset.lv; $('#lvl').textContent = lv;
  if (lv > curLv && booted) {
    const t = $('#toast'); t.textContent = `LEVEL ${lv} · ${sec.dataset.name}`;
    gsap.killTweensOf(t);
    gsap.timeline().to(t, { opacity: 1, y: 0, scale: 1, duration: .35, ease: 'back.out(3)' }).to(t, { opacity: 0, y: -20, duration: .3, delay: 1 });
  }
  curLv = Math.max(curLv, lv);
}

/* ---------------- map path ---------------- */
const STOPS = [0.0, 0.21, 0.4, 0.58, 0.78, 1.0];
const track = $('#track'), world = $('.world'), dot = $('#heroDot');
let trackLen = 0, nodeEls = [], curNode = -1;
function layoutMap() {
  // on tall phone screens stretch the level path to fill the area
  $('.world-svg').setAttribute('preserveAspectRatio', innerWidth < 700 ? 'none' : 'xMidYMid meet');
  trackLen = track.getTotalLength();
  const box = $('#nodes'); box.innerHTML = '';
  nodeEls = STOPS.map((t, i) => {
    const pt = svgToWorld(track.getPointAtLength(t * trackLen));
    const n = document.createElement('div'); n.className = 'node';
    n.style.left = pt.x + 'px'; n.style.top = pt.y + 'px';
    n.innerHTML = `<b>${i + 1}</b><span>${BRANCH[lang][i][0]}</span>`;
    box.appendChild(n); return n;
  });
}
function svgToWorld(p) {
  const svg = $('.world-svg'), m = svg.getScreenCTM(), wr = world.getBoundingClientRect();
  return { x: p.x * m.a + m.e - wr.left, y: p.y * m.d + m.f - wr.top };
}
function moveHero(p) {
  if (!trackLen) return;
  const t = clamp(p * 1.08 - .02);
  const pt = svgToWorld(track.getPointAtLength(t * trackLen));
  const ahead = svgToWorld(track.getPointAtLength(Math.min(trackLen, t * trackLen + 4)));
  dot.style.left = pt.x + 'px'; dot.style.top = pt.y + 'px';
  dot.style.transform = `scaleX(${ahead.x < pt.x ? -1 : 1}) translateY(${Math.abs(Math.sin(p * 60)) * -8}px)`;
  track.style.strokeDashoffset = -p * 400;
  let idx = 0; STOPS.forEach((s, i) => { if (t >= s - .01) idx = i; });
  nodeEls.forEach((n, i) => { n.classList.toggle('reached', i <= idx); n.classList.toggle('active', i === idx); });
  if (idx !== curNode) { curNode = idx; showNode(idx); }
}
function showNode(i) {
  const b = BRANCH[lang][i];
  $('#ncLv').textContent = `LEVEL ${i + 1}`; $('#ncName').textContent = b[0]; $('#ncAddr').textContent = b[1]; $('#ncRef').textContent = b[2];
  gsap.fromTo('#nodeCard', { rotate: -4, scale: .94 }, { rotate: 0, scale: 1, duration: .4, ease: 'back.out(3)' });
}

/* ---------------- mentors ---------------- */
let curChar = 0;
$$('.char').forEach(c => c.addEventListener('click', () => {
  curChar = +c.dataset.c;
  $$('.char').forEach(x => x.classList.toggle('on', x === c));
  $('#charRole').textContent = MENTOR_ROLE[lang][curChar];
  gsap.fromTo(c, { scale: .9 }, { scale: 1, duration: .4, ease: 'back.out(4)' });
}));

/* ---------------- language ---------------- */
let lang = localStorage.getItem('lu_lang') || 'uz';
const orig = new Map(); $$('[data-i18n]').forEach(e => orig.set(e, e.textContent));
function applyLang(l) {
  lang = l; localStorage.setItem('lu_lang', l); document.documentElement.lang = l;
  $$('.lang button').forEach(b => b.classList.toggle('on', b.dataset.lang === l));
  $$('[data-i18n]').forEach(e => { const k = e.dataset.i18n; e.textContent = l === 'ru' && RU[k] ? RU[k] : orig.get(e); });
  $('#charRole').textContent = MENTOR_ROLE[l][curChar];
  nodeEls.forEach((n, i) => $('span', n).textContent = BRANCH[l][i][0]);
  if (curNode >= 0) showNode(curNode);
  ScrollTrigger.refresh();
}
$$('.lang button').forEach(b => b.addEventListener('click', () => applyLang(b.dataset.lang)));

/* ---------------- coins on click ---------------- */
let coins = +(localStorage.getItem('lu_coins') || 0); $('#coinNum').textContent = coins;
addEventListener('click', e => {
  if (!booted || e.target.closest('a,button,summary,details')) return;
  const c = document.createElement('div'); c.className = 'fx-coin'; c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; document.body.appendChild(c);
  const t = document.createElement('div'); t.className = 'fx'; t.textContent = '+10 XP'; t.style.left = e.clientX + 12 + 'px'; t.style.top = e.clientY - 18 + 'px'; document.body.appendChild(t);
  gsap.to(t, { y: -40, opacity: 0, duration: .9, onComplete: () => t.remove() });
  const tg = $('.coin').getBoundingClientRect();
  gsap.timeline({ onComplete: () => { c.remove(); coins++; localStorage.setItem('lu_coins', coins); $('#coinNum').textContent = coins; const cc = $('.coins'); cc.classList.add('bump'); setTimeout(() => cc.classList.remove('bump'), 160); } })
    .to(c, { y: -50, duration: .25, ease: 'power2.out' })
    .to(c, { left: tg.left + 7, top: tg.top + 7, y: 0, scale: .5, duration: .55, ease: 'power3.in' });
});

/* ---------------- pixel cursor trail ---------------- */
if (!touch) {
  let last = 0; const trail = $('#trail'), cols = ['#FF5B2E', '#C6F432', '#7B5CFF', '#FFD23F'];
  addEventListener('pointermove', e => {
    const now = performance.now(); if (now - last < 28) return; last = now;
    const i = document.createElement('i');
    i.style.left = (Math.round(e.clientX / 8) * 8) + 'px'; i.style.top = (Math.round(e.clientY / 8) * 8) + 'px';
    i.style.background = cols[Math.floor(Math.random() * 4)];
    trail.appendChild(i); setTimeout(() => i.remove(), 520);
  });
}

/* ---------------- confetti ---------------- */
const cf = $('#confetti'), cx = cf.getContext('2d'); let bits = [], cfOn = false;
function confetti(n) {
  fit(cf);
  const cols = ['#C6F432', '#FFD23F', '#7B5CFF', '#F4EFE3', '#111'];
  for (let i = 0; i < n; i++) bits.push({ x: cf.width * Math.random(), y: -20 - Math.random() * cf.height * .5, vx: (Math.random() - .5) * 4, vy: 2 + Math.random() * 5, s: 6 + Math.random() * 10, c: cols[i % 5], r: Math.random() * 6 });
  if (!cfOn) { cfOn = true; requestAnimationFrame(cfTick); }
}
function cfTick() {
  cx.clearRect(0, 0, cf.width, cf.height);
  bits.forEach(b => { b.x += b.vx; b.y += b.vy; b.vy += .05; b.r += .1; cx.save(); cx.translate(b.x, b.y); cx.rotate(b.r); cx.fillStyle = b.c; cx.fillRect(-b.s / 2, -b.s / 2, b.s, b.s * .6); cx.restore(); });
  bits = bits.filter(b => b.y < cf.height + 40);
  if (bits.length) requestAnimationFrame(cfTick); else { cfOn = false; cx.clearRect(0, 0, cf.width, cf.height); }
}
$('#pressBtn').addEventListener('pointerenter', () => confetti(40));
$('#again').addEventListener('click', () => lenis.scrollTo(0, { duration: 2.5 }));

/* ---------------- resize & boot ---------------- */
function onResize() { buildSkyline(); fit(heroC); fit(walkC); wDrawn = -1; layoutMap(); }
addEventListener('resize', () => { onResize(); ScrollTrigger.refresh(); });

function start() {
  if (booted) return; booted = true;
  $('#boot').classList.add('gone');
  setTimeout(() => { $('#boot').style.display = 'none'; }, 1000);
  document.body.classList.remove('booting');
  lenis.start();
  gsap.from(chars, { y: -innerHeight, rotate: () => (Math.random() - .5) * 90, duration: 1.1, ease: 'bounce.out', stagger: .06, onComplete: () => titleReady = true });
  gsap.from('.tag, .hero-sub', { scale: 0, duration: .6, ease: 'back.out(3)', delay: .7, stagger: .15 });
  gsap.from('.st', { scale: 0, rotate: 180, duration: .7, ease: 'back.out(2)', delay: .9, stagger: .08 });
  gsap.from('#heroConsole .mini-console', { y: 300, rotate: 40, duration: 1, ease: 'expo.out', delay: .5 });
}
$('#bootStart').addEventListener('click', start);
addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !booted && $('#bootStart').classList.contains('ready')) { e.preventDefault(); start(); } });

applyLang(lang);
onResize();
scenes();
const ready = () => { $('#bootStart').classList.add('ready'); $('#bootTxt').style.opacity = .5; };
loadAll();
const iv = setInterval(() => { if (loaded >= 90) { clearInterval(iv); ready(); } }, 120);
})();
