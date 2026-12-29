/* All movement on the page: GSAP drives the page and tells the 3D scene in
   world.js what to do. Without WebGL the page still moves, only without cubes;
   with animation turned off (footer switch or system setting) it stands still. */
{
const $ = (q, el = document) => el.querySelector(q);
const $$ = (q, el = document) => [...el.querySelectorAll(q)];
const root = document.documentElement, World = window.World, Paw = window.Paw;
const move = root.dataset.motion === 'on', fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const wide = () => innerWidth > 860, home = () => Paw.view() === 'home';
gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);
ScrollTrigger.config({ ignoreMobileResize: true });

const live = root.classList.contains('gl') && World.start($('#world'), { calm: !move });
if (!live && root.classList.contains('gl')) { root.classList.remove('gl'); Paw.scene(Paw.start()); }
$('#world').addEventListener('webglcontextlost', () => { root.classList.remove('gl'); Paw.scene(Paw.start()); });
if (move) root.classList.add('moves');

// ---- Stages: the big swarm sits on the one nearest to the middle of the screen ----
const stages = $$('[data-stage]'), petSpots = [0, 1, 2].map(i => $$(`[data-pet="${i}"]`));
const box = (el, key, more) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height, bottom: r.bottom, key, ...more }; };
let active = null, fighting = false;
function follow() {
  let best = null, near = Infinity;
  for (const el of stages) {
    const r = el.getBoundingClientRect(), off = Math.abs(r.top + r.height / 2 - innerHeight / 2);
    if (r.height && r.bottom > innerHeight * .12 && r.top < innerHeight * .9 && off < near) { near = off; best = el; }
  }
  const main = World.main;
  if (best !== active) {
    active = best;
    if (best) { const { name, color } = Paw.shown[best.dataset.stage]; build(name, color, best); }
    else if (main.shape) { main.form('dust', { time: 1.6, spread: 1.6 }); World.glow('#000000', 0); }
  }
  const foot = !!best?.classList.contains('foot');
  if (best) main.place(box(best, best.id, { fit: +best.dataset.fit || 1, foot }));
  else main.place({ left: 0, top: 0, width: innerWidth, height: innerHeight, key: 'air' });
  World.floor = foot ? box(best) : World.floor;
  World.pets.forEach((p, i) => {
    const el = petSpots[i].find(e => { const r = e.getBoundingClientRect(); return r.width && r.bottom > -60 && r.top < innerHeight + 60; });
    if (!el) { p.at = null; return; }
    p.place(box(el, el.closest('.stage').id, { foot: true }), false);
    // on the first screen the three are always the same, in the team builder they are the chosen ones
    const want = Paw.view() === 'team' && Paw.team ? Paw.team[i] : p.name;
    p.front = Paw.view() === 'team' ? 0 : 150;
    if (p.shape && p.shape !== want) cubes(want).then(() => { if (p.shape !== want) p.form(want, { time: .9 }); });
  });
}
// The first screen's models are there from the start; the others are two more files.
const cubes = async name => {
  if (name === 'dust' || name in VOX) return;
  await Paw.load('js/voxels-more.js');
  if (!(name in VOX)) await Paw.load('js/voxels-wiki.js');
};
function build(name, color, el, options) {
  if (!(name in VOX)) {
    cubes(name).then(() => { if (active === el && Paw.shown[el.dataset.stage].name === name) build(name, color, el, options); }, () => {});
    return;
  }
  const giant = name.startsWith('boss_') && name !== 'boss_crate';
  World.main.lean.sway = giant ? .36 : .5;
  World.form(name, { time: giant ? 1.7 : 1.15, spread: giant ? .8 : 1, ...options });
  World.glow(color || getComputedStyle(root).getPropertyValue('--acc').trim() || '#ffa047', el?.dataset.stage === 'boss' ? .16 : color ? .42 : .26);
}
addEventListener('paw-model', e => { World.dirty = true; if (live && active?.dataset.stage === e.detail.stage && !(e.detail.stage === 'boss' && fighting)) build(e.detail.name, e.detail.color, active); });

// ---- Scenes ----
let last = { x: .7, y: .5 }, wait;
addEventListener('pointerdown', e => { last = { x: e.clientX / innerWidth, y: e.clientY / innerHeight, t: performance.now() }; }, { passive: true });
addEventListener('paw-scene', e => {
  if (!live) return;
  clearTimeout(wait);
  const from = performance.now() - (last.t || -9999) < 400 ? last : { x: .5, y: 1 };
  wait = setTimeout(() => World.scene(e.detail.key, { ...from, time: 1.3 }), 60);
  World.dirty = true;
});

// ---- The pixel curtain between pages ----
const curtain = $('#curtain'), pen = curtain.getContext('2d');
let cells = [];
function cover(p, out) {
  const s = Math.max(44, innerWidth / 22), cols = Math.ceil(innerWidth / s), rows = Math.ceil(innerHeight / s), n = cols * rows;
  if (cells.length !== n) cells = Array.from({ length: n }, () => Math.random());
  pen.clearRect(0, 0, curtain.width, curtain.height);
  const look = getComputedStyle(root), tones = ['--bg2', '--panel', '--bg'].map(c => look.getPropertyValue(c)), accent = look.getPropertyValue('--acc');
  for (let i = 0; i < n; i++) {
    const x = i % cols, y = Math.floor(i / cols), at = (out ? 1 - y / rows : y / rows) * .45 + cells[i] * .3, k = gsap.utils.clamp(0, 1, (p - at) / .22);
    if (!k) continue;
    pen.fillStyle = k < 1 && cells[i] > .7 ? accent : tones[Math.floor(cells[i] * 97) % 3];
    const w = s * k + 1;
    pen.fillRect(x * s + (s - w) / 2, y * s + (s - w) / 2, w, w);
  }
}
if (move) Paw.curtain = turn => {
  curtain.width = innerWidth; curtain.height = innerHeight;
  gsap.killTweensOf(curtain);
  const p = { v: 0 };
  curtain.style.display = 'block';
  gsap.timeline({ onComplete() { curtain.style.display = 'none'; } })
    .to(p, { v: 1, duration: .42, ease: 'power1.in', onUpdate: () => cover(p.v) })
    .add(() => { cover(1); Paw.sound('turn'); turn(); })
    .to(p, { v: 0, duration: .5, ease: 'power1.out', onUpdate: () => cover(p.v, true) }, '+=.05');
};
const offset = () => (wide() ? 72 : 64);
Paw.go = (spot, now) => {
  const y = () => spot.getBoundingClientRect().top + scrollY - (spot.classList.contains('story') || spot.id === 'add' ? 0 : offset() - 1);
  if (now || !move) { ScrollTrigger.refresh(); scrollTo({ top: y(), behavior: 'instant' }); return; }
  gsap.to(window, { scrollTo: { y: y(), autoKill: true }, duration: gsap.utils.clamp(.7, 1.8, Math.abs(y() - scrollY) / 2600), ease: 'power2.inOut' });
};

// ---- How bright the scene is behind the text ----
let show = 1;
function light() {
  const far = innerHeight, hero = gsap.utils.clamp(0, 1, 1 - (scrollY - far * .22) / (far * .55));
  const end = $('#add').getBoundingClientRect().top, close = gsap.utils.clamp(0, 1, 1 - (end - far * .1) / (far * .6));
  show = home() ? Math.max(hero, close) : 0;
  World.drift = home() ? gsap.utils.clamp(0, 1, scrollY / (document.body.scrollHeight - far || 1)) * .05 : 0;
  return show;
}
const intro = { show: move ? 0 : 1, ground: move ? 0 : 1, pixel: move ? 90 : 1 };

// ---- Every frame ----
if (live) {
  const m = World.mouse;
  Object.assign(m, { px: innerWidth * .7, py: innerHeight / 2 });
  let tx = 0, ty = 0, on = 0;
  if (fine) {
    addEventListener('pointermove', e => { tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1; m.px = e.clientX; m.py = e.clientY; on = 1; }, { passive: true });
    document.addEventListener('pointerleave', () => { on = 0; tx = ty = 0; });
  }
  gsap.ticker.add((_, ms) => {
    if (document.hidden || World.lost) return;
    const dt = Math.min(ms / 1000, .1), ease = 1 - Math.exp(-dt * 5);
    m.x += (tx - m.x) * ease; m.y += (ty - m.y) * ease; m.on += (on - m.on) * ease;
    follow();
    const l = light();
    World.show += (l * intro.show - World.show) * (move ? 1 - Math.exp(-dt * 9) : 1);
    World.pixel = Math.max(intro.pixel, 1 + (1 - World.show) * (wide() ? 11 : 7));
    // The ground sinks away before it would rise above eye level.
    const onFoot = active?.classList.contains('foot') ? gsap.utils.clamp(0, 1, (World.floor.bottom / innerHeight - .56) / .12) : 0;
    World.ground += ((onFoot * intro.ground * Math.min(1, l * 1.4)) - World.ground) * (move ? 1 - Math.exp(-dt * 4) : 1);
    World.tick(dt);
  });
  if (!move) addEventListener('scroll', () => { World.dirty = true; }, { passive: true });
}

const begin = async () => {
  if (!live) { ready(); return; }
  await Promise.race([World.load(root.dataset.scene).catch(() => {}), new Promise(r => setTimeout(r, 3500))]);
  World.scene(root.dataset.scene, { first: true });
  World.main.seen = 1;
  World.pets.forEach(p => { p.seen = 1; p.form(p.name, { from: move ? 'sky' : undefined, time: 1.5 }); });
  if (home() && scrollY < innerHeight * .8) {
    active = $('#arena');
    World.main.place(box(active, active.id, { fit: +active.dataset.fit, foot: true }), false);
    build(Paw.shown.boss.name, '', active, { from: move ? 'sky' : undefined, time: 2.1, spread: .55 });
  }
  World.dirty = true;
  if (!move) { gsap.delayedCall(.1, () => { World.dirty = true; }); gsap.delayedCall(.6, () => { World.dirty = true; }); ready(); return; }
  gsap.to(intro, { show: 1, pixel: 1, duration: 1.5, ease: 'power2.out' });
  gsap.to(intro, { ground: 1, duration: 1.6, delay: .15, ease: 'none' });
  gsap.delayedCall(2.6, () => cubes('coin').catch(() => {}));
  World.pets.forEach((p, i) => gsap.fromTo(p.jump, { y: innerHeight * .8 }, { y: 0, duration: .9, delay: .9 + i * .16, ease: 'bounce.out' }));
  ready();
};

// ---- Words that rise into place ----
const words = el => {
  if (!el.querySelector('.word')) el.replaceChildren(...el.textContent.trim().split(/\s+/).map((w, i, all) => { const s = document.createElement('span'); s.className = 'word'; s.textContent = i < all.length - 1 ? w + ' ' : w; return s; }));
  return $$('.word', el);
};
const spoken = el => { const langs = $$(':scope > [lang]', el); return langs.length ? langs : [el]; };
function rise(el, vars = {}) {
  const parts = spoken(el).flatMap(words);
  return gsap.from(parts, { yPercent: 90, rotationX: -70, opacity: 0, transformOrigin: '50% 100%', duration: .8, ease: 'back.out(1.5)', stagger: { each: .045, from: 'start' }, clearProps: 'all', ...vars });
}

// Runs when the home page is first on show; its measurements need it to be visible.
let opened = false;
function ready() {
  root.classList.remove('wait');
  if (!move || opened || !home()) return;
  opened = true;
  if (scrollY < innerHeight) {
    const h1 = $('.hero h1'), late = live ? .35 : 0;
    // both languages are split; only the one on show counts for the stagger
    spoken(h1).forEach(s => gsap.from(words(s), { yPercent: 120, rotationX: -80, opacity: 0, transformOrigin: '50% 100%', duration: 1, delay: late, ease: 'back.out(1.6)', stagger: .07, clearProps: 'all' }));
    gsap.from('.hero .lead', { y: 30, opacity: 0, duration: .8, delay: late + .55, ease: 'power3.out', clearProps: 'all' });
    gsap.from('.hero .row .btn', { y: 40, scale: .7, opacity: 0, duration: .7, delay: late + .75, stagger: .1, ease: 'back.out(2)', clearProps: 'transform,opacity' });
    gsap.from('.plate', { y: -50, opacity: 0, duration: .7, delay: late + 1.3, ease: 'back.out(1.8)', clearProps: 'transform,opacity' });
    gsap.from('#hp', { scaleX: 0, duration: .9, delay: late + 1.6, ease: 'power2.out' });
    gsap.from('.scenes p', { y: 20, opacity: 0, duration: .5, delay: late + 1, clearProps: 'all' });
    gsap.from('.scenes button', { y: 60, opacity: 0, rotationX: -60, duration: .6, delay: late + 1.05, stagger: .07, ease: 'back.out(1.7)', clearProps: 'transform,opacity' });
    gsap.from('.top .wrap > *', { y: -40, opacity: 0, duration: .6, delay: .1, stagger: .06, ease: 'power3.out', clearProps: 'transform,opacity' });
    if (live) gsap.delayedCall(3.4, fight);
  }
  scroll();
}

// ---- The boss fight on the first screen ----
let hp = 100, busy = [false, false, false], turnOf = 0, clicked = 0;
const bar = $('#hp'), taunt = $('#taunt'), arena = $('#arena');
const tell = (en, tr) => { taunt.innerHTML = Paw.t(en, tr); };
const touch = () => !fine;
const greet = () => (touch() ? tell('Tap the boss to attack', 'Saldırmak için bossa dokun') : tell('Click the boss to attack', 'Saldırmak için bossa tıkla'));
function strike(x, y, mine) {
  const r = arena.getBoundingClientRect(), hit = Math.round(gsap.utils.random(mine ? 9 : 4, mine ? 15 : 7));
  World.hit(x, y, mine ? 1.1 : .7);
  Paw.sound('hit', mine);
  gsap.fromTo(World.main.jump, { tilt: -.10, x: 16 }, { tilt: 0, x: 0, duration: .8, ease: 'elastic.out(1,.35)', overwrite: 'auto' });
  if (mine) gsap.fromTo('.hero .say', { x: -5 }, { x: 0, duration: .4, ease: 'elastic.out(1,.3)', clearProps: 'transform' });
  const n = document.createElement('span');
  n.className = 'dmg';
  n.textContent = hit * 37;
  n.style.left = x - r.left + 'px'; n.style.top = y - r.top + 'px';
  arena.append(n);
  gsap.timeline({ onComplete: () => n.remove() })
    .fromTo(n, { xPercent: -50, yPercent: -50, scale: .2 }, { scale: mine ? 1.25 : .9, duration: .22, ease: 'back.out(3)' })
    .to(n, { y: -90, x: gsap.utils.random(-40, 40), opacity: 0, duration: .8, ease: 'power1.in' }, '+=.12');
  hp = Math.max(mine ? 0 : 12, hp - hit);
  gsap.to(bar, { scaleX: hp / 100, duration: .35, ease: 'power2.out', overwrite: true });
  if (hp <= 12 && hp > 0) tell('One more hit!', 'Son darbe senden!');
  if (!hp) defeat();
}
function attack(x, y, mine) {
  const r = arena.getBoundingClientRect();
  x ??= r.left + r.width * gsap.utils.random(.42, .72); y ??= r.top + r.height * gsap.utils.random(.36, .66);
  const i = [0, 1, 2].map(k => (turnOf + k) % 3).find(k => !busy[k]);
  if (i === undefined) { if (mine) strike(x, y, mine); return; }
  turnOf = i + 1; busy[i] = true;
  const p = World.pets[i], j = p.jump;
  if (!p.at) { busy[i] = false; return; }
  const dx = x - World.w / 2 - p.at.x, dy = World.h / 2 - y - p.at.y;
  gsap.timeline({ onComplete() { busy[i] = false; } })
    .to(j, { s: .86, y: -8, duration: .16, ease: 'power2.out' })
    .to(j, { x: dx, z: 150, duration: .34, ease: 'power1.in' }, '>')
    .to(j, { y: dy + 60, s: 1.06, duration: .34, ease: 'power2.out' }, '<')
    .to(j, { r: -Math.PI * 2, duration: .5, ease: 'power1.inOut' }, '<')
    .add(() => { if (!fighting && home()) strike(x, y, mine); }, '>-.16')
    .to(j, { x: 0, z: 0, duration: .55, ease: 'power1.inOut' }, '>')
    .to(j, { y: 0, duration: .55, ease: 'power2.in' }, '<')
    .set(j, { r: 0 })
    .to(j, { s: 1, duration: .5, ease: 'elastic.out(1.2,.4)' });
}
function defeat() {
  fighting = true;
  Paw.sound('win');
  tell('Defeated! The next one is coming.', 'Yenildi! Sıradaki geliyor.');
  const main = World.main, next = Paw.order[(Paw.order.indexOf(Paw.start()) + 1) % Paw.order.length];
  main.form('dust', { time: 1.3, spread: 2.6 });
  World.pets.forEach((p, i) => gsap.timeline({ delay: i * .1 }).to(p.jump, { y: 90, duration: .28, ease: 'power2.out' }).to(p.jump, { y: 0, duration: .5, ease: 'bounce.out' }).to(p.jump, { y: 60, duration: .24, ease: 'power2.out' }).to(p.jump, { y: 0, duration: .45, ease: 'bounce.out' }));
  gsap.delayedCall(1.15, () => { last = { x: .72, y: .55, t: performance.now() }; fighting = false; Paw.scene(next); heal(); });
}
function heal() {
  hp = 100;
  gsap.to(bar, { scaleX: 1, duration: .8, ease: 'power2.inOut', overwrite: true });
  greet();
}
function fight() {
  if (active === arena && !fighting && !document.hidden && scrollY < innerHeight * .4 && performance.now() - clicked > 2500) attack();
  gsap.delayedCall(gsap.utils.random(2.2, 3.2), fight);
}
if (move && live) {
  greet();
  $('#hit').addEventListener('click', e => {
    if (fighting) return;
    clicked = performance.now();
    const r = arena.getBoundingClientRect();
    if (e.detail) attack(e.clientX, e.clientY, true); else attack(r.left + r.width * .56, r.top + r.height * .5, true);
  });
  $('#scenes').addEventListener('click', heal);
}

// ---- Small pixels fly off a pressed button ----
if (move) document.addEventListener('click', e => {
  const b = e.target.closest('.btn,.chips button,.scenes button,.tray button,.beasts button,.wheel button,.tiles a');
  if (!b || !e.detail) return;
  const color = b.dataset.c || getComputedStyle(b).getPropertyValue(b.matches('.tiles a') ? '--c' : '--acc');
  for (let i = 0; i < 12; i++) {
    const s = document.createElement('i'), a = gsap.utils.random(0, 6.28), far = gsap.utils.random(40, 120);
    s.className = 'bit';
    s.style.background = i % 3 ? color : '#fff';
    document.body.append(s);
    gsap.fromTo(s, { x: e.clientX, y: e.clientY, left: 0, top: 0, scale: gsap.utils.random(.6, 1.6) }, { x: e.clientX + Math.cos(a) * far, y: e.clientY + Math.sin(a) * far + 40, rotation: gsap.utils.random(-200, 200), scale: 0, duration: gsap.utils.random(.5, .9), ease: 'power2.out', onComplete: () => s.remove() });
  }
});

// ---- Everything that happens while scrolling ----
let story = null;
// Which scene belongs to the part of the page that is on the screen.
function where() {
  if (!home()) return;
  const el = $$('#home [data-world]').find(e => { const r = e.getBoundingClientRect(); return r.top <= innerHeight * .55 && r.bottom > innerHeight * .55; });
  if (el) Paw.place(+el.dataset.world);
}
function scroll() {
  const at = (trigger, vars, start = 'top 82%') => gsap.from(vars.targets || trigger, { duration: .8, ease: 'power3.out', ...vars.from, scrollTrigger: { trigger, start, once: true }, clearProps: vars.clear || 'transform,opacity' });
  // (first, because it moves everything below it)
  // the story: pinned, four steps, one model each
  const pin = $('.story .pin'), items = $$('#steps li'), names = ['fox', 'clan_leader', 'weapon_crate', 'stat_str'], bars = $$('.exp i');
  let step = -1;
  const swap = n => {
    if (n === step) return;
    const up = n > step, old = items[step];
    if (old) gsap.to(old, { y: up ? -46 : 46, opacity: 0, duration: .3, ease: 'power2.in', overwrite: true });
    gsap.fromTo(items[n], { y: up ? 60 : -60, opacity: 0 }, { y: 0, opacity: 1, duration: .55, delay: old ? .22 : 0, ease: 'back.out(1.4)', overwrite: true });
    items.forEach((li, i) => { li.style.pointerEvents = i === n ? '' : 'none'; li.toggleAttribute('inert', i !== n); });
    step = n;
    Paw.model('story', names[n]);
  };
  gsap.set(items, { opacity: 0 });
  swap(0);
  story = ScrollTrigger.create({
    trigger: pin, start: 'top top', end: () => '+=' + innerHeight * 1.7, pin: true, anticipatePin: 1,
    onUpdate: self => {
      const p = self.progress * 4;
      bars.forEach((b, i) => b.style.setProperty('--f', gsap.utils.clamp(0, 1, p - i)));
      swap(Math.min(3, Math.floor(p)));
      World.spin = Math.sin(self.progress * Math.PI * 4) * .2;
    },
    onLeave: () => { World.spin = 0; }, onLeaveBack: () => { World.spin = 0; },
  });

  $$('#home [data-world]').forEach(el => ScrollTrigger.create({ trigger: el, start: 'top 55%', end: 'bottom 55%', onToggle: self => { if (self.isActive && home()) Paw.place(+el.dataset.world); } }));
  where();

  // headings and running text
  $$('#home .band h2, #home .band h3:not(.rank h3), #home .story h2').forEach(el => rise(el, { scrollTrigger: { trigger: el, start: 'top 86%', once: true } }));
  $$('#home .band .lead, #home .story .lead, #home .duo p:not(.caption), #home .clans .cols p, #home .ladder > p').forEach(el => at(el, { from: { y: 34, opacity: 0 } }, 'top 90%'));
  at('#chips', { targets: '#chips button', from: { y: 30, scale: .6, opacity: 0, stagger: .06, ease: 'back.out(2)' } });
  at('.tally', { targets: '.tally > div', from: { x: -30, opacity: 0, stagger: .1 } });
  gsap.from('.chat', { rotationY: -28, rotationX: 10, x: 120, opacity: 0, transformPerspective: 1300, transformOrigin: '0% 50%', duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: '.chat', start: 'top 80%', once: true }, clearProps: 'all' });

  // pictures that unfold and turn with the page
  gsap.fromTo('.unfold .card3d', { rotationX: 52, scale: .74, y: 90 }, { rotationX: 0, scale: 1, y: 0, ease: 'none', transformOrigin: '50% 100%', scrollTrigger: { trigger: '.unfold', start: 'top 96%', end: 'center 54%', scrub: .6 } });
  for (const [q, x, turn] of [['.from-left', -160, 42], ['.from-right', 160, -42], ['.tilt', -140, 34]]) $$(q).forEach(el => gsap.fromTo(el, { x: wide() ? x : 0, rotationY: turn, rotationX: 8, opacity: 0 }, { x: 0, rotationY: 0, rotationX: 0, opacity: 1, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top 94%', end: 'top 52%', scrub: .5 } }));
  if (fine) $$('.card3d').forEach(card => {
    const pic = $$('.pic', card), box_ = card.parentElement;
    box_.addEventListener('pointermove', e => { const r = card.getBoundingClientRect(); gsap.to(pic, { rotationY: ((e.clientX - r.left) / r.width - .5) * 14, rotationX: (.5 - (e.clientY - r.top) / r.height) * 12, transformPerspective: 1100, duration: .6, ease: 'power2.out', overwrite: true }); });
    box_.addEventListener('pointerleave', () => gsap.to(pic, { rotationY: 0, rotationX: 0, duration: 1, ease: 'elastic.out(1,.5)', overwrite: true }));
  });
  at('#weapons', { targets: '#weapons button', from: { scale: 0, rotation: -90, opacity: 0, duration: .5, stagger: { amount: .8, from: 'random' }, ease: 'back.out(2)' } });

  // animals: one of every rank takes the stage in turn, until the visitor picks one
  const star = { common: 'bee', uncommon: 'frog', rare: 'parrot', epic: 'fox', mythic: 'lion', gem: 'peacock', mecha: 'robot', legendary: 'dragon', fabled: 'dragonlord', hidden: 'galaxy' };
  const send = el => { const b = $(`[data-name=${star[el.dataset.rank]}]`, el) || $('button', el); if (b && !el.contains($('#ranks .on'))) Paw.animal(b); };
  const ranks = $$('.rank'), row = $('#ranks');
  gsap.from($$('.rank button'), { y: 40, scale: 0, opacity: 0, duration: .5, stagger: { amount: .9 }, ease: 'back.out(1.9)', clearProps: 'transform,opacity', scrollTrigger: { trigger: row, start: 'top 84%', once: true } });
  let turnTo = 3, own = false, on = false;
  for (const k of ['pointerover', 'click', 'focusin', 'touchstart']) row.addEventListener(k, () => { own = true; }, { passive: true });
  ScrollTrigger.create({ trigger: '#zoo-stage', start: 'top 80%', end: 'bottom 20%', onToggle: self => { on = self.isActive; } });
  const next = () => {
    if (on && !own && !document.hidden && active?.id === 'zoo-stage') {
      turnTo = (turnTo + 1) % ranks.length;
      send(ranks[turnTo]);
      if (!wide()) row.scrollTo({ left: ranks[turnTo].offsetLeft - 20, behavior: 'smooth' });
    }
    gsap.delayedCall(2.8, next);
  };
  gsap.delayedCall(2.8, next);
  let side = null;
  row.addEventListener('scroll', () => { if (wide() || !own) return; const el = ranks.reduce((a, b) => (Math.abs(b.offsetLeft - row.scrollLeft - 20) < Math.abs(a.offsetLeft - row.scrollLeft - 20) ? b : a)); if (el !== side) { side = el; send(el); } }, { passive: true });

  wheel();

  // the ladder grows out of the ground, step by step
  $$('.divs li').forEach((li, i) => {
    const t = gsap.timeline({ scrollTrigger: { trigger: '.divs', start: 'top 78%', once: true }, delay: i * .13 });
    t.from($('div', li), { scaleY: 0, transformOrigin: '50% 100%', duration: .55, ease: 'back.out(1.3)', clearProps: 'transform' })
      .from($$('div > *', li), { opacity: 0, y: 14, duration: .3, stagger: .05, clearProps: 'all' }, '-=.15')
      .from($('img', li), { y: -160, rotationY: 540, scale: .3, opacity: 0, duration: .9, ease: 'bounce.out' }, '-=.45')
      .to($('img', li), { y: -9, duration: 1.5 + i * .12, ease: 'sine.inOut', repeat: -1, yoyo: true });
  });

  rings();

  // seven days: each gift turns over as its day comes, and the cubes become it
  const days = $$('#week li'), gifts = ['coin', 'lootbox', 'money', 'weapon_crate', 'lootbox', 'q_win', 'boss_crate'];
  const track = gsap.timeline({ scrollTrigger: { trigger: '#week', start: () => (wide() ? 'top 88%' : 'top 92%'), end: () => (wide() ? 'top 38%' : 'bottom 78%'), scrub: .4, onUpdate: self => { const n = Math.min(6, Math.floor(self.progress * 7)); if (Paw.shown.gift.name !== gifts[n]) Paw.model('gift', gifts[n]); } } });
  days.forEach((li, i) => track.fromTo(li, { rotationY: -100, y: 40, opacity: 0, transformPerspective: 900 }, { rotationY: 0, y: 0, opacity: 1, duration: 1, ease: 'back.out(1.4)' }, i * .8));

  $$('.facts li, .ask details').forEach((el, i) => at(el, { from: { x: el.closest('.ask') ? 60 : -60, opacity: 0, duration: .7 } }, 'top 90%'));
  at('.last ol', { targets: '.last li', from: { x: -70, opacity: 0, stagger: .14, ease: 'back.out(1.5)' } });
  at('.last .row', { targets: '.last .row .btn', from: { scale: .5, opacity: 0, stagger: .1, ease: 'back.out(2.2)' }, }, 'top 95%');
  ScrollTrigger.refresh();
  document.fonts?.ready.then(() => home() && ScrollTrigger.refresh());
  addEventListener('load', () => home() && ScrollTrigger.refresh());
}

// ---- Header: gets a ground after the first screen, leaves on the way down, returns on the way up ----
{
  const top = $('#top');
  let before = scrollY;
  addEventListener('scroll', () => {
    const down = scrollY > before;
    if (Math.abs(scrollY - before) < 6) return;
    before = scrollY;
    top.classList.toggle('on', scrollY > innerHeight * .3 || !home());
    if (!move || top.classList.contains('open')) return;
    const away = home() && down && scrollY > innerHeight * .6;
    if (away !== !!top.away) { top.away = away; gsap.to(top, { yPercent: away ? -110 : 0, duration: .35, ease: 'power2.out', overwrite: true }); }
  }, { passive: true });
  top.addEventListener('focusin', () => { if (!top.away) return; top.away = false; gsap.to(top, { yPercent: 0, duration: .2, overwrite: true }); });
}

// ---- The wheel of insignias: turns by itself, by scrolling and by hand ----
function wheel() {
  const el = $('#signs'), box_ = $('#ring3d'), buttons = $$('button', el), s = { turn: -54, speed: 0 };
  let held = null, seen = false, still = 0, moved = 0;
  ScrollTrigger.create({ trigger: box_, start: 'top bottom', end: 'bottom top', onToggle: self => { seen = self.isActive; } });
  const draw = () => {
    el.style.setProperty('--turn', s.turn + 'deg');
    buttons.forEach((b, i) => { const front = Math.cos((i * 18 + s.turn) * Math.PI / 180); b.style.setProperty('--o', (.62 + .38 * front).toFixed(3)); b.style.zIndex = front > 0 ? 2 : 0; });
  };
  draw();
  gsap.ticker.add((_, ms) => {
    if (!seen || document.hidden) return;
    const dt = Math.min(ms, 60) / 1000;
    if (held === null) { s.speed += ((performance.now() < still ? 0 : -9) - s.speed) * Math.min(1, dt * 2.2); s.turn += s.speed * dt; }
    draw();
  });
  box_.addEventListener('pointerdown', e => { held = e.clientX; moved = 0; });
  addEventListener('pointermove', e => { if (held === null) return; const dx = e.clientX - held; held = e.clientX; moved += Math.abs(dx); s.turn += dx * .22; s.speed = dx * 9; }, { passive: true });
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { held = null; });
  el.addEventListener('click', e => { if (moved > 8) { e.stopImmediatePropagation(); return; } const b = e.target.closest('button'); if (!b) return; still = performance.now() + 5000; const to = -buttons.indexOf(b) * 18, now = s.turn; s.speed = 0; gsap.to(s, { turn: now + ((to - now) % 360 + 540) % 360 - 180, duration: .9, ease: 'power3.out' }); }, true);
  gsap.from(buttons.map(b => $('.s', b)), { scale: 0, duration: .6, stagger: .04, ease: 'back.out(2)', clearProps: 'transform', scrollTrigger: { trigger: box_, start: 'top 80%', once: true } });
}

// ---- Profile rings roll by; hover, touch or focus stops them ----
function rings() {
  const row = $('#rings'), first = [...row.children];
  first.forEach(f => { const c = f.cloneNode(true); c.setAttribute('aria-hidden', 'true'); row.append(c); });
  let hold = false, seen = false, x = 0;
  for (const k of ['pointerenter', 'focusin', 'touchstart']) row.addEventListener(k, () => { hold = true; }, { passive: true });
  for (const k of ['pointerleave', 'focusout']) row.addEventListener(k, () => { hold = false; x = row.scrollLeft; });
  row.addEventListener('touchend', () => setTimeout(() => { hold = false; x = row.scrollLeft; }, 1800), { passive: true });
  const st = ScrollTrigger.create({ trigger: row, start: 'top bottom', end: 'bottom top', onToggle: self => { seen = self.isActive; } });
  gsap.ticker.add((_, ms) => {
    const half = first[0].offsetWidth ? row.children[first.length].offsetLeft - first[0].offsetLeft : 0;
    if (!seen || !half || document.hidden) return;
    if (hold) { if (row.scrollLeft >= half) row.scrollLeft -= half; return; }
    x += Math.min(ms, 60) / 1000 * (44 + Math.min(500, Math.abs(st.getVelocity?.() || 0)) * .3);
    if (x >= half) x -= half;
    row.scrollLeft = x;
  });
}

// ---- Opening a question or a command ----
if (move) document.addEventListener('click', e => {
  const s = e.target.closest('summary'), d = s?.parentElement;
  if (!d || d.open) return;
  requestAnimationFrame(() => { const inner = [...d.children].filter(c => c !== s && getComputedStyle(c).display !== 'none'); gsap.from(inner, { height: 0, opacity: 0, paddingBottom: 0, duration: .38, ease: 'power2.out', overflow: 'hidden', clearProps: 'all', onComplete: () => ScrollTrigger.refresh() }); });
});

// ---- Changing the page or the language ----
const scenery = { wiki: 2, team: 1, commands: 0, news: 5, terms: 4, privacy: 4 };
if (!home()) Paw.place(scenery[Paw.view()]);
addEventListener('paw-view', ({ detail: { view, first, other } }) => {
  World.dirty = true;
  $('#top').classList.toggle('on', view !== 'home' || scrollY > innerHeight * .3);
  if (!move) return;
  gsap.set('#top', { yPercent: 0 });
  $('#top').away = false;
  if (view === 'home' && !opened) { Paw.place(0); ready(); return; }
  if (view === 'home') { ScrollTrigger.getAll().forEach(t => t.enable(false)); ScrollTrigger.refresh(); requestAnimationFrame(where); return; }
  ScrollTrigger.getAll().forEach(t => t.disable(false));
  if (!other && !first) return;
  Paw.place(scenery[view]);
  const el = $('#' + view), from = (list, vars) => { if (list.length) gsap.from(list, { opacity: 0, duration: .6, ease: 'power3.out', clearProps: 'transform,opacity', ...vars }); };
  from($$('h1, .lead, .tools, .short, .teambar, .duel', el), { y: 40, delay: .15, stagger: .08 });
  from($$('.cmd', el).slice(0, 12), { x: -40, duration: .45, delay: .35, stagger: .035 });
  from($$('.slot', el), { y: 90, rotationX: -25, delay: .25, stagger: .1, ease: 'back.out(1.3)' });
  from($$('.ver', el), { x: -60, delay: .3, stagger: .12 });
});
// The team builder: pets jump when a test is over.
addEventListener('paw-cheer', ({ detail: won }) => {
  if (!move || !live) return;
  World.pets.forEach((p, i) => {
    const j = gsap.timeline({ delay: i * .1, repeat: won ? 1 : 0 });
    if (won) j.to(p.jump, { y: 60, duration: .26, ease: 'power2.out' }).to(p.jump, { y: 0, duration: .5, ease: 'bounce.out' });
    else j.to(p.jump, { tilt: .5, duration: .25 }).to(p.jump, { tilt: 0, duration: .7, ease: 'elastic.out(1,.4)' });
  });
});
addEventListener('paw-team', () => { World.dirty = true; });
addEventListener('paw-lang', () => {
  if (!move || !root.classList.contains('moves')) return;
  gsap.fromTo('#main', { opacity: 0 }, { opacity: 1, duration: .45, clearProps: 'opacity' });
  if (home()) ScrollTrigger.refresh();
});
if (fine === false) greet();

$('#top').classList.toggle('on', !home());
begin();
}
