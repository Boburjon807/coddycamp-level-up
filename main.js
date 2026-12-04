import * as THREE from 'three';

gsap.registerPlugin(ScrollTrigger);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => t * t * (3 - 2 * t);
const isMobile = () => innerWidth < 900;

/* ================= smooth scroll ================= */
const lenis = new Lenis({ lerp: 0.08 });
lenis.stop();
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add(t => lenis.raf(t * 1000));
gsap.ticker.lagSmoothing(0);

/* ================= video frames ================= */
const N = 300, HA = 222, HB = 299;
const frames = new Array(N);
let loaded = 0;
function load(i) {
  return new Promise(r => {
    const im = new Image();
    im.onload = im.onerror = () => { frames[i] = im; loaded++; r(); };
    im.src = `assets/frames/f${String(i).padStart(3, '0')}.webp`;
  });
}
function loadAll() {
  const order = []; for (let i = HA; i <= HB; i++) order.push(i); for (let i = 0; i < HA; i++) order.push(i);
  let k = 0; return Promise.all(Array.from({ length: 8 }, async () => { while (k < order.length) await load(order[k++]); }));
}
const near = i => { if (frames[i]) return frames[i]; for (let d = 1; d < 40; d++) { if (frames[i - d]) return frames[i - d]; if (frames[i + d]) return frames[i + d]; } };
function cover(ctx, im, w, h) {
  if (!im || !im.naturalWidth) return false;
  const ir = im.naturalWidth / im.naturalHeight, cr = w / h; let dw, dh;
  if (ir > cr) { dh = h; dw = h * ir; } else { dw = w; dh = w / ir; }
  ctx.drawImage(im, (w - dw) / 2, (h - dh) / 2, dw, dh); return true;
}
function fit(c) { const r = c.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); c.width = Math.max(2, r.width * d); c.height = Math.max(2, r.height * d); }
const heroC = $('#heroCanvas'), heroX = heroC.getContext('2d');
const walkC = $('#walkCanvas'), walkX = walkC.getContext('2d');
let hf = HA, hd = 1, hacc = 0, wT = 0, wC = 0, wDrawn = -1;

/* ================= THREE: morphing particle cloud ================= */
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.setClearColor(0x06070d, 1);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, .1, 200);
camera.position.set(0, 0, 11);

const P = 9000;
const rnd = (a, b) => a + Math.random() * (b - a);
const S = {}; // shape name -> Float32Array

function fill(fn) { const a = new Float32Array(P * 3); for (let i = 0; i < P; i++) { const v = fn(i); a[i * 3] = v[0]; a[i * 3 + 1] = v[1]; a[i * 3 + 2] = v[2]; } return a; }
S.logo = fill(() => { const t = rnd(.7, 2 * Math.PI - .7), r = 3.3 + rnd(-.45, .45), z = rnd(-.45, .45); return [Math.cos(t) * r, Math.sin(t) * r, z]; });
S.sphere = fill(i => { const y = 1 - (i / (P - 1)) * 2, r = Math.sqrt(1 - y * y), th = i * 2.399963; const R = 3.3 + rnd(-.05, .05); return [Math.cos(th) * r * R, y * R, Math.sin(th) * r * R]; });
S.ring = fill(i => {
  if (i % 5 < 3) { const u = Math.random() * 2 - 1, th = Math.random() * 6.283, r = Math.sqrt(1 - u * u) * 1.9; return [Math.cos(th) * r, u * 1.9, Math.sin(th) * r]; }
  const th = Math.random() * 6.283, r = rnd(3.2, 5.2), x = Math.cos(th) * r, z = Math.sin(th) * r, tilt = .45;
  return [x, z * Math.sin(tilt) + rnd(-.06, .06), z * Math.cos(tilt)];
});
S.tunnel = fill(() => { const th = Math.random() * 6.283, z = rnd(-40, 9), r = 4.5 + rnd(-.1, .1); return [Math.cos(th) * r, Math.sin(th) * r, z]; });
function boxSurf(w, h, d) { const f = Math.floor(Math.random() * 6), u = rnd(-.5, .5), v = rnd(-.5, .5); const s = [[.5, u, v], [-.5, u, v], [u, .5, v], [u, -.5, v], [u, v, .5], [u, v, -.5]][f]; return [s[0] * w, s[1] * h, s[2] * d]; }
S.robot = fill(i => {
  const k = i % 20;
  if (k < 11) { const p = boxSurf(3.4, 2.6, 2.4); return [p[0], p[1] + .8, p[2]]; }               // head
  if (k < 13) { const e = k === 11 ? -.75 : .75, u = Math.random() * 6.283, v = Math.acos(rnd(-1, 1)), r = .38; return [e + Math.sin(v) * Math.cos(u) * r, .95 + Math.cos(v) * r, 1.25 + Math.sin(v) * Math.sin(u) * r * .4]; } // eyes
  if (k < 14) { return Math.random() < .7 ? [rnd(-.04, .04), rnd(2.1, 3), 0] : [rnd(-.2, .2), 3.1 + rnd(-.2, .2), rnd(-.2, .2)]; } // antenna
  if (k < 16) { const s = k === 14 ? -1 : 1, th = Math.random() * 6.283; return [s * (1.9 + rnd(0, .3)), .8 + Math.cos(th) * .45, Math.sin(th) * .45]; } // ears
  const p = boxSurf(2.2, 1.6, 1.6); return [p[0], p[1] - 1.6, p[2]]; // body
});
S.knot = fill(() => {
  const t = Math.random() * 6.283 * 1, p = 2, q = 3, R = 2.2, r = .9;
  const cx = (R + r * Math.cos(q * t)) * Math.cos(p * t), cy = (R + r * Math.cos(q * t)) * Math.sin(p * t), cz = r * Math.sin(q * t);
  const a = Math.random() * 6.283, tr = rnd(.15, .42);
  return [cx + Math.cos(a) * tr, cy + Math.sin(a) * tr, cz + Math.sin(a * 1.3) * tr];
});
S.cube = fill(i => {
  if (i % 10 < 4) { const e = Math.floor(Math.random() * 12), t = rnd(-1, 1) * 1.9, s = 1.9; const sg = [[1, 1], [1, -1], [-1, 1], [-1, -1]][e % 4]; const axis = Math.floor(e / 4);
    return axis === 0 ? [t, sg[0] * s, sg[1] * s] : axis === 1 ? [sg[0] * s, t, sg[1] * s] : [sg[0] * s, sg[1] * s, t]; }
  return boxSurf(3.8, 3.8, 3.8);
});
S.galaxy = fill(i => {
  const arm = i % 3, d = Math.pow(Math.random(), .7) * 6.5, th = arm * 2.094 + d * .75 + rnd(-.3, .3) * (1 + d * .1);
  return [Math.cos(th) * d, rnd(-.15, .15) * (1.4 - d * .15), Math.sin(th) * d];
});
S.stars = fill(() => { const u = rnd(-1, 1), th = Math.random() * 6.283, r = rnd(5, 26), s = Math.sqrt(1 - u * u); return [Math.cos(th) * s * r, u * r, Math.sin(th) * s * r - 6]; });

const geo = new THREE.BufferGeometry();
const pos = new Float32Array(S.stars); // start scattered, gather into the logo on boot
geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
const col = new Float32Array(P * 3), seed = new Float32Array(P);
const palette = [new THREE.Color('#C6F432'), new THREE.Color('#8B5CFF'), new THREE.Color('#3FE0FF'), new THREE.Color('#ffffff')];
for (let i = 0; i < P; i++) { const r = Math.random(); const c = palette[r < .45 ? 0 : r < .75 ? 1 : r < .9 ? 2 : 3]; col.set([c.r, c.g, c.b], i * 3); seed[i] = Math.random(); }
geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
const uni = { uTime: { value: 0 }, uSize: { value: 26 * Math.min(devicePixelRatio, 1.75) }, uAlpha: { value: .9 } };
const mat = new THREE.ShaderMaterial({
  uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
  vertexShader: `
    uniform float uTime, uSize; attribute float seed; varying vec3 vC; varying float vS;
    void main(){
      vec3 p = position;
      p += .06*vec3(sin(uTime*1.3+seed*40.), cos(uTime*1.1+seed*30.), sin(uTime*.9+seed*20.));
      vec4 mv = modelViewMatrix*vec4(p,1.);
      gl_Position = projectionMatrix*mv;
      gl_PointSize = uSize*(.35+seed*.9)/-mv.z;
      vC = color; vS = seed;
    }`,
  fragmentShader: `
    uniform float uAlpha; varying vec3 vC; varying float vS;
    void main(){ float d = length(gl_PointCoord-.5); if(d>.5) discard; float a = smoothstep(.5,.0,d); gl_FragColor = vec4(vC, a*uAlpha*(.45+vS*.55)); }`
});
const cloud = new THREE.Points(geo, mat);
const group = new THREE.Group(); group.add(cloud); scene.add(group);

// faint dust in the background for depth
const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(fill(() => [rnd(-40, 40), rnd(-25, 25), rnd(-60, -10)]).slice(0, 2400 * 3), 3)),
  new THREE.PointsMaterial({ size: .08, color: 0x8b8fb0, transparent: true, opacity: .6, depthWrite: false }));
scene.add(dust);

/* where each shape sits on screen (desktop / mobile) */
const PLACE = {
  logo:   { d: [1.2, 0, -2, 1.15],     m: [0, 1.2, -2, .8],  a: .55 },
  sphere: { d: [0, 0, -2, 1.05],   m: [0, 0, -3, .9],    a: .5 },
  ring:   { d: [0, 0, -1, 1],      m: [0, 1.8, -3, .85], a: .7 },
  tunnel: { d: [0, 0, 0, 1],       m: [0, 0, 0, 1],      a: .55 },
  robot:  { d: [3.6, 0, 0, .95],   m: [0, 2.4, -3, .7],  a: .95 },
  knot:   { d: [3.6, 0, 0, 1.05],  m: [0, 2.4, -3, .75], a: .95 },
  cube:   { d: [3.6, 0, 0, .95],   m: [0, 2.4, -3, .7],  a: .95 },
  galaxy: { d: [0, -1.5, -3, 1.2], m: [0, 0, -4, 1],     a: .6 },
  stars:  { d: [0, 0, 0, 1],       m: [0, 0, 0, 1],      a: .55 },
};
let shape = 'logo', target = S.logo;
const gT = { x: 0, y: 0, z: 0, s: 1, a: .55 };
function setShape(name) {
  if (!S[name]) return; shape = name; target = S[name];
  const pl = PLACE[name][isMobile() ? 'm' : 'd'];
  Object.assign(gT, { x: pl[0], y: pl[1], z: pl[2], s: pl[3], a: PLACE[name].a });
}

const mouse = { x: 0, y: 0, sx: 0, sy: 0, px: 0, py: 0 };
addEventListener('pointermove', e => {
  mouse.x = e.clientX / innerWidth - .5; mouse.y = e.clientY / innerHeight - .5; mouse.px = e.clientX; mouse.py = e.clientY;
  $('#roXY').textContent = `X ${(mouse.x * 2).toFixed(2)} Y ${(-mouse.y * 2).toFixed(2)}`;
});

/* ================= main loop ================= */
const clock = new THREE.Clock();
let render3D = true, morphSpeed = .045;
function loop() {
  const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;
  mouse.sx += (mouse.x - mouse.sx) * .06; mouse.sy += (mouse.y - mouse.sy) * .06;

  // hero video card loop
  hacc += dt;
  if (hacc > 1 / 14) { hacc = 0; hf += hd; if (hf >= HB || hf <= HA) hd *= -1; heroX.clearRect(0, 0, heroC.width, heroC.height); cover(heroX, near(hf), heroC.width, heroC.height); }
  // walk scrub
  wC += (wT - wC) * .18; const f = Math.round(wC);
  if (f !== wDrawn) { const im = near(f); if (im) { wDrawn = f; walkX.clearRect(0, 0, walkC.width, walkC.height); cover(walkX, im, walkC.width, walkC.height);
    const sec = f / (N - 1) * 73.6; $('#wTime').textContent = `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`; } }

  if (render3D) {
    // morph every particle toward the active shape
    const k = morphSpeed;
    for (let i = 0; i < P * 3; i++) pos[i] += (target[i] - pos[i]) * k;
    geo.attributes.position.needsUpdate = true;
    uni.uTime.value = t;
    uni.uAlpha.value += (gT.a - uni.uAlpha.value) * .05;
    group.position.x += (gT.x - group.position.x) * .05;
    group.position.y += (gT.y - group.position.y) * .05;
    group.position.z += (gT.z - group.position.z) * .05;
    const s = group.scale.x + (gT.s - group.scale.x) * .05; group.scale.setScalar(s);
    if (shape === 'tunnel') { group.rotation.y += (0 - group.rotation.y) * .05; group.rotation.x += (0 - group.rotation.x) * .05; group.rotation.z += dt * .25; }
    else { group.rotation.y += dt * .18; group.rotation.x += ((mouse.sy * .5) - group.rotation.x) * .05; group.rotation.z += (0 - group.rotation.z) * .05; }
    if (shape === 'logo') group.rotation.y = Math.sin(t * .4) * .45 + mouse.sx * .6;
    camera.position.x += (mouse.sx * 1.2 - camera.position.x) * .04;
    camera.position.y += (-mouse.sy * .8 - camera.position.y) * .04;
    camera.lookAt(0, 0, 0);
    dust.rotation.y += dt * .01;
    renderer.render(scene, camera);
  }
  $('#glow').style.transform = `translate(${mouse.px}px, ${mouse.py}px)`;
  requestAnimationFrame(loop);
}

/* ================= helpers ================= */
let lang = localStorage.getItem('cc2_lang') || 'uz';
const words = el => { el.innerHTML = el.textContent.trim().split(/\s+/).map(w => `<span class="w${/IT|Coddy|robot|dizayn|дизайн|робот/i.test(w) ? ' hl' : ''}">${w}</span>`).join(' '); };

/* ================= scroll scenes ================= */
function scenes() {
  // hero parallax: text faster, card slower, tags at their own depth
  gsap.to('#heroText', { y: () => -innerHeight * .35, opacity: .1, ease: 'none', scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to('#heroCardWrap', { y: () => -innerHeight * .12, scale: .9, ease: 'none', scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true } });
  $$('.float-tag').forEach(t => gsap.to(t, { y: () => -innerHeight * .3 * +t.dataset.d, ease: 'none', scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true } }));

  // about: words light up
  ScrollTrigger.create({ trigger: '#about', start: 'top 60%', end: '55% center', scrub: true,
    onUpdate: s => { const w = $$('#about .w'), n = s.progress * w.length * 1.05; w.forEach((el, i) => el.style.opacity = clamp(.1 + (n - i), .1, 1)); } });

  // numbers
  gsap.from('.num', { y: 60, opacity: 0, stagger: .12, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: '#numbers', start: 'top 65%' } });
  ScrollTrigger.create({ trigger: '#numbers', start: 'top 60%', once: true,
    onEnter: () => $$('.cnt').forEach(el => { const o = { v: 0 }; gsap.to(o, { v: +el.dataset.to, duration: 2.2, ease: 'power3.out', onUpdate: () => el.textContent = Math.round(o.v).toLocaleString('ru-RU') }); }) });

  // WALK
  const AT = [0, .18, .36, .52, .74]; let step = -1;
  ScrollTrigger.create({ trigger: '#walk', start: 'top top', end: 'bottom bottom', scrub: true,
    onUpdate: s => {
      const p = s.progress, col = $('#wCol');
      const inP = ease(clamp(p / .1)), outP = ease(clamp((p - .9) / .08));
      const sc = Math.max(innerWidth / col.offsetWidth, innerHeight / col.offsetHeight) * 1.02;
      col.style.transform = `perspective(1200px) rotateX(${(1 - inP) * 18}deg) scale(${(.82 + inP * .18) * (1 + outP * (sc - 1))})`;
      col.style.borderRadius = `${24 * (1 - outP)}px`;
      $$('.w-side').forEach(e => e.style.opacity = 1 - outP);
      const sp = clamp((p - .05) / .85); wT = sp * (N - 1);
      $('#wProg').style.width = (sp * 100) + '%';
      let k = 0; AT.forEach((a, i) => { if (sp >= a) k = i; });
      if (k !== step) { step = k; showStep(k); }
      const fin = clamp((p - .95) / .04); $('#wWelcome').style.opacity = fin; $('#wWelcome span').style.transform = `scale(${.8 + fin * .2})`;
      render3D = !(p > .97);
    } });

  // COURSES: text slides in
  $$('.course').forEach(c => {
    gsap.fromTo($$('.tag, .c-title, .c-desc, .c-list', c), { y: 50, opacity: 0 }, { y: 0, opacity: 1, stagger: .1, duration: 1, ease: 'expo.out',
      scrollTrigger: { trigger: c, start: 'top 45%', end: 'bottom 55%', toggleActions: 'play reverse play reverse' } });
    gsap.fromTo($('.c-ghost', c), { yPercent: -30 }, { yPercent: -70, ease: 'none', scrollTrigger: { trigger: c, scrub: true } });
  });

  // BENTO
  gsap.from('.bx', { y: 100, opacity: 0, stagger: .08, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: '.bento', start: 'top 80%' } });
  $$('.bx').forEach(b => b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); b.style.setProperty('--mx', (e.clientX - r.left) + 'px'); b.style.setProperty('--my', (e.clientY - r.top) + 'px'); }));

  // MENTORS: row slides sideways with scroll
  gsap.fromTo('#mRow', { x: () => innerWidth * .15 }, { x: () => -($('#mRow').scrollWidth - innerWidth) - innerWidth * .05, ease: 'none',
    scrollTrigger: { trigger: '#mentors', start: 'top bottom', end: 'bottom top', scrub: true, invalidateOnRefresh: true } });

  // REVIEWS
  const qs = $$('.q'), ds = $$('#qDots i');
  ScrollTrigger.create({ trigger: '#reviews', start: 'top top', end: 'bottom bottom', scrub: true,
    onUpdate: s => { const k = Math.min(qs.length - 1, Math.floor(s.progress * qs.length)); qs.forEach((q, i) => q.classList.toggle('on', i === k)); ds.forEach((d, i) => d.classList.toggle('on', i === k)); } });

  // BRANCHES
  gsap.from('#brList li', { x: 80, opacity: 0, stagger: .08, duration: .9, ease: 'expo.out', scrollTrigger: { trigger: '#brList', start: 'top 80%' } });
  ScrollTrigger.create({ trigger: '#branches', start: 'top 60%', end: 'bottom 60%', scrub: true,
    onUpdate: s => { if (!brHover) setBranch(Math.min(5, Math.floor(s.progress * 6))); } });

  // CTA
  gsap.from('.cta-title > *', { yPercent: 80, opacity: 0, stagger: .15, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '#cta', start: 'top 60%' } });

  // shapes + rail
  const secs = $$('.sec');
  secs.forEach((sec, i) => ScrollTrigger.create({ trigger: sec, start: 'top 55%', end: 'bottom 55%', onToggle: st => {
    if (!st.isActive) return;
    setShape(sec.dataset.shape);
    $('#railCur').textContent = String(Math.min(11, i + 1)).padStart(2, '0');
    $('#roName').textContent = sec.dataset.name;
  } }));
  ScrollTrigger.create({ start: 0, end: 'max', onUpdate: s => $('#railFill').style.height = (s.progress * 100) + '%' });

  ScrollTrigger.refresh();
}

function showStep(k) {
  const st = STEPS[lang][k];
  $('#wBig').textContent = String(k + 1).padStart(2, '0');
  gsap.fromTo(['#wTitle', '#wDesc'], { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: .5, stagger: .06, ease: 'power3.out' });
  $('#wTitle').textContent = st[0]; $('#wDesc').textContent = st[1];
  gsap.fromTo('#wBig', { scale: .9, opacity: .3 }, { scale: 1, opacity: 1, duration: .5 });
}

/* ================= branches ================= */
let brHover = false, curBr = -1;
function buildBranches() {
  $('#brList').innerHTML = BR[lang].map((b, i) => `<li data-i="${i}"><span class="br-n">0${i + 1}</span><span class="br-name">${b[0]}</span><span class="br-addr">${b[1]}</span></li>`).join('');
  $$('#brList li').forEach(li => {
    li.addEventListener('pointerenter', () => { brHover = true; setBranch(+li.dataset.i); });
    li.addEventListener('pointerleave', () => { brHover = false; });
  });
  if (curBr >= 0) setBranch(curBr, true);
}
function setBranch(i, force) {
  if (i === curBr && !force) return; curBr = i;
  $$('#brList li').forEach((l, k) => l.classList.toggle('on', k === i));
  $$('.mm-pin').forEach((p, k) => p.classList.toggle('on', k === i));
}

/* ================= i18n ================= */
const orig = new Map(); $$('[data-i18n]').forEach(e => orig.set(e, e.textContent));
function applyLang(l) {
  lang = l; localStorage.setItem('cc2_lang', l); document.documentElement.lang = l;
  $$('.lang button').forEach(b => b.classList.toggle('on', b.dataset.lang === l));
  $$('[data-i18n]').forEach(e => { const k = e.dataset.i18n; e.textContent = l === 'ru' && RU[k] ? RU[k] : orig.get(e); });
  words($('#about .about-text'));
  buildBranches();
  const k = Math.max(0, +$('#wBig').textContent - 1); const st = STEPS[l][k]; $('#wTitle').textContent = st[0]; $('#wDesc').textContent = st[1];
  ScrollTrigger.refresh();
}
$$('.lang button').forEach(b => b.addEventListener('click', () => applyLang(b.dataset.lang)));

/* ================= interactions ================= */
function heroTilt() {
  const c = $('#heroCard');
  c.style.transform = `rotateY(${mouse.sx * 18}deg) rotateX(${-mouse.sy * 12}deg)`;
  $('.hc-shine').style.backgroundPosition = `${50 + mouse.sx * 120}% 0`;
  $$('.float-tag').forEach(t => { const d = +t.dataset.d; t.style.translate = `${-mouse.sx * 40 * d}px ${-mouse.sy * 30 * d}px`; });
  requestAnimationFrame(heroTilt);
}
$$('.magnet').forEach(m => {
  m.addEventListener('pointermove', e => { const r = m.getBoundingClientRect(); gsap.to(m, { x: (e.clientX - r.left - r.width / 2) * .3, y: (e.clientY - r.top - r.height / 2) * .3, duration: .4 }); });
  m.addEventListener('pointerleave', () => gsap.to(m, { x: 0, y: 0, duration: .7, ease: 'elastic.out(1,.4)' }));
});
$('#toTop').addEventListener('click', () => lenis.scrollTo(0, { duration: 2.4 }));
$$('.menu a, .hero-btns a[href^="#"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); lenis.scrollTo($(a.getAttribute('href')), { duration: 1.8 }); }));

/* ================= resize / boot ================= */
function onResize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.fov = isMobile() ? 62 : 50; camera.updateProjectionMatrix();
  fit(heroC); fit(walkC); wDrawn = -1; hacc = 1;
  setShape(shape);
}
addEventListener('resize', onResize);

function intro() {
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  tl.to('#pre', { yPercent: -100, duration: 1.1, ease: 'expo.inOut' })
    .add(() => { document.body.classList.remove('loading'); lenis.start(); setShape('logo'); }, '-=.5')
    .to('.ln > span', { y: 0, duration: 1.4, stagger: .12 }, '-=.4')
    .to(['.hero-sub', '.hero-btns'], { opacity: 1, y: 0, duration: 1, stagger: .1 }, '-=1')
    .fromTo('#heroCard', { opacity: 0, rotateY: -40, y: 80 }, { opacity: 1, rotateY: 0, y: 0, duration: 1.4, clearProps: 'rotateY,y' }, '-=1.1')
    .to('.float-tag', { opacity: 1, duration: .6, stagger: .1 }, '-=.8');
}

(async function boot() {
  applyLang(lang);
  onResize();
  morphSpeed = .025;
  loop(); heroTilt();
  loadAll();
  const t0 = performance.now();
  await new Promise(r => { const iv = setInterval(() => {
    const p = Math.round(loaded / N * 100);
    $('#preNum').textContent = String(p).padStart(3, '0'); $('#preBar').style.width = p + '%';
    if ((loaded >= 120 && performance.now() - t0 > 1400) || performance.now() - t0 > 9000) { clearInterval(iv); r(); }
  }, 60); });
  $('#preNum').textContent = '100'; $('#preBar').style.width = '100%';
  scenes();
  intro();
  setTimeout(() => morphSpeed = .045, 2500);
})();

// hide the corner readout when the footer is on screen
{
  const ro = document.querySelector('.readout'), ft = document.querySelector('.foot');
  if (ro && ft) new IntersectionObserver(([e]) => ro.classList.toggle('off', e.isIntersecting)).observe(ft);
}
