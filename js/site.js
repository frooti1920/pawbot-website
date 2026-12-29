{
const $ = (q, el = document) => el.querySelector(q);
const $$ = (q, el = document) => [...el.querySelectorAll(q)];
const root = document.documentElement;
const P = window.PAW, LINKS = window.LINKS || {};
const safe = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const t = (en, tr) => `<span lang="en">${en}</span><span lang="tr">${tr}</span>`;
const num = { en: n => n.toLocaleString('en-US'), tr: n => n.toLocaleString('tr-TR') };
const tn = n => t(num.en(n), num.tr(n));
// motion.js replaces these two with animated ones.
const Paw = window.Paw = { go: spot => spot.scrollIntoView(), curtain: turn => turn(), sound() {} };
const save = (key, value) => { try { localStorage.setItem(key, value); } catch {} };

// Loads a script once; the wiki, the team builder and most of the 3D models come only when needed.
const files = {};
Paw.load = src => files[src] ||= new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = src;
  s.onload = ok;
  s.onerror = () => { delete files[src]; no(new Error(src)); };
  document.head.append(s);
});

// ---- Pictures from the two sprite sheets ----
const at = (list, name) => { const i = Math.max(0, list.indexOf(name)); return `--x:${i % 10};--y:${Math.floor(i / 10)}`; };
const icon = (name, more = '') => `<i class="s ${more}" style="${at(P.atlas.icons, name)}" aria-hidden="true"></i>`;
// The sheets are large, so they wait until the first screen is ready.
{
  const show = () => root.classList.add('art');
  if (scrollY > 40 || location.hash.length > 1) show();
  addEventListener('scroll', show, { once: true, passive: true });
  addEventListener('load', () => setTimeout(show, 1500));
}
const pet = (name, more = '') => `<i class="s a ${more}" style="${at(P.atlas.animals, name)}" aria-hidden="true"></i>`;
$$('[data-i]').forEach(el => el.setAttribute('style', at(P.atlas.icons, el.dataset.i)));

// ---- Links from links.js ----
$$('[data-link]').forEach(el => { if (LINKS[el.dataset.link]) { el.href = LINKS[el.dataset.link]; el.rel = 'noopener'; } });
$$('[data-need]').forEach(el => { el.hidden = !LINKS[el.dataset.need]; });
$$('[data-without]').forEach(el => { el.hidden = !!LINKS[el.dataset.without]; });

// ---- Models: every stage on the page shows one picture ----
// motion.js listens for "paw-model" and lets the 3D cubes build it. Without WebGL the flat picture shows.
const shown = {};
const say_ = (name, detail) => dispatchEvent(new CustomEvent(name, { detail }));
function model(stage, name, color = '') {
  const el = $(`[data-stage=${stage}]`);
  let flat = $('.flat', el);
  if (!flat) { flat = document.createElement('div'); flat.className = 'flat'; el.prepend(flat); }
  flat.innerHTML = P.atlas.animals.includes(name) ? pet(name) : P.atlas.icons.includes(name) ? icon(name) : `<img src="img/${name.replace('_', '-')}.webp" loading="lazy" alt="">`;
  shown[stage] = { name, color };
  say_('paw-model', { stage, name, color });
}

// ---- Scenes: the boss, the backdrop and the colors of the whole site ----
const scenes = {
  forest: ['treant', 'Elder Treant', 'Kadim Ağaç Devi', '#022735'],
  lava: ['golem', 'Magma Golem', 'Magma Golemi', '#1e0d1a'],
  aurora: ['wyrm', 'Frost Wyrm', 'Ayaz Ejderi', '#171c52'],
  ocean: ['kraken', 'Abyss Kraken', 'Derinlik Krakeni', '#032a57'],
  galaxy: ['titan', 'Storm Titan', 'Fırtına Titanı', '#130c3e'],
  royal: ['wolfking', 'Shadow Wolf King', 'Gölge Kurt Kral', '#2b1124'],
};
const order = Object.keys(scenes);
$('#scenes').innerHTML = Object.entries(scenes).map(([key, [, en, tr]]) =>
  `<button type="button" id="scene-${key}" data-pick="${key}" style="background-image:url(img/thumb-${key}.webp)"><b>${t(en, tr)}</b></button>`).join('');
let start = 0, steps = 0;
// The page starts in the scene of its boss, and every section lower down is one or more scenes further.
function place(n) {
  steps = n;
  const key = order[(start + n) % order.length];
  if (root.dataset.scene === key && place.done) return;
  place.done = true;
  root.dataset.scene = key;
  $('meta[name=theme-color]').content = scenes[key][3];
  say_('paw-scene', { key });
}
function scene(key) {
  const [boss, en, tr] = scenes[key];
  start = order.indexOf(key);
  $('.hero').dataset.scene = $('#add').dataset.scene = key;
  if (!root.classList.contains('gl')) $('#boss').src = `img/boss-${boss}.webp`; // the 3D scene has its own
  $('#boss-name').innerHTML = t(en, tr);
  $$('[data-pick]').forEach(b => b.setAttribute('aria-pressed', b.dataset.pick === key));
  shown.boss = { name: 'boss_' + boss, color: '' };
  say_('paw-model', { stage: 'boss', ...shown.boss });
  place(steps);
}
$('#scenes').addEventListener('click', e => {
  const b = e.target.closest('[data-pick]');
  if (b) { scene(b.dataset.pick); save('paw-scene', b.dataset.pick); }
});
scene(root.dataset.scene in scenes ? root.dataset.scene : 'forest');

// ---- Language ----
const titles = {
  home: ['PawBot', 'PawBot'], wiki: ['PawBot wiki', 'PawBot wiki'], team: ['PawBot team builder', 'PawBot takım kurucu'],
  news: ["What's new in PawBot", 'PawBot yenilikleri'], terms: ['PawBot terms of service', 'PawBot kullanım şartları'], commands: ['PawBot commands', 'PawBot komutları'], privacy: ['PawBot privacy policy', 'PawBot gizlilik politikası'],
};
let view = 'home';
function language(lang) {
  root.lang = lang;
  $$('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === lang));
  $('#q').placeholder = lang === 'tr' ? 'Ara: takım, coin, klan…' : 'Search: team, coins, clan…';
  document.title = titles[view][lang === 'tr' ? 1 : 0];
  filter();
  say_('paw-lang', { lang });
}
$$('[data-lang]').forEach(b => b.addEventListener('click', () => { language(b.dataset.lang); save('paw-lang', b.dataset.lang); }));

// ---- Steps, weapons, week, ladder, clans, rings ----
$('#steps').innerHTML = [
  ['fox', ['Hunt', 'Avlan'], ['Each hunt costs 5 coins. Gems from lootboxes catch more at once and find rarer animals.', 'Her av 5 coin. Ganimet kutularından çıkan mücevherler aynı anda daha çok ve daha nadir hayvan yakalatır.'], ['paw hunt', 'paw avlan']],
  ['clan_leader', ['Build a team', 'Takım kur'], ['Pick three animals. They level up from every hunt and every battle.', 'Üç hayvan seç. Her avdan ve her savaştan seviye kazanırlar.'], ['paw team add fox', 'paw takım ekle tilki']],
  ['weapon_crate', ['Arm your pets', 'Petlerini silahlandır'], ['Weapon crates drop from battles and dailies. Better weapons change how a pet fights.', 'Silah sandıkları savaşlardan ve günlükten çıkar. İyi bir silah petin dövüş tarzını değiştirir.'], ['paw crate', 'paw sandık']],
  ['stat_str', ['Fight', 'Savaş'], ['Meet a team of about your level. Wins in a row earn more experience.', 'Seviyene yakın bir takımla karşılaş. Üst üste galibiyet daha çok deneyim verir.'], ['paw battle', 'paw savaş']],
].map(([, h, p, c]) => `<li><h3>${t(...h)}</h3><p>${t(...p)}</p><div>${t(`<code>${c[0]}</code>`, `<code>${c[1]}</code>`)}</div></li>`).join('');

model('story', 'fox');

const button = ([i, en, tr], more = '') => `<button type="button" data-name="${i}" data-en="${safe(en)}" data-tr="${safe(tr)}" aria-label="${safe(en)} / ${safe(tr)}"${more}>${icon(i)}</button>`;
$('#weapons').innerHTML = P.weapons.map(w => button(w)).join('');
// Point at a small picture, or tap it, and its stage shows it.
function gallery(box, stage, caption, { hover = true, line = () => '' } = {}) {
  let wait;
  const choose = b => {
    $$('.on', box).forEach(x => x.classList.remove('on'));
    b.classList.add('on');
    const color = b.dataset.c || '';
    caption.style.setProperty('--c', color || 'var(--dim)');
    caption.innerHTML = t(safe(b.dataset.en), safe(b.dataset.tr)) + line(b);
    if (shown[stage]?.name !== b.dataset.name) model(stage, b.dataset.name, color);
  };
  const on = e => {
    const b = e.target.closest('button');
    clearTimeout(wait);
    if (!b || b.classList.contains('on')) return;
    if (e.type === 'pointerover') { if (e.pointerType === 'mouse') wait = setTimeout(choose, 110, b); } else choose(b);
  };
  for (const kind of hover ? ['pointerover', 'click', 'focusin'] : ['click']) box.addEventListener(kind, on);
  box.addEventListener('pointerleave', () => clearTimeout(wait));
  return choose;
}
gallery($('#weapons'), 'arms', $('#arms-name'))($('#weapons [data-name=w_crossbow]') || $('#weapons button'));

$('#week').innerHTML = [
  ['coin', '500 coins', '500 coin'], ['lootbox', 'A lootbox', 'Ganimet kutusu'], ['coin', '1,500 coins', '1.500 coin'], ['weapon_crate', 'A weapon crate', 'Silah sandığı'],
  ['lootbox', '2 lootboxes', '2 ganimet kutusu'], ['shard', '150 shards', '150 parça'],
].map(([i, en, tr], n) => `<li><small>${t(`Day ${n + 1}`, `${n + 1}. gün`)}</small>${icon(i)}${t(en, tr)}</li>`).join('') +
  `<li><small>${t('Day 7', '7. gün')}</small>${icon('coin')}${icon('boss_crate')}${icon('lootbox')}<br>${t('10,000 coins, a boss crate and 3 lootboxes', '10.000 coin, bir boss sandığı ve 3 ganimet kutusu')}</li>`;

const metal = { bronze: '#d08a52', silver: '#b9c3d6', gold: '#ffc83d', platinum: '#8fb4ff', diamond: '#5fe3ff', champion: '#c78bff' };
$('#divs').innerHTML = P.divisions.map(([key, en, tr, from, prize], i) =>
  `<li style="--c:${metal[key]};--n:${i};--m:${i % 3}"><img src="img/div-${key}.webp" width="220" height="236" loading="lazy" alt=""><div><b>${t(en, tr)}</b><span>${from ? t(`from ${num.en(from)} points`, `${num.tr(from)} puandan`) : t('start: 1,000', 'başlangıç: 1.000')}</span><span>${icon('coin')} ${tn(prize)}</span></div></li>`).join('');

$('#signs').innerHTML = P.signs.map((s, i) => button(s, ` style="--n:${i}"`)).join('');
const sign = gallery($('#signs'), 'clan', $('#sign-name'), { hover: false });
sign($('#signs [data-name=clan_dragon]') || $('#signs button'));

$('#rings').innerHTML = [
  ['paws', 'Paw Prints', 'Pati İzleri', 'fox'], ['cookies', 'Cookie Ring', 'Kurabiye Halkası', 'owl'], ['blossom', 'Flower Crown', 'Çiçek Tacı', 'lion'], ['hearts', 'Sweethearts', 'Kalpler', 'eagle'],
  ['stars', 'Starlight', 'Yıldız Işığı', 'fox'], ['frost', 'Frostbite', 'Ayaz', 'owl'], ['flames', 'Ring of Fire', 'Ateş Çemberi', 'lion'], ['gems', 'Gem Circle', 'Mücevher Çemberi', 'eagle'],
  ['cosmic', 'Cosmic Orbit', 'Kozmik Yörünge', 'fox'], ['dragon', "Dragon's Nest", 'Ejderha Yuvası', 'owl'], ['royal', 'Royal Crown', 'Kraliyet Tacı', 'lion'],
].map(([key, en, tr, face]) => `<figure><div class="ring"><img src="img/pet-${face}.webp" loading="lazy" alt=""><img src="img/ring-${key}.webp" loading="lazy" alt=""></div><figcaption>${t(en, tr)}</figcaption></figure>`).join('');
$('#rings').addEventListener('keydown', e => {
  const way = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (way) { e.preventDefault(); $('#rings').scrollBy({ left: way * 204, behavior: root.dataset.motion === 'on' ? 'smooth' : 'auto' }); }
});
model('gift', 'lootbox');
model('paw', 'mascot');
model('wiki', 'fox');
model('duel', 'stat_str');

// ---- Animals ----
const chance = {
  common: ['60% of catches', 'avların %60\'ı'], uncommon: ['25%', '%25'], rare: ['10%', '%10'], epic: ['4%', '%4'], mythic: ['0.9%', '%0,9'],
  gem: ['only with a lucky gem', 'yalnızca şans mücevheriyle'], mecha: ['only from autohunt', 'yalnızca otomatik avdan'],
  legendary: ['1 in 1,136', '1.136\'da 1'], fabled: ['1 in 10,000', '10.000\'de 1'], hidden: ['1 in 50,000', '50.000\'de 1'],
};
$('#ranks').innerHTML = P.ranks.map(r => `<div class="rank" data-rank="${r.k}" style="--c:${r.c}"><header><h3>${t(r.en, r.tr)}</h3><small>${t(...chance[r.k])}</small></header><div class="beasts">` +
  P.animals.filter(a => a[3] === r.k).map(a => `<button type="button" data-name="${a[0]}" data-c="${r.c}" data-r="${r.k}" data-en="${safe(a[1])}" data-tr="${safe(a[2])}" aria-label="${safe(a[1])} / ${safe(a[2])}">${pet(a[0])}</button>`).join('') + '</div></div>').join('');
const animal = gallery($('#ranks'), 'zoo', $('#name'), { line: b => { const r = P.ranks.find(x => x.k === b.dataset.r); $('#name-link').href = '#wiki-animal-' + b.dataset.name; return `<small>${t(r.en, r.tr)}</small>`; } });
animal($('#ranks [data-name=fox]'));

// ---- The demo chat. Odds and answers are the bot's own. ----
const points = { common: 1, uncommon: 3, rare: 10, epic: 50, mythic: 500, legendary: 4000, fabled: 25000, hidden: 100000 };
const demo = { coins: 500, zoo: new Map(), points: 0, daily: false };
const log = $('#log');
const coin = icon('coin');
const say = (command, answer) => {
  log.insertAdjacentHTML('beforeend',
    `<div class="msg"><span class="face">${pet('fox')}</span><div><div class="who">Ada</div>${t(...command)}</div></div>` +
    `<div class="msg"><img src="img/logo.webp" width="42" height="42" alt=""><div><div class="who">PawBot<small>BOT</small></div>${answer}</div></div>`);
  while (log.children.length > 24) log.firstElementChild.remove();
  log.scrollTop = log.scrollHeight;
};
const tally = () => { $('#t-coins').innerHTML = tn(demo.coins); $('#t-kinds').textContent = demo.zoo.size; $('#t-points').innerHTML = tn(demo.points); };
const pick = list => list[Math.floor(Math.random() * list.length)];
const keep = a => { demo.zoo.set(a[0], (demo.zoo.get(a[0]) || 0) + 1); demo.points += points[a[3]] || 0; };
const total = P.ranks.reduce((n, r) => n + r.w, 0);
function roll() {
  let n = Math.random() * total;
  for (const r of P.ranks) if (r.w && (n -= r.w) < 0) return pick(P.animals.filter(a => a[3] === r.k));
  return P.animals[0];
}
const card = (name, w, h, en, tr) => `<img class="card" lang="en" loading="lazy" src="img/card-${name}-en.webp" width="${w}" height="${h}" alt="${en}"><img class="card" lang="tr" loading="lazy" src="img/card-${name}-tr.webp" width="${w}" height="${h}" alt="${tr}">`;
// What the command found also appears on the stage beside the chat.
const found = (name, en, tr, color, small = '') => {
  model('demo', name, color);
  $('#caught').style.setProperty('--c', color || 'var(--dim)');
  $('#caught').innerHTML = `<b>${t(en, tr)}</b>${small}`;
};
const caught = a => {
  const r = P.ranks.find(x => x.k === a[3]);
  found(a[0], safe(a[1]), safe(a[2]), r.c, t(r.en, r.tr));
  const extra = ['common', 'uncommon'].includes(a[3]) ? '' : `<br>${icon('level_up')} ${t(`${r.en} find!`, `${r.tr} bir hayvan!`)}`;
  return `${icon('hunt')} ${t(`<b>Ada</b> spent <b>5</b> ${coin} and caught ${pet(a[0], 'big')} <b>${safe(a[1])}</b>`, `<b>Ada</b>, <b>5</b> ${coin} harcadı ve yakaladı: ${pet(a[0], 'big')} <b>${safe(a[2])}</b>`)}${extra}`;
};
const acts = {
  hunt: [['paw hunt', 'paw avlan'], () => {
    if (demo.coins < 5) return t(`You are out of coins. Collect your daily first: <code>paw daily</code>.`, `Coinin bitti. Önce günlüğünü al: <code>paw günlük</code>.`);
    demo.coins -= 5;
    const a = roll();
    keep(a);
    Paw.sound('catch', P.ranks.findIndex(r => r.k === a[3]));
    return caught(a);
  }],
  daily: [['paw daily', 'paw günlük'], () => {
    const track = `<br>${icon('yes')}${icon('bar_empty').repeat(5)}${icon('q_win')}`;
    if (demo.daily) return t('You already collected today. Come back tomorrow for day <b>2</b>: a lootbox.', 'Bugünkünü zaten aldın. <b>2.</b> gün için yarın gel: bir ganimet kutusu.') + `<br>${icon('yes')}${icon('lootbox')}${icon('bar_empty').repeat(4)}${icon('q_win')}`;
    demo.daily = true;
    found('money', '650 coins', '650 coin', '', t('and 500 for day 1', '1. gün için 500 daha'));
    demo.coins += 1150;
    Paw.sound('coin');
    return `${icon('money')} ${t(`<b>Ada</b>, here are your daily <b>650</b> ${coin}!`, `<b>Ada</b>, günlük <b>650</b> ${coin} hesabında!`)}<br>${icon('lootbox')} ${t(`Day <b>1</b> of 7: 500 ${coin}`, `7 günün <b>1.</b> günü: 500 ${coin}`)}${track}`;
  }],
  crate: [['paw crate', 'paw sandık'], () => {
    const w = pick(P.weapons), q = Math.floor(Math.random() * 90) + 5;
    Paw.sound('crate');
    found(w[0], safe(w[1]), safe(w[2]), '', t(`Quality ${q}%`, `Kalite %${q}`));
    return `${icon('weapon_crate')} ${t('<b>Ada</b> opened 1× <b>Weapon Crate</b>:', '<b>Ada</b> açtı: 1× <b>Silah Sandığı</b>')}<br>${icon(w[0], 'big')} ${t(`<b>${safe(w[1])}</b> ${q}%`, `<b>${safe(w[2])}</b> %${q}`)}`;
  }],
  zoo: [['paw zoo', 'paw hayvanat'], () => {
    const list = P.animals.filter(a => demo.zoo.has(a[0]));
    found('slot_paw', "Ada's zoo", 'Ada · Hayvanat', '', t(`${list.length} of 85 kinds`, `${list.length}/85 tür`));
    return `${icon('hunt')} <b>${t("Ada's zoo", 'Ada · Hayvanat')}</b><br>${list.map(a => `${pet(a[0])}<small>${demo.zoo.get(a[0])}</small> `).join('')}<br><small>${t(`${num.en(demo.points)} zoo points · ${list.length} of 85 kinds found`, `${num.tr(demo.points)} hayvanat puanı · ${list.length}/85 tür bulundu`)}</small>`;
  }],
  battle: [['paw battle', 'paw savaş'], () => found('stat_str', 'Victory', 'Zafer', '', t('in 7 rounds', '7 turda')) || card('battle', 900, 470, 'A battle picture', 'Bir savaş resmi')],
  boss: [['paw boss', 'paw boss'], () => found('boss_wyrm', 'Frost Wyrm', 'Ayaz Ejderi', '', t('the whole server fights it', 'tüm sunucu ona karşı')) || card('boss', 900, 470, 'A boss fight picture', 'Bir boss savaşı resmi')],
  profile: [['paw profile', 'paw profil'], () => found('clan_leader', 'Ada', 'Ada', '', t('Level 31', 'Seviye 31')) || card('profile', 900, 520, 'A profile card', 'Bir profil kartı')],
};
$('#chips').innerHTML = Object.entries(acts).map(([key, [c]]) => `<button type="button" id="do-${key}" data-do="${key}">${t(...c)}</button>`).join('');
$('#chips').addEventListener('click', e => {
  const b = e.target.closest('[data-do]');
  if (!b) return;
  const [command, answer] = acts[b.dataset.do];
  say(command, answer());
  tally();
});
{ // two lines to start with
  const fox = P.animals.find(a => a[0] === 'fox');
  demo.coins -= 5;
  keep(fox);
  say(acts.hunt[0], caught(fox));
  say(acts.battle[0], card('battle', 900, 470, 'A battle picture', 'Bir savaş resmi'));
  tally();
}

// ---- All commands ----
const emoji = { '🍇': 'slot_grape', '🍋': 'slot_lemon', '🍒': 'slot_cherry', '🔔': 'slot_bell', '💎': 'slot_diamond', '🐾': 'slot_paw', '🪙': 'coin' };
const rich = s => safe(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/🍇|🍋|🍒|🔔|💎|🐾|🪙/gu, m => icon(emoji[m])).replace('🦊', pet('fox'));
const codes = list => `<div class="codes">${list.map(x => `<code>${rich(x)}</code>`).join('')}</div>`;
const fold = s => s.toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
$('#list').innerHTML = P.groups.map(g => `<section class="group" data-group="${g.k}"><h2>${icon(g.i)}${t(g.en, g.tr)}</h2>` +
  P.commands.filter(c => c.g === g.k).map(c => {
    const side = (l, name, w) => `<div class="more" lang="${l}">${c[l].h ? `<p>${rich(c[l].h)}</p>` : ''}<dl><dt>${w[0]}</dt><dd>${codes(c[l].x)}</dd>${c[l].a.length ? `<dt>${w[1]}</dt><dd>${codes(c[l].a)}</dd>` : ''}${c.p.length ? `<dt>${w[2]}</dt><dd>${codes(c.p)}</dd>` : ''}${c[l].w ? `<dt>${w[3]}</dt><dd>${c[l].w}</dd>` : ''}</dl></div>`;
    const words = fold([c.n, c.t, c.en.s, c.tr.s, ...c.en.a, ...c.tr.a, ...c.p].join(' ')), more = fold(c.en.h + ' ' + c.tr.h);
    return `<details class="cmd" data-words="${safe(words)}" data-more="${safe(more)}"><summary><b>${t('paw ' + safe(c.n), 'paw ' + safe(c.t))}</b><span>${t(safe(c.en.s), safe(c.tr.s))}</span></summary>` +
      side('en', c.n, ['Examples', 'Other names', 'All of them', 'Wait between uses']) + side('tr', c.t, ['Örnekler', 'Diğer adları', 'Hepsi', 'Kullanımlar arası bekleme']) + '</details>';
  }).join('') + '</section>').join('');
$('#tabs').innerHTML = `<button type="button" id="tab-all" data-tab="">${t('All', 'Hepsi')}</button>` + P.groups.map(g => `<button type="button" id="tab-${g.k}" data-tab="${g.k}">${icon(g.i)}${t(g.en, g.tr)}</button>`).join('');
let tab = '';
function filter() {
  const words = fold($('#q').value).split(/\s+/).filter(Boolean);
  // Names and short descriptions count first; the longer texts only when those find nothing.
  const hit = text => words.every(w => text.includes(w));
  const deep = !$$('.cmd').some(c => (!tab || c.closest('.group').dataset.group === tab) && hit(c.dataset.words));
  let shown = 0;
  $$('.group').forEach(g => {
    let some = 0;
    $$('.cmd', g).forEach(c => {
      const ok = (!tab || g.dataset.group === tab) && hit(deep ? c.dataset.words + ' ' + c.dataset.more : c.dataset.words);
      c.hidden = !ok;
      if (ok) some++;
    });
    g.hidden = !some;
    shown += some;
  });
  $('#none').hidden = shown > 0;
  $$('[data-tab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === tab));
}
$('#q').addEventListener('input', filter);
addEventListener('scroll', () => $$('.tools').forEach(b => b.classList.toggle('stuck', b.getBoundingClientRect().top < 80)), { passive: true });
$('#tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; filter(); } });

// ---- Pages: these names are views, every other name is a place on the home page ----
// A view can carry more: #wiki-animal-fox opens the wiki at the fox.
function route(first) {
  const want = location.hash.slice(1), [head, ...rest] = want.split('-');
  const next = head !== 'home' && head in titles ? head : 'home', other = next !== view;
  const turn = () => {
    view = next;
    $$('[data-view]').forEach(v => { v.hidden = v.id !== view; });
    $$('.top nav a').forEach(a => { if (a.hash === '#' + (view === 'home' ? want : view)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    $('#top').classList.remove('open');
    $('#menu').setAttribute('aria-expanded', 'false');
    document.title = titles[view][root.lang === 'tr' ? 1 : 0];
    say_('paw-view', { view, first: !!first, other });
    if (view === 'wiki' || view === 'team') {
      Paw.load('js/stats.js').then(() => Paw.load('js/wiki.js')) // the numbers first, the page reads them at once
        .then(() => Paw.open(view, rest, other || first))
        .catch(e => { console.error(e); $('#tiles').innerHTML = `<p class="none">${t('The wiki could not be loaded. Reload the page to try again.', 'Wiki yüklenemedi. Yeniden denemek için sayfayı yenile.')}</p>`; });
    }
    const spot = view === 'home' && want && want !== 'home' && document.getElementById(want);
    if (spot) Paw.go(spot, first || other);
    else if (other || !rest.length) if (!first || want) scrollTo({ top: 0, behavior: 'instant' });
  };
  if (first || !other) turn(); else Paw.curtain(turn);
}
addEventListener('hashchange', () => route());
// A second click on the link of the open page goes back to its top.
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (a && a.hash === location.hash) { e.preventDefault(); route(); } });
$('#menu').addEventListener('click', () => { const open = $('#top').classList.toggle('open'); $('#menu').setAttribute('aria-expanded', open); });

$('#motion').innerHTML = root.dataset.motion === 'on' ? t('Turn animation off', 'Animasyonu kapat') : t('Turn animation on', 'Animasyonu aç');
$('#motion').addEventListener('click', () => { save('paw-motion', root.dataset.motion === 'on' ? 'off' : 'on'); location.reload(); });
// The button that follows on phones, between the first screen and the last.
const fab = () => { const end = $('#add').getBoundingClientRect(); $('#fab').classList.toggle('show', view === 'home' && scrollY > innerHeight * .9 && end.top > innerHeight * .8); };
addEventListener('scroll', fab, { passive: true });
addEventListener('paw-view', fab);

Object.assign(Paw, { $, $$, tn, num, safe, pet, fold, chance, save, shown, model, place, scene, order, scenes, animal, sign, icon, t, start: () => order[start], view: () => view });

language(root.lang === 'tr' ? 'tr' : 'en');
route(true);
}
