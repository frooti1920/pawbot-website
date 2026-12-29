/* The live 3D scene behind the page, in plain three.js.

   One unit in the scene is one pixel on the page, so a model can sit exactly on
   an element: World.stage(element) puts the big swarm of cubes there, and it
   stays there while the page scrolls.

   World.start(canvas, options)  begins; returns false when the browser has no WebGL
   World.scene(key)              forest, lava, aurora, ocean, galaxy or royal
   World.form(name, options)     lets the cubes fly and become another picture from voxels.js
   World.hit(x, y, power)        a shock wave from a point on the page
   World.show                    1 = the scene in full, 0 = dimmed behind text       */
window.World = (() => {
const T = window.THREE, VOX = window.VOX;
const W = { show: 0, spin: 0, ground: 0, pixel: 1, calm: false, mouse: { x: 0, y: 0, on: 0 } };
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
const mix = (a, b, t) => a + (b - a) * t;

// Ground: main color, tufts, glow, how much it glows, height and speed of its waves.
// Specks: color, second color, way they drift (x, y), sway, size, how much they twinkle.
const LOOK = {
  forest: { bg: '#022735', ground: ['#01364a', '#127a6c', '#ffe27a', 0, 34, .35], specks: ['#ffe27a', '#9dffb0', 4, 6, 60, 5, 1] },
  lava: { bg: '#1e0d1a', ground: ['#1f1424', '#8f2f2c', '#ff6a1f', 1, 46, .5], specks: ['#ff8b3d', '#ffd36b', 10, 95, 22, 6, .6] },
  aurora: { bg: '#171c52', ground: ['#5f6ddd', '#aab0ff', '#62eeb4', 0, 30, .25], specks: ['#ffffff', '#bfe4ff', -16, -62, 26, 6, .15] },
  ocean: { bg: '#032a57', ground: ['#014a86', '#0b6cb0', '#7ff0ff', .25, 62, .95], specks: ['#a8ecff', '#ffffff', 0, 58, 18, 7, .2] },
  galaxy: { bg: '#130c3e', ground: ['#110d47', '#6d2bc4', '#f295ff', .35, 54, .4], specks: ['#ffffff', '#f295ff', -9, 3, 10, 5, 1] },
  royal: { bg: '#2b1124', ground: ['#7c4058', '#d99a50', '#ffd152', .3, 12, .3], specks: ['#ffd152', '#fff0b8', 6, -22, 34, 5, .8] },
};

// ---- Pictures as cubes ----
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const shapes = new Map();
function shape(name) {
  if (shapes.has(name)) return shapes.get(name);
  if (!VOX[name]) return shape('fox'); // not loaded yet; motion.js loads the file first
  const [w, h, colors, cells] = VOX[name];
  const big = Math.max(w, h), unit = 1 / big, on = i => cells[i] !== '.';
  // How far each cell is from the edge of the picture: the middle becomes thick, the edge stays thin.
  const far = new Float32Array(w * h), at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : far[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(y * w + x)) far[y * w + x] = Math.min(at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.4, at(x + 1, y - 1) + 1.4);
  for (let y = h; y--;) for (let x = w; x--;) if (on(y * w + x)) far[y * w + x] = Math.min(far[y * w + x], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.4, at(x - 1, y + 1) + 1.4);
  const list = [];
  for (let i = 0; i < w * h; i++) if (on(i)) list.push(i);
  const n = list.length, thick = big > 80 ? 2.5 : 1.5;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 4), dep = new Float32Array(n);
  list.forEach((i, k) => {
    const c = LETTERS.indexOf(cells[i]) * 6;
    pos.set([(i % w - w / 2 + .5) * unit, (h / 2 - Math.floor(i / w) - .5) * unit, 0], k * 3);
    col.set([parseInt(colors.substr(c, 2), 16) / 255, parseInt(colors.substr(c + 2, 2), 16) / 255, parseInt(colors.substr(c + 4, 2), 16) / 255, unit * 1.01], k * 4);
    dep[k] = unit * (1 + Math.round(thick * Math.sqrt(Math.max(0, far[i] - 1)) * 2) / 2);
  });
  const made = { n, pos, col, dep, low: -h / 2 * unit };
  shapes.set(name, made);
  return made;
}

// ---- Shaders ----
const HASH = 'float hash(vec2 p){p=fract(p*vec2(234.34,435.345));p+=dot(p,p+34.23);return fract(p.x*p.y);}\n' +
  'float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}\n';
const LIGHT = 'float light(vec3 n){return .40+.74*max(dot(normalize(n),vec3(-.31,.5,.81)),0.);}\n';

const SWARM_V = `
in vec3 fromPos,toPos;in vec4 fromCol,toCol,seed;in vec2 deep;
uniform float uP,uTime,uSpread,uOn;uniform vec3 uMouse;uniform vec4 uHit;uniform float uPower,uScale;
out vec3 vCol;out vec3 vN;out vec2 vUv;out float vHot;
mat3 turn(vec3 a,float r){float s=sin(r),c=cos(r),o=1.-c;return mat3(o*a.x*a.x+c,o*a.x*a.y+a.z*s,o*a.z*a.x-a.y*s,o*a.x*a.y-a.z*s,o*a.y*a.y+c,o*a.y*a.z+a.x*s,o*a.z*a.x+a.y*s,o*a.y*a.z-a.x*s,o*a.z*a.z+c);}
void main(){
 float t=clamp(uP*1.5-seed.x*.5,0.,1.);
 t=t<.5?4.*t*t*t:1.-pow(-2.*t+2.,3.)/2.;
 float air=sin(t*3.14159);
 vec3 dir=normalize(seed.yzw-.5);
 vec3 p=mix(fromPos,toPos,t);
 float a=air*(seed.y-.5)*2.4*uSpread;p.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xy;
 p+=dir*air*(.12+.5*seed.x)*uSpread;
 float size=mix(fromCol.a,toCol.a,t),dep=mix(deep.x,deep.y,t);
 size*=1.-.25*air;dep=mix(dep,min(dep,size*.6),air);
 // shock wave
 float d=distance(p.xy,uHit.xy),ring=exp(-pow((d-uHit.w*1.3)*7.,2.))*exp(-uHit.w*2.6)*uPower;
 p.z+=ring*.16;p+=dir*ring*.05;
 mat3 r=turn(dir,air*(2.+seed.x*5.));
 vec3 v=r*(position*vec3(size,size,dep*2.));vN=normalize(normalMatrix*(r*normal));
 vec4 w=modelMatrix*vec4(p+v,1.);
 // cubes make way for the pointer
 vec2 away=w.xy-uMouse.xy;float f=exp(-dot(away,away)/(uMouse.z*uMouse.z))*uOn;
 w.xy+=normalize(away+.001)*f*16.*(.4+seed.x);w.z+=f*46.*(.3+seed.y);
 vCol=mix(fromCol.rgb,toCol.rgb,t);vUv=uv;vHot=ring*.9+f*.10+air*.12;
 gl_Position=projectionMatrix*viewMatrix*w;
}`;
const SWARM_F = `
precision highp float;in vec3 vCol,vN;in vec2 vUv;in float vHot;uniform vec3 uRim;uniform float uFlash,uFade;uniform vec3 uBack;out vec4 o;
${LIGHT}
void main(){
 vec3 n=normalize(vN);vec3 c=vCol*light(n);
 vec2 e=min(vUv,1.-vUv);c*=.90+.10*smoothstep(0.,.12,min(e.x,e.y));
 c+=uRim*pow(1.-abs(n.z),2.)*.20;
 c=mix(c,vec3(1.),clamp(vHot*.8+uFlash,0.,.62));
 o=vec4(mix(uBack,c,uFade),1.);
}`;

const BACK_V = 'out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy*2.,.9999,1.);}';
const BACK_F = `
precision highp float;in vec2 vUv;out vec4 o;
uniform sampler2D uA,uB;uniform vec2 uRes,uMove,uFrom;uniform float uMix,uPix,uShow,uTime,uDrift,uLowA,uLowB;uniform vec3 uBgA,uBgB,uSpark;
${HASH}
vec3 art(sampler2D s,vec2 uv,float px){
 float sa=uRes.x/uRes.y;vec2 k=(sa>1.5?vec2(1.,1.5/sa):vec2(sa/1.5,1.))*.92;
 vec2 c=(uv-.5)*k;
 float near=smoothstep(.02,-.4,c.y)+smoothstep(.1,.46,abs(c.x)/max(k.x,.2))*.5;
 c+=uMove*vec2(.012,.008)*(.4+near);
 c.x+=sin(c.y*26.+uTime*.7)*.0012;c.y+=sin(c.x*18.+uTime*.5)*.0009;
 vec2 p=vec2(.5,.53+uDrift)+c;p=clamp(p,.004,.996);
 return textureLod(s,p,max(0.,log2(px*1024.*k.y/uRes.y))).rgb;
}
void main(){
 vec2 f=vUv*uRes;float px=max(1.,uPix);
 vec2 uv=px>1.5?(floor(f/px)+.5)*px/uRes:vUv;
 vec2 cell=floor(f/34.);
 float far=length((cell*34.-uFrom*uRes))/length(uRes);
 float at=far*.72+hash(cell)*.28;
 float now=uMix*1.12-.06,m=step(at,now);
 vec3 a=art(uA,uv,px),b=art(uB,uv,px);
 float k=mix(.24,1.,uShow);
 a=mix(uBgA,a,k*uLowA*(uShow*.0+1.)+(1.-uLowA)*uShow);b=mix(uBgB,b,k*uLowB+(1.-uLowB)*uShow);
 vec3 c=mix(a,b,m);
 float edge=smoothstep(.07,0.,abs(at-now))*step(.001,uMix)*step(uMix,.999);
 c=mix(c,uSpark,edge*.55*(.35+.65*uShow));
 c*=1.-.28*uShow*pow(length(vUv-.5)*1.25,3.);
 o=vec4(c,1.);
}`;

const GROUND_V = `
in vec4 spot;uniform float uTime,uCell,uUp,uMix;uniform vec4 uKindA,uKindB;uniform vec3 uBaseA,uBaseB,uTuftA,uTuftB,uGlowA,uGlowB,uFogA,uFogB;uniform vec3 uBoss;uniform vec4 uHit;
out vec3 vCol;out vec3 vN;out float vFar,vGlow;out vec2 vUv;
${HASH}
void main(){
 float far=distance(spot.xy,uBoss.xy);
 float at=clamp(far/2600.,0.,1.)*.7+spot.z*.3,m=clamp((uMix*1.35-at)*3.4,0.,1.);
 vec4 kind=mix(uKindA,uKindB,m);
 float flat_=smoothstep(uBoss.z*.72,uBoss.z*1.7,far);
 float wave=(noise(spot.xy*.0032+uTime*kind.y*.35)-.5)*2.*kind.x+sin(spot.x*.006+uTime*kind.y*1.4)*kind.x*.28+(spot.w-.5)*uCell*.34;
 float y=wave*flat_-sin(m*3.14159)*(120.+spot.z*160.);
 float up=clamp(uUp*2.-clamp(far/2200.,0.,1.),0.,1.);up=1.-pow(1.-up,3.);y-=(1.-up)*(500.+spot.z*300.);
 float ring=exp(-pow((far-uHit.w*1500.)/130.,2.))*exp(-uHit.w*1.8);y+=ring*34.;
 float crack=smoothstep(.075,.0,abs(noise(spot.xy*.0042+7.)-.5));
 vGlow=crack*kind.z*(.62+.38*sin(uTime*1.6+spot.z*9.))+ring*.35;
 vec3 base=mix(uBaseA,uBaseB,m)*(.86+.24*spot.w),tuft=mix(uTuftA,uTuftB,m);
 float isT=step(.9,spot.z);y+=isT*uCell*.16;
 vCol=mix(base,tuft,isT*.8+.12*spot.z);
 vN=normal;vUv=uv;
 vec3 p=vec3(spot.x,y,spot.y)+position*vec3(uCell*.985,420.,uCell*.985)-vec3(0.,210.,0.);
 vec4 v=modelViewMatrix*vec4(p,1.);vFar=smoothstep(1300.,3900.,-v.z);
 gl_Position=projectionMatrix*v;
}`;
const GROUND_F = `
precision highp float;in vec3 vCol,vN;in float vFar,vGlow;in vec2 vUv;uniform vec3 uGlowA,uGlowB,uFogA,uFogB,uBgA,uBgB;uniform float uMix,uShow;out vec4 o;
${LIGHT}
void main(){
 float top=step(.5,vN.y);
 vec3 c=vCol*mix(.55,1.,top);vec2 e=min(vUv,1.-vUv);c*=mix(1.,.90+.10*smoothstep(0.,.08,min(e.x,e.y)),top);
 c+=mix(uGlowA,uGlowB,uMix)*vGlow*(.45+.4*top);
 c=mix(c,mix(uFogA,uFogB,uMix),vFar);
 o=vec4(mix(mix(uBgA,uBgB,uMix),c,mix(.24,1.,uShow)),1.);
}`;

const SPECK_V = `
in vec4 spot;uniform vec2 uRes;uniform float uTime,uScroll,uSway,uSize,uTwinkle,uShow;uniform vec2 uDrift;out float vA;out float vPick;
void main(){
 float near=.35+spot.z*.9;
 vec2 p=vec2(spot.x*uRes.x*1.5+uDrift.x*uTime*near,spot.y*uRes.y*1.4+(uDrift.y*uTime+uScroll*.35)*near);
 p.x+=sin(uTime*(.3+spot.w)+spot.y*20.)*uSway;p.y+=cos(uTime*(.24+spot.z*.4)+spot.x*20.)*uSway*.5;
 p=mod(p,uRes*vec2(1.5,1.4))-uRes*vec2(.75,.7);
 float r=uTime*(.4+spot.w)+spot.x*9.,s=sin(r),c=cos(r);
 vec3 v=position*uSize*near*(.6+spot.w);v.xy=mat2(c,s,-s,c)*v.xy;v.yz=mat2(c,s,-s,c)*v.yz;
 vA=mix(1.,pow(.5+.5*sin(uTime*(.8+spot.w*1.7)+spot.x*40.),2.),uTwinkle)*(.35+.5*spot.z)*mix(.42*step(spot.x,.6),1.,uShow);vPick=step(.6,spot.w);
 gl_Position=projectionMatrix*viewMatrix*vec4(p,mix(-420.,240.,spot.z),1.)+projectionMatrix*vec4(v,0.);
}`;
const SPECK_F = 'precision highp float;in float vA,vPick;uniform vec3 uC,uD;out vec4 o;void main(){o=vec4(mix(uC,uD,vPick)*vA,1.);}';
const GLOW_V = 'out vec2 vUv;void main(){vUv=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const HALO_F = 'precision highp float;in vec2 vUv;uniform vec3 uC;uniform float uA;out vec4 o;void main(){float d=length(vUv);o=vec4(uC*pow(max(0.,1.-d),2.2)*uA,1.);}';
const SHADE_F = 'precision highp float;in vec2 vUv;uniform float uA;out vec4 o;void main(){o=vec4(0.,0.,0.,pow(max(0.,1.-length(vUv)),1.4)*uA);}';

const material = (vertexShader, fragmentShader, uniforms, more) => new T.ShaderMaterial({ glslVersion: T.GLSL3 || '300 es', vertexShader, fragmentShader, uniforms, ...more });
const u = value => ({ value });
const v3 = (a = [0, 0, 0]) => u(new T.Vector3(...a));

let tone = [1, 1, 1]; // color of the dust, from the scene
let renderer, scene, camera, back, ground, specks, box, w = 1, h = 1, time = 0, now = 'forest', swap = null, ratio = 1;
const every = {}; // values that many shaders share

// ---- A swarm: up to `most` cubes that can become any picture ----
class Swarm {
  constructor(most, lean) { // a lean swarm draws only the cubes that its picture needs
    this.most = most;
    this.few = lean;
    this.used = 0;
    this.shape = '';
    this.move = { x: 0, y: 0, s: 1 };              // what is left of the way from the last place
    this.jump = { x: 0, y: 0, z: 0, r: 0, s: 1, tilt: 0 }; // for short acts such as an attack
    this.lean = { y: 0, x: 0, sway: .42 };
    this.at = null;
    this.seen = 0;
    const g = this.geo = new T.InstancedBufferGeometry();
    g.index = box.index;
    for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, box.attributes[k]);
    const add = (name, size) => { const a = new T.InstancedBufferAttribute(new Float32Array(most * size), size); a.setUsage(T.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.a = { fromPos: add('fromPos', 3), toPos: add('toPos', 3), fromCol: add('fromCol', 4), toCol: add('toCol', 4), deep: add('deep', 2), seed: add('seed', 4) };
    for (let i = 0; i < most * 4; i++) this.a.seed.array[i] = Math.random();
    this.order = Uint32Array.from({ length: most }, (_, i) => i);
    if (!lean) for (let i = most; --i;) { const j = Math.floor(Math.random() * (i + 1)); [this.order[i], this.order[j]] = [this.order[j], this.order[i]]; }
    g.instanceCount = 0;
    this.u = { uP: u(1), uTime: every.time, uSpread: u(1), uOn: u(0), uMouse: every.mouse, uHit: u(new T.Vector4(0, 0, 0, 9)), uPower: u(0), uScale: u(1), uRim: every.rim, uFlash: u(0), uFade: u(1), uBack: every.bg };
    this.mesh = new T.Mesh(g, material(SWARM_V, SWARM_F, this.u));
    this.mesh.frustumCulled = false;
    this.body = new T.Group();
    this.body.add(this.mesh);
    const flat = new T.PlaneGeometry(1, 1);
    this.halo = new T.Mesh(flat, material(GLOW_V, HALO_F, { uC: v3([1, 1, 1]), uA: u(0) }, { transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
    this.halo.scale.setScalar(1.75);
    this.halo.position.z = -.35;
    this.shade = new T.Mesh(flat, material(GLOW_V, SHADE_F, { uA: u(0) }, { transparent: true, depthWrite: false, depthTest: false }));
    this.shade.scale.set(1.02, .17, 1);
    this.shade.renderOrder = -2;
    this.group = new T.Group();
    this.group.add(this.halo, this.shade, this.body);
    this.group.visible = false;
    scene.add(this.group);
  }
  // Where cube i is right now, in the middle of a flight too.
  fix() {
    const { fromPos, toPos, fromCol, toCol, deep, seed } = this.a, P = this.u.uP.value, S = this.u.uSpread.value;
    if (P <= 0) return;
    for (let i = 0; i < this.most; i++) {
      const x = seed.array[i * 4], y = seed.array[i * 4 + 1], z = seed.array[i * 4 + 2], q = seed.array[i * 4 + 3];
      let t = Math.min(1, Math.max(0, P * 1.5 - x * .5));
      t = t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      const air = P >= 1 ? 0 : Math.sin(t * Math.PI), a = air * (y - .5) * 2.4 * S, c = Math.cos(a), s = Math.sin(a);
      const px = mix(fromPos.array[i * 3], toPos.array[i * 3], t), py = mix(fromPos.array[i * 3 + 1], toPos.array[i * 3 + 1], t), pz = mix(fromPos.array[i * 3 + 2], toPos.array[i * 3 + 2], t);
      const l = Math.hypot(y - .5, z - .5, q - .5) || 1, far = air * (.12 + .5 * x) * S / l;
      fromPos.array[i * 3] = c * px - s * py + (y - .5) * far;
      fromPos.array[i * 3 + 1] = s * px + c * py + (z - .5) * far;
      fromPos.array[i * 3 + 2] = pz + (q - .5) * far;
      for (let k = 0; k < 4; k++) fromCol.array[i * 4 + k] = mix(fromCol.array[i * 4 + k], toCol.array[i * 4 + k], t);
      deep.array[i * 2] = mix(deep.array[i * 2], deep.array[i * 2 + 1], t);
    }
  }
  aim(name) {
    const s = name === 'dust' ? null : shape(name), { toPos, toCol, deep, seed } = this.a, n = s ? Math.min(s.n, this.most) : 0;
    for (let k = 0; k < this.most; k++) {
      const i = this.order[k];
      if (k < n) {
        toPos.array.set(s.pos.subarray(k * 3, k * 3 + 3), i * 3);
        toCol.array.set(s.col.subarray(k * 4, k * 4 + 4), i * 4);
        deep.array[i * 2 + 1] = s.dep[k];
      } else { // cubes that this picture does not need wait inside it, or drift about as dust
        const j = s ? k % s.n : 0, r = n => seed.array[i * 4 + n];
        toPos.array.set(s ? s.pos.subarray(j * 3, j * 3 + 3) : [(r(0) - .5) * 3.4, (r(1) - .5) * 2, (r(2) - .5) * 1.4], i * 3);
        toCol.array[i * 4 + 3] = s ? 0 : r(3) > .96 ? .0025 + .004 * r(0) : 0;
        if (!s) toCol.array.set(tone.map(v => mix(v, 1, r(1) * .5)), i * 4);
        deep.array[i * 2 + 1] = s ? 0 : .004;
      }
    }
    this.low = s ? s.low : -.5;
    this.geo.instanceCount = this.few ? Math.max(n, this.used) : this.most;
    this.used = n;
  }
  sync() { for (const k of ['fromPos', 'toPos', 'fromCol', 'toCol', 'deep']) this.a[k].needsUpdate = true; }
  form(name, { time: seconds = 1.25, spread = 1, from, done } = {}) {
    if (name === this.shape && !from) return;
    this.shape = name;
    if (from === 'sky') { // the first time: everything falls into place from above
      this.aim(name);
      const { fromPos, toPos, fromCol, toCol, deep, seed } = this.a;
      for (let i = 0; i < this.most; i++) {
        const r = n => seed.array[i * 4 + n];
        fromPos.array.set([toPos.array[i * 3] * 1.4 + (r(1) - .5) * 1.6, 1.1 + r(2) * 1.5 + toPos.array[i * 3 + 1], (r(3) - .5) * 1.4], i * 3);
        fromCol.array.set([...toCol.array.subarray(i * 4, i * 4 + 3), toCol.array[i * 4 + 3] * .7], i * 4);
        deep.array[i * 2] = .006;
      }
    } else { this.fix(); this.aim(name); }
    this.u.uSpread.value = spread;
    this.sync();
    this.tween?.kill();
    if (W.calm) { this.u.uP.value = 1; done?.(); W.dirty = true; return; }
    this.u.uP.value = 0;
    this.tween = gsap.to(this.u.uP, { value: 1, duration: seconds, ease: 'none', onComplete: () => { if (this.few) this.geo.instanceCount = this.used; done?.(); } });
  }
  // Sit on an element of the page. A new element is reached by flying there.
  place(rect, fly = true) {
    const x = rect.left + rect.width / 2 - w / 2, y = h / 2 - rect.top - rect.height / 2, s = Math.min(rect.width, rect.height) * (rect.fit || 1);
    if (rect.key !== this.key) {
      if (this.key && this.at && fly && !W.calm) {
        this.fly?.kill();
        Object.assign(this.move, { x: this.at.x + this.move.x - x, y: this.at.y + this.move.y - y, s: this.at.s * this.move.s / s });
        this.fly = gsap.to(this.move, { x: 0, y: 0, s: 1, duration: 1.15, ease: 'power3.inOut' });
      } else Object.assign(this.move, { x: 0, y: 0, s: 1 });
      this.key = rect.key;
    }
    this.at = { x, y, s, foot: rect.foot };
  }
  hit(x, y, power = 1) { // x and y in page pixels
    this.group.updateMatrixWorld();
    const p = this.body.worldToLocal(new T.Vector3(x - w / 2, h / 2 - y, 0));
    this.u.uHit.value.set(p.x, p.y, 0, 0);
    this.u.uPower.value = power;
    gsap.fromTo(this.u.uFlash, { value: .28 * power }, { value: 0, duration: .5, ease: 'power2.out', overwrite: true });
  }
  tick(dt) {
    this.group.visible = !!this.at && this.seen > .002;
    if (!this.group.visible) return;
    const { x, y, s, foot } = this.at, m = this.move, j = this.jump, size = s * m.s;
    const feet = foot ? (this.low + .5) * -size : 0;
    this.group.position.set(x + m.x + j.x, y + m.y + j.y + feet, j.z + (this.front || 0));
    this.group.scale.setScalar(size * j.s * mix(.2, 1, this.seen));
    this.u.uHit.value.w += dt;
    const sway = W.calm ? -.28 : Math.sin(time * .62 + this.most) * this.lean.sway;
    this.body.rotation.set(this.lean.x + W.mouse.y * .10 + j.tilt, this.lean.y + sway + W.mouse.x * .22 + j.r, 0);
    this.body.position.y = W.calm ? 0 : Math.sin(time * 1.5 + this.most) * (foot ? .004 : .016);
    this.body.scale.set(1, W.calm ? 1 : 1 + Math.sin(time * 1.9 + this.most) * .009, 1);
    this.shade.position.set(0, this.low - .01 - j.y / size, -.02);
    this.shade.material.uniforms.uA.value = (foot ? .62 : .34) * this.seen * (this.shape === 'dust' ? 0 : 1);
    this.u.uOn.value = W.mouse.on;
  }
}

// ---- Set up ----
W.start = (canvas, { calm = false } = {}) => {
  W.calm = calm;
  try { renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false }); } catch { return false; }
  if (!renderer.capabilities.isWebGL2 && renderer.capabilities.isWebGL2 !== undefined) return false;
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(34, 1, 20, 9000);
  box = new T.BoxGeometry(1, 1, 1);
  Object.assign(every, { time: u(0), mouse: u(new T.Vector3(0, 0, 120)), rim: v3(rgb('#ffa047')), bg: v3(rgb('#022735')), mix: u(0), show: u(0), bgA: v3(), bgB: v3() });

  back = new T.Mesh(new T.PlaneGeometry(1, 1), material(BACK_V, BACK_F, {
    uA: u(null), uB: u(null), uRes: u(new T.Vector2(1, 1)), uMove: u(new T.Vector2()), uFrom: u(new T.Vector2(.7, .4)), uMix: every.mix, uPix: u(1), uShow: every.show, uTime: every.time, uDrift: u(0), uLowA: u(1), uLowB: u(1), uBgA: every.bgA, uBgB: every.bgB, uSpark: v3([1, 1, 1]),
  }, { depthTest: false, depthWrite: false }));
  back.frustumCulled = false;
  back.renderOrder = -10;
  const plain = c => { const e = document.createElement('canvas'); e.width = e.height = 2; const x = e.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, 2, 2); return new T.CanvasTexture(e); };
  back.material.uniforms.uA.value = back.material.uniforms.uB.value = plain(LOOK.forest.bg);
  scene.add(back);

  const cols = 60, rows = 46, g = new T.InstancedBufferGeometry(), spots = new Float32Array(cols * rows * 4);
  g.index = box.index;
  for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, box.attributes[k]);
  g.setAttribute('spot', new T.InstancedBufferAttribute(spots, 4));
  g.instanceCount = cols * rows;
  const two = name => ({ ['u' + name + 'A']: v3(), ['u' + name + 'B']: v3() });
  ground = new T.Mesh(g, material(GROUND_V, GROUND_F, {
    uTime: every.time, uCell: u(70), uUp: u(0), uMix: every.mix, uShow: every.show, uKindA: u(new T.Vector4()), uKindB: u(new T.Vector4()), ...two('Base'), ...two('Tuft'), ...two('Glow'), ...two('Fog'), uBgA: every.bgA, uBgB: every.bgB, uBoss: v3([300, 0, 500]), uHit: u(new T.Vector4(0, 0, 0, 9)),
  }));
  ground.frustumCulled = false;
  ground.spread = cell => {
    for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) spots.set([(c - cols / 2 + .5) * cell, 620 - r * cell, Math.random(), Math.random()], i * 4);
    g.attributes.spot.needsUpdate = true;
  };
  scene.add(ground);

  const sg = new T.InstancedBufferGeometry(), sp = new Float32Array(260 * 4).map(Math.random);
  sg.index = box.index;
  sg.setAttribute('position', box.attributes.position);
  sg.setAttribute('spot', new T.InstancedBufferAttribute(sp, 4));
  sg.instanceCount = 260;
  specks = new T.Mesh(sg, material(SPECK_V, SPECK_F, { uRes: back.material.uniforms.uRes, uTime: every.time, uScroll: u(0), uSway: u(40), uSize: u(5), uTwinkle: u(1), uShow: every.show, uDrift: u(new T.Vector2()), uC: v3(), uD: v3() }, { transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
  specks.frustumCulled = false;
  scene.add(specks);

  W.main = new Swarm(7680);
  W.pets = ['fox', 'lion', 'eagle'].map(name => { const s = new Swarm(2450, true); s.name = name; s.front = 150; s.lean = { y: Math.PI - .35, x: 0, sway: .22 }; return s; });
  W.resize();
  addEventListener('resize', W.resize);
  canvas.addEventListener('webglcontextlost', () => { W.lost = true; });
  return true;
};

W.resize = () => {
  // The canvas keeps the height of the screen without its address bar, so that a phone doesn't resize it while scrolling.
  const c = renderer.domElement;
  w = W.w = c.clientWidth || innerWidth; h = W.h = c.clientHeight || innerHeight;
  ratio = Math.min(devicePixelRatio || 1, w < 760 ? 2 : 1.75) * (W.less || 1);
  renderer.setPixelRatio(ratio);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.far = 9000;
  camera.position.z = h / 2 / Math.tan(17 * Math.PI / 180);
  camera.updateProjectionMatrix();
  back.material.uniforms.uRes.value.set(w, h);
  const cell = Math.max(58, w / 19);
  if (ground.cell !== cell) { ground.cell = cell; ground.material.uniforms.uCell.value = cell; ground.spread(cell); }
  W.dirty = true;
};

// ---- The six scenes ----
const pictures = {};
const picture = key => pictures[key] ||= new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = `js/scenes/${key}.js`;
  s.onerror = no;
  s.onload = () => {
    const img = new Image();
    img.onload = () => {
      const t = new T.Texture(img);
      t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.colorSpace = T.NoColorSpace;
      t.needsUpdate = true;
      ok(t);
    };
    img.onerror = no;
    img.src = window.SCENES[key];
    delete window.SCENES[key];
  };
  document.head.append(s);
});
W.load = picture;
function paint(side, key) {
  const look = LOOK[key], g = ground.material.uniforms, [base, tuft, glow, much, tall, speed] = look.ground;
  every['bg' + side].value.set(...rgb(look.bg));
  g['uBase' + side].value.set(...rgb(base).map(v => v * 1.3)); g['uFog' + side].value.set(...rgb(base)); g['uTuft' + side].value.set(...rgb(tuft)); g['uGlow' + side].value.set(...rgb(glow));
  g['uKind' + side].value.set(tall, speed, much, 0);
}
// x and y say where on the page the new scene spreads from.
W.scene = async (key, { x = .7, y = .5, time: seconds = 1.5, first = false } = {}) => {
  W.want = key;
  let art;
  try { art = await picture(key); } catch { return; }
  if (W.want !== key) return;
  const b = back.material.uniforms, look = LOOK[key], accent = getComputedStyle(document.documentElement).getPropertyValue('--glow').trim();
  if (swap) { swap.progress(1); }
  if (!first && key === now) return;
  if (!first) { b.uB.value = art; paint('B', key); }
  else { b.uA.value = b.uB.value = art; paint('A', key); paint('B', key); }
  now = key;
  const glow = rgb(look.ground[2]), s = specks.material.uniforms, [c, d, dx, dy, sway, size, twinkle] = look.specks;
  tone = glow;
  b.uSpark.value.set(...glow);
  b.uFrom.value.set(x, 1 - y);
  const time_ = W.calm || first ? 0 : seconds, soft = { duration: Math.max(.01, time_), ease: 'power2.inOut' };
  const to = (v, list) => gsap.to(v.value, { x: list[0], y: list[1], z: list[2], ...soft, overwrite: true });
  to(every.rim, glow); to(every.bg, rgb(look.bg)); to(s.uC, rgb(c)); to(s.uD, rgb(d));
  gsap.to(s.uDrift.value, { x: dx, y: dy, ...soft, overwrite: true });
  gsap.to([s.uSway, s.uSize, s.uTwinkle], { value: i => [sway, size, twinkle][i], ...soft, overwrite: true });
  if (first) return;
  if (!time_) { b.uA.value = art; paint('A', key); W.dirty = true; return; }
  swap = gsap.fromTo(every.mix, { value: 0 }, { value: 1, duration: seconds, ease: 'power1.inOut', onComplete() { b.uA.value = art; paint('A', key); every.mix.value = 0; swap = null; } });
};

W.form = (name, options) => W.main.form(name, options);
W.glow = (color, much = .5) => { // the light behind the big model
  const h_ = W.main.halo.material.uniforms, c = rgb(color);
  gsap.to(h_.uC.value, { x: c[0], y: c[1], z: c[2], duration: .6, overwrite: true });
  gsap.to(h_.uA, { value: much, duration: .6, overwrite: true });
};
W.hit = (x, y, power = 1) => { W.main.hit(x, y, power); ground.material.uniforms.uHit.value.w = 0; };

// ---- Every frame ----
let slow = 0, count = 0, warm = 0;
W.tick = dt => {
  if (W.lost || document.hidden) return;
  if (W.calm && !W.dirty) return;
  W.dirty = false;
  if (!W.calm) time += Math.min(dt, .05);
  every.time.value = time;
  every.show.value = W.show;
  every.mouse.value.set(W.mouse.px - w / 2 || 0, h / 2 - W.mouse.py || 0, Math.max(60, Math.min(w, h) * .13));
  const b = back.material.uniforms;
  b.uPix.value = W.pixel;
  b.uMove.value.set(W.mouse.x, -W.mouse.y);
  b.uDrift.value = -W.drift || 0;
  specks.material.uniforms.uScroll.value = scrollY;
  camera.position.x = W.mouse.x * 70;
  camera.position.y = -W.mouse.y * 34 + 6;
  camera.lookAt(0, 0, 0);
  const main = W.main;
  main.jump.r = (main.jump.act || 0) + W.spin;
  main.tick(dt);
  W.pets.forEach(p => p.tick(dt));
  ground.visible = W.ground > .003 && !!W.floor;
  if (ground.visible) {
    const g = ground.material.uniforms, r = W.floor;
    ground.position.y = h / 2 - r.bottom - 6;
    g.uUp.value = W.ground;
    g.uBoss.value.set(r.left + r.width / 2 - w / 2, 0, Math.max(420, r.width));
    g.uHit.value.w += dt;
  }
  renderer.render(scene, camera);
  // A slow computer gets fewer pixels rather than a jerky picture.
  if (W.calm || (W.less || 1) < .5) return;
  if (warm++ < 90) return;
  slow += dt; count++;
  if (count === 50) {
    if (slow / count > .040) { W.less = (W.less || 1) * .75; W.resize(); }
    slow = count = 0;
  }
};
W.info = () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, ratio, less: W.less || 1 });
return W;
})();
