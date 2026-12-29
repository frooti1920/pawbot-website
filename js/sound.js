/* Small arcade sounds, made in the browser. They are off until the visitor
   presses the speaker in the header, and the choice is remembered. */
{
const Paw = window.Paw, button = document.querySelector('#sound');
let on = false, box, out;
try { on = localStorage.getItem('paw-sound') === 'on'; } catch {}

function wake() {
  if (!box) {
    box = new (window.AudioContext || window.webkitAudioContext)();
    out = box.createGain();
    out.gain.value = .16;
    out.connect(box.destination);
  }
  if (box.state === 'suspended') box.resume();
}
// One note: pitch in Hz, start and length in seconds; it can slide to another pitch.
function note(pitch, at, length, { wave = 'square', loud = 1, to } = {}) {
  const o = box.createOscillator(), g = box.createGain(), t = box.currentTime + at;
  o.type = wave;
  o.frequency.setValueAtTime(pitch, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + length);
  g.gain.setValueAtTime(loud, t);
  g.gain.exponentialRampToValueAtTime(.001, t + length);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + length + .02);
}
function noise(at, length, loud = 1, low = 1800) {
  const n = Math.floor(box.sampleRate * length), b = box.createBuffer(1, n, box.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = box.createBufferSource(), f = box.createBiquadFilter(), g = box.createGain();
  s.buffer = b;
  f.type = 'lowpass'; f.frequency.value = low;
  g.gain.value = loud;
  s.connect(f).connect(g).connect(out);
  s.start(box.currentTime + at);
}
const tune = (list, step, more) => list.forEach((p, i) => note(p, i * step, step * 1.7, more));
const sounds = {
  tick: () => note(740, 0, .05, { wave: 'triangle', loud: .5 }),
  hit: mine => { noise(0, mine ? .22 : .12, mine ? 1 : .35, mine ? 1500 : 900); note(mine ? 210 : 150, 0, .14, { to: 60, loud: mine ? .8 : .25 }); },
  // rarer animals get a longer run
  catch: rank => tune([523, 659, 784, 1047, 1319, 1568, 2093].slice(0, 2 + Math.min(5, Math.ceil(rank * .7))), .07, { loud: .6 }),
  coin: () => { note(988, 0, .08, { loud: .6 }); note(1319, .08, .32, { loud: .6 }); },
  crate: () => { noise(0, .1, .5, 700); tune([392, 523, 784], .08, { wave: 'triangle' }); },
  win: () => tune([523, 523, 659, 784, 1047], .11, { loud: .7 }),
  lose: () => tune([392, 330, 262, 196], .15, { wave: 'triangle' }),
  turn: () => noise(0, .3, .25, 500),
};
Paw.sound = (name, detail) => {
  if (!on || document.hidden || !box || box.state !== 'running') return;
  sounds[name]?.(detail);
};
const show = () => button.setAttribute('aria-pressed', on);
button.addEventListener('click', () => {
  on = !on;
  Paw.save('paw-sound', on ? 'on' : 'off');
  show();
  if (on) { wake(); box.resume().then(() => Paw.sound('coin')); }
});
// Browsers allow sound only after a click or a key.
for (const kind of ['pointerdown', 'keydown']) addEventListener(kind, () => { if (on) wake(); }, { passive: true });
document.addEventListener('click', e => { if (e.target.closest('.tray button,.beasts button,.wheel button,.tiles button,.tabs button,summary')) Paw.sound('tick'); });
show();
}
