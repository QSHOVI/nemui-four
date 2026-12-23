import * as THREE from './vendor/three.min.js';

const { board, legal, line, choose, HUMAN, CPU } = globalThis.solver;
const TEXT = {
  ko: { ask: '얼마나 깨어 있는 상대와 둘래?', levels: ['꾸벅꾸벅', '비몽사몽', '말똥말똥'], rule: '가로·세로·대각선으로 먼저 4개를 이으면 승리. 네가 먼저 둬. (키보드 1~7, ← →, Enter)', turn: '네 차례야.', think: '음…', win: '네가 이겼어. 나는 잘래…', lose: '내가 이겼어. 잠이 깼네.', draw: '비겼어. 졸려…', again: '한 판 더', menu: '처음으로', lang: '日本語', sound: '소리', me: '나', col: (n, f) => `${n}열에 놓기, ${f}개 놓임`, played: n => `${n}열에 뒀어. ` },
  ja: { ask: 'どのくらい起きている相手と遊ぶ？', levels: ['うとうと', 'ぼんやり', 'ぱっちり'], rule: '縦・横・斜めに先に4つ並べたら勝ち。あなたが先手。（キーボード 1~7、← →、Enter）', turn: 'あなたの番だよ。', think: 'うーん…', win: 'あなたの勝ち。もう寝るね…', lose: 'わたしの勝ち。目が覚めた。', draw: '引き分け。眠い…', again: 'もう一回', menu: '最初へ', lang: '한국어', sound: '音', me: 'あなた', col: (n, f) => `${n}列目に置く、${f}個あり`, played: n => `${n}列目に置いたよ。` }
};
const LEVELS = [{ depth: 1, open: .13 }, { depth: 3, open: .27 }, { depth: 5, open: .5 }];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = id => document.getElementById(id);
const PINK = 0xff7eb6, WHITE = 0xf6f1ff, PURPLE = 0x5b3fb0, DARK = 0x0d0912;

let lang = navigator.language.startsWith('ja') ? 'ja' : 'ko';
let state = 'title', level = 1, b = board(), last = null, hover = 3, timer = 0;
const wins = [0, 0];

// ---------- scene ----------
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true }); }
catch (error) { $('ask').textContent = 'WebGL을 켜 주세요. / WebGLを有効にしてください。'; throw error; }
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(DARK);
scene.fog = new THREE.Fog(DARK, 18, 42);
const camera = new THREE.PerspectiveCamera(38, 1, .1, 100);
scene.add(new THREE.HemisphereLight(0xe8dcff, 0x3a2350, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 2.6);
sun.position.set(-5, 13, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 12, bottom: -6 });
sun.shadow.bias = -.0006;
sun.shadow.normalBias = .03;
scene.add(sun);
const rim = new THREE.DirectionalLight(PINK, 2.2);
rim.position.set(7, 6, -8);
scene.add(rim);

const mat = (color, roughness = .45) => new THREE.MeshStandardMaterial({ color, roughness });
const mesh = (geometry, material, parent = scene) => {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
};

const tile = new THREE.DataTexture(new Uint8Array([26, 18, 38, 255, 64, 46, 92, 255, 64, 46, 92, 255, 26, 18, 38, 255]), 2, 2);
tile.colorSpace = THREE.SRGBColorSpace;
tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
tile.repeat.set(20, 20);
tile.needsUpdate = true;
const floor = mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ map: tile, roughness: .8 }));
floor.rotation.x = -Math.PI / 2;
floor.castShadow = false;

// Board: two plates with real holes, pieces slide between them.
const X = c => c - 3, Y = r => r + 1;
const plate = new THREE.Shape();
{
  const w = 3.75, lo = .3, hi = 6.7, k = .45;
  plate.moveTo(-w + k, lo).lineTo(w - k, lo).quadraticCurveTo(w, lo, w, lo + k).lineTo(w, hi - k).quadraticCurveTo(w, hi, w - k, hi);
  plate.lineTo(-w + k, hi).quadraticCurveTo(-w, hi, -w, hi - k).lineTo(-w, lo + k).quadraticCurveTo(-w, lo, -w + k, lo);
  for (let c = 0; c < 7; c++) for (let r = 0; r < 6; r++) plate.holes.push(new THREE.Path().absarc(X(c), Y(r), .4, 0, Math.PI * 2, true));
}
const plateGeometry = new THREE.ExtrudeGeometry(plate, { depth: .1, bevelEnabled: true, bevelSize: .035, bevelThickness: .04, bevelSegments: 3, curveSegments: 28 });
const purple = mat(PURPLE, .38);
for (const z of [.2, -.3]) mesh(plateGeometry, purple).position.z = z;
for (const x of [-3.95, 3.95]) {
  mesh(new THREE.CapsuleGeometry(.24, 6.1, 6, 20), purple).position.set(x, 3.4, 0);
  mesh(new THREE.CapsuleGeometry(.24, 1.9, 6, 20), purple).position.set(x, .25, 0);
  scene.children.at(-1).rotation.x = Math.PI / 2;
}

// Pieces: pink ones carry a ring, white ones look like small eyes, so they differ by shape too.
const disc = new THREE.LatheGeometry([[0, -.13], [.38, -.13], [.44, -.08], [.44, .08], [.38, .13], [0, .13]].map(p => new THREE.Vector2(...p)), 40).rotateX(Math.PI / 2);
const ring = new THREE.TorusGeometry(.24, .035, 10, 36);
const dot = new THREE.CylinderGeometry(.17, .17, .29, 28).rotateX(Math.PI / 2);
const pink = mat(PINK, .35), pinkDeep = mat(0xd94f8d, .4), white = mat(WHITE, .3), black = mat(0x140d1c, .25);
pink.emissive.set(PINK).multiplyScalar(.22);
function makePiece(side) {
  const g = new THREE.Group();
  mesh(disc, side === HUMAN ? pink : white, g);
  if (side === HUMAN) for (const z of [.13, -.13]) mesh(ring, pinkDeep, g).position.z = z;
  else mesh(dot, black, g);
  scene.add(g);
  return g;
}
const ghost = makePiece(HUMAN);
const pieces = [];

// The opponent: a sleepy eye with two lids.
const eye = new THREE.Group();
eye.position.set(0, 9.05, -1.9);
scene.add(eye);
const R = 1.4;
const ball = new THREE.Group();
eye.add(ball);
mesh(new THREE.SphereGeometry(R, 48, 32), white, ball);
const cap = (radius, angle, material) => mesh(new THREE.SphereGeometry(radius, 40, 16, 0, Math.PI * 2, 0, angle).rotateX(Math.PI / 2), material, ball);
cap(R * 1.008, .56, pink);
cap(R * 1.016, .29, black);
const glint = cap(R * 1.024, .1, new THREE.MeshBasicMaterial({ color: 0xffffff }));
glint.rotation.set(-.24, .2, 0);
const lid = new THREE.MeshStandardMaterial({ color: 0x7a5ad6, roughness: .5, side: THREE.DoubleSide });
const upper = mesh(new THREE.SphereGeometry(R * 1.07, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), lid, eye);
const lower = mesh(new THREE.SphereGeometry(R * 1.06, 48, 24, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), lid, eye);

const zCanvas = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
const pen = zCanvas.getContext('2d');
Object.assign(pen, { strokeStyle: '#fff', lineWidth: 9, lineCap: 'round', lineJoin: 'round' });
pen.stroke(new Path2D('M14 14H50L14 50H50'));
const zMap = new THREE.CanvasTexture(zCanvas);
const zs = [0, 1, 2].map(() => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: zMap, transparent: true, opacity: 0 }));
  scene.add(s);
  return s;
});

const CONFETTI = 110;
const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(.16, .24), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), CONFETTI);
confetti.frustumCulled = false;
confetti.visible = false;
scene.add(confetti);
const bits = Array.from({ length: CONFETTI }, (_, i) => {
  confetti.setColorAt(i, new THREE.Color([PINK, WHITE, 0x9f7dff][i % 3]));
  return { p: new THREE.Vector3(), v: new THREE.Vector3(), spin: 0 };
});
function celebrate() {
  if (calm) return;
  confetti.visible = true;
  for (const bit of bits) {
    bit.p.set((Math.random() - .5) * 7, 6.8, .8);
    bit.v.set((Math.random() - .5) * 7, 4 + Math.random() * 7, 1 + Math.random() * 3);
    bit.spin = Math.random() * 9;
  }
}

// ---------- sound ----------
let audio, soundOn = true;
function tone(from, to, length, volume = .2, delay = 0, type = 'triangle') {
  if (!soundOn || !audio) return;
  const at = audio.currentTime + delay, osc = audio.createOscillator(), gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + length);
  gain.gain.setValueAtTime(volume, at);
  gain.gain.exponentialRampToValueAtTime(.001, at + length);
  osc.connect(gain).connect(audio.destination);
  osc.start(at);
  osc.stop(at + length);
}
const wake = () => { audio ??= new AudioContext(); audio.resume(); };

// ---------- game ----------
const colButtons = Array.from({ length: 7 }, (_, c) => {
  const el = document.createElement('button');
  el.onclick = () => play(c);
  el.onfocus = () => { hover = c; };
  $('cols').append(el);
  return el;
});
const levelButtons = LEVELS.map((_, i) => {
  const el = document.createElement('button');
  el.onclick = () => { level = i; wake(); wins.fill(0); reset(); };
  el.onpointerenter = el.onfocus = () => { level = i; };
  document.querySelector('.levels').append(el);
  return el;
});

function text() {
  const t = TEXT[lang], playing = state !== 'title', over = ['win', 'lose', 'draw'].includes(state);
  document.documentElement.lang = lang;
  $('title').hidden = playing;
  $('say').hidden = $('cols').hidden = $('score').hidden = $('menu').hidden = !playing;
  $('end').hidden = !over;
  $('ask').textContent = t.ask;
  $('rule').textContent = t.rule;
  levelButtons.forEach((el, i) => { el.textContent = t.levels[i]; });
  $('end').textContent = t.again;
  $('menu').textContent = t.menu;
  $('lang').textContent = t.lang;
  $('sound').setAttribute('aria-label', t.sound);
  $('score').innerHTML = `${t.me} <b>${wins[0]}</b> : ${wins[1]} nemui`;
  if (playing) $('say').textContent = (state === 'turn' && last ? t.played(last[0] + 1) : '') + (t[state] ?? t.think);
  colButtons.forEach((el, c) => {
    el.setAttribute('aria-label', t.col(c + 1, b[c].length));
    el.setAttribute('aria-disabled', state !== 'turn' || b[c].length === 6);
  });
}

function put(c, side) {
  b[c].push(side);
  const r = b[c].length - 1;
  last = [c, r, side];
  const g = makePiece(side);
  g.position.set(X(c), 7.75, 0);
  pieces.push({ g, c, r, y: Y(r), v: 0, falling: true, hit: false });
  state = 'drop';
  text();
}

// Runs when a piece has come to rest, so results never appear before the piece lands.
function landed() {
  const [c, r, side] = last, cells = line(b, c, r, side);
  if (cells) {
    state = side === HUMAN ? 'win' : 'lose';
    wins[side === HUMAN ? 0 : 1]++;
    for (const p of pieces) p.hit = cells.some(([x, y]) => x === p.c && y === p.r);
    if (side === HUMAN) { celebrate(); [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .35, .16, i * .1)); }
    else [392, 330, 262].forEach((f, i) => tone(f, f * .97, .4, .16, i * .16));
  } else if (!legal(b).length) state = 'draw';
  else if (side === HUMAN) {
    state = 'think';
    timer = setTimeout(() => put(choose(b, LEVELS[level].depth), CPU), 700);
  } else state = 'turn';
  text();
}

function play(c) {
  if (state !== 'turn' || b[c].length === 6) return;
  wake();
  hover = c;
  put(c, HUMAN);
}

function clear() {
  clearTimeout(timer);
  for (const p of pieces) { p.out = true; p.falling = p.hit = false; p.v = -Math.random() * 3; }
  if (pieces.length) tone(300, 60, .4, .15);
  b = board();
  last = null;
}
function reset() { clear(); state = 'turn'; text(); }

$('end').onclick = reset;
$('menu').onclick = () => { clear(); state = 'title'; text(); };
$('lang').onclick = () => { lang = lang === 'ko' ? 'ja' : 'ko'; text(); };
$('sound').onclick = () => { soundOn = !soundOn; $('sound').setAttribute('aria-pressed', soundOn); };

const pointer = new THREE.Vector2(), look = new THREE.Vector2(), ray = new THREE.Raycaster();
const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), point = new THREE.Vector3();
function column(e) {
  pointer.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);
  look.copy(pointer);
  ray.setFromCamera(pointer, camera);
  if (!ray.ray.intersectPlane(plane, point) || Math.abs(point.x) > 4.2) return -1;
  return THREE.MathUtils.clamp(Math.round(point.x + 3), 0, 6);
}
renderer.domElement.addEventListener('pointermove', e => { const c = column(e); if (c >= 0) hover = c; });
renderer.domElement.addEventListener('click', e => { const c = column(e); if (c >= 0) play(c); });
addEventListener('keydown', e => {
  if (state === 'title' || e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.key >= '1' && e.key <= '7') play(Number(e.key) - 1);
  else if (e.key === 'ArrowLeft') hover = Math.max(0, hover - 1);
  else if (e.key === 'ArrowRight') hover = Math.min(6, hover + 1);
  else if (e.key === 'Enter' && document.activeElement === document.body) state === 'turn' ? play(hover) : $('end').hidden || reset();
});

// ---------- frame ----------
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const target = new THREE.Vector3(), aim = new THREE.Vector3(0, 5, 0), dummy = new THREE.Object3D();
let open = .3, shake = 0, blink = 3, zTime = 0;
const ease = (from, to, speed, dt) => from + (to - from) * (1 - Math.exp(-speed * dt));

let before = 0;
function frame(now) {
  const time = now / 1000, dt = Math.min(time - before, .04), title = state === 'title';
  before = time;

  for (let i = pieces.length - 1; i >= 0; i--) {
    const p = pieces[i];
    if (p.falling) {
      p.v -= 42 * dt;
      p.g.position.y += p.v * dt;
      if (p.g.position.y <= p.y) {
        p.g.position.y = p.y;
        const speed = -p.v;
        if (speed > 1.5) { tone(230 + p.r * 38, 90, .13, Math.min(.35, speed / 45)); if (!calm) shake = Math.min(.1, speed / 170); }
        if (speed > 3) p.v = speed * .28;
        else { p.falling = false; landed(); }
      }
    } else if (p.out) {
      p.v -= 30 * dt;
      p.g.position.y += p.v * dt;
      if (p.g.position.y < -2) { scene.remove(p.g); pieces.splice(i, 1); }
    } else if (p.hit) {
      const beat = calm ? .5 : .5 + .5 * Math.sin(time * 5 - p.c * .5);
      p.g.position.z = ease(p.g.position.z, .42, 6, dt);
      p.g.scale.setScalar(1 + beat * .12);
    }
  }

  ghost.visible = state === 'turn' && b[hover].length < 6;
  ghost.position.x = ease(ghost.position.x, X(hover), 18, dt);
  ghost.position.y = 7.55 + (calm ? 0 : Math.sin(time * 3) * .07);
  ghost.rotation.z = (X(hover) - ghost.position.x) * -.25;

  // Lids: shut while thinking, wide after a win, asleep after a loss.
  const asleep = state === 'win' || state === 'draw';
  let want = state === 'think' || asleep ? 0 : state === 'lose' ? .95 : LEVELS[level].open;
  blink -= dt;
  if (blink < 0 && want > 0) { want = 0; if (blink < -.14) blink = 2.5 + Math.random() * 3; }
  open = ease(open, want, want ? 7 : 16, dt);
  upper.rotation.x = -open * Math.PI / 2;
  lower.rotation.x = Math.min(1, open * 1.35) * Math.PI / 2 * .8;
  const gx = last && state !== 'turn' && !title ? X(last[0]) / 3.5 : title ? look.x : X(hover) / 3.5;
  ball.rotation.y = ease(ball.rotation.y, gx * .6, 7, dt);
  ball.rotation.x = ease(ball.rotation.x, title ? -look.y * .25 : .34, 7, dt);
  eye.position.y = 9.05 + (calm ? 0 : state === 'lose' ? Math.abs(Math.sin(time * 6)) * .35 : Math.sin(time * 1.3) * .09);
  eye.rotation.z = ease(eye.rotation.z, asleep ? -.22 : 0, 3, dt);

  zTime += dt;
  zs.forEach((s, i) => {
    const k = (zTime / 2.6 + i / 3) % 1;
    s.material.opacity = ease(s.material.opacity, asleep || title && level === 0 ? Math.sin(k * Math.PI) : 0, 10, dt);
    s.position.set(1.3 + k * .9 + Math.sin(k * 7) * .12, 9.9 + k * 1.1, -1);
    s.scale.setScalar(.3 + k * .4);
  });

  if (confetti.visible) {
    let alive = false;
    bits.forEach((bit, i) => {
      bit.v.y -= 9 * dt;
      bit.v.multiplyScalar(1 - .9 * dt);
      bit.p.addScaledVector(bit.v, dt);
      if (bit.p.y > -1) alive = true;
      dummy.position.copy(bit.p);
      dummy.rotation.set(bit.spin + time * 4, bit.spin * 2 + time * 3, 0);
      dummy.updateMatrix();
      confetti.setMatrixAt(i, dummy.matrix);
    });
    confetti.instanceMatrix.needsUpdate = true;
    confetti.visible = alive;
  }

  // Fit the board and the eye on any screen shape; the title looks closer at the eye.
  const half = Math.tan(camera.fov * Math.PI / 360);
  const far = Math.max(6.7 / half, 4.7 / (half * camera.aspect));
  if (title) target.set(calm ? 0 : Math.sin(time * .25) * 2.2, 8.4, Math.max(11, far * .62));
  else target.set(calm ? 0 : look.x * 1.3, 6.1 + (calm ? 0 : look.y * .4), far);
  camera.position.lerp(target, 1 - Math.exp(-3 * dt));
  // Small screens push the camera back, so the fog has to follow it.
  scene.fog.near = camera.position.z + 4;
  scene.fog.far = camera.position.z + 28;
  aim.y = ease(aim.y, title ? 7.3 : 4.9, 3, dt);
  shake = ease(shake, 0, 12, dt);
  camera.lookAt(0, aim.y + Math.sin(time * 70) * shake, 0);
  renderer.render(scene, camera);
}
camera.position.set(0, 8.4, 24);
text();
renderer.setAnimationLoop(frame);
