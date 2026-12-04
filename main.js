/* CoddyCamp — Kelajak kodi · light editorial parallax */
gsap.registerPlugin(ScrollTrigger);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const mob = () => innerWidth <= 900;
let lang = localStorage.getItem('cc2_lang') || 'uz';

if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
const lenis = new Lenis({ lerp: 0.085 });
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add(t => lenis.raf(t * 1000));
gsap.ticker.lagSmoothing(0);
lenis.stop();
scrollTo(0, 0);

/* ---------- build dynamic parts ---------- */
const IG = 'https://www.instagram.com/coddycamp_it_akademiya/';
function buildGram() {
  const n = mob() ? 2 : 4, box = $('#grCols');
  box.innerHTML = '';
  for (let c = 0; c < n; c++) {
    let h = '';
    for (let k = 0; k < 6; k++) {
      const i = ((c * 3 + k * (n === 2 ? 2 : 1) + c) % 12) + 1;
      h += `<a href="${IG}" target="_blank" rel="noopener"><img src="assets/img/ig${String(i).padStart(2, '0')}.jpg" alt="Instagram post" loading="lazy"></a>`;
    }
    box.insertAdjacentHTML('beforeend', `<div class="gr-col" data-c="${c}">${h}</div>`);
  }
}
buildGram();

function buildBranches() {
  $('#brGrid').innerHTML = BR[lang].map((b, i) => `
    <article class="bc"><div class="bc-ph"><img src="assets/img/${b[2]}" alt="${b[0]}" loading="lazy"></div>
    <div class="bc-b"><div><h3>${b[0]}</h3><p>${b[1]}</p></div><span class="bc-n">0${i + 1}</span></div></article>`).join('');
}

$('#band').innerHTML = $('#band').innerHTML.repeat(4);
$('#giant').innerHTML = [...'CODDYCAMP'].map(c => `<span class="gl">${c}</span>`).join('');

/* ---------- i18n ---------- */
const UZ = {};
$$('[data-i18n]').forEach(el => UZ[el.dataset.i18n] = el.innerHTML);
let qi = 0;
function applyLang(l) {
  lang = l; localStorage.setItem('cc2_lang', l);
  document.documentElement.lang = l;
  $$('[data-i18n]').forEach(el => {
    const k = el.dataset.i18n;
    if (k === 'band') return;
    el.innerHTML = l === 'ru' && RU[k] ? RU[k] : UZ[k];
  });
  const band = (l === 'ru' ? RU.band : UZ.band);
  $('#band').innerHTML = `<span>${band}</span>`.repeat(4);
  $('#lng').textContent = l === 'uz' ? 'RU' : 'UZ';
  buildBranches();
  showQuote(qi, true);
  ScrollTrigger.refresh();
}
$('#lng').addEventListener('click', () => applyLang(lang === 'uz' ? 'ru' : 'uz'));

/* ---------- voices ---------- */
const qEl = $('#vcQ'), faces = $$('#vcFaces button');
function showQuote(i, instant) {
  qi = i;
  faces.forEach((f, k) => f.classList.toggle('on', k === i));
  qEl.innerHTML = QUOTES[lang][i].split(' ').map(w => `<span class="wd">${w}</span>`).join(' ');
  gsap.to($$('.wd', qEl), { opacity: 1, y: 0, stagger: instant ? 0 : 0.04, duration: instant ? 0 : 0.6, ease: 'power3.out' });
}
faces.forEach((f, i) => f.addEventListener('click', () => { showQuote(i); restartAuto(); }));
let auto;
function restartAuto() { clearInterval(auto); auto = setInterval(() => showQuote((qi + 1) % faces.length), 4800); }

/* ---------- loader ---------- */
function preload() {
  const srcs = [...new Set($$('img').map(i => i.getAttribute('src')))].filter(s => s && !s.includes('/ig') && !s.includes('/b-'));
  let n = 0;
  return new Promise(res => {
    srcs.forEach(s => {
      const im = new Image();
      im.onload = im.onerror = () => {
        n++;
        const p = Math.round(n / srcs.length * 100);
        $('#ldNum').textContent = p;
        $('#ldFill').style.height = p + '%';
        if (n === srcs.length) res();
      };
      im.src = s;
    });
    setTimeout(res, 9000);
  });
}

/* ---------- scenes ---------- */
function scenes() {
  // header behaviour
  let last = 0;
  lenis.on('scroll', ({ scroll }) => {
    const top = $('.top');
    top.classList.toggle('solid', scroll > innerHeight * 0.8);
    top.classList.toggle('hide', scroll > last && scroll > innerHeight);
    last = scroll;
  });

  // hero scroll-out
  const ht = gsap.timeline({ scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  ht.to('.hw-l', { xPercent: -60, ease: 'none' }, 0)
    .to('.hw-r', { xPercent: 60, ease: 'none' }, 0)
    .to('.l-kid img', { yPercent: 14, scale: 1.12, ease: 'none' }, 0)
    .to('.l-girl img', { yPercent: 35, ease: 'none' }, 0)
    .to('.m1', { yPercent: -260, rotation: -40, ease: 'none' }, 0)
    .to('.m2', { yPercent: -340, rotation: 30, ease: 'none' }, 0)
    .to('.m3', { yPercent: -180, rotation: 25, ease: 'none' }, 0)
    .to('.hero-front', { opacity: 0, yPercent: 30, ease: 'none' }, 0);

  // circle reveal
  const rt = gsap.timeline({ scrollTrigger: { trigger: '.reveal', start: 'top top', end: 'bottom bottom', scrub: 0.5 } });
  rt.fromTo('#rvCircle', { clipPath: 'circle(9% at 50% 50%)' }, { clipPath: 'circle(75% at 50% 50%)', ease: 'power1.inOut', duration: 1 }, 0)
    .fromTo('#rvImg', { scale: 1.5 }, { scale: 1, ease: 'none', duration: 1.3 }, 0)
    .fromTo('.rv-text', { y: 120, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4 }, 0.65)
    .to({}, { duration: 0.3 });

  // band
  gsap.fromTo('#band', { xPercent: 0 }, { xPercent: -25, ease: 'none', scrollTrigger: { trigger: '.band', start: 'top bottom', end: 'bottom top', scrub: true } });

  // inner image parallax
  $$('.inner, .bc-ph img').forEach(img => {
    gsap.fromTo(img, { yPercent: -12 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
  });
  gsap.fromTo('.sticker', { rotation: 20, y: 80 }, { rotation: -6, y: -60, ease: 'none', scrollTrigger: { trigger: '.ab-ph', start: 'top bottom', end: 'bottom top', scrub: true } });

  // counters
  $$('.cnt').forEach(el => ScrollTrigger.create({
    trigger: el, start: 'top 88%', once: true,
    onEnter: () => gsap.to({ v: 0 }, { v: +el.dataset.to, duration: 2, ease: 'power3.out', onUpdate() { el.textContent = Math.round(this.targets()[0].v).toLocaleString('ru-RU'); } })
  }));

  // stacked cards
  const cards = $$('.card');
  cards.forEach((c, i) => {
    gsap.fromTo($('.card-mas', c), { y: 80, rotation: -12 }, { y: -40, rotation: 6, ease: 'none', scrollTrigger: { trigger: c, start: 'top bottom', end: 'bottom top', scrub: true } });
  });
  ScrollTrigger.create({
    trigger: '.stack', start: 'top 12%', end: 'bottom bottom', scrub: true,
    onUpdate: s => {
      const f = s.progress * (cards.length - 1);
      cards.forEach((c, i) => {
        const t = Math.min(1, Math.max(0, f - i));
        c.style.transform = `scale(${1 - t * 0.08})`;
        c.style.filter = t > 0.001 ? `brightness(${1 - t * 0.4})` : '';
      });
    }
  });

  // horizontal day
  const day = $('.day'), track = $('#dayTrack');
  const dist = () => track.scrollWidth - innerWidth;
  const sizeDay = () => day.style.height = (dist() + innerHeight) + 'px';
  sizeDay();
  const figs = $$('.dp', track);
  ScrollTrigger.create({
    trigger: day, start: 'top top', end: 'bottom bottom', scrub: true, invalidateOnRefresh: true,
    onRefreshInit: sizeDay,
    onUpdate: s => {
      track.style.transform = `translateX(${-s.progress * dist()}px)`;
      figs.forEach(f => {
        const r = f.getBoundingClientRect(), c = (r.left + r.width / 2) / innerWidth - 0.5;
        const im = $('img', f);
        im.style.transform = `translateX(${-11.5 - c * 10}%)`;
      });
    }
  });
  gsap.from('.day-head', { y: 60, opacity: 0, scrollTrigger: { trigger: day, start: 'top 70%', end: 'top 20%', scrub: true } });

  // instagram columns
  $$('.gr-col').forEach(col => {
    const up = +col.dataset.c % 2 === 0;
    gsap.fromTo(col, { yPercent: up ? 0 : -38 }, { yPercent: up ? -38 : 0, ease: 'none', scrollTrigger: { trigger: '.gr-cols', start: 'top bottom', end: 'bottom top', scrub: true } });
  });

  // headings
  $$('.big').forEach(h => gsap.from(h, { yPercent: 40, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: h, start: 'top 90%' } }));
  gsap.from('.bc', { y: 80, opacity: 0, stagger: 0.08, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: '.br-grid', start: 'top 85%' } });

  // voices auto-rotate while visible
  ScrollTrigger.create({ trigger: '.voices', start: 'top 70%', end: 'bottom 30%', onToggle: s => s.isActive ? restartAuto() : clearInterval(auto) });

  // giant footer letters
  gsap.fromTo('.gl', { yPercent: 100 }, { yPercent: 0, stagger: 0.05, ease: 'none', scrollTrigger: { trigger: '.giant', start: 'top bottom', end: 'bottom bottom', scrub: true } });
  gsap.from('.cta-t', { y: 80, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: '.cta', start: 'top 60%' } });
}

/* ---------- interactions ---------- */
function interactions() {
  // hero mouse depth
  const layers = $$('[data-depth]');
  addEventListener('mousemove', e => {
    const nx = e.clientX / innerWidth - 0.5, ny = e.clientY / innerHeight - 0.5;
    layers.forEach(l => {
      const d = +l.dataset.depth;
      gsap.to(l, { x: -nx * 60 * d, y: -ny * 40 * d, duration: 1, ease: 'power3.out', overwrite: 'auto' });
    });
  });

  // mentors
  const mts = $$('.mt');
  mts.forEach(m => {
    const act = () => mts.forEach(x => x.classList.toggle('on', x === m));
    m.addEventListener('mouseenter', () => { if (!mob()) act(); });
    m.addEventListener('click', act);
  });

  // anchors
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const t = $(a.getAttribute('href'));
    if (t) { e.preventDefault(); lenis.scrollTo(t, { duration: 1.6 }); }
  }));

  let w = innerWidth;
  addEventListener('resize', () => {
    if ((w <= 900) !== mob()) { buildGram(); ScrollTrigger.getAll().forEach(s => s.kill()); scenes(); }
    w = innerWidth;
  });
}

/* ---------- intro ---------- */
function intro() {
  scrollTo(0, 0); lenis.scrollTo(0, { immediate: true, force: true });
  $('#loader').classList.add('out');
  setTimeout(() => $('#loader').classList.add('gone'), 1200);
  const tl = gsap.timeline({ delay: 0.4, onComplete: () => lenis.start() });
  tl.from('.hw', { yPercent: 100, opacity: 0, stagger: 0.12, duration: 1.2, ease: 'power4.out' })
    .from('.l-kid img', { yPercent: 40, opacity: 0, duration: 1.3, ease: 'power3.out' }, 0.15)
    .from('.l-girl img', { yPercent: 40, opacity: 0, duration: 1.3, ease: 'power3.out' }, 0.3)
    .from('.mas', { scale: 0, rotation: -60, stagger: 0.1, duration: 1, ease: 'back.out(1.8)' }, 0.6)
    .from('.hero-front > *', { y: 40, opacity: 0, stagger: 0.1, duration: 0.8 }, 0.7)
    .from('.top', { yPercent: -100, duration: 0.8 }, 0.8);
}

/* ---------- boot ---------- */
applyLang(lang);
interactions();
Promise.all([preload(), new Promise(r => setTimeout(r, 1300))]).then(() => {
  scenes();
  intro();
  ScrollTrigger.refresh();
});
