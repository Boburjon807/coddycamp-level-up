import * as THREE from 'three';

gsap.registerPlugin(ScrollTrigger);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = t => t * t * (3 - 2 * t);
const isTouch = matchMedia('(hover:none)').matches;
document.body.classList.add('loading');

/* =========================================================
   SMOOTH SCROLL (Lenis + ScrollTrigger)
   ========================================================= */
const lenis = new Lenis({ lerp: 0.085, smoothWheel: true });
lenis.stop();
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add(t => lenis.raf(t * 1000));
gsap.ticker.lagSmoothing(0);

/* =========================================================
   FRAME SEQUENCE (from the provided video)
   ========================================================= */
const FRAME_COUNT = 300;
const frames = new Array(FRAME_COUNT);
const HERO_FROM = 222, HERO_TO = 299; // CoddyCamp office part of the walk
let loaded = 0;
const pctEl = $('#loadPct');

function loadFrame(i) {
  return new Promise(res => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = img.onerror = () => { frames[i] = img; loaded++; pctEl.textContent = Math.round(loaded / FRAME_COUNT * 100); res(); };
    img.src = `assets/frames/f${String(i).padStart(3, '0')}.webp`;
  });
}
async function loadAll() {
  // priority: hero frames + first frames of the walk, then everything else
  const order = [];
  for (let i = HERO_FROM; i <= HERO_TO; i++) order.push(i);
  for (let i = 0; i < HERO_FROM; i++) order.push(i);
  const pool = 8; let k = 0;
  await Promise.all(Array.from({ length: pool }, async () => { while (k < order.length) await loadFrame(order[k++]); }));
}

function drawCover(ctx, img, w, h, zoom = 1) {
  if (!img || !img.naturalWidth) return;
  const ir = img.naturalWidth / img.naturalHeight, cr = w / h;
  let dw, dh;
  if (ir > cr) { dh = h * zoom; dw = dh * ir; } else { dw = w * zoom; dh = dw / ir; }
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}
function nearestFrame(i) {
  if (frames[i]) return frames[i];
  for (let d = 1; d < 40; d++) { if (frames[i - d]) return frames[i - d]; if (frames[i + d]) return frames[i + d]; }
}
function fitCanvas(c) {
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  c.width = innerWidth * dpr; c.height = innerHeight * dpr;
}

/* hero loop */
const heroC = $('#heroCanvas'), heroX = heroC.getContext('2d');
let heroPlaying = true, heroF = HERO_FROM, heroDir = 1, heroAcc = 0;
function heroTick(dt) {
  if (!heroPlaying) return;
  heroAcc += dt;
  if (heroAcc < 1 / 14) return;
  heroAcc = 0;
  heroF += heroDir;
  if (heroF >= HERO_TO || heroF <= HERO_FROM) heroDir *= -1;
  heroX.clearRect(0, 0, heroC.width, heroC.height);
  drawCover(heroX, nearestFrame(heroF), heroC.width, heroC.height, 1.04);
}
$('#pauseBtn').addEventListener('click', e => { heroPlaying = !heroPlaying; e.currentTarget.classList.toggle('paused', !heroPlaying); });

/* walk-in scrub */
const walkC = $('#walkCanvas'), walkX = walkC.getContext('2d');
let walkTarget = 0, walkCur = 0, walkDrawn = -1;
function walkTick() {
  walkCur += (walkTarget - walkCur) * 0.18;
  const f = Math.round(walkCur);
  if (f !== walkDrawn) {
    const img = nearestFrame(f);
    if (!img) return;
    walkDrawn = f;
    walkX.clearRect(0, 0, walkC.width, walkC.height);
    drawCover(walkX, img, walkC.width, walkC.height);
    $('#walkFrame').textContent = 'F' + String(f).padStart(3, '0');
    const sec = f / (FRAME_COUNT - 1) * 73.6;
    $('#walkTime').textContent = `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
  }
}

/* =========================================================
   THREE.JS — CODDY PLANET
   ========================================================= */
const canvas = $('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.setClearColor(0x07070d, 1);
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x07070d, 0.008);
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 600);
camera.position.set(0, 0, 70);

scene.add(new THREE.AmbientLight(0xffffff, 0.35));
const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(-12, 10, 14); scene.add(sun);
const rim = new THREE.PointLight(0xff5b2e, 120, 60); rim.position.set(10, -4, -6); scene.add(rim);
const limeL = new THREE.PointLight(0xc6f432, 60, 50); limeL.position.set(-10, 6, 8); scene.add(limeL);

/* stars */
function makeStars(n, r0, r1, size, color) {
  const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const r = r0 + Math.random() * (r1 - r0), th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
    p[i * 3] = r * Math.sin(ph) * Math.cos(th); p[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th); p[i * 3 + 2] = r * Math.cos(ph);
  }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ size, color, transparent: true, opacity: .9, sizeAttenuation: true, depthWrite: false, fog: false }));
}
const stars = new THREE.Group();
stars.add(makeStars(4500, 80, 300, 0.55, 0xffffff), makeStars(600, 60, 200, 0.9, 0xff8a5c), makeStars(400, 60, 200, 0.8, 0xd8ff7a));
scene.add(stars);

/* planet */
const planetUniforms = { uTime: { value: 0 } };
const planet = new THREE.Mesh(
  new THREE.SphereGeometry(5, 128, 128),
  new THREE.ShaderMaterial({
    uniforms: planetUniforms,
    vertexShader: `
      varying vec3 vN; varying vec3 vP; varying vec3 vW;
      void main(){ vN = normalize(normalMatrix*normal); vP = position; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz;
        gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `
      uniform float uTime; varying vec3 vN; varying vec3 vP; varying vec3 vW;
      float h(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
      float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float fbm(vec3 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*n3(p); p*=2.03; a*=.5; } return s; }
      void main(){
        vec3 p = normalize(vP);
        float land = smoothstep(.48,.56, fbm(p*2.2 + 3.1));
        // dotted "pixel" continents
        vec2 uv = vec2(atan(p.z,p.x), asin(p.y));
        vec2 g = fract(uv*vec2(60.,38.)) - .5;
        float dotm = 1. - smoothstep(.18,.26, length(g));
        // grid lines
        vec2 gl = abs(fract(uv*vec2(12./3.1416*2., 12./3.1416*2.)) - .5);
        float grid = 1. - smoothstep(0.,.025, min(gl.x, gl.y));
        // scanning band
        float scan = smoothstep(.04,0., abs(fract(p.y*.5 + .5 - uTime*.06) - .5) - .0);
        vec3 ocean = mix(vec3(.04,.03,.09), vec3(.10,.05,.16), fbm(p*6.));
        vec3 col = ocean;
        col = mix(col, mix(vec3(1.,.36,.18), vec3(.78,.96,.2), fbm(p*4.+7.)), land*dotm*.95);
        col += vec3(1.,.36,.18)*grid*.18;
        col += vec3(.78,.96,.2)*scan*.25;
        vec3 L = normalize(vec3(-12.,10.,14.));
        float diff = clamp(dot(normalize(vN), normalize((viewMatrix*vec4(L,0.)).xyz))*.8+.35, .15, 1.2);
        col *= diff;
        float fres = pow(1. - abs(dot(normalize(vN), vec3(0,0,1))), 3.);
        col += vec3(1.,.42,.2)*fres*.9;
        gl_FragColor = vec4(col,1.);
      }`
  })
);
scene.add(planet);

const atmo = new THREE.Mesh(
  new THREE.SphereGeometry(5.9, 64, 64),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    vertexShader: `varying vec3 vN; void main(){ vN = normalize(normalMatrix*normal); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec3 vN; void main(){ float i = pow(.72 - dot(vN, vec3(0,0,1.)), 3.); gl_FragColor = vec4(1.,.42,.2,1.)*i*.9; }`
  })
);
scene.add(atmo);

/* particle ring */
const ringG = new THREE.BufferGeometry(); const RN = 3500; const rp = new Float32Array(RN * 3), rc = new Float32Array(RN * 3);
const cO = new THREE.Color(0xff5b2e), cL = new THREE.Color(0xc6f432), cW = new THREE.Color(0xffffff);
for (let i = 0; i < RN; i++) {
  const a = Math.random() * Math.PI * 2, r = 7.2 + Math.pow(Math.random(), 2) * 3.2;
  rp[i * 3] = Math.cos(a) * r; rp[i * 3 + 1] = (Math.random() - .5) * .18; rp[i * 3 + 2] = Math.sin(a) * r;
  const c = [cO, cL, cW][Math.random() < .55 ? 0 : Math.random() < .5 ? 1 : 2]; rc.set([c.r, c.g, c.b], i * 3);
}
ringG.setAttribute('position', new THREE.BufferAttribute(rp, 3)); ringG.setAttribute('color', new THREE.BufferAttribute(rc, 3));
const ring = new THREE.Points(ringG, new THREE.PointsMaterial({ size: .06, vertexColors: true, transparent: true, opacity: .9, depthWrite: false }));
ring.rotation.set(0.42, 0, -0.18);
scene.add(ring);

/* helper: text texture */
function textTex(txt, bg, fg, font = 'bold 150px Unbounded, Arial', size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, size, size);
  x.fillStyle = fg; x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, size / 2, size / 2 + 6);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/* moon 1 — robot */
const robot = new THREE.Group();
{
  const white = new THREE.MeshStandardMaterial({ color: 0xf2efe9, roughness: .35, metalness: .2 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xff5b2e, roughness: .4, metalness: .3 });
  const eye = new THREE.MeshStandardMaterial({ color: 0xc6f432, emissive: 0xc6f432, emissiveIntensity: 2.5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x15151d, roughness: .3 });
  const head = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.7, 1.7, 4, 4, 4), white); robot.add(head);
  const face = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.1, .1), dark); face.position.z = .86; robot.add(face);
  [-.45, .45].forEach(xp => { const e = new THREE.Mesh(new THREE.SphereGeometry(.17, 24, 24), eye); e.position.set(xp, .08, .93); robot.add(e); });
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(.6, .07, .05), eye); mouth.position.set(0, -.28, .93); robot.add(mouth);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .7), orange); ant.position.y = 1.2; robot.add(ant);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(.16, 20, 20), new THREE.MeshStandardMaterial({ color: 0xff5b2e, emissive: 0xff5b2e, emissiveIntensity: 2 })); bulb.position.y = 1.6; robot.add(bulb);
  [-1.2, 1.2].forEach(xp => { const ear = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .25, 24), orange); ear.rotation.z = Math.PI / 2; ear.position.x = xp; robot.add(ear); });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.1, 1.1), orange); body.position.y = -1.55; robot.add(body);
  const gear = new THREE.Mesh(new THREE.TorusGeometry(2.4, .05, 8, 64), new THREE.MeshBasicMaterial({ color: 0xc6f432, transparent: true, opacity: .5 })); gear.rotation.x = Math.PI / 2; robot.add(gear);
  robot.userData.gear = gear;
}
robot.position.set(-11, 2, 3);
scene.add(robot);

/* moon 2 — design */
const design = new THREE.Group();
{
  const ico = new THREE.Mesh(new THREE.IcosahedronGeometry(1.7, 0), new THREE.MeshNormalMaterial({ flatShading: true }));
  const wire = new THREE.Mesh(new THREE.IcosahedronGeometry(2.3, 1), new THREE.MeshBasicMaterial({ color: 0xff5b2e, wireframe: true, transparent: true, opacity: .35 }));
  const t1 = new THREE.Mesh(new THREE.TorusGeometry(2.9, .06, 12, 100), new THREE.MeshStandardMaterial({ color: 0xc6f432, emissive: 0xc6f432, emissiveIntensity: .8 }));
  t1.rotation.x = 1.1;
  const swatches = new THREE.Group();
  [0xff5b2e, 0xc6f432, 0x7b5cff, 0x2ec5ff, 0xffffff].forEach((c, i) => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(.22, 20, 20), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .6 }));
    const a = i / 5 * Math.PI * 2; s.position.set(Math.cos(a) * 2.9, 0, Math.sin(a) * 2.9); swatches.add(s);
  });
  swatches.rotation.x = 1.1;
  design.add(ico, wire, t1, swatches);
  design.userData = { ico, wire, swatches };
}
design.position.set(11, -1.5, 1);
scene.add(design);

/* moon 3 — code cube */
const code = new THREE.Group();
{
  const mats = ['</>', '{ }', '01', 'if', '=>', '()'].map((t, i) => new THREE.MeshStandardMaterial({
    map: textTex(t, '#101018', i % 2 ? '#C6F432' : '#FF5B2E', `bold ${t.length > 2 ? 90 : 120}px JetBrains Mono, monospace`),
    emissive: 0xffffff, emissiveIntensity: .25, emissiveMap: null, roughness: .4
  }));
  mats.forEach(m => m.emissiveMap = m.map);
  const cube = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, 2.4), mats);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2.5, 2.5, 2.5)), new THREE.LineBasicMaterial({ color: 0xff5b2e }));
  const outer = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(3.6, 3.6, 3.6)), new THREE.LineBasicMaterial({ color: 0xc6f432, transparent: true, opacity: .3 }));
  code.add(cube, edges, outer);
  code.userData = { outer };
}
code.position.set(-10, -3, -8);
scene.add(code);

/* coin */
const coin = new THREE.Group();
{
  const face = textTex('C', '#f7c531', '#8a5600', '900 170px Unbounded, Arial');
  const gold = new THREE.MeshStandardMaterial({ color: 0xf7c531, metalness: .9, roughness: .25 });
  const faceM = new THREE.MeshStandardMaterial({ map: face, metalness: .7, roughness: .3 });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, .26, 64), [gold, faceM, faceM]);
  m.rotation.x = Math.PI / 2; coin.add(m);
}
coin.position.set(7, 4.5, 6);
scene.add(coin);

/* camera keyframes per chapter */
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const CAM = {
  hero:     { p: V(0, 0, 60),   l: V(0, 0, 0) },
  intro:    { p: V(0, 3, 30),   l: V(0, 0, 0) },
  planet:   { p: V(0, 1.5, 15), l: V(0, -0.6, 0) },
  walk:     { p: V(0, 0, 9),    l: V(0, 0, 0) },
  'c-robot':  { p: V(-8.2, 3, 14),     l: V(-8, 1.6, 3) },
  'c-design': { p: V(8.2, -0.6, 13),   l: V(8, -1.5, 1) },
  'c-code':   { p: V(-7.2, -1.8, 3.5), l: V(-7, -3, -8) },
  why:      { p: V(4, 5, 16),   l: V(5, 3, 4) },
  mentors:  { p: V(0, 9, 28),   l: V(0, 0, 0) },
  reviews:  { p: V(-6, 6, 24),  l: V(0, 0, 0) },
  branches: { p: V(0, 16, 12),  l: V(0, 0, 0) },
  faq:      { p: V(6, 3, 20),   l: V(0, 0, 0) },
  launch:   { p: V(0, -2.5, 12.5), l: V(0, 1.5, 0) },
};
// on narrow screens: put each course object centered above its card
const MOBILE_OBJ = { 'c-robot': robot, 'c-design': design, 'c-code': code };
function camFor(id) {
  if (innerWidth < 700 && MOBILE_OBJ[id]) {
    const o = MOBILE_OBJ[id].position;
    return { p: V(o.x, o.y + 1, o.z + 14), l: V(o.x, o.y - 3.2, o.z) };
  }
  return CAM[id] || CAM.intro;
}
const chapters = $$('.chapter');
let anchors = [];
function computeAnchors() {
  anchors = chapters.map(el => {
    const r = el.getBoundingClientRect(), top = r.top + scrollY;
    const h = el.id === 'walk' ? r.height : Math.min(r.height, innerHeight * 1.2);
    return { id: el.id, el, c: top + Math.min(r.height, h) / 2, top, h: r.height };
  });
}
const camTarget = { p: V(0, 0, 60), l: V(0, 0, 0) };
const camLook = V(0, 0, 0);
let activeIdx = 0;
function updateCamTarget() {
  const y = scrollY + innerHeight / 2;
  let i = 0;
  while (i < anchors.length - 1 && anchors[i + 1].c <= y) i++;
  const a = anchors[i], b = anchors[Math.min(i + 1, anchors.length - 1)];
  const t = a === b ? 0 : smooth(clamp((y - a.c) / (b.c - a.c)));
  const A = camFor(a.id), B = camFor(b.id);
  camTarget.p.lerpVectors(A.p, B.p, t);
  camTarget.l.lerpVectors(A.l, B.l, t);
  // active chapter for HUD / dots
  let act = 0; anchors.forEach((s, k) => { if (scrollY + innerHeight * .5 >= s.top) act = k; });
  if (act !== activeIdx) { activeIdx = act; onChapter(act); }
}

/* mouse */
const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1; });

/* =========================================================
   HUD / DOTS
   ========================================================= */
const dotsEl = $('#dots');
chapters.forEach((ch, i) => {
  const b = document.createElement('button');
  b.innerHTML = `<span>${ch.dataset.label}</span>`;
  b.addEventListener('click', () => lenis.scrollTo(ch, { offset: ch.id === 'walk' ? innerHeight * .1 : 0, duration: 1.6 }));
  dotsEl.appendChild(b);
});
const dotBtns = $$('button', dotsEl);
function onChapter(i) {
  dotBtns.forEach((b, k) => b.classList.toggle('active', k === i));
  $('#hudSector').textContent = chapters[i].dataset.label.toUpperCase();
  const hudOn = hudReady && i <= chapters.findIndex(c => c.id === 'why');
  $$('.hud').forEach(h => h.classList.toggle('show', hudOn));
}
let hudReady = false;
const t0 = performance.now();
let lastVel = 0;
function hudTick() {
  const s = Math.floor((performance.now() - t0) / 1000);
  $('#hudSess').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const dist = camera.position.length();
  $('#hudAlt').textContent = `${Math.max(0, Math.round((dist - 5) * 820)).toLocaleString('ru-RU')} KM`;
  lastVel += (Math.abs(lenis.velocity || 0) - lastVel) * .1;
  $('#hudVel').textContent = `${(lastVel * 37.3).toFixed(0)} KM/S`;
  $('#progressBar').style.width = (scrollY / (document.documentElement.scrollHeight - innerHeight) * 100) + '%';
}

/* =========================================================
   RENDER LOOP
   ========================================================= */
const clock = new THREE.Clock();
let render3D = true;
function loop() {
  const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;
  heroTick(dt);
  walkTick();
  if (render3D) {
    planetUniforms.uTime.value = t;
    planet.rotation.y += dt * .06;
    ring.rotation.y += dt * .03;
    stars.rotation.y += dt * .004;
    robot.rotation.y = Math.sin(t * .6) * .6; robot.position.y = 2 + Math.sin(t * 1.2) * .3; robot.userData.gear.rotation.z += dt * .8;
    design.userData.ico.rotation.x += dt * .4; design.userData.ico.rotation.y += dt * .5;
    design.userData.wire.rotation.y -= dt * .2; design.userData.swatches.rotation.y += dt * .5;
    code.rotation.x += dt * .25; code.rotation.y += dt * .35; code.userData.outer.rotation.z -= dt * .3;
    coin.rotation.y += dt * 1.6; coin.position.y = 4.5 + Math.sin(t * 1.5) * .3;

    mouse.sx += (mouse.x - mouse.sx) * .05; mouse.sy += (mouse.y - mouse.sy) * .05;
    updateCamTarget();
    const p = camTarget.p.clone().add(V(mouse.sx * 1.2, -mouse.sy * .8, 0));
    camera.position.lerp(p, .06);
    camLook.lerp(camTarget.l, .06);
    camera.lookAt(camLook);
    renderer.render(scene, camera);
  } else updateCamTarget();
  hudTick();
  requestAnimationFrame(loop);
}

/* =========================================================
   SCROLL-DRIVEN ANIMATIONS
   ========================================================= */
function heroIntro() {
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  tl.to('.ht-word', { y: 0, duration: 1.6, stagger: .15 })
    .to('.ht-small', { opacity: 1, duration: 1 }, '-=1.1')
    .to('.hero-sub', { opacity: 1, y: 0, duration: 1 }, '-=.9')
    .fromTo('.chip', { opacity: 0, scale: .6 }, { opacity: 1, scale: 1, duration: .9, stagger: .12, ease: 'back.out(2)' }, '-=.8')
    .add(() => { hudReady = true; onChapter(activeIdx); }, '-=.6');
}

function setupScroll() {
  /* hero: media shrinks into a card, layers drift at different speeds */
  gsap.to('#heroMedia', {
    scale: .82, borderRadius: 36, opacity: 0, ease: 'none',
    scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true }
  });
  $$('#heroLayers .layer').forEach(l => {
    const d = parseFloat(l.dataset.depth);
    gsap.to(l, { yPercent: -60 * (d + .2) * 3, ease: 'none', scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true } });
  });
  gsap.to('.hero-foot', { opacity: 0, scrollTrigger: { trigger: '#hero', start: 'top top', end: '30% top', scrub: true } });

  /* intro words light up */
  ScrollTrigger.create({
    trigger: '#intro', start: 'top 70%', end: '60% center', scrub: true,
    onUpdate: s => { const w = $$('#intro .w'); const n = s.progress * w.length * 1.05; w.forEach((el, i) => el.style.opacity = clamp(.12 + (n - i), .12, 1)); }
  });

  /* generic reveals */
  $$('.reveal').forEach(el => {
    gsap.fromTo(el, { opacity: 0, y: 60 }, {
      opacity: 1, y: 0, duration: 1.1, ease: 'expo.out',
      scrollTrigger: { trigger: el.closest('.chapter'), start: 'top 60%', toggleActions: 'play none none reverse' }
    });
  });
  // stats stagger
  gsap.fromTo('.stat', { opacity: 0, y: 80 }, { opacity: 1, y: 0, stagger: .12, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '#planet', start: 'top 40%', toggleActions: 'play none none reverse' } });

  /* counters */
  ScrollTrigger.create({
    trigger: '#planet', start: 'top 40%', once: true,
    onEnter: () => $$('.count').forEach(el => {
      const o = { v: 0 }; gsap.to(o, { v: +el.dataset.to, duration: 2.4, ease: 'power3.out', onUpdate: () => el.textContent = Math.round(o.v).toLocaleString('ru-RU') });
    })
  });

  /* WALK-IN */
  const steps = $$('#walkSteps li');
  ScrollTrigger.create({
    trigger: '#walk', start: 'top top', end: 'bottom bottom', scrub: true,
    onUpdate: s => {
      const p = s.progress;
      const open = smooth(clamp(p / .14));               // portal opens
      const ins = (1 - open);
      const wide = innerWidth < 900 ? 14 : 36, tall = innerWidth < 900 ? 14 : 18;
      $('#walkStage').style.clipPath = `inset(${tall * ins}% ${wide * ins}% ${tall * ins}% ${wide * ins}% round ${28 * ins}px)`;
      const scrubP = clamp((p - .08) / .86);
      walkTarget = scrubP * (FRAME_COUNT - 1);
      const intro = $('.walk-intro');
      intro.style.opacity = 1 - clamp((p - .04) / .1);
      intro.style.transform = `translateY(calc(-50% - ${p * 400}px)) scale(${1 + p * 2})`;
      $('#walkSteps').style.opacity = clamp((p - .1) / .05) * (1 - clamp((p - .93) / .04));
      $('.walk-rec').style.opacity = clamp((p - .1) / .05);
      steps.forEach((li, i) => {
        const at = +li.dataset.at, next = steps[i + 1] ? +steps[i + 1].dataset.at : 2;
        li.classList.toggle('on', scrubP >= at && scrubP < next);
      });
      const fin = clamp((p - .93) / .05);
      $('#walkFinal').style.opacity = fin;
      $('#walkFinal span').style.transform = `scale(${.7 + fin * .3})`;
      render3D = !(p > .16 && p < .97);
    }
  });

  /* WHY — horizontal track */
  const track = $('#whyTrack');
  const dist = () => track.scrollWidth - innerWidth + innerWidth * .08;
  gsap.to(track, {
    x: () => -dist(), ease: 'none',
    scrollTrigger: { trigger: '#why', start: 'top top', end: () => '+=' + dist(), pin: true, scrub: 1, invalidateOnRefresh: true, anticipatePin: 1 }
  });
  gsap.from('.why-card', { rotate: 8, y: 120, opacity: 0, stagger: .1, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: '#why', start: 'top 70%' } });

  /* mentors cards pop with depth */
  gsap.from('.mentor', { y: 140, opacity: 0, rotateX: -40, stagger: .08, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.mentor-grid', start: 'top 85%' } });

  /* branches: draw metro, drop pins, auto-cycle by progress */
  const pins = $$('.pin');
  ScrollTrigger.create({
    trigger: '#branches', start: 'top 60%', end: 'bottom bottom', scrub: true,
    onUpdate: s => {
      $$('.metro').forEach(m => m.style.strokeDashoffset = 1200 * (1 - clamp(s.progress * 2.2)));
      pins.forEach((pn, i) => {
        const k = clamp((s.progress * 1.6 - i * .12) * 4);
        pn.style.transform = `translate(-50%,-50%) scale(${gsap.parseEase('back.out(2.5)')(k)})`;
      });
      const idx = Math.min(pins.length - 1, Math.floor(clamp((s.progress - .2) / .75) * pins.length));
      if (!userPickedBranch) setBranch(idx);
    }
  });
  gsap.to('.map', { yPercent: -6, ease: 'none', scrollTrigger: { trigger: '#branches', scrub: true } });

  /* launch title */
  gsap.from('.launch-title > *', { yPercent: 100, opacity: 0, stagger: .15, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: '#launch', start: 'top 60%' } });

  ScrollTrigger.addEventListener('refresh', computeAnchors);
  ScrollTrigger.refresh();
}

/* =========================================================
   HERO MOUSE PARALLAX
   ========================================================= */
function parallaxTick() {
  $$('#heroLayers .layer').forEach(l => {
    const d = parseFloat(l.dataset.depth) * 120;
    l.style.translate = `${-mouse.sx * d}px ${-mouse.sy * d}px`;
  });
  $('#heroCanvas').style.transform = `scale(1.06) translate(${mouse.sx * 12}px, ${mouse.sy * 12}px)`;
  requestAnimationFrame(parallaxTick);
}

/* =========================================================
   MARQUEE
   ========================================================= */
function setupMarquee() {
  $$('.marquee').forEach(m => {
    const tr = $('.mq-track', m);
    tr.innerHTML += tr.innerHTML; // duplicate for seamless loop
    let x = 0; const dir = m.classList.contains('reverse') ? 1 : -1;
    gsap.ticker.add(() => {
      const half = tr.scrollWidth / 2;
      x += dir * (0.6 + Math.abs(lenis.velocity || 0) * .25);
      if (x <= -half) x += half; if (x >= 0 && dir > 0) x -= half;
      tr.style.transform = `translate3d(${x}px,0,0)`;
    });
  });
}

/* =========================================================
   BRANCHES
   ========================================================= */
let lang = localStorage.getItem('cc_lang') || 'uz';
let userPickedBranch = false, curBranch = -1;
function setBranch(i, force) {
  if (i === curBranch && !force) return; curBranch = i;
  const b = BRANCHES[lang][i];
  $$('.pin').forEach((p, k) => p.classList.toggle('active', k === i));
  $('#bcName').textContent = b[0]; $('#bcAddr').textContent = b[1]; $('#bcRef').textContent = b[2];
  gsap.fromTo('#branchCard', { opacity: .3, x: 20 }, { opacity: 1, x: 0, duration: .5 });
}
$$('.pin').forEach(p => p.addEventListener('click', () => { userPickedBranch = true; setBranch(+p.dataset.b); }));

/* =========================================================
   I18N
   ========================================================= */
const orig = new Map();
$$('[data-i18n]').forEach(el => orig.set(el, el.textContent));
$$('[data-i18n-html]').forEach(el => orig.set(el, el.innerHTML));
function splitWords(el) {
  el.innerHTML = el.textContent.trim().split(/\s+/).map(w => `<span class="w">${w}</span>`).join(' ');
}
function applyLang(l) {
  lang = l; localStorage.setItem('cc_lang', l); document.documentElement.lang = l;
  $$('.lang button').forEach(b => b.classList.toggle('active', b.dataset.lang === l));
  $$('[data-i18n]').forEach(el => { const k = el.dataset.i18n; el.textContent = l === 'ru' && I18N_RU[k] ? I18N_RU[k] : orig.get(el); });
  $$('[data-i18n-html]').forEach(el => { const k = el.dataset.i18nHtml; el.innerHTML = l === 'ru' && I18N_RU[k] ? I18N_RU[k] : orig.get(el); });
  $$('.split').forEach(splitWords);
  if (curBranch >= 0) setBranch(curBranch, true);
  ScrollTrigger.refresh();
}
$$('.lang button').forEach(b => b.addEventListener('click', () => applyLang(b.dataset.lang)));

/* =========================================================
   COINS (click anywhere) — nod to the COIN system
   ========================================================= */
let coins = +(localStorage.getItem('cc_coins') || 0);
$('#coinCount').textContent = coins;
addEventListener('click', e => {
  if (e.target.closest('a,button,summary,details,.pin')) return;
  const c = document.createElement('div'); c.className = 'fly-coin'; c.textContent = 'C';
  c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; document.body.appendChild(c);
  const plus = document.createElement('div'); plus.className = 'plus'; plus.textContent = '+1 COIN';
  plus.style.left = e.clientX + 14 + 'px'; plus.style.top = e.clientY - 10 + 'px'; document.body.appendChild(plus);
  gsap.to(plus, { y: -50, opacity: 0, duration: 1, onComplete: () => plus.remove() });
  const tgt = $('.coin-ico').getBoundingClientRect();
  gsap.timeline({ onComplete: () => { c.remove(); coins++; localStorage.setItem('cc_coins', coins); $('#coinCount').textContent = coins; const cc = $('.coin-counter'); cc.classList.add('bump'); setTimeout(() => cc.classList.remove('bump'), 180); } })
    .to(c, { y: -60, scale: 1.4, duration: .3, ease: 'power2.out' })
    .to(c, { left: tgt.left + 9, top: tgt.top + 9, y: 0, scale: .6, rotateY: 720, duration: .7, ease: 'power3.in' });
});

/* =========================================================
   CURSOR / MAGNETIC / TILT
   ========================================================= */
if (!isTouch) {
  const cur = $('#cursor'), ring = $('.c-ring'), dot = $('.c-dot');
  let rx = 0, ry = 0, px = 0, py = 0;
  addEventListener('pointermove', e => { px = e.clientX; py = e.clientY; dot.style.transform = `translate(${px}px,${py}px)`; });
  gsap.ticker.add(() => { rx += (px - rx) * .18; ry += (py - ry) * .18; ring.style.transform = `translate(${rx}px,${ry}px)`; });
  document.addEventListener('pointerover', e => cur.classList.toggle('hover', !!e.target.closest('a,button,summary,.pin,.why-card,.mentor')));

  $$('.magnetic').forEach(m => {
    m.addEventListener('pointermove', e => { const r = m.getBoundingClientRect(); gsap.to(m, { x: (e.clientX - r.left - r.width / 2) * .35, y: (e.clientY - r.top - r.height / 2) * .35, duration: .4 }); });
    m.addEventListener('pointerleave', () => gsap.to(m, { x: 0, y: 0, duration: .6, ease: 'elastic.out(1,.4)' }));
  });
  $$('[data-tilt]').forEach(c => {
    c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; c.style.transform = `rotateY(${x * 22}deg) rotateX(${-y * 22}deg)`; });
    c.addEventListener('pointerleave', () => c.style.transform = '');
  });
}

$('#again').addEventListener('click', () => lenis.scrollTo(0, { duration: 3 }));

/* =========================================================
   RESIZE / BOOT
   ========================================================= */
function onResize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = innerWidth < 700 ? 60 : 45;
  camera.updateProjectionMatrix();
  fitCanvas(heroC); fitCanvas(walkC); walkDrawn = -1; heroAcc = 1;
  computeAnchors();
}
addEventListener('resize', onResize);

(async function boot() {
  applyLang(lang);
  onResize();
  loop();
  parallaxTick();
  const minTime = new Promise(r => setTimeout(r, 1600));
  const enough = new Promise(r => { const iv = setInterval(() => { if (loaded >= 90 || loaded === FRAME_COUNT) { clearInterval(iv); r(); } }, 100); });
  loadAll();
  await Promise.race([Promise.all([minTime, enough]), new Promise(r => setTimeout(r, 9000))]);
  setupMarquee();
  setupScroll();
  computeAnchors();
  $('#loader').classList.add('done');
  document.body.classList.remove('loading');
  lenis.start();
  heroIntro();
})();
