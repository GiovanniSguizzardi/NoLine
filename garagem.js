// Garagem: cenário, câmera, entrada e saída dos carros, menu de modificações e o que fica salvo.
import { diz } from './idioma.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CARS as ALL, FINISHES, WHEELS, stock, loadCar } from './carros.js';
import { PARTS } from './pecas.js';
import { CAR_PRICES, VERSIONS, cash } from './loja.js';
import { NPC } from './sim.js';
import { DIALS, PLACES, STEPS, readTrim } from './acerto.js';
import { wear } from './reflexo.js';
import { local } from './perfis.js';
import { GREEN, AMBER, BRICK, plate, disc } from './boxe9.js';
const CARS = ALL.filter(c => !NPC.includes(c.id)), LIST = CARS.filter(c => !VERSIONS[c.id]).sort((a, b) => CAR_PRICES[a.id] - CAR_PRICES[b.id]); // LIST = um por carro, sem as versões, do mais barato ao mais caro
const rootOf = c => VERSIONS[c.id] ?? c.id, at = id => CARS.findIndex(c => c.id === id);

const COLORS = [[diz('Branco'), '#f2f3f5'], [diz('Prata'), '#9aa3ad'], [diz('Preto'), '#0b0c10'], [diz('Vermelho'), '#d4061a'], [diz('Laranja'), '#ff5a00'], [diz('Amarelo'), '#ffc400'],
  [diz('Verde-limão'), '#7be000'], [diz('Verde'), '#00733a'], [diz('Ciano'), '#00b4d8'], [diz('Azul'), '#0a3cff'], [diz('Roxo'), '#5b16c9'], [diz('Rosa'), '#ff2e93']];
const RIMS = [[diz('Aro original'), ''], [diz('Preto'), '#0b0c10'], [diz('Branco'), '#f2f3f5'], [diz('Dourado'), '#c98f1a'], [diz('Bronze'), '#7a4a22'], [diz('Vermelho'), '#d4061a'], [diz('Azul'), '#0a3cff'], [diz('Verde-limão'), '#7be000'], [diz('Rosa'), '#ff2e93']];
const NEONS = [[diz('Sem neon'), ''], [diz('Roxo'), '#7a2cff'], [diz('Azul'), '#1450ff'], [diz('Ciano'), '#00d5ff'], [diz('Verde'), '#19ff5a'], [diz('Amarelo'), '#ffc400'], [diz('Laranja'), '#ff5a00'], [diz('Vermelho'), '#ff1026'], [diz('Rosa'), '#ff2e93'], [diz('Branco'), '#dfe6ff']];

// Câmera de cada aba: ângulo (0 = de frente), altura do olhar, distância e ponto observado
const VIEWS = {
  car: [0.72, 0.17, 6.9, 0.62, 0], paint: [0.95, 0.24, 6.5, 0.62, 0], wheels: [1.2, 0.05, 4.4, 0.42, 0.75],
  engine: [0.42, 0.42, 5, 0.75, 0.9], tires: [1.2, 0.05, 4.4, 0.42, 0.75], brakes: [1.2, 0.05, 4, 0.4, 0.75], weight: [1.5, 0.1, 6.4, 0.6, 0],
  gearbox: [0.95, 0.24, 6.5, 0.62, 0], diff: [2.5, 0.12, 5, 0.5, -0.9], aero: [0.62, 0.05, 5.6, 0.45, 0.4], nitro: [2.75, 0.2, 5.4, 0.6, -0.6], drop: [1.5, 0.04, 6.2, 0.5, 0], trim: [2.35, 0.2, 6.6, 0.6, 0], neon: [1.0, 0.1, 6.8, 0.45, 0],
};
// com animações reduzidas no sistema, a câmera não balança sozinha; a troca de carros continua, por ser a graça da garagem
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FAR = 24, MOVE = 1.25;
const $ = id => document.getElementById(id);
const store = { get: k => { try { return JSON.parse(local.getItem(k)); } catch { return null; } }, set: (k, v) => { try { local.setItem(k, JSON.stringify(v)); } catch { /* vale só nesta sessão */ } } };
const hex = c => /^#[0-9a-f]{6}$/i.test(c);

function readSetup(spec) { // ignora qualquer valor salvo que não exista mais
  const s = stock(spec), raw = store.get('ucg-setup-' + spec.id) ?? { paint: store.get('ucg-paint-' + spec.id) };
  if (raw.paint && hex(raw.paint.color) && FINISHES[raw.paint.finish]) s.paint = { color: raw.paint.color, finish: raw.paint.finish };
  if (WHEELS.some(w => w[0] === raw.wheels)) s.wheels = raw.wheels;
  for (const k of ['rim', 'neon']) if (raw[k] === '' || hex(raw[k])) s[k] = raw[k];
  for (const k in PARTS) if (PARTS[k].some(p => p[0] === raw[k])) s[k] = raw[k];
  s.trim = readTrim(raw.trim);
  return s;
}

// ---------- Cenário ----------
function room(additive) {
  const scene = new THREE.Scene(), mirror = new THREE.Group(), DARK = 0x07080c;
  scene.background = new THREE.Color(DARK); scene.fog = new THREE.Fog(DARK, 10, 25); mirror.scale.y = -1; scene.add(mirror);
  const add = (geos, mat) => { const m = new THREE.Mesh(Array.isArray(geos) ? mergeGeometries(geos) : geos, mat); m.receiveShadow = true; scene.add(m); mirror.add(m.clone()); return m; };
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), cyl = (r, h, x, y, z) => new THREE.CylinderGeometry(r, r, h, 22).translate(x, y, z);
  const tex = (w, h, rx, ry, draw) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t;
  };
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.8, ...o });
  const speckle = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { const v = Math.random() * 255; g.fillStyle = `rgba(${v},${v},${v},${a})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } };

  const brick = tex(256, 256, 14, 2, g => {
    g.fillStyle = '#4a4232'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 16; y++) for (let x = -1; x < 5; x++) { const v = 112 + Math.random() * 20, bare = Math.random() < 0.05; g.fillStyle = bare ? `rgb(${v - 10},${v - 58},${v - 70})` : `rgb(${v + 10},${v},${v - 26})`; // tinta creme, com um tijolo à mostra aqui e ali
      g.fillRect(x * 64 + (y % 2) * 32 + 1, y * 16 + 1, 62, 14); }
    speckle(g, 256, 256, 1500, 0.05);
  });
  for (const s of [1, -1]) {
    add(new THREE.PlaneGeometry(56, 5.4).rotateY(-s * Math.PI / 2).translate(s * 8, 2.7, 0), std({ map: brick }));
    add([box(0.06, 1.5, 56, s * 7.95, 0.75, 0)], std({ color: GREEN, roughness: 0.45 })); add([box(0.07, 0.07, 56, s * 7.95, 1.52, 0)], std({ color: AMBER, roughness: 0.5 }));
  }
  add(new THREE.PlaneGeometry(16, 56).rotateX(Math.PI / 2).translate(0, 5.4, 0), std({ color: 0x16171c }));
  const beams = [], pillars = [];
  for (let z = -25; z <= 25; z += 5) { beams.push(box(16, 0.35, 0.22, 0, 5.2, z)); for (const s of [1, -1]) pillars.push(box(0.35, 5.4, 0.35, s * 7.8, 2.7, z)); }
  add([...beams, ...pillars], std({ color: 0x2b2e38, metalness: 0.4, roughness: 0.55 }));
  // calhas de luz
  const tubes = [], cases = [];
  for (const x of [-2.6, 2.6]) for (const z of [-15, -9, -3, 3, 9, 15]) { tubes.push(box(0.12, 0.06, 2.6, x, 4.62, z)); cases.push(box(0.42, 0.1, 2.8, x, 4.72, z)); }
  add(tubes, new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 5.4, 6) })); add(cases, std({ color: 0x3a3d47 }));

  // Bancada, armários, pneus e tambores
  add([box(1, 1, 2.6, -7.3, 0.5, 2.2), box(1, 1.7, 1.2, -7.3, 0.85, -1.4), box(1, 1.05, 1.3, 7.3, 0.52, -2.6), box(1, 1.05, 1.3, 7.3, 0.52, -4)], std({ color: 0xa81420, roughness: 0.35, metalness: 0.3 }));
  const handles = []; for (const [x, z, n] of [[-6.78, 1.6, 4], [-6.78, 2.8, 4], [-6.78, -1.4, 7], [6.78, -2.6, 4], [6.78, -4, 4]]) for (let i = 0; i < n; i++) handles.push(box(0.03, 0.03, 0.7, x, 0.2 + i * 0.21, z));
  add([...handles, box(1.1, 0.06, 2.7, -7.3, 1.03, 2.2)], std({ color: 0xb9bec9, metalness: 0.8, roughness: 0.3 }));
  const tyres = []; for (const [x, z, n] of [[7, 1.4, 4], [7, 2.3, 3], [6.3, 1.9, 2], [-7, 5.2, 5], [-7, -4, 3]]) for (let i = 0; i < n; i++) tyres.push(new THREE.TorusGeometry(0.29, 0.12, 12, 26).rotateX(Math.PI / 2).translate(x + Math.sin(i * 2.3) * 0.03, 0.12 + i * 0.235, z));
  add(tyres, std({ color: 0x15161a, roughness: 0.75 }));
  add([cyl(0.32, 0.95, 7.2, 0.48, 4.6), cyl(0.32, 0.95, 7.1, 0.48, 5.4)], std({ color: 0x1b4fa8, roughness: 0.4, metalness: 0.4 }));
  add([box(0.4, 0.05, 5, 7.75, 2.3, -3.4), box(0.4, 0.05, 5, 7.75, 3, -3.4)], std({ color: 0x4a4e5a, metalness: 0.5 }));
  const bits = []; for (let i = 0; i < 16; i++) bits.push(box(0.22, 0.2 + (i * 7 % 5) * 0.06, 0.2, 7.72, 2.45 + (i % 2) * 0.7 + (i * 7 % 5) * 0.03, -5.6 + i * 0.29));
  add(bits, std({ color: 0xd08a22, roughness: 0.5 }));

  // Letreiros
  const sign = (text, color, w, h, x, y, z, ry) => add(new THREE.PlaneGeometry(w, h).rotateY(ry).translate(x, y, z), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, map: tex(1024, Math.round(1024 * h / w), 1, 1, g => {
    const H = Math.round(1024 * h / w); g.font = `italic bold ${H * 0.62}px Bahnschrift, Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = color; g.shadowBlur = 40;
    g.strokeStyle = color; g.lineWidth = 9; g.strokeText(text, 512, H / 2, 960); g.shadowBlur = 0; g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeText(text, 512, H / 2, 960);
  }) }));
  sign('BOXE 9', '#ff9d2e', 5, 1.3, -7.9, 3.7, 0.4, Math.PI / 2); sign('ABERTO', '#3dffb0', 1.9, 0.6, -7.9, 3.2, -6.4, Math.PI / 2);
  // Coisas da oficina de Felix: a placa antiga, o disco do 9, painel de ferramentas, quadro de recados, relógio e a cafeteira do Graxa
  const hang = (w, h, px, x, y, z, ry, draw, geo = new THREE.PlaneGeometry(w, h)) => add(geo.rotateY(ry).translate(x, y, z), std({ roughness: 0.7, map: tex(px, Math.round(px * h / w), 1, 1, g => draw(g, px, Math.round(px * h / w))) })), L = Math.PI / 2;
  hang(5.2, 1.3, 1024, 7.9, 3.7, 3.4, -L, (g, w, h) => plate(g, w, h)); hang(1.7, 1.7, 512, 7.88, 3.7, -0.2, -L, (g, w) => disc(g, w), new THREE.CircleGeometry(0.85, 40));
  hang(2.5, 1.1, 640, -7.9, 2.2, 2.2, L, (g, w, h) => { g.fillStyle = '#7a5532'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.35)'; for (let x = 16; x < w; x += 22) for (let y = 16; y < h; y += 22) g.fillRect(x, y, 3, 3);
    for (let i = 0; i < 9; i++) { const x = 34 + i * 40, l = 190 - i * 14; g.strokeStyle = '#cfd4dc'; g.lineWidth = 11; g.beginPath(); g.moveTo(x, 50); g.lineTo(x, 50 + l); g.stroke(); for (const y of [44, 56 + l]) { g.lineWidth = 9; g.beginPath(); g.arc(x, y, 12, 0, 7); g.stroke(); } } // chaves, da maior para a menor
    for (let i = 0; i < 5; i++) { const x = 420 + i * 44; g.fillStyle = [BRICK, AMBER, BRICK, GREEN, AMBER][i]; g.fillRect(x, 40, 20, 74); g.fillStyle = '#cfd4dc'; g.fillRect(x + 7, 114, 6, 104 - i * 12); } });
  hang(1.6, 1.1, 512, -7.9, 2.25, -3.4, L, (g, w, h) => { g.fillStyle = '#5a3a20'; g.fillRect(0, 0, w, h); g.fillStyle = '#b08a58'; g.fillRect(16, 16, w - 32, h - 32);
    for (const [x, y, a, c, W, H] of [[50, 50, -0.06, '#efe6cf', 90, 118], [180, 40, 0.05, '#f2d77a', 80, 80], [300, 56, -0.03, '#efe6cf', 130, 96], [70, 200, 0.04, '#d8e4e0', 120, 90], [240, 176, -0.05, '#efe6cf', 86, 122], [370, 190, 0.07, '#e8a59a', 80, 80]]) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(40,34,30,.55)'; for (let k = 18; k < H - 10; k += 14) g.fillRect(10, k, (W - 20) * (0.5 + 0.5 * Math.random()), 3); g.fillStyle = BRICK; g.beginPath(); g.arc(W / 2, 6, 6, 0, 7); g.fill(); g.restore(); } });
  hang(0.9, 0.9, 256, -7.88, 3.5, 4.8, L, (g, w) => { g.translate(w / 2, w / 2); g.fillStyle = GREEN; g.fillRect(-w / 2, -w / 2, w, w); g.fillStyle = '#efe6cf'; g.beginPath(); g.arc(0, 0, w * 0.43, 0, 7); g.fill(); g.strokeStyle = '#2a2420'; for (let k = 0; k < 12; k++) { g.lineWidth = k % 3 ? 4 : 9; g.beginPath(); g.moveTo(0, -w * 0.4); g.lineTo(0, -w * 0.33); g.stroke(); g.rotate(Math.PI / 6); } for (const [a, l, t] of [[-1.05, 0.22, 11], [1.05, 0.32, 7]]) { g.save(); g.rotate(a); g.lineWidth = t; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -w * l); g.stroke(); g.restore(); } }, new THREE.CircleGeometry(0.45, 32));
  add([box(0.34, 0.42, 0.3, -7.45, 1.27, 1.2), box(0.3, 0.06, 0.28, -7.2, 1.09, 1.2)], std({ color: BRICK, roughness: 0.4 })); add([cyl(0.09, 0.17, -7.15, 1.2, 1.2), cyl(0.045, 0.1, -7.05, 1.11, 1.55), cyl(0.045, 0.1, -7.15, 1.11, 1.72)], std({ color: 0xefe6cf, roughness: 0.4 }));

  // Piso polido: translúcido sobre a garagem espelhada
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 56).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.1, transparent: true, opacity: 0.86, map: tex(1024, 1024, 2, 7, g => {
    g.fillStyle = '#4b4e57'; g.fillRect(0, 0, 1024, 1024); speckle(g, 1024, 1024, 26000, 0.07);
    for (let i = 0; i < 26; i++) { const x = Math.random() * 1024, y = Math.random() * 1024, r = 30 + Math.random() * 120, k = g.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, 'rgba(10,10,14,.28)'); k.addColorStop(1, 'rgba(10,10,14,0)'); g.fillStyle = k; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    g.strokeStyle = '#2b2d33'; g.lineWidth = 5; g.strokeRect(0, 0, 1024, 1024);
  }) }));
  floor.receiveShadow = true; floor.renderOrder = 1; scene.add(floor);
  const lines = []; for (const s of [1, -1]) lines.push(box(0.1, 0.004, 50, s * 1.75, 0.004, 0)); for (const z of [-2.95, 2.95]) lines.push(box(3.5, 0.004, 0.1, 0, 0.004, z));
  const paintLines = new THREE.Mesh(mergeGeometries(lines), std({ color: 0xc79a1e, transparent: true, opacity: 0.75 })); paintLines.receiveShadow = true; paintLines.renderOrder = 2; scene.add(paintLines);

  scene.add(new THREE.HemisphereLight(0xbfd0ff, 0x40352c, 0.7));
  const key = new THREE.SpotLight(0xfff1dc, 85, 22, 0.95, 0.7, 1.8); key.position.set(1.6, 5, 2.4); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 6; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; key.shadow.camera.near = 1; key.shadow.camera.far = 12;
  scene.add(key, key.target);
  const back = new THREE.SpotLight(0xcfe0ff, 55, 22, 0.9, 0.8, 1.8); back.position.set(-2, 5, -3.6); scene.add(back, back.target);
  for (const [c, x, y, z, i] of [[0xff9a3c, -6.4, 3.3, 0.4, 22], [0xffdca8, 6.2, 3.4, 1.2, 14], [0x3dffb0, -6.8, 3, -6.4, 7], [0xfff0dd, -4.5, 3.6, -8, 25], [0xfff0dd, 4.5, 3.6, 8, 25]]) { const l = new THREE.PointLight(c, i, 14, 1.8); l.position.set(x, y, z); scene.add(l); }
  const neon = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 6.3).rotateX(-Math.PI / 2), additive(0x7a2cff, 0.8)); neon.position.y = 0.02; neon.renderOrder = 3; scene.add(neon);
  return { scene, mirror, neon };
}

// ---------- Garagem ----------
export function createGarage({ renderer, camera, additive, onSelect, onCity, onRace, onTest, onBuy, onFit, onSetup, shop, buffer, onShown }) {
  const { scene, mirror, neon } = room(additive);
  // O próprio ambiente vira reflexo na lataria: as calhas de luz correm pela pintura
  scene.position.y = -1; mirror.visible = neon.visible = false;
  const env = new THREE.PMREMGenerator(renderer).fromScene(scene, 0.02, 0.1, 60).texture;
  scene.position.y = 0; mirror.visible = neon.visible = true; scene.updateMatrixWorld(true);

  const actors = []; // carros em cena: o atual e os que ainda estão saindo
  // kept = o que é seu e fica salvo; setup = o que está à mostra, talvez com uma peça em prova; shown = o que já foi montado no carro
  let index = 0, kept = stock(CARS[0]), setup = kept, shown = kept, loaded = null, current = null, token = 0, tab = 'car', line = 0, leaving = false, busy = true, trial = null; // trial = o que estava em prova quando saiu para o test-drive

  // Do carro da lista para a versão dele que aparece: a última vista ou, na primeira vez, a melhor que você tem
  const last = {}, home = i => { const { id } = LIST[(i + LIST.length) % LIST.length]; return last[id] ?? at(Object.keys(VERSIONS).find(v => VERSIONS[v] === id && shop.hasCar(v)) ?? id); };
  const place = () => LIST.findIndex(c => c.id === rootOf(CARS[index])), move = d => select(home(place() + d), d);
  const makeActor = (pair, z) => { const root = new THREE.Group(), ghost = new THREE.Group(); scene.add(root); mirror.add(ghost); const a = { root, ghost, pair: null, z, from: z, to: 0, t: 0, y: -pair[0].drop, roll: 0 }; dress(a, pair); actors.push(a); return a; };
  function dress(a, pair) { a.root.clear(); a.ghost.clear(); a.root.add(pair[0].root); a.ghost.add(pair[1].root); a.pair = pair; for (const p of pair) wear(p.root, env); }
  const drive = (a, to) => { a.from = a.z; a.to = to; a.t = 0; };

  // Manda texturas e shaders para a placa de vídeo antes de o carro andar, uma por vez, para não engasgar
  async function warm(pair, into = scene) {
    const maps = new Set(); pair[0].root.traverse(o => { if (o.material) for (const v of Object.values(o.material)) if (v?.isTexture && v !== env) maps.add(v); });
    await upload(maps);
    await compile(pair[0].root, into);
  }
  // Com o alvo da imagem ligado: desenhar direto na tela usa outra versão de cada material, e a preparada não serviria
  function compile(root, into) { const before = renderer.getRenderTarget(); renderer.setRenderTarget(buffer); const ready = renderer.compileAsync(root, camera, into); renderer.setRenderTarget(before); return ready; }
  async function upload(maps, tell) { let n = 0; for (const t of maps) if (tell?.(++n / maps.size), !warmed.has(t)) { warmed.add(t); renderer.initTexture(t); await new Promise(r => setTimeout(r)); } }
  const warmed = new WeakSet();
  async function select(i, dir = 1) {
    if (leaving) return;
    index = i; const spec = CARS[index], id = ++token; last[rootOf(spec)] = i; busy = true; status(diz('Carregando'));
    setup = kept = owned(spec); if (trial) { setup = trial; trial = null; } onSelect(spec); render();
    try {
      const car = await loadCar(spec, env), snap = setup, pair = await car.pair(snap);
      if (id !== token) return; // outro carro foi pedido enquanto este carregava
      await warm(pair);
      if (id !== token) return;
      loaded = car; shown = snap;
      if (current) drive(current, dir * FAR); // sai pela frente, o novo entra por trás (ou o contrário)
      const first = !current;
      current = makeActor(pair, first ? -FAR * 0.6 : -dir * FAR); drive(current, 0);
      busy = false; status(diz('Sair para a cidade')); onShown(); if (setup !== shown) apply(); // mexeram enquanto carregava
      store.set('ucg-car', spec.id);
      for (const n of place() ? [1, -1] : [1]) loadCar(CARS[home(place() + n)], env).then(c => c.pair(owned(c.spec))).then(warm).catch(() => {}); // vizinhos prontos para a próxima troca; no primeiro da fila, o de trás seria o último, que é o mais pesado
    } catch (err) {
      console.error(err);
      if (id === token) { status(diz('Sair para a cidade')); $('carname').textContent = diz('Não consegui carregar este carro'); }
    }
  }
  const status = text => { $('go').textContent = text; till(); };
  const owned = spec => { const s = readSetup(spec), base = stock(spec); for (let m; (m = shop.missing(spec.id, s));) s[m.kind] = base[m.kind]; return s; };

  // Uma modificação sua fica salva; peça trancada só é provada no carro até a compra
  function modify(change, quiet) {
    const id = CARS[index].id, before = setup; setup = { ...kept, ...change };
    if (!quiet && Object.keys(setup).some(k => JSON.stringify(setup[k]) !== JSON.stringify(before[k]))) onFit(); // clicar no que já está no carro não faz barulho
    if (!shop.missing(id, setup)) { kept = setup; store.set('ucg-setup-' + id, kept); }
    mark(); apply();
  }
  // Troca de versão: é o mesmo carro, então pintura e peças vão junto; só a roda de fábrica muda
  function version(id) {
    const from = CARS[index], to = CARS[at(id)]; if (id === from.id || leaving) return;
    store.set('ucg-setup-' + id, { ...kept, wheels: kept.wheels === stock(from).wheels ? stock(to).wheels : kept.wheels }); select(at(id));
  }
  // Cores mudam na hora; peças remontam o carro no lugar
  async function apply() {
    if (busy || !loaded) return; // select aplica assim que o carro terminar de carregar
    if (['wheels', 'drop', 'tires'].every(k => setup[k] === shown[k])) { loaded.colors(setup); return; }
    const id = token, actor = current, snap = setup, pair = await loaded.pair(snap);
    if (id === token && actor === current && snap === setup) { dress(actor, pair); shown = snap; }
  }
  // ---------- Loja ----------
  const forSale = () => { // o carro vem antes; depois, a peça em prova
    const spec = CARS[index]; if (!shop.hasCar(spec.id)) return { name: spec.name, price: shop.carPrice(spec.id) };
    const m = shop.missing(spec.id, setup); return m && { price: m.price, name: m.kind === 'neon' ? diz('kit de neon') : m.kind === 'wheels' ? diz`rodas ${WHEELS.find(w => w[0] === m.v)[1]}` : `${active().name} ${PARTS[m.kind].find(p => p[0] === m.v)[1]}` };
  };
  function till() {
    const item = forSale(), short = item ? item.price - shop.money : 0, mine = shop.hasCar(CARS[index].id), lacks = shop.lacks(CARS[index].id);
    $('money').textContent = cash(shop.money);
    $('buy').hidden = !item; $('buy').disabled = busy || short > 0 || lacks > 0;
    if (item) { const text = lacks ? lacks > 1 ? diz`Faltam ${lacks} estrelas` : diz('Falta 1 estrela') : short > 0 ? diz`Faltam ${cash(short)}` : diz`Comprar por ${cash(item.price)}`; $('buy').textContent = text; $('buy').setAttribute('aria-label', `${item.name}: ${text}`); }
    $('go').hidden = $('quick').hidden = !mine; $('go').disabled = $('quick').disabled = $('test').disabled = busy;
  }
  $('buy').addEventListener('click', () => {
    if (busy || leaving) return; const { id } = CARS[index];
    const part = shop.hasCar(id) && shop.missing(id, setup);
    if (part ? shop.buyPart(id, setup) : shop.buyCar(id)) { if (!shop.missing(id, setup)) { kept = setup; store.set('ucg-setup-' + id, kept); } onBuy(part ? part.key : `carro:${id}`); }
    document.activeElement?.blur(); render();
  });

  // ---------- Menu ----------
  const list = (kind) => ({ items: PARTS[kind].map(([v, n]) => ({ n, v })), get: () => setup[kind], set: v => modify({ [kind]: v }), price: v => partPrice(kind, v) });
  const partPrice = (kind, v) => shop.missing(CARS[index].id, { ...stock(CARS[index]), [kind]: v })?.price;
  const colors = (items, get, set, extra) => ({ items: items.map(([n, v]) => ({ n, v, color: v })), get, set, ...extra });
  let where = ''; const dial = () => kept.trim[where] ?? kept.trim[''] ?? [0, 0, 0]; // where = pista do acerto à mostra ('' = todas)
  const TABS = [
    { id: 'car', name: diz('Carros'), groups: [{ strip: true, items: LIST.map((c, v) => ({ n: c.name, v })), get: place, set: v => { if (v !== place()) select(home(v), v > place() ? 1 : -1); }, price: v => shop.carPrice(LIST[v].id), stars: v => shop.lacks(LIST[v].id) && shop.opensAt(LIST[v].id) },
      { get items() { const root = rootOf(CARS[index]), all = CARS.filter(c => rootOf(c) === root); return all.length > 1 ? all.map(c => ({ n: diz`Versão ${c.name}`, v: c.id })) : []; }, get: () => CARS[index].id, set: version, price: v => shop.carPrice(v) }] },
    { id: 'engine', name: diz('Motor'), groups: [list('engine')] }, { id: 'gearbox', name: diz('Câmbio'), groups: [list('gearbox')] }, { id: 'diff', name: diz('Diferencial'), groups: [list('diff')] }, { id: 'tires', name: diz('Pneus'), groups: [list('tires')] }, { id: 'brakes', name: diz('Freios'), groups: [list('brakes')] }, { id: 'weight', name: diz('Peso'), groups: [list('weight')] },
    { id: 'aero', name: diz('Aerodinâmica'), groups: [list('aero')] }, { id: 'nitro', name: diz('Nitro'), groups: [list('nitro')] },
    { id: 'trim', name: diz('Acerto'), groups: [{ label: diz('Pista'), items: PLACES.map(([v, n]) => ({ n, v })), get: () => where, set: v => { where = v; render(); } },
      ...DIALS.map(({ name, steps }, k) => ({ label: name, items: steps.map((n, i) => ({ n, v: STEPS[i] })), get: () => dial()[k], set: v => { const t = [...dial()]; t[k] = v; modify({ trim: { ...kept.trim, [where]: t } }); } })),
      { get items() { return where && kept.trim[where] ? [{ n: diz('Usar aqui o acerto de todas as pistas'), v: 1 }] : []; }, get: () => 0, set: () => { const { [where]: _, ...trim } = kept.trim; modify({ trim }); render(); } }] },
    { id: 'paint', name: diz('Pintura'), groups: [colors([[diz('Original'), ''], ...COLORS], () => setup.paint?.color ?? '', (v, quiet) => modify({ paint: v ? { color: v, finish: setup.paint?.finish ?? 'gloss' } : null }, quiet), { custom: true }),
      { get items() { return Object.entries(FINISHES).filter(([, f]) => !f.crown || shop.legend).map(([v, f]) => ({ n: f.name, v })); }, get: () => setup.paint?.finish, set: v => modify({ paint: { color: setup.paint?.color ?? CARS[index].factory, finish: v } }) }] },
    { id: 'wheels', name: diz('Rodas'), groups: [{ strip: true, items: WHEELS.map(([v, n]) => ({ n, v })), get: () => setup.wheels, set: v => modify({ wheels: v }), price: v => partPrice('wheels', v) }, colors(RIMS, () => setup.rim, v => modify({ rim: v }))] },
    { id: 'drop', name: diz('Altura'), groups: [list('drop')] }, { id: 'neon', name: diz('Neon'), groups: [colors(NEONS, () => setup.neon, v => modify({ neon: v }), { price: v => partPrice('neon', v) })] },
  ];
  const active = () => TABS.find(t => t.id === tab);
  const button = (label, click) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.addEventListener('click', click); return b; };
  for (const t of TABS) { const b = button(t.name, () => open(t.id)); b.dataset.tab = t.id; $('tabs').append(b); }
  function open(id) { tab = id; line = 0; if (setup !== kept) { setup = kept; apply(); } // sair da aba tira a peça em prova
    drag.az = drag.el = 0; render(); }
  function render() {
    $('options').replaceChildren(...active().groups.map(g => {
      const row = document.createElement('div'); row.className = g.strip ? 'row strip' : 'row'; if (g.label) { const l = document.createElement('span'); l.className = 'what'; l.textContent = g.label; row.append(l); }
      if (g.strip) row.addEventListener('wheel', e => { if (e.deltaY) { e.preventDefault(); row.scrollLeft += e.deltaY; } }, { passive: false }); // roda do mouse comum só gira na vertical
      g.nodes = g.items.map(o => {
        const b = button(o.color ? '' : o.n, () => { g.set(o.v); mark(); });
        if (o.color) { b.className = 'swatch'; b.style.background = o.color; b.title = o.n; b.setAttribute('aria-label', o.n); }
        const cost = g.price?.(o.v);
        if (cost) { b.classList.add('locked'); if (o.color) { b.title += `, ${cash(cost)}`; b.setAttribute('aria-label', b.title); } else { const s = document.createElement('small'); const need = g.stars?.(o.v); b.classList.toggle('shut', !!need); s.textContent = need ? diz`${need} estrelas` : cash(cost); b.append(' ', s); } }
        row.append(b); return [b, o.v];
      });
      if (g.custom) {
        const l = document.createElement('label'), i = document.createElement('input'); l.className = 'swatch any'; l.title = diz('Escolher outra cor'); i.type = 'color'; i.setAttribute('aria-label', diz('Escolher outra cor'));
        i.value = g.get() || CARS[index].factory; i.addEventListener('input', () => g.set(i.value, true)); i.addEventListener('change', onFit); // arrastando a cor, o som só sai ao soltar
        l.append(i); row.append(l); g.any = l;
      }
      return row;
    }));
    mark();
  }
  function mark() {
    till(); onSetup(CARS[index], setup, kept, tab === 'trim' ? where : null); [...$('options').children].forEach((r, i) => r.classList.toggle('here', i === line));
    for (const b of $('tabs').children) b.setAttribute('aria-pressed', b.dataset.tab === tab);
    for (const g of active().groups) {
      let hit = false;
      for (const [b, v] of g.nodes) { const on = v === g.get(); hit ||= on; b.setAttribute('aria-pressed', on); if (on && g.strip) b.scrollIntoView({ block: 'nearest', inline: 'center' }); else if (on && document.activeElement === document.body) b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
      g.any?.classList.toggle('on', !hit);
    }
  }
  const cycle = (d, k = 0) => { const g = active().groups[k], i = g.items.findIndex(o => o.v === g.get()); if (tab === 'car' && !k) return move(d); g.set(g.items[(i + d + g.items.length) % g.items.length].v); };
  function key(e) {
    if (leaving || e.target.type === 'color') return;
    const act = { ArrowLeft: () => cycle(-1), KeyA: () => cycle(-1), ArrowRight: () => cycle(1), KeyD: () => cycle(1), ArrowUp: () => step(-1), KeyW: () => step(-1), ArrowDown: () => step(1), KeyS: () => step(1) }[e.code];
    if (act) { e.preventDefault(); act(); }
    if (e.code === 'Enter' && e.target === document.body) { if ($('buy').hidden) race(onCity); else { e.preventDefault(); $('buy').focus(); } } // comprar pede um segundo Enter
  }
  // Controle: LB e RB trocam a aba, cima e baixo a linha de opções, os lados provam a opção; A compra ou sai, B desiste da peça em prova
  function pad(b) {
    if (leaving) return; const lines = active().groups.flatMap((g, i) => g.items.length ? [i] : []), buying = document.activeElement === $('buy');
    if (b === 'LB' || b === 'RB') { line = 0; step(b === 'LB' ? -1 : 1); } else if (b === 'B') buying ? $('buy').blur() : open(tab);
    else if (b === 'Up' || b === 'Down') line = lines[(lines.indexOf(line) + (b === 'Up' ? -1 : 1) + lines.length) % lines.length];
    else if (b === 'A') { if (buying) $('buy').click(); else if ($('buy').hidden) race(onCity); else $('buy').focus(); } // comprar pede um segundo A
    else { document.activeElement?.blur(); cycle(b === 'Left' ? -1 : 1, line); }
    if (!lines.includes(line)) line = 0; mark();
  }
  const look = (x, y) => { drag.az -= x; drag.el += y; };
  const step = d => open(TABS[(TABS.findIndex(t => t.id === tab) + d + TABS.length) % TABS.length].id);
  $('prev').addEventListener('click', () => move(-1)); $('next').addEventListener('click', () => move(1));
  $('go').addEventListener('click', () => race(onCity)); $('quick').addEventListener('click', () => race(onRace)); $('test').addEventListener('click', () => race(onTest, true));

  function enter(kind) { // volta da corrida: o carro entra de novo; kind = peça sugerida, já em prova
    leaving = false; for (const a of actors.splice(0)) { scene.remove(a.root); mirror.remove(a.ghost); }
    current = null; select(index); if (kind) { open(kind); modify({ [kind]: 's1' }, true); }
  }
  function race(go, test = false) { // no test-drive vale qualquer carro, com as peças em prova
    if (busy || leaving || !test && !shop.hasCar(CARS[index].id)) return;
    if (test && setup !== kept) trial = setup;
    const look = structuredClone(test ? setup : kept);
    leaving = true; drive(current, FAR); document.body.classList.add('fade');
    setTimeout(async () => {
      try { await go({ spec: CARS[index], loaded, setup: look }); }
      catch (err) { console.error(err); enter(); $('blurb').textContent = diz('Não consegui sair da garagem. Tente de novo.'); }
      document.body.classList.remove('fade');
    }, 750);
  }

  // ---------- Câmera ----------
  const cam = { az: 1.5, el: 0.35, r: 9, y: 0.6, z: 0 }, drag = { az: 0, el: 0, zoom: 1, on: false };
  const dom = renderer.domElement; let aside = 0;
  dom.addEventListener('pointerdown', e => { if (!document.body.classList.contains('menu')) return; drag.on = true; dom.setPointerCapture(e.pointerId); });
  dom.addEventListener('pointermove', e => { if (!drag.on) return; drag.az -= e.movementX * 0.007; drag.el += e.movementY * 0.004; });
  for (const t of ['pointerup', 'pointercancel']) dom.addEventListener(t, () => { drag.on = false; });
  dom.addEventListener('wheel', e => { drag.zoom = Math.min(1.12, Math.max(0.7, drag.zoom * (1 + e.deltaY * 0.0006))); }, { passive: true });

  function update(dt, ms) {
    const ease = t => 1 - (1 - t) ** 3;
    for (const a of [...actors]) {
      a.t = Math.min(1, a.t + dt / MOVE);
      const arriving = a.to === 0, z = a.from + (a.to - a.from) * (arriving ? ease(a.t) : a.t ** 2.2), dz = z - a.z, speed = dt > 0 ? dz / dt : 0;
      a.z = z; a.roll += dz; a.y += (-a.pair[0].drop - a.y) * (1 - Math.exp(-dt * 7));
      a.pitch = (a.pitch ?? 0) + ((arriving ? 1 : -1) * Math.sign(a.to - a.from) * Math.min(0.035, Math.abs(speed) * 0.0022) - (a.pitch ?? 0)) * (1 - Math.exp(-dt * 8));
      a.root.position.z = a.ghost.position.z = z;
      for (const p of a.pair) { p.body.position.y = a.y; p.body.rotation.x = a.t < 1 || Math.abs(a.pitch) > 1e-4 ? a.pitch : 0; for (const w of p.wheels) { w.spin.rotation.x = a.roll / w.radius; if (w.front) w.pivot.rotation.y += ((['wheels', 'tires', 'brakes'].includes(tab) && a === current ? 0.38 : 0) - w.pivot.rotation.y) * (1 - Math.exp(-dt * 6)); } }
      if (a !== current && a.t >= 1) { scene.remove(a.root); mirror.remove(a.ghost); actors.splice(actors.indexOf(a), 1); }
    }
    neon.position.z = current?.z ?? 0; neon.visible = !!current && !!setup.neon; if (setup.neon) neon.material.color.set(setup.neon).multiplyScalar(3.2);

    const [az, el, r, y, z] = VIEWS[tab], b = loaded?.box, k = 1 - Math.exp(-dt * 3.6);
    const long = b ? Math.max(0, b.max.z - 2.35) * 1.3 + Math.max(0, b.max.y - 1.45) * 1.2 : 0, narrow = Math.max(1, 1.25 / camera.aspect);
    drag.el = Math.min(1.1 - el, Math.max(0.02 - el, drag.el));
    const goal = { az: az + drag.az + (tab === 'car' && !calm ? Math.sin(ms / 5200) * 0.22 : 0), el: el + drag.el, r: Math.min((r + long) * drag.zoom * narrow, 9.5), y: y + (b ? Math.max(0, b.max.y - 1.45) * 0.35 : 0), z };
    for (const q in goal) cam[q] += (goal[q] - cam[q]) * k;
    const c = Math.cos(cam.el), px = Math.sin(cam.az) * c * cam.r;
    camera.position.set(Math.min(7.4, Math.max(-7.4, px)), Math.max(0.22, cam.y + Math.sin(cam.el) * cam.r), cam.z + Math.cos(cam.az) * c * cam.r);
    camera.lookAt(0, cam.y, cam.z); camera.fov = 40;
    aside += ((document.body.classList.contains('title') ? 1 : 0) - aside) * (1 - Math.exp(-dt * 8)); // na abertura o carro vai para o lado livre da tela
    camera.setViewOffset(innerWidth, innerHeight, innerWidth * -0.17 * aside, innerHeight * 0.07, innerWidth, innerHeight);
  }

  const saved = store.get('ucg-car'), old = (() => { try { return local.getItem('ucg-car'); } catch { return null; } })();
  select(Math.max(0, CARS.findIndex(c => c.id === (saved ?? old))));
  return {
    scene, env, update, key, pad, look, warm, compile, upload,
    enter,
  };
}
