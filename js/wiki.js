/* The wiki and the team builder. site.js loads this file, and the numbers in
   stats.js, when one of the two pages is opened for the first time. */
{
const S = window.STATS, P = window.PAW, Paw = window.Paw;
const { $, $$, t, tn, num, safe, pet, fold } = Paw;
const root = document.documentElement, both = ([en, tr]) => t(safe(en), safe(tr));
const name = { of: a => P.animals.find(x => x[0] === a) };
const rankOf = a => P.ranks.find(r => r.k === name.of(a)[3]);

// The pictures: two sheets of the site and one that only this page uses.
const img = (i, more = '') => P.atlas.animals.includes(i) ? pet(i, more) : P.atlas.icons.includes(i) ? Paw.icon(i, more)
  : `<i class="s w ${more}" style="--x:${S.atlas.indexOf(i) % 12};--y:${Math.floor(S.atlas.indexOf(i) / 12)}" aria-hidden="true"></i>`;

// ---- The bot's formulas (internal/game/battle.go) ----
const resist = points => .75 * (points + 38) / (points + 178);
const roll = ([from, to], q) => from + (to - from) * q / 100;
const base = (s, l) => ({ hp: 500 + 2 * s[0] * l, wp: 500 + 2 * s[1] * l, str: 100 + s[2] * l, mag: 100 + s[3] * l, pr: resist(s[4] * l), mr: resist(s[5] * l) });
function fighter({ a, w, q, p }, l) {
  const f = base(S.animals[a][2], l), kind = S.weapons.find(x => x.k === w), has = {};
  if (kind) p.slice(0, kind.p).forEach(id => { const x = S.passives.find(y => y.id === id); if (x) has[id] = (has[id] || 0) + roll(x.v, q) / 100; });
  const up = id => 1 + (has[id] || 0);
  f.str *= up(1); f.mag *= up(2); f.hp *= up(3); f.wp *= up(4);
  f.pr = Math.min(.85, f.pr * up(5)); f.mr = Math.min(.85, f.mr * up(6));
  if (w === 'relic') { const all = 1 + roll(kind.v[0], q) / 100; for (const k of ['hp', 'wp', 'str', 'mag']) f[k] *= all; f.pr = Math.min(.85, f.pr * all); f.mr = Math.min(.85, f.mr * all); }
  return f;
}
Paw.fighter = fighter;

const digits = (n, d) => ({ en: n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }), tr: n.toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d }) });
const pct = (n, d = 0) => { const x = digits(n, d); return [x.en + '%', '%' + x.tr]; };
// Puts the numbers into a description; %s are values in order, %% is a percent sign.
const fill = (text, values) => { let i = 0; return safe(text).replace(/%(?:\[(\d)\])?s|%%/g, (m, n) => (m === '%%' ? '%' : `<b>${values[n ? n - 1 : i++]}</b>`)); };
const stat = [
  ['hp', 'HP', ['health', 'can']], ['wp', 'WP', ['weapon energy', 'silah enerjisi']], ['str', 'STR', ['strength', 'güç']],
  ['mag', 'MAG', ['magic', 'büyü']], ['pr', 'PR', ['physical defense', 'fiziksel savunma']], ['mr', 'MR', ['magic defense', 'büyü savunması']],
];
const best = Object.fromEntries(stat.map(([k], i) => [k, Math.max(...Object.values(S.animals).map(x => x[2][i]))]));
const bars = (f, top, small) => stat.map(([k, short, long]) => {
  const part = k === 'pr' || k === 'mr';
  return `<div><span>${short}${small ? '' : `<small>${t(...long)}</small>`}</span><i style="--f:${Math.min(1, f[k] / top[k]).toFixed(3)}"></i><b>${part ? t(...pct(f[k] * 100)) : tn(Math.round(f[k]))}</b></div>`;
}).join('');

// ---- Everything that has a page of its own ----
const kinds = [['animal', 'Animals', 'Hayvanlar', 'fox'], ['weapon', 'Weapons', 'Silahlar', 'w_greatblade'], ['passive', 'Passives', 'Pasifler', 'p_might'], ['item', 'Items', 'Eşyalar', 'lootbox'], ['badge', 'Badges', 'Rozetler', 'badge_champion_3']];
const uses = { STR: ['Uses STR', 'STR kullanır'], MAG: ['Uses MAG', 'MAG kullanır'], '': ['Uses its better stat, or none', 'Büyük olan özelliği ya da hiçbirini kullanır'] };
const all = [
  ...P.animals.map(a => ({ kind: 'animal', key: a[0], pic: a[0], n: [a[1], a[2]], c: P.ranks.find(r => r.k === a[3]).c, sort: a[3] })),
  ...S.weapons.map(w => ({ kind: 'weapon', key: w.k, pic: w.i, n: w.n, x: w })),
  ...S.passives.map(p => ({ kind: 'passive', key: p.n[0].toLowerCase().replace(/\W+/g, ''), pic: p.i, n: p.n, x: p })),
  ...S.items.map(i => ({ kind: 'item', key: String(i.id), pic: i.i, n: i.n, x: i })),
  ...S.badges.map(b => ({ kind: 'badge', key: b.k, pic: b.i, n: b.n, x: b })),
];
for (const e of all) e.words = fold([e.n.join(' '), e.key, e.kind === 'animal' ? [rankOf(e.key).en, rankOf(e.key).tr, S.roles[S.animals[e.key][1]].join(' ')].join(' ') : (e.x.d || e.x.w).join(' ')].join(' '));
const find = (kind, key) => all.find(e => e.kind === kind && e.key === key);
const link = e => `#wiki-${e.kind}-${e.key}`;
const chips = (title, list) => `<h3>${t(...title)}</h3><div class="links">${list.map(e => `<a href="${link(e)}">${img(e.pic)}${both(e.n)}</a>`).join('')}</div>`;
const fact = (en, tr, value) => `<dt>${t(en, tr)}</dt><dd>${value}</dd>`;
const coin = Paw.icon('coin');

let entry = null, tab = 'animal', level = 20, quality = 100;
const slider = (en, tr, value, min, max) => `<label class="slide" for="wiki-range"><span>${t(en, tr)}</span><output id="wiki-out">${value}</output></label><input type="range" id="wiki-range" min="${min}" max="${max}" value="${value}">`;
const strongest = (i, n = 6) => [...P.animals].sort((a, b) => S.animals[b[0]][2][i] - S.animals[a[0]][2][i]).slice(0, n).map(a => find('animal', a[0]));

const body = {
  animal(e) {
    const [, role, s] = S.animals[e.key], r = rankOf(e.key), [points, sell, essence, xp] = S.ranks[r.k], hits = s[2] >= s[3] ? 'STR' : 'MAG';
    return {
      sub: t(`${r.en} · ${S.roles[role][0]}`, `${r.tr} · ${S.roles[role][1]}`),
      html: slider('At level', 'Seviye', level, 1, 200) + '<div class="bars" id="wiki-bars"></div><dl>' +
        fact('How to find it', 'Nasıl bulunur', t(...(r.k === 'common' ? ['60% of catches', 'avların %60\'ı'] : r.w ? [`${r.w >= 9000 ? Paw.chance[r.k][0] + ' of catches' : Paw.chance[r.k][0]}, for the whole rank`, `${r.w >= 9000 ? 'avların ' + Paw.chance[r.k][1] + ' kadarı' : Paw.chance[r.k][1]}, tüm kademe için`] : Paw.chance[r.k]))) +
        fact('Sells for', 'Satış', `${coin} ${tn(sell)}`) + fact('Zoo points', 'Hayvanat puanı', tn(points)) + fact('Team XP when caught', 'Yakalayınca takım XP', tn(xp)) + fact('Essence when sacrificed', 'Kurban edince öz', tn(essence)) + '</dl>' +
        `<div class="row"><a class="btn small" href="#team-${[level, e.key, hits === 'STR' ? 'longbow' : 'wand', 60, 1, 0].join('-')}">${t('Use it in a team', 'Takımda kullan')}</a></div>` +
        chips([`Weapons that use ${hits}, its better attack stat`, `Büyük saldırı özelliği ${hits} ile vuran silahlar`], S.weapons.filter(w => w.u === hits).slice(0, 8).map(w => find('weapon', w.k))),
      live(v) { level = v; $('#wiki-bars').innerHTML = bars(base(s, v), Object.fromEntries(Object.entries(base(stat.map(x => best[x[0]]), v)))); },
    };
  },
  weapon(e) {
    const w = e.x, free = !w.c[0];
    return {
      sub: t(...uses[w.u]) + (w.f ? ' · ' + t('acts first', 'ilk hamleyi yapar') : ''),
      html: '<p id="wiki-text"></p>' + slider('With a quality of', 'Kalite', quality, 0, 100) + '<dl id="wiki-facts"></dl>' +
        (w.u ? chips([`Animals with the most ${w.u}`, `En çok ${w.u} olan hayvanlar`], strongest(w.u === 'STR' ? 2 : 3)) : ''),
      live(v) {
        quality = v;
        const values = w.v.map(x => pct(roll(x, v)));
        $('#wiki-text').innerHTML = t(fill(w.d[0], values.map(x => x[0])), fill(w.d[1], values.map(x => x[1])));
        $('#wiki-facts').innerHTML = fact('Cost per use', 'Kullanım bedeli', free ? t('free', 'bedava') : `${tn(Math.round(roll(w.c, v)))} WP`) + fact('Passives', 'Pasif sayısı', w.p) +
          w.v.map((x, i) => fact(w.v.length > 1 ? `Value ${i + 1}, worst to best` : 'Worst to best roll', w.v.length > 1 ? `${i + 1}. değer, en kötü - en iyi` : 'En kötü - en iyi değer', t(pct(x[0])[0] + ' to ' + pct(x[1])[0], pct(x[0])[1] + ' - ' + pct(x[1])[1]))).join('');
      },
    };
  },
  passive(e) {
    const p = e.x, d = p.v[1] < 13 ? 1 : 0, plain = p.id === 17, value = v => (plain ? [Math.round(roll(p.v, v)), Math.round(roll(p.v, v))] : pct(roll(p.v, v), d));
    return {
      sub: t('Any weapon can roll it', 'Her silahta çıkabilir'),
      html: '<p id="wiki-text"></p>' + slider('With a quality of', 'Kalite', quality, 0, 100) + `<dl>${fact('Worst to best roll', 'En kötü - en iyi değer', t(value(0)[0] + ' to ' + value(100)[0], value(0)[1] + ' - ' + value(100)[1]))}</dl>`,
      live(v) { quality = v; const x = value(v); $('#wiki-text').innerHTML = t(fill(p.d[0], [x[0]]), fill(p.d[1], [x[1]])); },
    };
  },
  item(e) {
    const i = e.x;
    return {
      sub: i.p ? `${coin} ${tn(i.p)}` : i.id === 30 ? `${Paw.icon('shard')} ${t('30 shards', '30 parça')}` : t('Not sold for coins', 'Coinle satılmaz'),
      html: `<p>${both(i.d)}</p>`,
    };
  },
  badge(e) {
    const b = e.x, tier = { 1: ['Bronze', 'Bronz'], 2: ['Silver', 'Gümüş'], 3: ['Gold', 'Altın'], 4: ['Special', 'Özel'] }, pay = [0, 1000, 10000, 100000, 25000];
    const what = b.g.length ? n => t(`${num.en(b.g[n - 1])} ${b.w[0]}`, `${num.tr(b.g[n - 1])} ${b.w[1]}`) : b.k === 'champion' ? n => t(['Top 10', 'Top 3', 'First place'][n - 1], ['İlk 10', 'İlk 3', 'Birincilik'][n - 1]) : () => both(b.w);
    return {
      sub: b.by ? t('Given by the developer', 'Geliştirici verir') : t('Earned by playing', 'Oynayarak kazanılır'),
      html: `<ul class="tiers">${b.t.map(n => `<li>${img(`badge_${b.k}_${n}`)}<div><b>${t(...tier[n])}</b><span>${what(n)}</span><small>${coin} ${tn(pay[n])}</small></div></li>`).join('')}</ul>`,
    };
  },
};

function open(e, quiet) {
  entry = e;
  const { sub, html, live } = body[e.kind](e);
  $('#entry').style.setProperty('--c', e.c || 'var(--acc)');
  $('#entry-facts').innerHTML = `<h2>${both(e.n)}</h2><p class="sub">${sub}</p>${html}`;
  if (live) {
    const range = $('#wiki-range'), go = () => { $('#wiki-out').textContent = range.value; range.style.setProperty('--f', (range.value - range.min) / (range.max - range.min)); live(+range.value); };
    range.addEventListener('input', go);
    go();
  }
  Paw.model('wiki', e.pic, e.c || '');
  mark();
  if (!quiet) { try { history.replaceState(null, '', link(e)); } catch {} }
}
const mark = () => $$('#tiles a').forEach(a => a.setAttribute('aria-current', entry && a.hash === link(entry)));

function list() {
  const words = fold($('#wiki-q').value).split(/\s+/).filter(Boolean), hit = e => words.every(w => e.words.includes(w));
  const tile = e => `<a href="${link(e)}" style="--c:${e.c || 'var(--acc)'}">${img(e.pic)}<span>${both(e.n)}</span></a>`;
  let html = '';
  for (const [kind, en, tr] of kinds) {
    if (!words.length && kind !== tab) continue;
    const found = all.filter(e => e.kind === kind && hit(e));
    if (!found.length) continue;
    if (kind === 'animal') html += P.ranks.map(r => [r, found.filter(e => e.sort === r.k)]).filter(x => x[1].length).map(([r, l]) => `<h2 style="color:${r.c}">${t(r.en, r.tr)}</h2><div class="tiles">${l.map(tile).join('')}</div>`).join('');
    else html += (words.length ? `<h2>${t(en, tr)}</h2>` : '') + `<div class="tiles">${found.map(tile).join('')}</div>`;
  }
  $('#tiles').innerHTML = html || `<p class="none">${t('Nothing matches that. Try another word, such as "healer" or "poison".', 'Bununla eşleşen bir şey yok. "şifacı" ya da "zehir" gibi başka bir kelime dene.')}</p>`;
  $$('#wiki-tabs button').forEach(b => b.setAttribute('aria-pressed', !words.length && b.dataset.kind === tab));
  mark();
}
$('#wiki-tabs').innerHTML = kinds.map(([k, en, tr, i]) => `<button type="button" id="wiki-${k}s" data-kind="${k}">${img(i)}${t(en, tr)}</button>`).join('');
$('#wiki-tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; tab = b.dataset.kind; $('#wiki-q').value = ''; list(); });
$('#wiki-q').addEventListener('input', list);
// Choosing a tile changes only the panel, not the place on the page. On phones the panel is above, so the page goes there.
$('#wiki').addEventListener('click', e => {
  const a = e.target.closest('a[href^="#wiki-"]');
  if (!a) return;
  e.preventDefault(); e.stopPropagation();
  const [, kind, key] = a.hash.split('-');
  if (!a.closest('#tiles')) { tab = kind; $('#wiki-q').value = ''; list(); }
  open(find(kind, key));
  Paw.sound('tick');
  if ($('#entry').getBoundingClientRect().top < -40) Paw.go($('#entry'));
});

// ---- The team builder ----
const samples = [
  [['Starter', 'Başlangıç'], '10-bee-longbow-40-1-0-frog-lantern-40-2-0-chicken-torch-40-2-0'],
  [['Healers behind a shield', 'Kalkan arkasında şifa'], '30-turtle-bulwark-70-3-0-swan-bell-70-2-0-lion-greatblade-70-1-0'],
  [['Poison and fire', 'Zehir ve ateş'], '30-shark-fang-75-1-0-owl-torch-75-2-0-scorpion-sickle-75-12-0'],
];
let team = null, fights = 0;
const read = code => {
  const x = String(code).trim().replace(/^.*#/, '').replace(/^team-?/, '').split('-');
  if (!/^\d+$/.test(x[0])) return null;
  const pets = [];
  for (let i = 1; i < x.length; i += 5) {
    const [a, w, q, p, p2] = x.slice(i, i + 5);
    if (S.animals[a] && !pets.some(y => y.a === a)) pets.push({ a, w: S.weapons.some(y => y.k === w) ? w : '', q: Math.min(100, Math.max(0, +q || 0)), p: [+p || 0, +p2 || 0] });
  }
  return pets.length ? { l: Math.min(200, Math.max(1, +x[0])), t: pets.slice(0, 3) } : null;
};
const write = () => 'team-' + [team.l, ...team.t.flatMap(x => [x.a, x.w || '0', x.q, x.p[0], x.p[1]])].join('-');
const spare = ['fox', 'lion', 'owl', 'bear'];
const full = x => { while (x.t.length < 3) { const a = spare.find(s => !x.t.some(y => y.a === s)); x.t.push({ a, w: 'greatblade', q: 60, p: [1, 0] }); } return x; };

const lang = () => (root.lang === 'tr' ? 1 : 0);
const option = (value, text) => `<option value="${value}">${safe(text)}</option>`;
function menus() { // in the language of the page, so again after every switch
  const l = lang(), sorted = x => [...x].sort((a, b) => a.n[l].localeCompare(b.n[l], l ? 'tr' : 'en'));
  const animals = P.ranks.map(r => `<optgroup label="${l ? r.tr : r.en}">${P.animals.filter(a => a[3] === r.k).map(a => option(a[0], a[1 + l])).join('')}</optgroup>`).join('');
  const weapons = option('', l ? 'Silah yok' : 'No weapon') + sorted(S.weapons).map(w => option(w.k, w.n[l])).join('');
  const passives = option(0, l ? 'Pasif yok' : 'No passive') + sorted(S.passives).map(p => option(p.id, p.n[l])).join('');
  for (let i = 0; i < 3; i++) { $('#pet-' + i).innerHTML = animals; $('#arm-' + i).innerHTML = weapons; $(`#pas-${i}-0`).innerHTML = $(`#pas-${i}-1`).innerHTML = passives; }
  $('#rival').innerHTML = [['equal', 'Random teams of the same level and weapon quality', 'Aynı seviye ve silah kalitesinde rastgele takımlar'], ['wild', 'Wild teams, as paw battle can send', 'Yabani takımlar, paw savaş gibi'], ['boss', 'A server boss of that level', 'O seviyede bir sunucu bossu'], ['friend', "A friend's team", 'Bir arkadaşının takımı']].map(x => option(x[0], x[1 + l])).join('');
  if (team) { $('#rival').value = team.rival || 'equal'; $('#friend').hidden = team.rival !== 'friend'; draw(true); }
}
const range = (el, text) => { el.style.setProperty('--f', (el.value - el.min) / (el.max - el.min)); $('#' + el.id + '-out').innerHTML = text; };
const heals = ['blossom', 'bell', 'lantern', 'drum', 'plume', 'vial'];

function draw(quiet) {
  $('#team-level').value = team.l;
  range($('#team-level'), team.l);
  const list = team.t.map(x => fighter(x, team.l)), top = {};
  for (const [k] of stat) top[k] = Math.max(...list.map(f => f[k]));
  const tips = [];
  team.t.forEach((x, i) => {
    const w = S.weapons.find(y => y.k === x.w), a = name.of(x.a), f = list[i], who = [a[1], a[2]];
    $('#pet-' + i).value = x.a; $('#arm-' + i).value = x.w; $(`#pas-${i}-0`).value = x.p[0]; $(`#pas-${i}-1`).value = x.p[1]; $('#qua-' + i).value = x.q;
    range($('#qua-' + i), t(...pct(x.q)));
    $(`#pas-${i}-0`).disabled = !w || w.p < 1; $(`#pas-${i}-1`).hidden = !w || w.p < 2; $('#qua-' + i).disabled = !w;
    $(`#pod-${i} .flat`).innerHTML = pet(x.a);
    $(`[data-slot="${i}"]`).style.setProperty('--c', rankOf(x.a).c);
    $('#sum-' + i).innerHTML = bars(f, top, true);
    if (!w) tips.push([`${who[0]} has no weapon and only makes plain attacks.`, `${who[1]} silahsız, yalnızca düz saldırı yapar.`]);
    else {
      const cost = roll(w.c, x.q), times = cost ? Math.floor(f.wp / cost) : 0;
      if (cost && times < 6) tips.push([`${who[0]} can use its ${w.n[0]} ${times} times before its WP runs out.`, `${who[1]}, ${w.n[1]} silahını WP'si bitmeden ${times} kez kullanabilir.`]);
      const [mine, other] = w.u === 'STR' ? ['str', 'mag'] : ['mag', 'str'];
      if (w.u && f[other] > f[mine] * 1.25) tips.push([`${w.n[0]} uses ${w.u}, but ${who[0]} has more ${other.toUpperCase()}. A ${other.toUpperCase()} weapon would hit harder.`, `${w.n[1]} ${w.u} kullanır ama ${who[1]} hayvanında ${other.toUpperCase()} daha yüksek. ${other.toUpperCase()} kullanan bir silah daha sert vurur.`]);
    }
  });
  if (!team.t.some(x => heals.includes(x.w))) tips.push(['Nobody heals the team.', 'Takımı iyileştiren yok.']);
  $('#tips').innerHTML = tips.map(x => `<li>${both(x)}</li>`).join('');
  Paw.team = team.t.map(x => x.a);
  window.dispatchEvent(new CustomEvent('paw-team'));
  if (quiet) return;
  Paw.save('paw-team', write());
  try { history.replaceState(null, '', '#' + write()); } catch {}
  $('#outcome').classList.add('old');
  if (Paw.engine) { clearTimeout(draw.wait); draw.wait = setTimeout(test, 450); }
}
$('#samples').innerHTML = `<span>${t('Examples:', 'Örnekler:')}</span>` + samples.map(([n], i) => `<button type="button" class="btn two small" id="sample-${i}" data-sample="${i}">${t(...n)}</button>`).join('');
$('#samples').addEventListener('click', e => { const b = e.target.closest('[data-sample]'); if (b) { const rival = team.rival; team = full(read(samples[b.dataset.sample][1])); team.rival = rival; draw(); } });
$('#slots').addEventListener('input', e => {
  const i = +e.target.closest('[data-slot]').dataset.slot, x = team.t[i], id = e.target.id;
  if (id.startsWith('pet')) { const twin = team.t.find(y => y !== x && y.a === e.target.value); if (twin) twin.a = x.a; x.a = e.target.value; }
  else if (id.startsWith('arm')) x.w = e.target.value;
  else if (id.startsWith('qua')) x.q = +e.target.value;
  else {
    const n = +id.slice(-1), other = 1 - n;
    x.p[n] = +e.target.value;
    if (x.p[n] && x.p[other] === x.p[n]) x.p[other] = 0; // a weapon never has the same passive twice
  }
  draw();
});
$('#team-level').addEventListener('input', e => { team.l = +e.target.value; draw(); });
$('#rival').addEventListener('input', e => { team.rival = e.target.value; $('#friend').hidden = team.rival !== 'friend'; $('#outcome').innerHTML = ''; if (Paw.engine && team.rival !== 'friend') test(); });
$('#friend-code').addEventListener('input', () => { if (read($('#friend-code').value)) test(); });

// The bot's Go code, compiled for the browser: about 1.5 MB, loaded for the first test.
let starting;
const engine = () => starting ||= (async () => {
  await Paw.load('js/lib/wasm_exec.js');
  await Paw.load('js/battle-engine.js');
  const packed = Uint8Array.from(atob(window.PAW_ENGINE), c => c.charCodeAt(0));
  delete window.PAW_ENGINE;
  const code = await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
  const go = new Go(), { instance } = await WebAssembly.instantiate(code, go.importObject);
  await new Promise(ok => { window.pawReady = ok; go.run(instance); });
  Paw.engine = true;
})().catch(e => { starting = null; throw e; });
const order = x => ({ l: x.l, t: x.t.map(y => ({ a: S.animals[y.a][0], w: y.w, q: y.q, p: y.p.filter(Boolean) })) });
const say = html => { $('#outcome').innerHTML = html; $('#outcome').classList.remove('old'); };
const called = text => text.replace(/\{boss\}/g, `<b class="foe">Boss</b>`).replace(/\{([ab]):(\w+)\}/g, (m, side, id) => { const a = P.animals.find(x => S.animals[x[0]][0] === id); return a ? `<b class="${side === 'a' ? 'ours' : 'foe'}">${pet(a[0])}${safe(a[1 + (called.tr ? 1 : 0)])}</b>` : id; });
const line = (text, tr) => { called.tr = tr; const [, sign, rest] = /^(\S+) (.*)$/s.exec(text) || [, '', text]; return S.log[sign] ? `${img(S.log[sign])} ${called(safe(rest))}` : called(safe(text.replace(/[\u2063\u2064]/g, ''))); };
const bold = s => s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

async function test() {
  const rival = team.rival || 'equal', friend = rival === 'friend' ? read($('#friend-code').value) : null, press = $('#fight');
  if (rival === 'friend' && !friend) { say(`<p class="none">${t("Paste your friend's team link first. They get it with “Copy team link”.", 'Önce arkadaşının takım bağlantısını yapıştır. Onu “Takım bağlantısını kopyala” ile alır.')}</p>`); $('#friend-code').focus(); return; }
  if (!Paw.engine) { press.disabled = true; say(`<p class="none">${t('Loading the battle code…', 'Savaş kodu yükleniyor…')}</p>`); }
  try { await engine(); } catch {
    say(`<p class="none">${t('The battle test does not run in this browser. The numbers above are still right.', 'Savaş denemesi bu tarayıcıda çalışmıyor. Yukarıdaki sayılar yine de doğru.')}</p>`);
    press.disabled = false;
    return;
  }
  press.disabled = false;
  const n = 300, x = JSON.parse(window.pawFight(JSON.stringify({ a: order(team), b: friend ? order(friend) : null, boss: rival === 'boss', wild: rival === 'wild', n })));
  if (x.error) return;
  const share = Math.round(x.Win / n * 100), hurt = x.Dealt.reduce((a, b) => a + b, 0) || 1, hp = 14000 + 540 * team.l;
  const one = digits(x.Rounds, 1), bossPart = x.Boss / hp * 100;
  const head = rival === 'boss'
    ? `<p class="score"><b>${tn(Math.round(x.Boss))}</b><span>${t(`damage per try. That is ${pct(bossPart)[0]} of the ${num.en(hp)} HP of a level ${team.l} boss, so about ${Math.ceil(100 / bossPart)} tries beat it.`, `deneme başına hasar. ${team.l}. seviye bossun ${num.tr(hp)} HP'sinin ${pct(bossPart)[1]} kadarı, yani yaklaşık ${Math.ceil(100 / bossPart)} denemede yenilir.`)}</span></p>`
    : `<p class="score"><b>${t(...pct(share))}</b><span>${t(`won: ${x.Win} of ${n} fights${x.Draw ? `, ${x.Draw} ${x.Draw === 1 ? 'draw' : 'draws'}` : ''}. A fight takes ${one.en} rounds on average.`, `galibiyet: ${n} savaşın ${x.Win} tanesi${x.Draw ? `, ${x.Draw} berabere` : ''}. Bir savaş ortalama ${one.tr} tur sürer.`)}</span></p><div class="win" style="--f:${x.Win / n}"></div>`;
  say(head + `<table class="parts"><thead><tr><th></th><th>${t('Damage', 'Hasar')}</th><th>${t('Healing', 'İyileştirme')}</th><th>${t('Survives', 'Hayatta')}</th></tr></thead><tbody>${team.t.map((y, i) => `<tr><th>${pet(y.a)} ${both(name.of(y.a).slice(1, 3))}</th><td><i style="--f:${(x.Dealt[i] / hurt).toFixed(3)}"></i>${tn(Math.round(x.Dealt[i]))}</td><td>${tn(Math.round(x.Healed[i]))}</td><td>${t(...pct(x.Alive[i] * 100))}</td></tr>`).join('')}</tbody></table>` +
    `<details><summary>${t('Watch one fight, blow by blow', 'Bir savaşı hamle hamle izle')}</summary><div class="blows" tabindex="0">${x.Log.map(l => `<p>${t(bold(line(l.EN)), bold(line(l.TR, true)))}</p>`).join('')}</div></details>`);
  Paw.model('duel', rival === 'boss' ? 'boss_titan' : share >= 50 ? 'q_win' : 'clan_skull');
  if (fights++ === 0 || document.activeElement === press) { Paw.sound(share >= 50 || rival === 'boss' ? 'win' : 'lose'); window.dispatchEvent(new CustomEvent('paw-cheer', { detail: share >= 50 || rival === 'boss' })); }
}
$('#fight').addEventListener('click', test);
$('#share').addEventListener('click', async e => {
  const b = e.currentTarget, link_ = /claude/.test(location.hostname) ? '#' + write() : location.href.replace(/#.*/, '') + '#' + write();
  let done = true;
  try { await navigator.clipboard.writeText(link_); } catch { done = false; }
  if (!done) say(`<p class="none">${t('Copy this:', 'Bunu kopyala:')} <code>${safe(link_)}</code></p>`);
  else { const was = b.innerHTML; b.innerHTML = t('Copied', 'Kopyalandı'); setTimeout(() => { b.innerHTML = was; }, 1600); }
});

// ---- Opening the pages ----
Paw.open = (view, rest, fresh) => {
  if (view === 'wiki') {
    const e = find(rest[0], rest[1]) || (entry && !rest.length ? entry : find('animal', 'fox'));
    if (rest.length) tab = e.kind;
    if (fresh || rest.length) { list(); open(e, true); }
    return;
  }
  let saved = null;
  try { saved = localStorage.getItem('paw-team'); } catch {}
  const rival = team?.rival;
  team = full(read(rest.join('-')) || team || (saved && read(saved)) || read(samples[1][1]));
  team.rival = rival;
  menus();
  draw(true);
};
addEventListener('paw-lang', () => { if (team) menus(); });
$('#wiki-q').placeholder = lang() ? 'Ara: tilki, zehir, efsanevi…' : 'Search: fox, poison, legendary…';
addEventListener('paw-lang', () => { $('#wiki-q').placeholder = lang() ? 'Ara: tilki, zehir, efsanevi…' : 'Search: fox, poison, legendary…'; });
}
