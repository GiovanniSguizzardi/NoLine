// Cenário: a cidade à noite, a Serra, a Orla, o Centro Histórico, a Zona Industrial, a Via Expressa, os pontos de evento e a decoração de cada circuito.
// Asfalto, calçada e objetos de rua vêm do pacote Road Modular (golukumar, CC BY), em cenario/jogo/.
import { diz } from './idioma.js';
import * as THREE from 'three';
import { createView } from './visao.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RELIEF, SHEEN, relief, thin, damp, grain, slope, card } from './relevo.js';
import { createPieces, drum, rnd as rnd2, pick as pick2 } from './objetos.js';
import { TRACK } from './sim.js';
import { createBuildings } from './predios.js';
import { createSky } from './ceu.js';
import { SOFT } from './sombras.js';
import { SHED } from './voando.js';
import { createYards } from './quintais.js';
import { createPeople } from './pessoas.js';
import { createIndustry } from './industria.js';
import { createHistoric } from './historico.js';
import { createChinatown } from './chinatown.js';
import { GREEN, CREAM, AMBER, BRICK, LETTER, plate as boxePlate, disc as boxeDisc } from './boxe9.js';
import { createSign, keen, raise, PEAK } from './letreiro.js';
import { RADARS } from './radares.js';
import { ESCAPES } from './policia.js';
import { STRIPS } from './cidade.js';
import { LANES } from './arrancada.js';
import { createHighways, skyways, covered, roofed } from './viadutos.js';
import { createAutodromo, within } from './autodromo.js';
import { ground as rise, slant, drape } from './morro.js';
import { HIGH, STREETS, SEGMENTS, ALLEYS, LANE, CIRCUITS, RAMPS, EVENTS, typeOf, HOME, trackBy, nearest, edge, curbs, PLAZA } from './cidade.js';

let seed = 7;
const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
const pick = a => a[Math.floor(rnd(0, a.length))];
const CX = 280, CZ = 90, W = TRACK.wall, SERRA = 662, ORLA = -482; // ao norte de um é Serra, ao sul do outro é Orla
export const district = (x, z, y = 0) => nearest(x, z, false, y).s?.[5] ? 'Via Expressa' : z > SERRA ? 'Serra' : z < ORLA ? 'Orla' : x > 1720 && x < 2720 ? 'Autódromo' : x > 785 ? 'Zona Industrial' : x < -212 && z > 205 ? 'Centro Histórico' : x < -212 && x > -735 && z > -318 ? 'Chinatown' : z < -150 ? 'Porto' : x > 250 && z > 145 ? 'Centro' : 'Bairro do Neon';

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const files = new THREE.TextureLoader();
const tex = (name, more) => { const t = files.load(`cenario/jogo/${name}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; return Object.assign(t, more); };
const glow = canvasTex(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#fff'); r.addColorStop(0.35, '#777'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
export const additive = (color, opacity = 1) => new THREE.MeshBasicMaterial({ map: glow, color, opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
const basic = (color, more) => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, forceSinglePass: true, ...more });
function mesh(pos, uv, ix) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix); g.computeVertexNormals(); return g;
}
// Fita ao longo de um circuito entre dois perfis [deslocamento lateral, altura]
function ribbon({ N, pts, nor, ds }, a, b, vScale = 76) { // a textura da pista se repete a cada 76 m
  const pos = [], uv = [], ix = [];
  for (let i = 0; i <= N; i++) {
    const j = i % N;
    for (const [f, u] of [[a, 0], [b, 1]]) { const [o, y] = f(j); pos.push(pts[j][0] + nor[j][0] * o, y, pts[j][1] + nor[j][1] * o); uv.push(u, i * ds / vScale); }
    if (i < N) ix.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3);
  }
  return mesh(pos, uv, ix);
}
// Asfalto: fosco, sem brilho nem reflexo. As ruas se cruzam no mesmo plano: o estêncil garante uma só demão em cada ponto, na ordem de desenho
const grit = canvasTex(512, 512, (g, w, h) => { // brita: pedrinhas claras e escuras, em 2 m de rua
  g.fillStyle = '#a8a8a8'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26000; i++) { const v = Math.random() < 0.5 ? 40 + 60 * Math.random() : 190 + 65 * Math.random(), k = 1.5 + 3 * Math.random() ** 2; g.fillStyle = `rgba(${v},${v},${v},.75)`; g.fillRect(Math.random() * w, Math.random() * h, k, k * (0.6 + 0.6 * Math.random())); }
}); grit.colorSpace = THREE.NoColorSpace;
const gritty = v => { const t = grit.clone(); t.repeat.set(8, v); return { bumpMap: t, bumpScale: 0.35, aoMap: t, aoMapIntensity: 1 }; }; // v = repetições ao longo do desenho da pista
const roadMat = (map, v = 36, k = 0.8) => grain(damp(new THREE.MeshLambertMaterial({ map, ...gritty(v), color: new THREE.Color(1.35, 1.35, 1.35), transparent: true, side: THREE.DoubleSide, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp })), grit, k);

// Montar a cidade leva alguns segundos. A garagem não espera: a cidade é feita aos pedaços, com a tela livre entre um e outro.
// Devolve logo o que os outros guardam (pontos, luzes, ar); o resto chega com "ready". rush() = alguém está esperando: sem pausas
export function createScenery(scene, first) { // first = o que vem antes: o primeiro carro na garagem
  let since = performance.now(), hurry = false; let steps = 0; const breathe = () => (out.onstep?.(++steps), hurry) || performance.now() - since < 10 ? null : new Promise(r => { const go = () => { since = performance.now(); r(); }; document.hidden ? setTimeout(go) : requestAnimationFrame(() => setTimeout(go)); });
  const out = { spots: [{ home: true, at: HOME, name: 'Boxe 9', color: '#ffc53d' }, ...EVENTS.map(e => ({ event: e, at: e.at, name: typeOf(e).name, color: typeOf(e).color })), ...ESCAPES], gates: {}, lamps: [], air: {}, rush: () => { hurry = true; } };
  out.ready = first.then(() => build(scene, out, breathe)).then(more => Object.assign(out, more)); return out;
}
async function build(scene, { spots, gates, lamps, air }, breathe) {
  let built; const whole = new Promise(r => { built = r; }), hold = v => whole.then(() => v); // o que vem de arquivo espera a cidade inteira: usa as listas prontas
  const hemi = air.hemi = new THREE.HemisphereLight(0xb4b8dc, 0x30203a, 0.6); scene.add(hemi); // air = o que o tempo muda (clima.js)
  const moonlight = new THREE.DirectionalLight(0xc4cff2, 1.25), MOONDIR = new THREE.Vector3(0.45, 0.75, -0.6).normalize(); scene.add(moonlight, moonlight.target); // dá volume a morros, prédios e carros
  // Prédio não faz sombra: ela cobriria a rua inteira, que na verdade é clara por causa dos postes
  // Sombra da lua: um quadrado de 2 x BOX metros que anda com o carro. A borda macia tem uns 3 pontos do mapa
  const BOX = 55, moon0 = moonlight.shadow; Object.assign(moon0.camera, { left: -BOX, right: BOX, top: BOX, bottom: -BOX, near: 1, far: 260 }); moonlight.castShadow = true; moon0.bias = -0.0006; moon0.normalBias = 0.06;
  const side0 = new THREE.Vector3(), up0 = new THREE.Vector3(), spot0 = new THREE.Vector3(); air.turn = (x, y, z) => { MOONDIR.set(x, y, z).normalize(); side0.set(0, 1, 0).cross(MOONDIR).normalize(); up0.copy(MOONDIR).cross(side0); }; air.turn(0.45, 0.75, -0.6); // de onde vem a luz: lua ou sol
  function shadow(x, z, h, y = 0) { // o quadrado anda de ponto em ponto do mapa: sem isso a borda da sombra ferve
    const p = spot0.set(x + Math.sin(h) * 38, y, z + Math.cos(h) * 38), k = 2 * BOX / moon0.mapSize.x, snap = a => p.addScaledVector(a, Math.round(p.dot(a) / k) * k - p.dot(a)); snap(side0); snap(up0);
    moonlight.target.position.copy(p); moonlight.position.copy(p).addScaledVector(MOONDIR, 130);
  }
  moon0.radius = SOFT; air.sky = createSky(scene); air.moonlight = moonlight;
  const adder = to => (geo, mat, { order } = {}) => { const m = new THREE.Mesh(geo, mat); if (order) m.renderOrder = order; to.add(m); return m; };
  const add = adder(scene), marked = relief(roadMat(tex('pista')), 0.3, { top: 0.13 }), plain = relief(roadMat(tex('cruzamento'), 8), 0.3, { top: 0.13 }); // rachaduras afundam; a tinta das faixas não vira degrau
  const ground = add(new THREE.PlaneGeometry(8000, 8000).rotateX(-Math.PI / 2).translate(CX, -0.02, CZ - 100), new THREE.MeshLambertMaterial({ color: 0x3a3b43, transparent: true, map: canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#a0a0a0'; g.fillRect(0, 0, w, h); for (let i = 0; i < 14000; i++) { const v = Math.random() < 0.5 ? 20 : 235; g.fillStyle = `rgba(${v},${v},${v},.14)`; g.fillRect(Math.random() * w, Math.random() * h, 2 + 3 * Math.random(), 2); } g.strokeStyle = 'rgba(20,20,24,.4)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); }) }), { order: 1 });
  air.ground = ground.material; Object.assign(ground.material, { emissive: new THREE.Color(0x44454f), emissiveMap: ground.material.map }); // terreno vazio à noite: concreto escuro, não um buraco preto
  ground.material.map.repeat.set(800, 800);
  ground.material.depthWrite = false;

  // ---------- Ruas ----------
  const dirs = STREETS.map(s => { const l = Math.hypot(s[2] - s[0], s[3] - s[1]); return { s, l, t: [(s[2] - s[0]) / l, (s[3] - s[1]) / l], h: Math.atan2(s[2] - s[0], s[3] - s[1]) }; });
  const at = (d, k) => [d.s[0] + d.t[0] * k, d.s[1] + d.t[1] * k];
  const strip = (d, a, b, o1, o2, y = 0) => { const n = [d.t[1], -d.t[0]], p = [a, b].flatMap(k => [o1, o2].map(o => { const [x, z] = at(d, k); return [x + n[0] * o, y, z + n[1] * o]; })); return mesh(p.flat(), [0, a / 76, 1, a / 76, 0, b / 76, 1, b / 76], [0, 2, 1, 1, 2, 3]); };
  const plainGeo = [], stripes = [], signals = []; // signals = [objeto, cruzamento x, z, sentido de quem vem]
  for (const v of dirs.filter(d => d.t[0] === 0)) for (const h of dirs.filter(d => d.t[1] === 0)) {
    const x = v.s[0], z = h.s[1], kv = z - v.s[1], kh = x - h.s[0];
    if (kv < 0 || kv > v.l || kh < 0 || kh > h.l) continue;
    for (const [d, k] of [[v, kv], [h, kh]]) for (const s of [1, -1]) if (k + s * 20 > 0 && k + s * 20 < d.l) { // faixa de pedestres
      const g = strip(d, k + s * 10.2, k + s * 13, -7, 7, 0.012); g.attributes.uv.array.set([0, 0, 1, 0, 0, 1, 1, 1]); stripes.push(g);
    }
    // quem chega: semáforo no cruzamento, placa de pare na rua que termina em outra
    const ways = [[v, kv, 1], [v, kv, -1], [h, kh, 1], [h, kh, -1]].filter(([d, k, s]) => s > 0 ? k > 20 : k < d.l - 20);
    plainGeo.push((ways.length > 2 ? new THREE.PlaneGeometry(2 * W, 2 * W) : new THREE.CircleGeometry(W, 40)).rotateX(-Math.PI / 2).translate(x, 0, z)); // onde só duas pontas se encontram, a quina de fora é redonda
    for (const [d, k, s] of ways) if (ways.length === 4 || ways.length === 3 && !ways.some(o => o[0] === d && o[2] === -s)) {
      const t = [d.t[0] * s, d.t[1] * s]; signals.push([ways.length === 4 ? 'semaforo' : 'pare', x, z, t]);
    }
  }
  add(mergeGeometries(plainGeo), plain, { order: 2.1 });
  for (const link of [0, 1]) add(mergeGeometries(dirs.filter(d => !!d.s[5] === !!link).map(d => strip(d, 0, d.l, W, -W))), marked, { order: link ? 2.35 : 2.2 }); // as ligações da Via Expressa vêm depois: a faixa pintada da Orla e da Serra continua inteira
  // Paralelepípedo só no Centro Histórico: o circuito dele também usa um pedaço de avenida
  const stone = Object.assign(roadMat(tex('pedra'), 36, 0.25), { color: new THREE.Color(1.35, 1.3, 1.3), bumpScale: 0.7 }); stone.bumpMap = stone.map; stone.aoMap = null; relief(stone, 0.25);
  // Na cidade, onde o circuito só corta a esquina de uma rua, o asfalto fica sem faixas pintadas
  const off0 = (x, z) => Math.min(...STREETS.map(q => Math.hypot(x - Math.min(Math.max(x, Math.min(q[0], q[2])), Math.max(q[0], q[2])), z - Math.min(Math.max(z, Math.min(q[1], q[3])), Math.max(q[1], q[3])))));
  const road = (id, to, order, city) => {
    const t = trackBy(id), g = ribbon(t, () => [t.wall, 0], () => [-t.wall, 0]), kind = t.pts.map(([x, z]) => t.wall > W ? plain : id === 'historico' && x < -208 ? stone : city && z > -519 && z < 699 && off0(x, z) < W + 6 ? plain : marked);
    for (const m of new Set(kind)) { const part = g.clone(); part.setIndex([...g.index.array].filter((_, k) => kind[Math.floor(k / 6)] === m)); if (m !== marked) part.attributes.uv.array.forEach((v, k, a) => { a[k] = v * (m === stone ? (k % 2 ? 76 / 8.3 : 2) : k % 2 ? 76 / (2 * W) : t.wall / W); }); to(part, m, { order }); }
  };
  for (const id in CIRCUITS) road(id, add, 2.3, true); // diagonais e esquinas arredondadas
  add(mergeGeometries(stripes), basic(0xffffff, { map: tex('faixa'), transparent: true, opacity: 0.75, depthWrite: false }), { order: 3 });

  // ---------- Beira das ruas: calçada na cidade, guarda-corpo na Serra. O contorno vem de cidade.js ----------
  const B = W, DEEP = 2.3, free = (x, z) => edge(x, z).d > B - 0.01;
  // Becos: um trecho reto de cada vez, no mesmo formato das ruas
  const ways = ALLEYS.flatMap(a => a.slice(1).map((q, i) => { const s = [...a[i], ...q], l = Math.hypot(s[2] - s[0], s[3] - s[1]); return { s, l, t: [(s[2] - s[0]) / l, (s[3] - s[1]) / l] }; })), narrow = (x, z) => (nearest(x, z).s?.[4] ?? 0) < -4;
  const chains = [...dirs.map(d => { const n = Math.ceil(d.l / 3.5), nor = [d.t[1], -d.t[0]]; return { n, pts: Array.from({ length: n + 1 }, (_, i) => at(d, d.l * i / n)), nor: () => nor, tan: () => d.t }; }),
    ...Object.keys(CIRCUITS).map(id => { const t = trackBy(id); return { n: t.N, b: t.wall, pts: [...t.pts, t.pts[0]], nor: i => t.nor[i % t.N], tan: i => t.tan[i % t.N] }; }),
    ...ways.map(d => { const n = Math.ceil(d.l / 3.5), nor = [d.t[1], -d.t[0]]; return { n, b: LANE, pts: Array.from({ length: n + 1 }, (_, i) => at(d, d.l * i / n)), nor: () => nor, tan: () => d.t }; }),
    ...RAMPS.map(p => { const tan = i => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }; return { n: p.length - 1, pts: p, tan, nor: i => { const t = tan(i); return [t[1], -t[0]]; } }; })];
  const chainOf = id => chains[dirs.length + Object.keys(CIRCUITS).indexOf(id)];
  const off = (c, i, o) => { const n = c.nor(i), p = c.pts[i]; return [p[0] + n[0] * o, p[1] + n[1] * o]; };
  const curb = [], walk = [], rail = [], posts = [], cats = [], jersey = [];
  // Alças de acesso da Via Expressa e a pintura dela: três faixas para cada lado
  await breathe();
  const highway = trackBy('via'), belt = chainOf('via');
  add(mergeGeometries(chains.slice(-RAMPS.length).map(c => mesh(c.pts.flatMap((_, i) => [W, -W].flatMap(o => { const [x, z] = off(c, i, o); return [x, 0, z]; })), c.pts.flatMap((p, i) => [0, i * 0.22, 1, i * 0.22]), c.pts.slice(1).flatMap((_, i) => [2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3])))), plain, { order: 2.36 });
  { const paint = [[], []], bar = (out, i, o, w, a = 0, b = 1) => { const at = (f, q) => { const p = off(belt, i, o + q), r = off(belt, i + 1, o + q); return [p[0] + (r[0] - p[0]) * f, 0.012, p[1] + (r[1] - p[1]) * f]; }, [p, q, r, s] = [at(a, w), at(b, w), at(a, -w), at(b, -w)]; out.push(...p, ...q, ...r, ...r, ...q, ...s); };
    for (let i = 0; i < belt.n; i++) {
      for (const o of [0.17, -0.17]) bar(paint[1], i, o, 0.07);
      if (i % 3 === 0) for (const o of [4, 8, -4, -8]) bar(paint[0], i, o, 0.08);
      for (const o of [1, -1]) if (edge(...off(belt, i, o * (belt.b + 0.3))).d > W && edge(...off(belt, i + 1, o * (belt.b + 0.3))).d > W) bar(paint[0], i, o * highway.half, 0.1); // sem linha na boca das alças
    }
    paint.forEach((p, k) => add(mesh(p, p.flatMap((_, i) => i % 3 ? [0] : []), p.flatMap((_, i) => i % 3 ? [] : [i / 3])), basic(k ? 0xc79a2a : 0xc4c7d0, { transparent: true, opacity: 0.75, depthWrite: false }), { order: 3 })); }
  const shore = chainOf('orla'), SAND = -500; // Orla: o mar fica à esquerda de quem segue o circuito
  const loop = shore.pts, inside = (x, z) => loop.reduce((q, b, i) => { const a = loop[i ? i - 1 : loop.length - 1]; return (a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0] ? !q : q; }, false);
  await breathe();
  const kerb = curbs(), patch = { p: [], u: [] }, lay = (...q) => { for (const [x, z] of q) { patch.p.push(x, 0, z); patch.u.push(x / (2 * W), z / (2 * W)); } };
  for (const [x, z, k] of kerb.fill) lay([x, z], [x, z + k], [x + k, z], [x + k, z], [x, z + k], [x + k, z + k]);
  await breathe();
  for (const ring of kerb.loops) { // o mesmo contorno que segura o carro
    const n = ring.length, dir = i => { const a = ring[i % n], b = ring[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l, l]; }; // aponta para a calçada
    const wide = ring.map((p, i) => { // ponta de fora da calçada, na bissetriz; mais curta se o quarteirão for estreito
      const a = dir(i + n - 1), b = dir(i), k = 1 / Math.max(0.5, 1 + a[0] * b[0] + a[1] * b[1]), v = [(a[0] + b[0]) * k, (a[1] + b[1]) * k]; let d = narrow(...p) ? 0.9 : DEEP;
      while (d > 0.3 && edge(p[0] + v[0] * d, p[1] + v[1] * d).d < W + d * 0.6) d -= 0.2; return [p[0] + v[0] * d, p[1] + v[1] * d]; });
    let tick = 0, run = 0;
    for (let i = 0; i < n; i++) {
      const a = ring[i], b = ring[(i + 1) % n], A = wide[i], Z = wide[(i + 1) % n], l = dir(i)[2], hills = Math.max(a[1], b[1]) > SERRA - 5, m = Math.ceil(l / (hills ? 3.5 : 12)), mix = (u, v, f) => [u[0] + (v[0] - u[0]) * f, u[1] + (v[1] - u[1]) * f];
      if (Math.max(edge(...a).raw, edge(...b).raw) > W + 0.01) { const [x, z] = dir(i), q = [a, b, b, a].map((p, k) => k < 2 ? p : [p[0] - x * 3, p[1] - z * 3]); lay(q[0], q[1], q[2], q[0], q[2], q[3]); const [u, v] = dir(i + 1); lay(b, [b[0] - x * 3, b[1] - z * 3], [b[0] - u * 3, b[1] - v * 3]); } // a cunha fecha o vão que as faixas deixam ao abrir em leque
      if (Math.min(a[0], b[0]) > -165.4 && Math.max(a[0], b[0]) < -145 && Math.abs(a[1] - HOME[1]) < 9) continue; // dentro da garagem não há meio-fio
      if (edge((a[0] + b[0]) / 2, (a[1] + b[1]) / 2).d < W - 0.1) continue; // pé de rampa: a rua segue para o viaduto
      if (['Via Expressa', 'Autódromo'].includes(district((a[0] + b[0]) / 2, (a[1] + b[1]) / 2))) { // mureta de concreto com refletores
        const [x, z] = dir(i), w = (p, o, y) => [p[0] + x * o, y, p[1] + z * o], u = dir(i + n - 1), v = dir(i + 1), A1 = [(x + u[0]) / 2, (z + u[1]) / 2], B1 = [(x + v[0]) / 2, (z + v[1]) / 2], A2 = [a[0] + A1[0] * 0.4, 0.85, a[1] + A1[1] * 0.4], B2 = [b[0] + B1[0] * 0.4, 0.85, b[1] + B1[1] * 0.4];
        const face4 = (p, q, r, s) => jersey.push(...p, ...q, ...r, ...r, ...q, ...s); face4(w(a, 0, 0), w(b, 0, 0), w(a, 0, 0.85), w(b, 0, 0.85)); face4(w(a, 0, 0.85), w(b, 0, 0.85), A2, B2); face4(A2, B2, [A2[0], 0, A2[2]], [B2[0], 0, B2[2]]);
        for (run += l; run > 9; run -= 9) { const f = (run - 9) / l; cats.push(new THREE.BoxGeometry(0.1, 0.1, 0.1).translate(b[0] + (a[0] - b[0]) * f + x * 0.2, 0.92, b[1] + (a[1] - b[1]) * f + z * 0.2)); }
        continue;
      }
      for (let k = 0; k < m; k++, tick++) {
        const p = mix(a, b, k / m), q = mix(a, b, (k + 1) / m), P = mix(A, Z, k / m), Q = mix(A, Z, (k + 1) / m);
        const quad = (out, y0, y1) => out.push(p[0], y0, p[1], q[0], y0, q[1], p[0], y1, p[1], p[0], y1, p[1], q[0], y0, q[1], q[0], y1, q[1]);
        if (district((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) !== 'Serra') { quad(curb, 0, 0.26); if (Math.max(p[1], q[1]) < SAND + 1 && !inside(...p)) continue; for (const v of [p, q, P, P, q, Q]) walk.push(v[0], 0.26, v[1]); continue; }
        quad(rail, 0.44, 0.76); if (l / m < 1.5 && tick % 2) continue;
        posts.push(new THREE.BoxGeometry(0.1, 0.78, 0.1).translate(p[0] + (P[0] - p[0]) * 0.03, 0.39, p[1] + (P[1] - p[1]) * 0.03));
        if (tick % 3 === 0) cats.push(new THREE.BoxGeometry(0.08, 0.08, 0.08).translate(p[0], 0.83, p[1]));
      }
    }
  }
  // Chão dos becos: asfalto liso na cidade, pedra no Centro Histórico, terra na Serra; no meio, a canaleta da chuva
  await breathe();
  { const floor = { asfalto: patch, pedra: { p: [], u: [] }, terra: { p: [], u: [] } }, drain = [], kindOf = (x, z) => ({ Serra: 'terra', 'Centro Histórico': 'pedra' })[district(x, z)] ?? 'asfalto';
    const pave = (kind, list) => { const f = floor[kind], k = kind === 'pedra' ? 8.3 : kind === 'terra' ? 6 : 2 * W; for (const [x, z] of list) { f.p.push(x, 0, z); f.u.push(x / k, z / k); } };
    for (const d of ways) {
      const [a, b] = [at(d, 0), at(d, d.l)], n = [d.t[1], -d.t[0]], q = (p, o) => [p[0] + n[0] * o, p[1] + n[1] * o], kind = kindOf(...at(d, d.l / 2)), box = (o, p0 = a, p1 = b) => [q(p0, o), q(p0, -o), q(p1, o), q(p1, o), q(p0, -o), q(p1, -o)];
      pave(kind, box(LANE)); for (const p of [a, b]) if (narrow(...p)) for (let i = 0; i < 20; i++) { const c = f => [p[0] + LANE * Math.sin(f * Math.PI / 10), p[1] + LANE * Math.cos(f * Math.PI / 10)]; pave(kind, [p, c(i), c(i + 1)]); } // junta redonda nas curvas
      if (kind === 'asfalto') { const cut = p => nearest(...p).s?.[4] < -4 ? 0 : W + 3; for (const [x, z] of box(0.28, at(d, cut(a)), at(d, d.l - cut(b)))) drain.push(x, 0.012, z); }
    }
    const sheet = (f, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(f.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(f.u, 2)); g.computeVertexNormals(); add(g, mat, { order: 2.38 }); };
    sheet(floor.pedra, stone); sheet(floor.terra, Object.assign(roadMat(canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#6d5a43'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const v = Math.random(); g.fillStyle = v < 0.5 ? 'rgba(40,28,18,.25)' : 'rgba(190,165,130,.2)'; g.fillRect(Math.random() * w, Math.random() * h, 2 + 5 * v, 2 + 4 * Math.random()); } }), 8), { color: new THREE.Color(1, 1, 1) }));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(drain, 3)); add(g, basic(0x07080c, { transparent: true, opacity: 0.45, depthWrite: false }), { order: 3 }); }
  const soup = pos => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  { const g = soup(patch.p); g.setAttribute('uv', new THREE.Float32BufferAttribute(patch.u, 2)); g.computeVertexNormals(); add(mergeGeometries([g, new THREE.CircleGeometry(W + 1, 40).rotateX(-Math.PI / 2).translate(PLAZA[0], 0, PLAZA[1]).toNonIndexed()]), plain, { order: 2.4 }); } // asfalto das esquinas arredondadas; o estêncil só deixa pintar onde não havia rua
  { const g = soup(jersey); g.computeVertexNormals(); add(g, new THREE.MeshLambertMaterial({ color: 0x9a9da6, emissive: 0x15161b, side: THREE.DoubleSide })); }
  add(soup(curb), basic(0x4c4f5e)); add(soup(rail), basic(0x4d5564)); add(mergeGeometries(posts), basic(0x23262f)); add(mergeGeometries(cats), basic(new THREE.Color(2.2, 0.9, 0.12))); // olhos de gato: mostram a curva de longe
  await breathe();
  const slabs = soup(walk); slabs.setAttribute('uv', new THREE.Float32BufferAttribute(walk.flatMap((v, i) => i % 3 === 0 ? [v / 4, walk[i + 2] / 6] : []), 2)); slabs.computeVertexNormals(); // pela posição no mundo: trechos sobrepostos casam
  add(slabs, relief(damp(new THREE.MeshLambertMaterial({ map: tex('calcada'), color: new THREE.Color(1.5, 1.5, 1.75), side: THREE.DoubleSide }), 0, 0.68), 0.11));

  await breathe();
  // ---------- Orla: calçadão, areia, espuma e mar ----------
  const PROM = 7, GATE = STREETS.find(s => s[5] && s[3] < ORLA)[0], coast = shore.pts.map((p, i) => i).filter(i => i < shore.n && shore.pts[i][1] < SAND), i0 = coast[0], i1 = coast.at(-1) + 1;
  const beach = i => 3 + 17 * Math.min(1, (SAND - shore.pts[i][1]) / 70) + 3 * Math.sin(i * 0.11); // largura da areia
  const side2 = (a, b, u, v) => { // faixa do lado do mar entre dois perfis [distância da rua, altura]
    const pos = [], uv = [], spot = (i, q) => { const [o1, y1] = a(i), [o2, y2] = b(i), [x, z] = off(shore, i, B + o1 + (o2 - o1) * q); return [x, y1 + (y2 - y1) * q, z]; };
    for (let i = i0; i < i1; i++) {
      const gate = Math.abs(shore.pts[i][0] - GATE) < 28, n = gate ? 6 : 1, m = gate ? Math.ceil((b(i)[0] - a(i)[0]) / 0.6) : 1; // na boca da ligação com a Via Expressa, em pedacinhos recortados pelo meio-fio
      const at = (j, k) => { const f = j / n, p = spot(i, k / m), r = spot(i + 1, k / m), c = p.map((v, q) => v + (r[q] - v) * f); if (gate) { const e = edge(c[0], c[2]); if (Math.abs(e.d - W) < 0.5) { c[0] += e.nx * (W - e.d); c[2] += e.nz * (W - e.d); } } return c; };
      for (let j = 0; j < n; j++) for (let k = 0; k < m; k++) {
        const c = [[j, k], [j + 1, k], [j, k + 1], [j + 1, k + 1]], p = c.map(q => at(...q)); if (gate && edge((p[0][0] + p[3][0]) / 2, (p[0][2] + p[3][2]) / 2).d < W) continue;
        for (const t of [[0, 1, 2], [2, 1, 3]]) { const [A, C, D] = t.map(q => p[q]); if (Math.abs((C[0] - A[0]) * (D[2] - A[2]) - (C[2] - A[2]) * (D[0] - A[0])) < 1e-3) continue; // encostado no meio-fio pode sobrar um triângulo sem área
          for (const q of t) { pos.push(...p[q]); uv.push(c[q][1] / m * u, (i - i0 + c[q][0] / n) * 3.07 / v); } }
      }
    }
    return mesh(pos, uv, pos.flatMap((_, i) => i % 3 ? [] : [i / 3]));
  };
  const wavy = canvasTex(256, 256, (g, w, h) => { // ondas de pedra portuguesa
    g.fillStyle = '#c9c6bd'; g.fillRect(0, 0, w, h); g.fillStyle = '#23242b';
    for (const x0 of [0, 128]) { g.beginPath(); for (let y = 0; y <= h; y += 4) g.lineTo(x0 + 34 + 26 * Math.sin(y / h * 6.283), y); for (let y = h; y >= 0; y -= 4) g.lineTo(x0 + 94 + 26 * Math.sin(y / h * 6.283), y); g.fill(); }
    for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},.10)`; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
  });
  add(side2(() => [0, 0.26], () => [PROM, 0.26], 2, 4), new THREE.MeshLambertMaterial({ map: wavy, side: THREE.DoubleSide }));
  const grain = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#c2a878'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const v = Math.random(); g.fillStyle = `rgba(${v < 0.5 ? '90,70,45' : '255,235,190'},.22)`; g.fillRect(Math.random() * w, Math.random() * h, 2 + v * 3, 2); } });
  add(side2(() => [PROM, 0.26], i => [PROM + beach(i), 0.08], 2, 11), new THREE.MeshLambertMaterial({ map: grain, side: THREE.DoubleSide }));
  // Mar: um só polígono da beira da areia até o horizonte
  const tide = Array.from({ length: i1 - i0 + 1 }, (_, k) => off(shore, i0 + k, B + PROM + beach(i0 + k))), last = tide.at(-1);
  const seaGeo = new THREE.ShapeGeometry(new THREE.Shape([...tide, [4000, last[1]], [4000, -3000], [-3600, -3000], [-3600, tide[0][1]]].map(p => new THREE.Vector2(...p)))).rotateX(Math.PI / 2);
  seaGeo.attributes.uv.array.forEach((v, i, a) => { a[i] = v / (i % 2 ? 22 : 60); });
  const ripples = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#10324a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { const v = Math.random(), x = Math.random() * w, y = Math.random() * h, l = 14 + 60 * Math.random(); g.fillStyle = v < 0.5 ? 'rgba(3,10,20,.45)' : `rgba(135,195,225,${0.08 + 0.34 * Math.random()})`; for (const dx of [0, -w]) g.fillRect(x + dx, y, l, 1.5 + 2 * Math.random()); } });
  const sea = add(seaGeo, basic(0xffffff, { map: ripples, transparent: true, opacity: 0.8, depthWrite: false }), { order: 1.1 }); air.sea = sea.material;
  const lace = canvasTex(64, 512, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { const x = 32 + 24 * (Math.random() + Math.random() - 1) + 6 * Math.sin(i), y = Math.random() * h; g.fillStyle = `rgba(225,240,250,${0.25 + 0.5 * Math.random()})`; g.beginPath(); g.ellipse(x, y, 1 + 3 * Math.random(), 2 + 6 * Math.random(), 0, 0, 7); g.fill(); } });
  const foam = add(side2(i => [PROM + beach(i) - 3.5, 0.13], i => [PROM + beach(i) + 2.5, 0.1], 1, 38), basic(0xffffff, { map: lace, transparent: true, depthWrite: false }), { order: 3 });
  // Rastro da lua: uma faixa de brilhos que sai de quem olha e aponta para ela
  for (const [x0, x1, z] of [[-3600, tide[0][0] + 1, tide[0][1]], [last[0] - 1, 4000, last[1]]]) { // fora da Orla a praia segue reta e passa por baixo da Via Expressa
    const flat = (z0, z1, map, u, order) => add(mesh([x0, 0, z0, x1, 0, z0, x0, 0, z1, x1, 0, z1], [0, x0 / u, 0, x1 / u, 1, x0 / u, 1, x1 / u], [0, 2, 1, 1, 2, 3]), Object.assign(basic(0xffffff, { map, transparent: true, depthWrite: false })), { order });
    flat(z + 12, z - 14, grain, 11, 1.15).material.color.setHex(0x5d584e); flat(z - 11, z - 17, lace, 38, 1.16);
  }
  const MOON = [420, 170, -1480], sparks = canvasTex(128, 1024, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { const x = 64 + 52 * (Math.random() + Math.random() - 1), l = 4 + 14 * Math.random(); g.fillStyle = `rgba(255,240,205,${(1 - Math.abs(x - 64) / 60) * Math.random()})`; g.fillRect(x - l / 2, Math.random() * h, l, 1 + 2 * Math.random()); } });
  const trail = add(mesh([-6, -0.012, 45, 6, -0.012, 45, -60, -0.012, 900, 60, -0.012, 900], [0, 0, 1, 0, 0, 5, 1, 5], [0, 2, 1, 1, 2, 3]), basic(0xffffff, { map: sparks, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), { order: 1.2 });
  air.trail = trail.material; trail.frustumCulled = false; trail.onBeforeRender = (_, __, cam) => { const p = cam.position; trail.position.set(p.x, 0, p.z); trail.rotation.y = air.way ? Math.atan2(...air.way) : Math.atan2(MOON[0] - p.x, Math.min(MOON[2], p.z - 780) - p.z); trail.scale.x = p.z < -430 ? 1 : 0; trail.updateMatrixWorld(); trail.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, trail.matrixWorld); };
  sea.onBeforeRender = () => { const t = performance.now() / 1000; ripples.offset.y = t * 0.012; sparks.offset.y = Math.floor(t * 5) * 0.137; foam.material.opacity = 0.5 + 0.35 * Math.sin(t * 0.9); };
  { const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(256, 256, (g, w) => { const q = g.createRadialGradient(128, 128, 30, 128, 128, 128); q.addColorStop(0, '#fff6dc'); q.addColorStop(0.14, '#6b6656'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, w, w); g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(128, 128, 32, 0, 7); g.fill(); }), blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    moon.position.set(...MOON); moon.scale.setScalar(260); scene.add(moon); moon.frustumCulled = false; air.moon = moon.material;
    moon.onBeforeRender = (_, __, cam) => { moon.position.z = Math.min(MOON[2], cam.position.z - 780); moon.updateMatrixWorld(); }; } // da ponte da Via Expressa, a lua continua longe

  await breathe();
  // ---------- Serra: morros que sobem a partir da pista, com pinheiros ----------
  const bends = trackBy('serra').pts.filter((_, i) => i % 2 === 0);
  await breathe();
  const pass = [...belt.pts.filter((p, i) => i % 2 && p[1] > 560).map(p => [...p, belt.b - W]), ...chains.flatMap(c => c.b ? [] : c.pts.filter(p => p[1] > 1300).map(p => [...p, 0])), ...chains.flatMap(c => c.b === LANE ? c.pts.filter(p => p[1] > SERRA).map(p => [...p, LANE - W]) : []),
    ...trackBy('autodromo').pts.filter((_, i) => i % 6 === 0).map(p => [...p, 48]), ...[1720, 1745, 1770].map(x => [x, 200, 12])]; // corte da Via Expressa, do acesso, dos atalhos e do autódromo
  // Terras novas: fora do anel da cidade o morro também vale ao sul da Serra, até a praia, e abre um vale embaixo de cada rodovia suspensa
  const cells = new Map(), cell = (a, b) => (a + 512) * 1024 + b + 512; for (const c of skyways) c.pts.forEach((p, i) => { if (i % 2) return; const k = cell(Math.floor(p[0] / 80), Math.floor(p[1] / 80)); cells.has(k) ? cells.get(k).push(p) : cells.set(k, [p]); });
  const closer = (p, x, z, off, d) => { const a = p[0] - x, b = p[1] - z, r = d + off; return a >= r || -a >= r || b >= r || -b >= r ? d : Math.min(d, Math.sqrt(a * a + b * b) - off); }; let hint = 0; // a menor distância até agora descarta quase todos os pontos sem fazer a conta
  const vale = (x, z) => { let d = 160; const a = Math.floor(x / 80), b = Math.floor(z / 80); for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const list = cells.get(cell(a + i, b + j)); if (list) for (const p of list) d = closer(p, x, z, 0, d); } return d; }, wild = x => Math.max(-x - 1000, x - 1720);
  const low = p => p[1] > SERRA ? 0 : 34, away = (x, z) => { if (within(x, z)) return -40; let d = closer(bends[hint], x, z, low(bends[hint]), 1e9); bends.forEach((p, i) => { const q = closer(p, x, z, low(p), d); if (q < d) { d = q; hint = i; } }); for (const p of pass) if (Math.abs(p[0] - x) < 260) d = closer(p, x, z, p[2], d); return Math.min(d - 13, vale(x, z) - 26, Math.max(z - 672, Math.min(z + 440, wild(x)))); };
  const hill = (x, z) => { const t = away(x, z); if (t <= 0) return t * 0.55; const top = 24 + 13 * Math.sin(x * 0.013 + 1) * Math.cos(z * 0.011) + 6 * Math.sin(x * 0.05 + z * 0.043) + 24 * Math.min(1, Math.max(0, wild(x) / 400)); return top * (1 - Math.exp(-0.55 * t / top)) + raise(x, z, t); };
  const FLOOR = -0.12, land = [], field = (GRID, X0, Z0, NX, NZ, skip) => { const ys = []; for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) ys.push(hill(X0 + i * GRID, Z0 + j * GRID));
  const tall = (i, j) => ys[Math.min(NZ, Math.max(0, j)) * (NX + 1) + Math.min(NX, Math.max(0, i))], corner = (i, j) => [X0 + i * GRID, tall(i, j), Z0 + j * GRID, (tall(i - 1, j) - tall(i + 1, j)) / (2 * GRID), (tall(i, j - 1) - tall(i, j + 1)) / (2 * GRID)]; // e a inclinação, para a luz correr macia
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) if (!skip?.(X0 + i * GRID, Z0 + j * GRID)) for (const tri of [[corner(i, j), corner(i, j + 1), corner(i + 1, j)], [corner(i + 1, j), corner(i, j + 1), corner(i + 1, j + 1)]]) {
    const cut = (y0, side) => { const out = []; tri.forEach((a, k) => { const b = tri[(k + 1) % 3], A = a[1] >= y0 === side, B = b[1] >= y0 === side; if (A) out.push(a); if (A !== B) { const f = (a[1] - y0) / (a[1] - b[1]); out.push(a.map((v, q) => v + (b[q] - v) * f)); } }); return out; }, put = p => { for (let k = 2; k < p.length; k++) land.push(p[0], p[k - 1], p[k]); };
    if (tri.some(p => rise(p[0], p[2]) > 0.03)) { put(cut(FLOOR, true)); put(cut(FLOOR, false).map(([x, , z]) => [x, FLOOR, z, 0, 0])); } // na Serra o chão continua embaixo da pista: é ele que tapa o que está atrás de uma lombada
    else put(cut(0, true)); // no resto, só a parte acima do chão
  } };
  field(9, -1028, 660, 306, 130); await breathe(); field(15, -2740, -445, 117, 140, (x, z) => x > -1028 && z > 660); await breathe(); field(15, 1711, -445, 117, 130, (x, z) => x < 1711 && z > 660);
  const WOODS = ['abeto', 'pinho', 'betula', 'abeto', 'pinheiroalto', 'bordo', 'abeto2', 'pinho', 'betula2', 'carvalho2', 'abeto', 'betulaouro'], BRUSH = ['moita', 'azevinho', 'moitapinho', 'moita', 'mudinha'];
  const { piece, street, load } = createPieces((...a) => copies(...a));
  const shedding = []; // árvores que soltam folha (voando.js): [x, y, z, altura, cor]
  const plants = {}, grow = (kind, x, y, z, a, b) => { if (!roofed(x, z, 99) && !covered(x, z, 4)) (plants[kind] ??= []).push([x, y, z, rnd2(0, 6.283), rnd2(a, b)]); }, plant = (kind, x, y, z, a, b, sure) => { if (sure || !roofed(x, z, 99) && !covered(x, z, 4)) (plants[kind] ??= []).push([x, y, z, rnd(0, 6.283), rnd(a, b)]); }; // [x, y, z, giro, tamanho] por espécie
  // O pico do letreiro: mata em toda a encosta; na frente das letras, só onde a copa não tapa a vista de quem está na avenida 640
  const sign = createSign({ add, hill, canvasTex });
  const crest = hill(PEAK[0], 838); for (let i = 0; i < 1500; i++) { const x = PEAK[0] + rnd2(-300, 300), z = PEAK[1] + rnd2(-200, 150), y = hill(x, z), front = Math.abs(x - PEAK[0]) < 165 && z < 852, room = (crest + 2) * (z - 640) / 198 - y; if (y < 3 || front && room < 4) continue; if (front && room < 17) grow(pick2(BRUSH), x, y - 0.25, z, 0.3, 0.6); else grow(pick2(WOODS), x, y - 0.3, z, 0.7, 1.15); }
  await breathe();
  createHighways({ add, basic, additive, canvasTex, asphalt: plain, marks: marked, land, plant, pick, rnd });
  await breathe();
  for (const c of skyways) for (let q = 0; q < c.n * 3; q++) { const i = Math.floor(q / 3), p = c.pts[i], o = (rnd() < 0.5 ? -1 : 1) * rnd(28, q % 3 ? 70 : 125), n = c.nor(i), x = p[0] + n[0] * o, z = p[1] + n[1] * o; if (wild(x) < 0) continue; const y = hill(x, z); if (y > 0.5) plant(pick(WOODS), x, y - 0.3, z, 0.7, 1.2); }
  await breathe();
  const landGeo = soup([]), LP = [], LN = [], LU = [], LC = [], mixC = new THREE.Color(), GRASS = new THREE.Color(0x6f8a4c), DARKER = new THREE.Color(0x3f6045), ROCK = new THREE.Color(0x8b8580), EARTH = new THREE.Color(0x7c6a50);
  await breathe();
  for (const [x, y, z, sx, sz] of land) { const l = Math.hypot(sx, 1, sz), k = Math.sin(x * 0.031 + 2 * Math.sin(z * 0.017)) * Math.cos(z * 0.027) * 0.5 + 0.5, steep = 1 - 1 / l; mixC.copy(GRASS).lerp(DARKER, k).lerp(ROCK, Math.min(1, Math.max(0, (steep - 0.085) * 14))).lerp(EARTH, Math.max(0, 1 - y / 1.6) * 0.85); LP.push(x, y, z); LN.push(sx / l, 1 / l, sz / l); LU.push(x / 7, z / 7); LC.push(mixC.r, mixC.g, mixC.b); }
  for (const [k, v, n] of [['position', LP, 3], ['normal', LN, 3], ['uv', LU, 2], ['color', LC, 3]]) landGeo.setAttribute(k, new THREE.Float32BufferAttribute(v, n));
  await breathe();
  const turf = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { const x = Math.random() * w, y = Math.random() * h, r = 30 + 70 * Math.random(), v = Math.random() < 0.5 ? 40 : 235; for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { const q = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); q.addColorStop(0, `rgba(${v},${v},${v},.20)`); q.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = q; g.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r); } } for (let i = 0; i < 26000; i++) { const v = Math.random() < 0.5 ? 20 : 245; g.fillStyle = `rgba(${v},${v},${v * 0.9},.26)`; g.fillRect(Math.random() * w, Math.random() * h, 1.5, 3 + 7 * Math.random()); } });
  add(landGeo, keen(slope(new THREE.MeshLambertMaterial({ map: turf, vertexColors: true, color: new THREE.Color(2.3, 2.3, 2.5) })), 66)); // 66 = mais alto que qualquer outro morro
  await breathe();
  // Mata fechada: por cima do que já havia, mais árvores ao fundo, moitas na beira da pista, pedras e troncos caídos
  const thicket = (pts, side, n, near, far) => { for (let i = 0; i < pts.length * n; i++) {
    const [px, pz] = pts[i % pts.length], a = rnd2(0, 6.283), low = i % 3 === 0, r = side + (low ? rnd2(near, near + 14) : near + 5 + (far - near) * rnd2() ** 1.4), x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r, y = hill(x, z); if (y < 0.4) continue;
    if (low) grow(pick2(BRUSH), x, y - 0.25, z, 0.2, 0.45); else grow(pick2(WOODS), x, y - 0.3, z, 0.65, 1.2);
    if (i % 23 === 0 && edge(x + 3, z).d > W + 6) grow('tronco', x + 3, hill(x + 3, z) - 0.1, z, 0.7, 1.1); if (i % 41 === 0) grow('morta', x - 4, hill(x - 4, z) - 0.3, z, 0.6, 1);
    if (i % 17 === 0) { const k = rnd2(0.45, 1), X = x + 5, Y = hill(X, z); if (Y > 1.2) piece(pick2(['rochas', 'rochas2', 'rochas2']), X, Y - 1.1 * k, z, rnd2(0, 6), k); }
  } };
  thicket(bends.filter(p => p[1] > SERRA), 0, 9, 14, 95); thicket(belt.pts.filter(p => p[1] > SERRA), belt.b, 4, 4, 80); for (const c of skyways) thicket(c.pts.filter(p => wild(p[0]) > 0), 26, 3, 3, 110);
  for (let i = 0; i < bends.length * 9; i++) { const p = bends[i % bends.length], a = rnd(0, 6.283), r = rnd(15, 75), x = p[0] + Math.cos(a) * r, z = p[1] + Math.sin(a) * r, y = hill(x, z); if (p[1] > SERRA && y > 0.5) { const k = i % 7; k === 6 ? plant('moita', x, y - 0.2, z, 0.25, 0.5) : plant(WOODS[i % WOODS.length], x, y - 0.3, z, 0.7, 1.15); } }
  for (let i = 0; i < belt.n; i++) { // Via Expressa: mata nos morros, árvores soltas no plano
    const a = i % 2 ? 1 : -1, o = a * rnd(belt.b + 6, belt.b + 62), [x, z] = off(belt, i, o), y = z > SERRA ? hill(x, z) : 0; if (z < ORLA + 12 || edge(x, z).d < W + 5) continue;
    if (y > 0.5) plant(pick(WOODS), x, y - 0.3, z, 0.7, 1.15); else if (z < SERRA && i % 3 === 0) plant(pick(['bordo', 'carvalho2', 'betula']), x, -0.1, z, 0.8, 1.2);
  }
  // Muitas cópias do mesmo objeto numa só chamada: [x, y, z, giro, tamanho]
  // Com reach, só as cópias a menos de reach metros são desenhadas. Em qualidade menor, tudo some mais perto. Fora da câmera, só fica o que ainda joga sombra para dentro dela
  const nearby = [], sights = []; let detail = 1, px = Infinity, pz = 0, warm = 0; const some = n => n > 0 || warm < 3; // lote vazio nem é desenhado; nas primeiras vezes vai assim mesmo, para o material ficar pronto antes da corrida
  const view = createView(-2), look = cam => { const a = moonlight.position, b = moonlight.target.position; view.light(a.x - b.x, a.y - b.y, a.z - b.z); if (view.aim(cam)) for (const f of sights) f(); }; scene.userData.look = look; // a foto do reflexo também usa
  scene.onBeforeRender = (_, __, cam) => { const { x, z } = cam.position; if (Math.hypot(x - px, z - pz) >= 5) { px = x; pz = z; warm++; const k = 0.4 + 0.6 * detail; for (const f of nearby) f(x, z, k); view.reset(); } look(cam); }; // só refaz a conta quando a câmera andou ou girou
  const CAST = 105; // metros: além disso a cópia aparece, mas não entra no mapa de sombra
  const send = (a, n) => { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; };
  const placed = [], copies = (geo, mat, flat, reach = Infinity) => { const list = flat.map(([x, y, z, ...more]) => [x, y + rise(x, z), z, ...more]); placed.push([geo, list]); const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(); list.forEach(([x, y, z, turn, k = 1], i) => { o.position.set(x, y, z); o.rotation.y = turn; o.scale.setScalar(k); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.frustumCulled = false; scene.add(m);
    geo.boundingSphere ?? geo.computeBoundingSphere(); const { center: c, radius } = geo.boundingSphere, R = radius + Math.hypot(c.x, c.z), all = m.instanceMatrix.array.slice(), out = new Uint32Array(list.length), herd = view.flock(new Float32Array(list.flatMap(([x, y, z, , k = 1]) => [x, y + c.y * k, z, R * k]))); let tint = null, close = 0, n = 0;
    nearby.push((x, z, k) => { const max = reach * k; herd.near(x, z, m.castShadow ? Math.min(CAST, max) : 0, max); });
    sights.push(() => {
      tint ??= m.instanceColor?.array.slice() ?? null; [close, n] = herd.seen(out); const to = m.instanceMatrix.array, hue = m.instanceColor?.array; // primeiro as que fazem sombra
      for (let q = 0; q < n; q++) { const a = out[q] * 16, b = q * 16; for (let j = 0; j < 16; j++) to[b + j] = all[a + j]; if (tint) for (let j = 0; j < 3; j++) hue[q * 3 + j] = tint[out[q] * 3 + j]; }
      m.count = n; m.visible = some(n); if (n) { send(m.instanceMatrix, n); if (tint) send(m.instanceColor, n); }
    });
    m.castShadow = reach < Infinity && !!mat.isMeshLambertMaterial; m.onBeforeShadow = () => { m.count = close; }; m.onAfterShadow = () => { m.count = n; };
    return m;
  };
  { const rocks = [], tufts = [], rock = new THREE.IcosahedronGeometry(1, 1), p = rock.attributes.position; for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], k = 0.82 + 0.3 * Math.abs(Math.sin(x * 5.1 + y * 3.7) * Math.cos(z * 4.3 + x)); p.setXYZ(i, x * k * 1.25, y * k * 0.75, z * k); } rock.computeVertexNormals();
    for (let i = 0; i < bends.length * 14; i++) { const c = bends[i % bends.length], a = rnd(0, 6.283), r = rnd(13, i % 9 ? 34 : 60), x = c[0] + Math.cos(a) * r, z = c[1] + Math.sin(a) * r, y = hill(x, z); if (c[1] < SERRA || y < 0.25) continue; i % 9 ? tufts.push([x, y - 0.08, z, rnd(0, 6.283), rnd(0.6, 1.5)]) : rocks.push([x, y - 0.1, z, rnd(0, 6.283), rnd(0.35, 1.9) * rnd(0.6, 1)]); }
    rocks.forEach(([x, y, z, h, k], i) => piece(i % 3 ? 'pedra' : 'pedra_lisa', x, y - 0.25 * k, z, h, k));
    const blades = canvasTex(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.lineCap = 'round'; for (let i = 0; i < 46; i++) { const x = 14 + 100 * Math.random(), l = 45 + 70 * Math.random(); g.strokeStyle = `hsl(${58 + 30 * Math.random()},${16 + 14 * Math.random()}%,${22 + 18 * Math.random()}%)`; g.lineWidth = 3.4; g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x, h - l * 0.6, x + (Math.random() - 0.5) * 50, h - l); g.stroke(); } });
    const blade = mergeGeometries([0, 1.047, 2.094].map(a => new THREE.PlaneGeometry(1.3, 0.9).translate(0, 0.45, 0).rotateY(a))); blade.attributes.normal.array.forEach((_, i, n) => { n[i] = i % 3 === 1 ? 1 : 0; });
    copies(blade, card(new THREE.MeshLambertMaterial({ map: blades, color: new THREE.Color(1.3, 1.35, 1.2), alphaTest: 0.4, side: THREE.DoubleSide })), tufts, 95); }
  await breathe();
  // Coqueiros nos dois lados da Orla
  const bend = y => 0.9 * (y / 7.5) ** 2, trunk = new THREE.CylinderGeometry(0.13, 0.26, 7.5, 8, 6, true).translate(0, 3.75, 0), leaf = [], luv = [], lix = [];
  for (let i = 0, p = trunk.attributes.position; i < p.count; i++) p.setX(i, p.getX(i) + bend(p.getY(i)));
  for (let k = 0; k < 13; k++) { // folhas em arco, com os folíolos recortados na imagem
    const a = k * 2.4, c = Math.cos(a), n = Math.sin(a), l = 2.9 + (k % 4) * 0.25, lift = 1.1 - (k % 3) * 0.55, b = leaf.length / 3;
    for (let q = 0; q <= 5; q++) for (const e of [-1, 0, 1]) { const t = q / 5, r = l * (t - 0.12 * t * t), y = 7.45 + lift * t * 1.3 - (1.5 + lift) * t * t - Math.abs(e) * 0.3 * Math.sin(Math.PI * Math.min(1, t + 0.15)), w = 0.75 * e; leaf.push(bend(7.5) + c * r - n * w, y, n * r + c * w); luv.push((e + 1) / 2, t); }
    for (let q = 0; q < 5; q++) for (const e of [0, 1]) { const o = b + q * 3 + e; lix.push(o, o + 3, o + 1, o + 1, o + 3, o + 4); }
  }
  const frond = canvasTex(128, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.lineCap = 'round'; for (let i = 0; i < 46; i++) { const y = h - 4 - i / 46 * (h - 12), l = 60 * Math.sin(Math.PI * Math.min(1, 0.14 + i / 46 * 0.86)) ** 0.6; for (const e of [1, -1]) { g.strokeStyle = `hsl(${88 + 24 * Math.random()},${38 + 16 * Math.random()}%,${26 + 18 * Math.random()}%)`; g.lineWidth = 4.4; g.beginPath(); g.moveTo(w / 2, y); g.quadraticCurveTo(w / 2 + e * l * 0.6, y - 6, w / 2 + e * l, y - 20); g.stroke(); } } g.strokeStyle = '#8a8a4a'; g.lineWidth = 4; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 6); g.stroke(); });
  const barkRings = canvasTex(64, 256, (g, w, h) => { g.fillStyle = '#8d7a5f'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 9) { g.fillStyle = 'rgba(40,28,18,.55)'; g.fillRect(0, y, w, 3); g.fillStyle = 'rgba(230,210,170,.18)'; g.fillRect(0, y + 3, w, 2); } });
  const palms = []; for (let i = i0 + 3, q = 0; i < i1; i += 5, q++) for (const o of q % 2 ? [B + PROM - 0.9] : [B + PROM - 0.9, -B - 1.5]) { const [x, z] = off(shore, i, o); if (o > 0 ? edge(x, z).d > W + 1.5 : free(x, z)) palms.push([x, 0.2, z, rnd(0, 6.283), rnd(0.8, 1.15)]); }
  const crown = mesh(leaf, luv, lix); crown.attributes.normal.array.forEach((_, i, n) => { n[i] = i % 3 === 1 ? 1 : 0; });
  copies(trunk, new THREE.MeshLambertMaterial({ map: barkRings }), palms, 480); copies(crown, thin(new THREE.MeshLambertMaterial({ map: frond, color: new THREE.Color(1.5, 1.6, 1.4), side: THREE.DoubleSide, alphaTest: 0.4 }), 0.35), palms, 480);

  await breathe();
  // Praia: quiosques acesos, guarda-sóis e barcos fundeados
  { const kiosks = [], shades = [], boats = [], far = i => Math.abs(shore.pts[i][0] - GATE) > 34, on = (i, o) => { const [x, z] = off(shore, i, o), t = shore.tan(i); return [x, z, Math.atan2(t[0], t[1])]; };
    for (let i = i0 + 14, q = 0; i < i1 - 10; i += 9, q++) if (far(i) && beach(i) > 11) { if (q % 4 === 0) { const [x, z, h] = on(i, B + PROM + 4.2); kiosks.push([x, 0.1, z, h]); } else for (let k = 0; k < 3; k++) { const [x, z] = on(i + Math.floor(rnd(-3, 4)), B + PROM + rnd(3, beach(i) - 5)); shades.push([x, 0.1, z, rnd(0, 6.283), rnd(0.85, 1.1)]); } }
    for (let i = i0 + 10; i < i1; i += 13) { const [x, z] = on(i, B + PROM + beach(i) + rnd(45, 190)); if (edge(x, z).d > 40) boats.push([x, -0.1, z, rnd(0, 6.283), rnd(0.8, 1.5)]); }
    const lamb = (color, more) => new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, ...more }), glowOf = (r, g, b) => basic(new THREE.Color(r, g, b));
    copies(mergeGeometries([new THREE.CylinderGeometry(1.7, 1.7, 1.05, 8, 1, true).translate(0, 0.52, 0), new THREE.CylinderGeometry(1.95, 1.95, 0.1, 8).translate(0, 1.1, 0), ...[0, 1, 2, 3].map(k => new THREE.BoxGeometry(0.12, 1.7, 0.12).translate(1.6 * Math.cos(k * 1.571 + 0.39), 1.9, 1.6 * Math.sin(k * 1.571 + 0.39)))]), lamb(0x9a6b42, { emissive: 0x1c0f06 }), kiosks, 300);
    copies(new THREE.ConeGeometry(3.1, 1.5, 12, 1, true).translate(0, 3.3, 0), lamb(0x9c7a45, { emissive: 0x3a2408 }), kiosks, 300); copies(mergeGeometries([new THREE.CylinderGeometry(0.75, 0.75, 1.5, 8).translate(0, 1.8, 0), new THREE.TorusGeometry(2.95, 0.045, 4, 24).rotateX(Math.PI / 2).translate(0, 2.55, 0)]), glowOf(0.95, 0.58, 0.26), kiosks, 300);
    add(mergeGeometries(kiosks.map(([x, , z]) => new THREE.PlaneGeometry(17, 17).rotateX(-Math.PI / 2).translate(x, 0.34, z))), additive(0xffb060, 0.17), { order: 3.1 });
    copies(mergeGeometries([new THREE.CylinderGeometry(0.03, 0.03, 2.2, 5).translate(0, 1.1, 0), ...[-0.9, 0.9].flatMap(x => [new THREE.BoxGeometry(0.5, 0.06, 1.1).translate(x, 0.32, 0.1), new THREE.BoxGeometry(0.5, 0.75, 0.06).rotateX(-0.45).translate(x, 0.62, -0.6)])]), lamb(0xc9c4b8), shades, 170);
    const top = copies(new THREE.ConeGeometry(1.45, 0.55, 8, 1, true).translate(0, 2.2, 0), lamb(0xffffff, { flatShading: true }), shades), hue = ['#e8434f', '#f2a42c', '#1fa3d8', '#f1ead8', '#2fae6a'].map(c => new THREE.Color(c)); shades.forEach((_, i) => top.setColorAt(i, hue[i % 5]));
    copies(mergeGeometries([new THREE.CylinderGeometry(1.1, 0.5, 1.2, 8, 1).scale(1, 1, 3.4).translate(0, 0.6, 0), new THREE.BoxGeometry(1.2, 0.8, 2.4).translate(0, 1.5, 0.3), new THREE.CylinderGeometry(0.05, 0.07, 8, 5).translate(0, 5, -0.4)]), lamb(0xd7dbe2, { emissive: 0x14161c }), boats, 520);
    copies(mergeGeometries([new THREE.BoxGeometry(0.28, 0.28, 0.28).translate(0, 9.1, -0.4), new THREE.BoxGeometry(1.24, 0.28, 1.7).translate(0, 1.6, 0.3)]), glowOf(1.9, 1.35, 0.75), boats, 520); }

  await breathe();
  // ---------- Centro Histórico: tudo vem de historico.js ----------
  const taken = [], town = chainOf('historico'), FX = -343, FZ = 250; // a igreja fecha a vista de quem entra pela avenida
  const face = (out, a, b, c, d, [u0, v0, u1, v1]) => { out.p.push(...a, ...b, ...c, ...a, ...c, ...d); out.u.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1); };
  const build = ({ p, u }) => { const g = soup(p); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.computeVertexNormals(); return g; };
  const plaster = (maps, k) => Object.assign(new THREE.MeshLambertMaterial({ map: maps[0], emissive: 0xffffff, emissiveMap: maps[1], emissiveIntensity: 1.15, color: new THREE.Color(k, k, k * 1.08), side: THREE.DoubleSide }), { // teto na luz devolvida: farol de frente não estoura e a cor da tinta continua
    onBeforeCompile: q => { const a = 'reflectedLight.directDiffuse + reflectedLight.indirectDiffuse'; if (!q.fragmentShader.includes(a)) console.error('parede sem teto de luz'); q.fragmentShader = q.fragmentShader.replace(a, `min( ${a}, diffuseColor.rgb * ${(0.6 / k).toFixed(3)} )`); }, customProgramCacheKey: () => 'parede' + k });
  createHistoric({ lanes: chains.filter(c => c.b === LANE && district(...c.pts[c.n >> 1]) === 'Centro Histórico'), LANE, add, copies, nearby, scene, face, build, soup, basic, additive, canvasTex, rnd, pick, off, town, taken, B, DEEP, FX, FZ });

  await breathe();
  // ---------- Chinatown: tudo vem de chinatown.js; devolve onde ficam as barracas da calçada ----------
  let seed3 = 11; const rnd3 = (a = 0, b = 1) => { seed3 = (seed3 * 16807) % 2147483647; return a + (b - a) * seed3 / 2147483647; }; // sorteio próprio: o resto da cidade continua igual
  const stalls = createChinatown({ chains, LANE, DEEP, W, add, copies, nearby, face, build, soup, basic, additive, canvasTex, rnd: rnd3, pick: a => a[Math.floor(rnd3(0, a.length))], off, taken });

  await breathe();
  // ---------- Boxe 9: pátio de concreto, a oficina antiga com um box aberto e a placa pintada (boxe9.js). O chão livre vem de cidade.js ----------
  { const [, Z] = HOME, F = -165, BACK = -149, A = 6.1, H = 8, DOOR = 5.2; taken.push([-157, Z, 21]); // F = fachada; A = meia largura do box
    const floor = []; for (let x = -192; x < BACK; x++) for (let z = Z - 26; z < Z + 26; z++) if (x >= F ? Math.abs(z + 0.5 - Z) < A : [[0, 0], [1, 0], [0, 1], [1, 1]].some(([a, b]) => edge(x + a, z + b).d < W + 0.6)) floor.push(x, 0, z, x, 0, z + 1, x + 1, 0, z, x + 1, 0, z, x, 0, z + 1, x + 1, 0, z + 1);
    const slab = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#6f7178'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const v = Math.random() < 0.5 ? 30 : 200; g.fillStyle = `rgba(${v},${v},${v},.10)`; g.fillRect(Math.random() * w, Math.random() * h, 2 + 3 * Math.random(), 2); } for (let i = 0; i < 7; i++) { const x = 60 + Math.random() * 390, y = 60 + Math.random() * 390, q = g.createRadialGradient(x, y, 0, x, y, 55); q.addColorStop(0, 'rgba(15,14,16,.4)'); q.addColorStop(1, 'rgba(15,14,16,0)'); g.fillStyle = q; g.fillRect(x - 55, y - 55, 110, 110); } g.strokeStyle = 'rgba(20,20,24,.75)'; g.lineWidth = 4; g.strokeRect(0, 0, w, h); });
    add(build({ p: floor, u: floor.flatMap((v, k) => k % 3 ? [] : [v / 6, floor[k + 2] / 6]) }), roadMat(slab, 8), { order: 2.45 });
    const flat = (x0, x1, z0, z1) => new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0.015, (z0 + z1) / 2);
    add(mergeGeometries([...[-1, 1].map(s => flat(-190.5, F + 1, Z + s * 4.6 - 0.09, Z + s * 4.6 + 0.09)), ...[-18.5, -14.5, -10.5, 10.5, 14.5, 18.5].map(o => flat(-176, -169.5, Z + o - 0.07, Z + o + 0.07))]), basic(0xc79a2a, { transparent: true, opacity: 0.8, depthWrite: false }), { order: 3 }); // corredor até o box e vagas
    const q = { p: [], u: [] }, wall = (z0, z1, y0, y1) => face(q, [F, y0, z0], [F, y0, z1], [F, y1, z1], [F, y1, z0], [(z0 - Z + 15) / 30, y0 / H, (z1 - Z + 15) / 30, y1 / H]), blank = [0.01, 0.9, 0.02, 0.92];
    wall(Z - 15, Z - A, 0, H); wall(Z + A, Z + 15, 0, H); wall(Z - A, Z + A, DOOR, H);
    for (const z of [Z - 15, Z + 15]) face(q, [F, 0, z], [-146, 0, z], [-146, H, z], [F, H, z], blank); face(q, [-146, 0, Z - 15], [-146, 0, Z + 15], [-146, H, Z + 15], [-146, H, Z - 15], blank); face(q, [F, H - 0.3, Z - 15], [F, H - 0.3, Z + 15], [-146, H - 0.3, Z + 15], [-146, H - 0.3, Z - 15], blank);
    add(build(q), plaster([0, 1].map(glowing => canvasTex(1920, 512, g => { // fachada em metros: portão fechado à esquerda, escritório com vitrine à direita, reboco creme e verde descascando sobre o tijolo
      g.fillStyle = '#000'; g.fillRect(0, 0, 1920, 512); g.setTransform(64, 0, 0, -64, 0, 512); const box = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, on = (...a) => { if (!glowing) box(...a); };
      const PAINT = 2.3, near = (x, y, r, c) => { const l = g.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, c); l.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = l; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
      on('#b3a684', 0, 0, 30, 8); on(GREEN, 0, 0, 30, PAINT); on(AMBER, 0, PAINT, 30, 0.12);
      for (let y = 0, k = 0; y < 8; y += 0.32, k++) for (let x = k % 2 ? -0.35 : 0; x < 30; x += 0.7) on(`rgba(${k * 37 % 5 < 2 ? '0,0,0' : '255,240,210'},${0.03 + 0.05 * Math.random()})`, x, y, 0.66, 0.28);
      for (const [cx, cy, n] of [[0.6, 7, 22], [0.4, 3.2, 10], [7.9, 3.4, 16], [21.9, 2.6, 18], [29.2, 4.6, 26], [12.5, 6.9, 14], [18.6, 7.2, 12]]) for (let i = 0; i < n; i++) { const k = Math.round((cy + (Math.random() - 0.5) * 2.2) / 0.32), x = Math.round((cx + (Math.random() - 0.5) * 2.4) / 0.7) * 0.7 + (k % 2 ? -0.35 : 0); on(`rgb(${104 + 30 * Math.random()},${52 + 14 * Math.random()},${38 + 10 * Math.random()})`, x, k * 0.32, 0.66, 0.28); } // onde a tinta caiu, o tijolo
      for (let i = 0; i < 46; i++) { const l = 0.5 + 2 * Math.random(), x = 30 * Math.random(); if (!glowing) { const q = g.createLinearGradient(0, 7.8, 0, 7.8 - l); q.addColorStop(0, 'rgba(38,30,22,.4)'); q.addColorStop(1, 'rgba(38,30,22,0)'); g.fillStyle = q; g.fillRect(x, 7.8 - l, 0.1 + 0.3 * Math.random(), l); } } // água escorrida do telhado
      on('#14312a', 0, 0, 30, 0.45); on('#3b2a1e', 15 - A - 0.45, 0, 0.45, DOOR + 0.45); on('#3b2a1e', 15 + A, 0, 0.45, DOOR + 0.45); on('#3b2a1e', 15 - A - 0.45, DOOR, 2 * A + 0.9, 0.45);
      const word = (t, x, y, size, c) => { if (glowing) return; g.save(); g.translate(x, y); g.scale(1, -1); g.font = `bold ${size}px ${LETTER}`; g.textAlign = 'center'; g.fillStyle = c; g.globalAlpha = 0.85; g.fillText(t, 0, 0); g.restore(); };
      word('MOTOR · FREIO · CÂMBIO', 4.4, 5.25, 0.5, BRICK); word('ESCRITÓRIO', 25.5, 5.25, 0.5, BRICK);
      if (glowing) for (const x of [4.4, 25.5]) near(x, 5.9, 2.6, 'rgba(150,104,48,.75)');
      on('#20222a', 1.3, 0, 6.2, 4.4); on('#7f8a7c', 1.5, 0, 5.8, 4.2); if (!glowing) { g.fillStyle = 'rgba(230,217,184,.75)'; g.beginPath(); g.arc(4.4, 2.2, 1.45, 0, 7); g.fill(); word('9', 4.4, 1.35, 2.4, BRICK); } for (let y = 0; y < 4.2; y += 0.3) on('rgba(0,0,0,.3)', 1.5, y, 5.8, 0.09);
      on('#20222a', 22.3, 0.8, 6.4, 3.4); box(glowing ? '#d9a860' : '#ffd9a0', 22.5, 1, 6, 3); for (const x of [24.45, 26.45]) box('#15161c', x, 1, 0.1, 3); box(glowing ? '#5a3f20' : '#a8794a', 22.5, 1, 6, 0.9); for (const [x, w] of [[23, 0.5], [25.1, 0.8], [27.2, 0.6]]) box('#1a1410', x, 1.9, w, 1.1); })), 1.5));
    // dentro do box: paredes claras, ferramentas, pneus e lâmpadas
    const room = { p: [], u: [] }, side = z => face(room, [F, 0, z], [BACK, 0, z], [BACK, DOOR, z], [F, DOOR, z], [0, 0.5, 1, 1]); side(Z - A); side(Z + A); face(room, [BACK, 0, Z - A], [BACK, 0, Z + A], [BACK, DOOR, Z + A], [BACK, DOOR, Z - A], [0, 0, 1, 0.5]); face(room, [F, DOOR, Z - A], [F, DOOR, Z + A], [BACK, DOOR, Z + A], [BACK, DOOR, Z - A], [0.01, 0.97, 0.02, 0.98]);
    add(build(room), basic(0xffffff, { map: canvasTex(1024, 1024, g => {
      for (const y0 of [0, 512]) { const l = g.createLinearGradient(0, y0, 0, y0 + 512); l.addColorStop(0, '#a3946f'); l.addColorStop(0.62, '#85785a'); l.addColorStop(0.621, '#23564a'); l.addColorStop(1, '#14312a'); g.fillStyle = l; g.fillRect(0, y0, 1024, 512); g.fillStyle = '#b57d26'; g.fillRect(0, y0 + 316, 1024, 8);
        g.fillStyle = '#0f211c'; g.fillRect(0, y0 + 492, 1024, 20);
        for (let k = 0; k < (y0 ? 3 : 2); k++) { const x = 90 + k * 330; g.fillStyle = '#6b4a2c'; g.fillRect(x, y0 + 130, 230, 120); for (let i = 0; i < 9; i++) { g.fillStyle = ['#c9ccd4', '#d0342c', '#c79a2a'][i % 3]; g.fillRect(x + 14 + i * 24, y0 + 144, 8, 40 + i * 29 % 50); } g.fillStyle = '#7c2320'; g.fillRect(x + 20, y0 + 360, 190, 128); g.fillStyle = '#4a1210'; for (let i = 0; i < 4; i++) g.fillRect(x + 28, y0 + 380 + i * 27, 174, 4); } }
    }) }));
    add(mergeGeometries([-162, -157.5, -153].flatMap(x => [-1, 1].map(s => new THREE.BoxGeometry(0.22, 0.1, 3.6).translate(x, DOOR - 0.08, Z + s * 2.6)))), basic(new THREE.Color(2.7, 2.3, 1.6)));
    const tyres = []; for (const [x, o, n] of [[-166.4, 7.4, 4], [-166.5, -7.5, 3], [-151, 5.1, 4], [-151, -5.1, 5], [-166.4, 13.6, 2]]) for (let k = 0; k < n; k++) tyres.push(new THREE.TorusGeometry(0.27, 0.12, 8, 18).rotateX(Math.PI / 2).translate(x, (x < F ? 0.38 : 0.12) + k * 0.23, Z + o)); add(mergeGeometries(tyres), new THREE.MeshLambertMaterial({ color: 0x26272c, emissive: 0x08080a }));
    add(mergeGeometries([[-168, 0, 15, 17], [-179, -12, 18, 20], [-179, 12, 18, 20], [-157, 0, 11, 15]].map(([x, o, w, l]) => new THREE.PlaneGeometry(l, w).rotateX(-Math.PI / 2).translate(x, 0.03, Z + o))), additive(0xffd2a0, 0.3), { order: 3.1 });
    // placa no telhado, de frente para a avenida, com o 9 no disco; e um totem que se lê dos dois sentidos dela
    const board = (w, h, draw) => basic(0xffffff, { map: canvasTex(w, h, draw) }), SX = F - 0.12, SY = H + 2.1, PZ = Z + 1.9, DZ = Z - 7.6, TX = -189.6, TZ = Z + 26.5, turn = g => g.rotateY(-Math.PI / 2);
    add(turn(new THREE.PlaneGeometry(14.4, 3.6)).translate(SX, SY, PZ), board(1024, 256, (g, w, h) => boxePlate(g, w, h, { lamps: 4 }))); add(turn(new THREE.CircleGeometry(2.7, 48)).translate(SX - 0.16, SY + 0.25, DZ), board(512, 512, (g, w) => boxeDisc(g, w, 1)));
    add(mergeGeometries([0, Math.PI].map(a => new THREE.CircleGeometry(1.5, 40).rotateY(a).translate(TX, 6.4, TZ + (a ? -0.13 : 0.13)))), board(256, 256, (g, w) => boxeDisc(g, w, 1))); add(mergeGeometries([0, Math.PI].map(a => new THREE.PlaneGeometry(2.6, 0.65).rotateY(a).translate(TX, 4.4, TZ + (a ? -0.13 : 0.13)))), board(512, 128, (g, w, h) => boxePlate(g, w, h, { sub: '', lamps: 1 })));
    // luminárias de braço curvo: quatro na placa, uma no disco e uma sobre cada inscrição da parede
    const arms = [], bulbs9 = [], lamp = (y, z, out) => { arms.push(new THREE.TorusGeometry(out / 2, 0.05, 6, 14, Math.PI).translate(F - out / 2, y, z), new THREE.CylinderGeometry(0.09, 0.36, 0.34, 12, 1, true).translate(F - out, y - 0.12, z)); bulbs9.push(new THREE.SphereGeometry(0.13, 8, 6).translate(F - out, y - 0.22, z)); };
    for (const o of [-5.4, -1.8, 1.8, 5.4]) lamp(SY + 2.05, PZ + o, 1.3); lamp(SY + 3.2, DZ, 1.4); lamp(6.3, Z - 10.6, 0.9); lamp(6.3, Z + 10.5, 0.9);
    add(mergeGeometries(bulbs9), basic(new THREE.Color(3, 2.1, 1.1)));
    add(mergeGeometries([...arms, turn(new THREE.CylinderGeometry(2.78, 2.78, 0.2, 48).rotateX(Math.PI / 2)).translate(SX - 0.03, SY + 0.25, DZ), new THREE.CylinderGeometry(1.56, 1.56, 0.22, 40).rotateX(Math.PI / 2).translate(TX, 6.4, TZ), new THREE.BoxGeometry(2.7, 0.75, 0.22).translate(TX, 4.4, TZ), new THREE.BoxGeometry(0.2, 5.4, 0.18).translate(TX, 2.7, TZ), new THREE.BoxGeometry(0.16, 3.8, 14.6).translate(F, SY, PZ), new THREE.BoxGeometry(0.15, 2.1, 0.15).translate(F + 0.1, SY + 2.3, DZ),
      ...[-5, 0, 5].map(o => new THREE.BoxGeometry(0.2, 0.6, 0.2).translate(F + 0.1, H + 0.1, PZ + o)), new THREE.BoxGeometry(0.4, 0.35, 30.2).translate(F + 0.05, H - 0.1, Z)]), new THREE.MeshLambertMaterial({ color: 0x3a4a42, emissive: 0x0b100e, side: THREE.DoubleSide }));
    // banco de madeira para o café e um tambor de óleo, encostados na parede do escritório
    add(mergeGeometries([new THREE.BoxGeometry(0.45, 0.07, 2.6).translate(-165.5, 0.5, Z + 10.5), new THREE.BoxGeometry(0.07, 0.4, 2.6).translate(-165.2, 0.9, Z + 10.5), ...[-1.1, 1.1].map(o => new THREE.BoxGeometry(0.4, 0.48, 0.08).translate(-165.5, 0.25, Z + 10.5 + o))]), new THREE.MeshLambertMaterial({ color: 0x8a5a30, emissive: 0x140c06 }));
    add(mergeGeometries([new THREE.CylinderGeometry(0.31, 0.31, 0.92, 16).translate(-165.6, 0.47, Z - 14.3), ...[0.3, 0.62].map(y => new THREE.TorusGeometry(0.31, 0.02, 5, 18).rotateX(Math.PI / 2).translate(-165.6, y, Z - 14.3))]), new THREE.MeshLambertMaterial({ color: 0x2b6a58, emissive: 0x06100d })); }

  await breathe();
  // ---------- Prédios ----------
  const signs = {};
  const NAMES = ['PNEUS 24H', 'RAMEN', 'BAR NOTURNO', 'TURBINADOS', 'HOTEL', 'FLIPERAMA', 'LAVA RÁPIDO', 'CLUBE 122'], NEON = ['#ff3d9a', '#25d0ff', '#ffb52e', '#9b6bff', '#46ff9c'];
  const town2 = createBuildings(add);
  function building(x, z, h, w, d, height, signSide, signs01) {
    town2.building(x, z, h, w, d, height, signSide ? -signSide : 0, z < ORLA ? 'Orla' : district(x, z));
    if (!signSide || rnd() > signs01) return;
    const name = pick(NAMES), sw = Math.min(d * 0.7, 9);
    (signs[name] ??= []).push(new THREE.PlaneGeometry(sw, sw / 4).rotateY(-signSide * Math.PI / 2).translate(-signSide * (w / 2 + 0.3), rnd(6.4, Math.max(6.6, Math.min(height - 2, 11))), 0).rotateY(h).translate(x, 0, z));
  }
  // [largura, comprimento, altura, chance de letreiro] por bairro
  const STYLE = { Porto: [[16, 24], [20, 30], [6, 13], 0.25], Centro: [[13, 20], [14, 20], [28, 95], 0.35], 'Bairro do Neon': [[11, 18], [13, 19], [9, 34], 0.75] };
  const fits = (x, z, h, w, d) => {
    const s = Math.sin(h), c = Math.cos(h), r = Math.hypot(w, d) / 2, A = 2 / Math.ceil(w / 7), D = 2 / Math.ceil(d / 7); // um ponto a cada 7 m: mais que isso e um beco passa entre dois pontos sem ser visto
    for (let a = -1; a < 1.01; a += A) for (let b = -1; b < 1.01; b += D) { const u = a * w / 2, v = b * d / 2, p = [x + u * c + v * s, z - u * s + v * c]; if (edge(...p).d < W + (narrow(...p) ? 0.9 : 2) || edge(...p, false, 'alto').d < W + 2.5) return false; } // no beco a parede fica quase no meio-fio
    return !taken.some(t => Math.abs(t[0] - x) < 34 && Math.hypot(t[0] - x, t[1] - z) < (t[2] + r) * 0.82) && taken.push([x, z, r, h, w, d]);
  };
  const { shed, yard, quay, ship, special, finish } = createIndustry({ piece, drum, rnd2, add, copies, scene, nearby, fits, face, build, basic, additive, canvasTex, rnd, pick });
  { const put = []; // guindastes de cais: o marco do Porto, onde a quadra tem espaço
    for (let z = -440; z < -170; z += 12) for (let x = -640; x < 740; x += 12) if (put.length < 5 && district(x, z) === 'Porto' && edge(x, z).d > 24 && put.every(p => Math.hypot(p[0] - x, p[1] - z) > 210) && fits(x, z, 0, 22, 20)) { put.push([x, z]); quay(x, z, put.length % 2 ? 0 : Math.PI / 2); }
    ship(180, -1145, 0.06); } // ao largo da Orla, à vista da Via Expressa
  // ---------- Miolo das quadras: tudo vem de quintais.js ----------
  const lots = createYards({ add, copies, plant, taken, streets: dirs.filter(d => !d.s[5]), allowed: (x, z) => ['Porto', 'Centro', 'Bairro do Neon'].includes(district(x, z)) && z > ORLA + 6 && z < SERRA - 14, box: [-200, 790, ORLA, SERRA], W, DEEP, basic, additive, canvasTex }); lots.reserve();
  await breathe();
  const edges = SEGMENTS.map(s => ({ s, l: Math.hypot(s[2] - s[0], s[3] - s[1]) })).filter(e => e.l > 30);
  for (const { s, l } of edges) if (await breathe(), true) for (let k = 12; k < l; k += 9) for (const side of [1, -1]) {
    const t = [(s[2] - s[0]) / l, (s[3] - s[1]) / l], where = district(s[0] + t[0] * k, s[1] + t[1] * k), style = STYLE[where] ?? (s[4] < -4 && where === 'Orla' && [[12, 18], [13, 20], [7, 20], 0.3]); if (!style) continue;
    const [ws, ds, hs, sg] = style, tight = s[4] < -4; let w = rnd(...ws), d = rnd(...ds), kind = '';
    if (where === 'Porto' && !tight && !s[5]) { const q = rnd2(); kind = q < 0.3 ? 'galpao' : q < 0.44 ? 'doca' : q < 0.62 ? 'patio' : ''; if (kind === 'patio') [w, d] = [15.4, 27.4]; else if (kind) d += 4; if (kind === 'doca') w += 13.5; }
    const o = side * (tight ? LANE + 1.05 + w / 2 : W + 2.6 + w / 2 + rnd(0, 3));
    const x = s[0] + t[0] * k + t[1] * o, z = s[1] + t[1] * k - t[0] * o, h = Math.atan2(t[0], t[1]);
    if (!fits(x, z, h, w, d)) continue;
    const keep = seed, H = Math.min(rnd(...hs), z > 640 && Math.abs(x - PEAK[0]) < 230 ? 9 : 999); /* casas baixas no fim das avenidas, para o letreiro aparecer */ if (!kind) { building(x, z, h, w, d, H, side, sg); continue; }
    if (kind === 'patio') yard(x, z, h, side, rnd2() < 0.4); else shed(x, z, h, kind === 'doca' ? w - 13.5 : w, d, 7.5 + rnd2() * 3, side, kind === 'doca' ? 13.5 : 0); seed = keep; // o sorteio do resto da cidade não anda
  }
  // ---------- Zona Industrial: os galpões e pátios vêm de industria.js; aqui fica só o lugar de cada um ----------
  await breathe();
  special();
  { const lots = edges.filter(e => Math.max(e.s[0], e.s[2]) > 800 && !e.s[5]); let n = 0;
    for (const kind of ['doca', 'misto', 'patio']) for (const { s, l } of lots) for (let k = 14; k < l; k += kind === 'doca' ? 58 : 8) for (const side of kind === 'doca' ? s[4] < -4 ? [] : [Math.floor(k / 58) % 2 ? 1 : -1] : [1, -1]) { // primeiro as docas, que pedem mais fundo; por último, contêineres nos vãos que sobraram
      const t = [(s[2] - s[0]) / l, (s[3] - s[1]) / l]; if (district(s[0] + t[0] * k, s[1] + t[1] * k) !== 'Zona Industrial') continue;
      const apron = kind === 'doca' ? 13.5 : 0, open = !apron && (kind === 'patio' || rnd() < 0.42), w = open ? 15.4 : rnd(18, 26) + apron, d = open ? 27.4 : rnd(23, 32), o = side * (s[4] < -4 ? LANE + 1.1 + w / 2 : W + 3.4 + w / 2 + (apron ? 0 : rnd(0, 3))), x = s[0] + t[0] * k + t[1] * o, z = s[1] + t[1] * k - t[0] * o, h = Math.atan2(t[0], t[1]);
      if (fits(x, z, h, w, d)) open ? yard(x, z, h, side, n++ % 3 === 0) : shed(x, z, h, w - apron, d, rnd(7.5, 11), side, apron);
    }
    for (let i = 0; i < 260; i++) { const x = rnd(800, 1470), z = rnd(-430, 600), w = rnd(18, 28), d = rnd(22, 32), h = pick([0, Math.PI / 2]), open = i % 3 === 0; if (district(x, z) === 'Zona Industrial' && edge(x, z).d > 30 && fits(x, z, h, open ? 15.4 : w, open ? 27.4 : d)) open ? yard(x, z, h, 1, false) : shed(x, z, h, w, d, rnd(7.5, 12), pick([1, -1])); }
  }
  await breathe();
  for (let i = i0 - 6; i < i1 + 6; i += 2) { // hotéis de frente para o mar
    const w = rnd(14, 20), d = rnd(16, 26), o = -(B + 4.5 + w / 2 + rnd(0, 4)), [x, z] = off(shore, i, o), t = shore.tan(i), h = Math.atan2(...t);
    if (fits(x, z, h, w, d)) building(x, z, h, w, d, rnd(18, 62), -1, 0.6);
  }
  await breathe();
  for (let i = 0; i < belt.n; i += 5) for (const side of [1, -1]) { // galpões e torres à margem da Via Expressa
    const w = rnd(16, 34), d = rnd(18, 40), [x, z] = off(belt, i, side * (belt.b + 9 + w / 2 + rnd(0, 70))), t = belt.tan(i), h = Math.atan2(...t);
    if (z > ORLA + 34 && z < SERRA - 26 && fits(x, z, h, w, d)) x > 1200 ? shed(x, z, h, w, d, rnd(7, 12), side) : building(x, z, h, w, d, rnd() < 0.2 ? rnd(40, 90) : rnd(8, 24), side, 0.3);
  }
  await breathe();
  for (let i = 0; i < 420; i++) { // miolo das quadras e horizonte
    const a = rnd(0, 6.283), r = rnd(40, 1000), x = CX + Math.cos(a) * r, z = CZ + Math.sin(a) * r, w = rnd(18, 34), d = rnd(18, 34), h = rnd(0, 3);
    if (z < SERRA - 20 && (z > ORLA + 20 || inside(x, z)) && edge(x, z).d > 29 && !['Centro Histórico', 'Zona Industrial', 'Chinatown'].includes(district(x, z)) && fits(x, z, h, w, d)) building(x, z, h, w, d, district(x, z) === 'Porto' && r < 700 ? rnd(8, 26) : rnd(30, 120));
  }
  await breathe();
  nearby.push(town2.finish());
  { const bulbs = [], cords = [], walled = (x, z) => taken.some(t => Math.hypot(t[0] - x, t[1] - z) < t[2] * 0.7); // lâmpadas penduradas de um prédio ao outro
    for (const d of dirs) for (let k = 30; k < d.l - 20; k += 13) { const [x, z] = at(d, k), n = [d.t[1], -d.t[0]], R = W + 6.5, P = o => [x + n[0] * o, z + n[1] * o]; if (d.s[5] || district(x, z) !== 'Bairro do Neon' || !walled(...P(R + 2)) || !walled(...P(-R - 2))) continue;
      const y = u => 8.6 - 1.5 * (1 - (u / R) ** 2); for (let u = -R; u < R; u += 1.3) { const [a, b] = P(u), [c, e] = P(u + 1.3); cords.push(a, y(u), b, c, y(u + 1.3), e, a, y(u) + 0.035, b, a, y(u) + 0.035, b, c, y(u + 1.3), e, c, y(u + 1.3) + 0.035, e); bulbs.push([a, y(u) - 0.14, b, 0]); } }
    for (const d of dirs) for (let k = 24; k < d.l - 20; k += 21) { const [x, z] = at(d, k), n = [d.t[1], -d.t[0]], R = W + 5, P = (o, a = 0) => [x + n[0] * o + d.t[0] * a, z + n[1] * o + d.t[1] * a], where = district(x, z); if (d.s[5] || !['Bairro do Neon', 'Porto'].includes(where) || !walled(...P(R + 3)) || !walled(...P(-R - 3))) continue;
      for (let q = 0; q < 3; q++) { const y = u => 9.4 + q * 0.35 - (1.1 + q * 0.3) * (1 - (u / R) ** 2), A = q * 0.7 + (k % 3); for (let u = -R; u < R; u += R / 5) { const [a, b] = P(u, A), [c, e] = P(u + R / 5, A + 0.4); cords.push(a, y(u), b, c, y(u + R / 5), e, a, y(u) + 0.05, b, a, y(u) + 0.05, b, c, y(u + R / 5), e, c, y(u + R / 5) + 0.05, e); } } } // fios soltos de um prédio ao outro
    for (const d of ways) for (let k = 7; k < d.l - 5; k += 11) { const [x, z] = at(d, k), n = [d.t[1], -d.t[0]], R = LANE + 1.05, P = o => [x + n[0] * o, z + n[1] * o]; if (!narrow(x, z) || !walled(...P(R + 3)) || !walled(...P(-R - 3))) continue;
      const y = u => 5.6 - 0.7 * (1 - (u / R) ** 2); for (let q = 0; q < 8; q++) { const u = -R + q * R / 4, e1 = u + R / 4, [a, b] = P(u), [c, e] = P(e1); cords.push(a, y(u), b, c, y(e1), e, a, y(u) + 0.035, b, a, y(u) + 0.035, b, c, y(e1), e, c, y(e1) + 0.035, e); if (q) bulbs.push([a, y(u) - 0.14, b, 0]); } }
    // caçambas, caixas e sacos de lixo encostados nas paredes dos becos, sempre fora do asfalto
    const bins = [], crates = [], bags = []; for (const d of ways) for (let k = 9; k < d.l - 8; k += rnd(8, 19)) { const s = pick([1, -1]), [x, z] = at(d, k), n = [d.t[1] * s, -d.t[0] * s], p = o => [x + n[0] * o, z + n[1] * o], turn = Math.atan2(...d.t); if (!narrow(x, z) || !walled(...p(LANE + 4)) || edge(...p(LANE + 0.1)).d < W || district(x, z) === 'Centro Histórico') continue;
      const kind = rnd(), at2 = (o, l) => [p(o)[0] + d.t[0] * l, 0.26, p(o)[1] + d.t[1] * l]; if (kind < 0.45) bins.push([...at2(LANE + 0.56, 0), turn]); else for (const l of [0, 0.85]) crates.push([...at2(LANE + 0.5, l), turn + rnd(-0.2, 0.2), rnd(0.8, 1)]); for (const l of [1.5, 2]) if (rnd() < 0.7) bags.push([...at2(LANE + rnd(0.4, 0.6), l), rnd(0, 6), rnd(0.8, 1.15)]); }
    const lam = (color, more) => new THREE.MeshLambertMaterial({ color, emissive: 0x0a0b0e, ...more });
    if (bins.length) copies(mergeGeometries([new THREE.BoxGeometry(0.86, 1, 1.7).translate(0, 0.62, 0), new THREE.BoxGeometry(0.92, 0.08, 1.78).translate(0, 1.16, 0), ...[-0.6, 0, 0.6].map(l => new THREE.BoxGeometry(0.92, 0.9, 0.07).translate(0, 0.6, l))]), lam(0x2f6b4f), bins, 190);
    if (crates.length) copies(mergeGeometries([new THREE.BoxGeometry(0.7, 0.62, 0.7).translate(0, 0.31, 0), new THREE.BoxGeometry(0.5, 0.42, 0.5).rotateY(0.4).translate(0.05, 0.83, 0)]), lam(0x8a6a44), crates, 150);
    if (bags.length) copies(new THREE.IcosahedronGeometry(0.36, 1).scale(1, 0.85, 1).translate(0, 0.28, 0), lam(0x1b1d24, { flatShading: true }), bags, 130);
    if (bulbs.length) { copies(new THREE.OctahedronGeometry(0.11), basic(new THREE.Color(2.6, 1.7, 0.8)), bulbs, 230); add(soup(cords), basic(0x20212a)); } }
  await breathe();
  finish();
  Object.entries(signs).forEach(([name, geos], k) => {
    const c = NEON[k % NEON.length];
    add(mergeGeometries(geos), basic(0xffffff, { map: canvasTex(512, 128, (g, w, h) => {
      g.fillStyle = '#0b0b16'; g.fillRect(0, 0, w, h); g.strokeStyle = g.fillStyle = g.shadowColor = c; g.lineWidth = 5; g.shadowBlur = 20; for (let i = 0; i < 2; i++) g.strokeRect(14, 14, w - 28, h - 28);
      g.font = 'italic bold 70px Bahnschrift, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 3; i++) { if (i === 2) { g.shadowBlur = 0; g.globalAlpha = 0.75; g.fillStyle = '#fff'; } g.fillText(name, w / 2, h / 2 + 4, w - 70); }
    }) }));
  });

  await breathe();
  // ---------- Objetos de rua. No arquivo, a rua fica para o lado -x de cada um ----------
  const hard = [], props = { ponto: [], vidro: [], poste: [], semaforo: [], pare: [], v30: [], v80: [], v100: [] }, taken2 = [...stalls];
  const facing = (x, z) => Math.atan2(-z, x), clear = (x, z, r) => !taken2.some(t => { const R = Math.max(r, t[2]), a = t[0] - x, b = t[1] - z; return a < R && a > -R && a * a + b * b < R * R; }); // giro que leva +x do objeto para a direção (x, z)
  const lens = [];
  { const pipes = []; // tubulação que passa por cima da rua
    for (const [x, z, h] of [[1165, 180, Math.PI / 2], [1110, -260, Math.PI / 2], [1010, 430, Math.PI / 2], [1300, 365, 0]]) {
      const put = g => pipes.push(g.rotateY(h).translate(x, 0, z)), X = W + 1.6;
      for (const s of [1, -1]) for (const q of [1, -1]) put(new THREE.BoxGeometry(0.35, 8.6, 0.35).translate(s * X, 4.3, q * 1.3)); for (const q of [1, -1]) for (const y of [6.7, 8.5]) put(new THREE.BoxGeometry(2 * X + 9, 0.22, 0.22).translate(0, y, q * 1.3)); for (let u = -X; u <= X; u += X / 4) for (const q of [1, -1]) put(new THREE.BoxGeometry(0.14, 1.8, 0.14).translate(u, 7.6, q * 1.3));
      for (const [q, r] of [[-0.75, 0.38], [0.05, 0.3], [0.75, 0.42]]) put(new THREE.CylinderGeometry(r, r, 2 * X + 9, 12).rotateZ(Math.PI / 2).translate(0, 7.1 + r, q));
      for (const s of [1, -1]) taken2.push([x + Math.cos(h) * s * X, z - Math.sin(h) * s * X, 7]);
    }
    add(mergeGeometries(pipes), new THREE.MeshLambertMaterial({ color: 0x8b8f99, emissive: 0x191a1f })); }
  await breathe();
  for (const [name, x0, z0, t] of signals) {
    // recua até sair do asfalto: esquinas arredondadas são mais largas que o cruzamento
    let x, z, k = 14.6; do { x = x0 - t[0] * k - t[1] * (W + 0.7); z = z0 - t[1] * k + t[0] * (W + 0.7); k += 2; } while (!free(x, z) && k < 90);
    if (!free(x, z)) continue;
    props[name].push([x, 0.26, z, name === 'pare' ? facing(...t) : facing(-t[1], t[0])]); taken2.push([x, z, 6]); if (name === 'semaforo') lens.push(new THREE.CircleGeometry(0.15, 10).translate(-3.53, 5.455, 0.28).rotateY(facing(-t[1], t[0])).translate(x, 0, z));
  }
  dirs.filter(d => d.l > 400).forEach((d, q) => [0.29, 0.71].forEach((f, j) => { // pontos de ônibus
    const side = (q + j) % 2 ? 1 : -1, n = [d.t[1] * side, -d.t[0] * side], k = d.l * f, spot = o => { const [x, z] = at(d, k + o); return [x + n[0] * (B + 0.2), z + n[1] * (B + 0.2)]; };
    if (district(...spot(0)) === 'Serra' || ![-6, -3, 0, 3, 6].every(o => free(...spot(o)))) return;
    const [x, z] = at(d, k), p = [x + n[0] * (B + DEEP), 0.26, z + n[1] * (B + DEEP), facing(...n)]; props.ponto.push(p); props.vidro.push(p); taken2.push([p[0], p[2], 7]);
  }));
  const heads = [], pools = [], lanterns = [], SODIUM = new THREE.Color(1, 0.66, 0.32), DIM = SODIUM.clone().multiplyScalar(0.65), CANDLE = new THREE.Color(1, 0.6, 0.26);
  for (const c of chains) for (let i = 5, q = 0; i < c.n; i++) {
    const where = district(...c.pts[i]), serra = where === 'Serra', old = where === 'Centro Histórico', side = q % 2 ? 1 : -1, big = c.b > W ? 1.5 : 1, half = c.b ?? B, [x, z] = off(c, i, side * (half + (big > 1 ? 0.75 : 0.35))), n = c.nor(i), t = c.tan(i), h = Math.atan2(t[0], t[1]);
    if (!free(...off(c, i, side * (half + 0.2))) || !clear(x, z, big > 1 ? 40 : serra ? 44 : old ? 17 : 27) || roofed(x, z, big > 1 ? 11.6 : 8.2) || covered(x, z)) continue;
    q++; taken2.push([x, z, 0]); const y = serra || where === 'Via Expressa' || where === 'Autódromo' ? 0 : 0.26, put = (g, o, up) => g.translate(o, up, 0).rotateY(h).translate(c.pts[i][0], 0, c.pts[i][1]);
    if (old) { lanterns.push([x, y, z, h]); lamps.push([x, 4.15 + y, z, CANDLE, 0.56]); heads.push(put(new THREE.BoxGeometry(0.26, 0.4, 0.26), side * (half + 0.35), 4.3 + y)); pools.push(put(new THREE.PlaneGeometry(13, 15).rotateX(-Math.PI / 2), side * 5, 0.02)); continue; }
    props.poste.push([x, y, z, facing(n[0] * side, n[1] * side), big]); { const [lx, lz] = off(c, i, side * (half + (big > 1 ? 0.75 : 0.35) - 2.27 * big)); lamps.push([lx, 7.45 * big + y, lz, big > 1 ? DIM : SODIUM, big]); }
    heads.push(put(new THREE.BoxGeometry(0.62 * big, 0.08, 0.3 * big), side * (half + (big > 1 ? 0.75 : 0.35) - 2.27 * big), 7.5 * big + y));
    pools.push(put(new THREE.PlaneGeometry(17 * big, 20 * big).rotateX(-Math.PI / 2), side * 3.5 * big, 0.02));
  }
  await breathe();
  for (const c of skyways) for (let i = c.ramp ? 9 : 4, side = 1; i < c.n - (c.ramp ? 9 : 0); i += Math.round(42 / c.ds), side = -side) { // postes das rodovias suspensas, presos na mureta; no túnel a luz é outra
    const [x, z] = off(c, i, side * (B + 0.25)), n = c.nor(i), t = c.tan(i), h = Math.atan2(t[0], t[1]), y = c.y[i]; if (y < 3 || covered(...c.pts[i]) || Math.abs(edge(x, z, false, y).d - B) > 0.8) continue;
    props.poste.push([x, y + 0.5, z, facing(n[0] * side, n[1] * side), 1]); const [lx, lz] = off(c, i, side * (B - 2)); lamps.push([lx, y + 7.95, lz, SODIUM, 1]);
    heads.push(new THREE.BoxGeometry(0.62, 0.08, 0.3).translate(side * (B - 2), y + 8, 0).rotateY(h).translate(c.pts[i][0], 0, c.pts[i][1])); pools.push(new THREE.PlaneGeometry(17, 20).rotateX(-Math.PI / 2).translate(side * 3.5, y + 0.05, 0).rotateY(h).translate(c.pts[i][0], 0, c.pts[i][1]));
  }
  copies(mergeGeometries([new THREE.CylinderGeometry(0.05, 0.08, 4.1, 8).translate(0, 2.05, 0), new THREE.CylinderGeometry(0.13, 0.18, 0.7, 8).translate(0, 0.35, 0), new THREE.CylinderGeometry(0.2, 0.08, 0.12, 8).translate(0, 4.06, 0), new THREE.ConeGeometry(0.3, 0.32, 4).rotateY(Math.PI / 4).translate(0, 4.66, 0), new THREE.BoxGeometry(0.8, 0.05, 0.05).translate(0, 3.7, 0)]), new THREE.MeshLambertMaterial({ color: 0x2a3a36 }), lanterns, 200);
  add(mergeGeometries(heads), basic(new THREE.Color(3, 2.1, 1.1)));
  add(mergeGeometries(pools), additive(0xffc08a, 0.15), { order: 3 });
  // De madrugada os semáforos piscam no amarelo
  const blink = add(mergeGeometries(lens), basic(new THREE.Color(3, 1.9, 0.15), { transparent: true }));
  blink.onBeforeRender = () => { blink.material.opacity = performance.now() % 1200 < 600 ? 1 : 0.08; };
  await breathe();
  // Placas: 80 nas ruas, 30 onde começa a freada de cada curva da Serra
  const plate = (name, c, i, dir) => { const t = c.tan(i).map(v => v * dir), half = c.b ?? B, [x, z] = off(c, i, -dir * (half + 0.7)); if (free(...off(c, i, -dir * (half + 0.2))) && clear(x, z, 4)) props[name].push([x, ['Serra', 'Via Expressa'].includes(district(x, z)) ? 0 : 0.26, z, facing(...t)]); };
  for (let i = 60; i < belt.n; i += 150) { plate('v100', belt, i, 1); plate('v100', belt, i + 6, -1); }
  for (const c of chains.slice(0, dirs.length)) for (let i = 24; i < c.n - 12; i += 64) { plate(c.n > 250 ? 'v100' : 'v80', c, i, 1); plate('v80', c, i + 8, -1); }
  { const c = chainOf('serra'); for (const k of trackBy('serra').corners) if (district(...c.pts[k.start]) === 'Serra') plate('v30', c, k.start, 1); }
  const files = [fetch('cenario/jogo/objetos.json').then(r => r.json()).then(hold).then(shapes => {
    const skin = tex('objetos', { flipY: false }), mat = new THREE.MeshLambertMaterial({ map: skin, color: 0x9a9a9a, emissive: 0x3c3c3c, emissiveMap: skin, side: THREE.DoubleSide }), glass = basic(0x9fc4ff, { transparent: true, opacity: 0.12, depthWrite: false });
    for (const k in props) if (props[k].length) { const g = mesh(shapes[k].p, shapes[k].u, shapes[k].p.map((_, i) => i).slice(0, shapes[k].p.length / 3)); copies(g, k === 'vidro' ? glass : mat, props[k], 340).renderOrder = k === 'vidro' ? 6 : 0; }
    px = Infinity;
  }).catch(err => console.error('objetos de rua', err))];

  await breathe();
  // ---------- Via Expressa: pórticos com placas antes de cada saída e torres da ponte ----------
  { const onRing = (g, i) => g.rotateY(Math.atan2(...belt.tan(i))).translate(belt.pts[i][0], 0, belt.pts[i][1]), closest = (x, z) => highway.pts.reduce((b, p, i) => Math.hypot(p[0] - x, p[1] - z) < Math.hypot(highway.pts[b][0] - x, highway.pts[b][1] - z) ? i : b, 0);
    const steel = [], panels = {}, X = belt.b + 0.8, put = (i, x, y, z, w, h, d) => steel.push(onRing(new THREE.BoxGeometry(w, h, d).translate(x, y, z), i));
    ['BAIRRO DO NEON', 'ZONA INDUSTRIAL', 'ORLA', 'SERRA', 'AUTÓDROMO'].forEach((name, k) => { const out = k > 3 ? -1 : 1; for (const s of [1, -1]) { // s = sentido de quem lê; a cidade fica à esquerda de quem segue o circuito, e o autódromo à direita
      const i = (closest(...RAMPS[2 * k + (s > 0 ? 1 : 0)].at(-1)) - s * 24 + belt.n) % belt.n;
      for (const e of [1, -1]) put(i, e * X, 3.9, 0, 0.35, 7.8, 0.35); for (const y of [6.3, 7.7]) put(i, 0, y, 0, 2 * X, 0.18, 0.18); for (let q = -X + 1; q < X; q += 2) put(i, q, 7, 0, 0.08, 1.4, 0.08); put(i, -s * 6.4, 7, -s * 0.05, 10.1, 2.6, 0.12); // o verso da placa é chapa lisa
      (panels[(s * out > 0 ? '← ' : '') + name + (s * out > 0 ? '' : ' →')] ??= []).push(onRing(new THREE.PlaneGeometry(10, 2.5).rotateY(s > 0 ? Math.PI : 0).translate(-s * 6.4, 7, -s * 0.25), i));
    } });
    add(mergeGeometries(steel), new THREE.MeshLambertMaterial({ color: 0x8a8f9c, emissive: 0x14161c })).castShadow = true;
    for (const [name, geos] of Object.entries(panels)) add(mergeGeometries(geos), basic(0xffffff, { map: canvasTex(1024, 256, (g, w, h) => {
      g.fillStyle = '#0b5a3c'; g.fillRect(0, 0, w, h); g.strokeStyle = g.fillStyle = '#dfe9e2'; g.lineWidth = 8; g.strokeRect(12, 12, w - 24, h - 24); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 118px Bahnschrift, Arial'; g.fillText(name, w / 2, h / 2 + 6, w - 90); }) }));
    const legs = [], ropes = [], lights = [], TALL = 60, LEG = belt.b + 2.2;
    for (const [x, z] of [[-520, -1040], [-80, -1130], [760, -1055], [1400, -890]]) {
      const c = closest(x, z); for (const s of [1, -1]) { legs.push(onRing(new THREE.BoxGeometry(2, TALL, 2.8).translate(s * LEG, TALL / 2, 0), c)); lights.push(onRing(new THREE.BoxGeometry(0.7, 0.7, 0.7).translate(s * LEG, TALL + 0.5, 0), c)); }
      for (const y of [15, 46]) legs.push(onRing(new THREE.BoxGeometry(2 * LEG, 2, 1.8).translate(0, y, 0), c));
      for (const s of [1, -1]) for (const f of [1, -1]) for (let k = 1; k <= 8; k++) { const a = off(belt, c, s * LEG), b = off(belt, (c + f * k * 3 + belt.n) % belt.n, s * (belt.b + 0.5)), y = TALL - 14 + k * 1.6; ropes.push(a[0], y, a[1], b[0], 0.8, b[1], a[0], y + 0.22, a[1], a[0], y + 0.22, a[1], b[0], 0.8, b[1], b[0], 1.02, b[1]); }
    }
    add(mergeGeometries(legs), basic(0xffffff, { map: canvasTex(4, 256, (g, w, h) => { const q = g.createLinearGradient(0, h, 0, 0); q.addColorStop(0, '#5a86ff'); q.addColorStop(0.35, '#2d3f86'); q.addColorStop(1, '#1a1e33'); g.fillStyle = q; g.fillRect(0, 0, w, h); }) }));
    add(soup(ropes), basic(0x7f8cb8, { side: THREE.DoubleSide })); const beacon = add(mergeGeometries(lights), basic(new THREE.Color(4, 0.25, 0.2), { transparent: true })); beacon.onBeforeRender = () => { beacon.material.opacity = performance.now() % 2400 < 1300 ? 1 : 0.1; };
  }

  await breathe();
  street({ chains, off, free, spare: (x, z) => edge(x, z).d - W, clear, blocked: (x, z) => covered(x, z, 4), district, W, LANE, DEEP, taken: taken2 }); files.push(load(hold));

  await breathe();
  // ---------- Árvores (Gravel Rally tree pack, deni_spa, CC BY): modelo inteiro perto da câmera, foto cruzada longe ----------
  for (const c of chains.slice(0, dirs.length)) for (let i = 9, s = 1; i < c.n - 6; i += 5, s = -s) { // mudas nas calçadas da cidade
    const [x, z] = off(c, i, s * (B + 1.5)); if (['Serra', 'Via Expressa', 'Zona Industrial', 'Chinatown'].includes(district(x, z)) || !free(...off(c, i, s * (B + 0.2))) || edge(x, z).d < B + 1 || !clear(x, z, 8)) continue;
    taken2.push([x, z, 14]); hard.push([x, z, 0.25]); { const kind = pick2(['freixo', 'freixo', 'ameixa', 'muda']); plant(kind, x, 0.2, z, ...(kind === 'muda' ? [0.75, 1.05] : kind === 'ameixa' ? [0.48, 0.6] : [0.42, 0.55])); }
  }
  for (const s of [-1, 1]) { plant('cipreste', FX + 1.5, 0.1, FZ + s * 10, 0.85, 0.95); plant('carvalho', FX - 13, 0.1, FZ + s * 15, 0.8, 0.9); }
  for (let i = 0; i < 400; i++) { const x = rnd(-670, -225), z = rnd(200, 640); if (edge(x, z).d > 26 && !taken.some(t => Math.hypot(t[0] - x, t[1] - z) < t[2] + 4)) { taken.push([x, z, 5]); plant(pick(['bordo', 'carvalho2', 'betulaouro']), x, -0.1, z, 0.8, 1.15); } }
  await breathe();
  const yards = await lots.fill(breathe); // o que sobrou vazio nas quadras
  for (const file of ['arvores', 'mata']) files.push(Promise.all([fetch(`cenario/jogo/${file}.json`).then(r => r.json()), fetch(`cenario/jogo/${file}.bin`).then(r => r.arrayBuffer())]).then(hold).then(([kinds, bin]) => {
    const NEAR = 48, CAP = 60, order = Object.keys(kinds), cut = { side: THREE.DoubleSide, alphaTest: 0.45 }, o = new THREE.Object3D();
    const bark = new THREE.MeshLambertMaterial({ map: tex('casca', { flipY: false }), vertexColors: true, color: new THREE.Color(1.7, 1.7, 1.8) }), leafy = thin(new THREE.MeshLambertMaterial({ map: tex('folhas', { flipY: false }), vertexColors: true, color: new THREE.Color(3.2, 3.2, 3.2), ...cut })), photo = card(thin(new THREE.MeshLambertMaterial({ map: tex(file + '-longe', { flipY: false }), color: new THREE.Color(2, 2, 2), alphaTest: 0.45 })), true);
    const inst = (g, m, n) => { const k = new THREE.InstancedMesh(g, m, n); k.frustumCulled = false; k.count = 0; k.castShadow = true; scene.add(k); return k; };
    const own = new Map(), dress = (name, leaf) => { if (!name) return leaf ? leafy : bark; if (!own.has(name)) { const o = { map: tex(name, { flipY: false }), vertexColors: true }; o.map.repeat.setScalar(32767 / 2048); own.set(name, leaf ? thin(new THREE.MeshLambertMaterial({ ...o, ...cut, color: new THREE.Color(2.4, 2.4, 2.4) })) : new THREE.MeshLambertMaterial({ ...o, color: new THREE.Color(1.6, 1.6, 1.7) })); } return own.get(name); }; // no pacote da mata cada espécie tem folha e casca próprias
    const sets = Object.entries(plants).filter(([name]) => kinds[name]).map(([name, flat0]) => {
      const list = flat0.map(([x, y, z, ...more]) => [x, y + rise(x, z), z, ...more]);
      const { h, w, scale, parts } = kinds[name], u0 = order.indexOf(name) / order.length, u1 = u0 + 1 / order.length, a = w / 0.98, b = h / 0.98; if (SHED[name]) { const hue = new THREE.Color(SHED[name]); for (const t of list) shedding.push([t[0], t[1], t[2], h * t[4], hue]); }
      const near = parts.map(p => {
        const g = new THREE.BufferGeometry(), i16 = new THREE.InterleavedBuffer(new Int16Array(bin, p.at, p.verts * 10), 10), i8 = new THREE.InterleavedBuffer(new Int8Array(bin, p.at, p.verts * 20), 20), u8 = new THREE.InterleavedBuffer(new Uint8Array(bin, p.at, p.verts * 20), 20);
        g.setAttribute('position', new THREE.InterleavedBufferAttribute(i16, 3, 0, true)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(i8, 3, 8, true)); g.setAttribute('uv', new THREE.InterleavedBufferAttribute(i16, 2, 6, true)); g.setAttribute('color', new THREE.InterleavedBufferAttribute(u8, 3, 16, true));
        g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, p.ix, p.count), 1)); return inst(g, dress(p.leaf ? kinds[name].folha : kinds[name].casca, p.leaf), CAP);
      });
      const flat = mesh([-a, 0, 0, a, 0, 0, -a, b, 0, a, b, 0, 0, 0, -a, 0, 0, a, 0, b, -a, 0, b, a], [u0, 0.5, u1, 0.5, u0, 0, u1, 0, u0, 1, u1, 1, u0, 0.5, u1, 0.5], [0, 1, 2, 2, 1, 3, 4, 5, 6, 6, 5, 7, 1, 0, 2, 1, 2, 3, 5, 4, 6, 5, 6, 7]); flat.attributes.normal.array.forEach((_, i, n) => { n[i] = i % 3 === 1 ? 1 : 0; });
      const grow = k => list.map(([x, y, z, turn, s]) => { o.position.set(x, y, z); o.rotation.y = turn; o.scale.setScalar(s * k); o.updateMatrix(); return o.matrix.clone(); });
      return { list, near, r: Math.hypot(w, h / 2), far: inst(flat, photo, list.length), big: grow(scale * 32767), small: grow(1) };
    });
    for (const m of [leafy, bark]) m.map.repeat.setScalar(32767 / 2048); // o uv vem compactado em 1/2048
    // árvore de morro faz sombra de longe: a luz vem inclinada e o mapa de sombra pega até 220 m
    const flat16 = l => { const a = new Float32Array(l.length * 16); l.forEach((m, i) => m.toArray(a, i * 16)); return a; }, lay = (to, q, from, i) => { for (let a = i * 16, b = q * 16, j = 0; j < 16; j++) to[b + j] = from[a + j]; };
    for (const s of sets) { s.big = flat16(s.big); s.small = flat16(s.small); s.out = new Uint32Array(s.list.length); s.full = new Uint8Array(s.list.length); s.herd = view.flock(new Float32Array(s.list.flatMap(([x, y, z, , k]) => [x, y + s.r * k * 0.6, z, s.r * k]))); }
    nearby.push((x, z, k) => { const d = (NEAR * k) ** 2; for (const s of sets) { s.herd.near(x, z, 220, Infinity); let n = 0; for (let i = 0; i < s.full.length; i++) n += s.full[i] = +(n < CAP && s.herd.off[i] < d); } });
    sights.push(() => {
      for (const s of sets) {
        const n = s.herd.seen(s.out)[1], far = s.far.instanceMatrix.array; let f = 0, m = 0;
        for (let q = 0; q < n; q++) { const i = s.out[q]; if (!s.full[i]) lay(far, f++, s.small, i); else { for (const t of s.near) lay(t.instanceMatrix.array, m, s.big, i); m++; } }
        s.far.count = f; if (f) send(s.far.instanceMatrix, f); for (const t of s.near) { t.count = m; t.visible = some(m); if (m) send(t.instanceMatrix, m); }
      }
    }); px = Infinity;
  }).catch(err => console.error('árvores', err)));

  await breathe();
  // ---------- Pontos de evento: coluna de luz, anel no chão e placa ----------
  const free3 = new THREE.Group(); scene.add(free3);
  const fade = canvasTex(4, 128, (g, w, h) => { const r = g.createLinearGradient(0, 0, 0, h); r.addColorStop(0, '#000'); r.addColorStop(1, '#fff'); g.fillStyle = r; g.fillRect(0, 0, w, h); });
  const beam = new THREE.CylinderGeometry(3.2, 3.2, 70, 24, 1, true).translate(0, 35, 0), ring = new THREE.RingGeometry(5.6, 6.2, 48).rotateX(-Math.PI / 2).translate(0, 0.04, 0);
  for (const p of spots) {
    const g = new THREE.Group(); g.position.set(p.at[0], (p.at[3] ?? 0) + rise(...p.at), p.at[1]);
    const light = new THREE.Mesh(beam, new THREE.MeshBasicMaterial({ map: fade, color: p.color, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    const floor = new THREE.Mesh(ring, basic(p.color, { transparent: true, depthWrite: false })); light.renderOrder = 6; floor.renderOrder = 4;
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ depthWrite: false, fog: false, map: canvasTex(512, 96, (c, w, h) => { c.font = 'italic bold 60px Bahnschrift, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 10; c.strokeStyle = '#05060c'; c.strokeText(p.name, w / 2, h / 2, w - 30); c.fillStyle = p.color; c.fillText(p.name, w / 2, h / 2, w - 30); }) }));
    label.position.y = 6.4; label.scale.set(9.6, 1.8, 1); label.renderOrder = 7;
    if (p.home) { floor.scale.setScalar(0.6); light.position.y = 8.2; label.visible = false; } // o anel cabe no box, a luz sai do telhado e o nome já está no letreiro
    g.add(light, floor, label); free3.add(g);
    Object.assign(p, { light, floor });
  }

  await breathe();
  // ---------- Radares: pórtico com câmeras, painel do recorde nos dois sentidos e faixa no chão. Os postes ficam fora do asfalto ----------
  { const steel = [], glow = [], stripes = [], dark = new THREE.MeshLambertMaterial({ color: 0x3a3d4a, emissive: 0x12131b }), violet = basic(new THREE.Color(1.5, 1.05, 2.4)), put = adder(free3), halo = canvasTex(128, 128, (g, w, h) => { const l = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); l.addColorStop(0, '#fff'); l.addColorStop(0.25, '#9fb4ff'); l.addColorStop(1, '#000'); g.fillStyle = l; g.fillRect(0, 0, w, h); });
    for (const r of RADARS) {
      const on = g => g.rotateY(Math.atan2(...r.dir)).translate(r.at[0], r.y, r.at[1]), X = r.wall + 0.9, box = (list, w, h, d, x, y, z) => list.push(on(new THREE.BoxGeometry(w, h, d).translate(x, y, z)));
      for (const e of [1, -1]) { box(steel, 0.32, 7.6, 0.32, e * X, 3.8, 0); box(steel, 0.9, 0.18, 0.9, e * X, 0.09, 0); box(steel, 0.7, 0.55, 0.9, e * (X - 2.4), 5.75, 0); for (const z of [0.47, -0.47]) box(glow, 0.3, 0.3, 0.06, e * (X - 2.4), 5.75, z); }
      for (const y of [6.2, 7.5]) box(steel, 2 * X, 0.16, 0.16, 0, y, 0); box(glow, 2 * X, 0.07, 0.07, 0, 7.66, 0); box(steel, 9.3, 2.1, 0.3, 0, 6.85, 0);
      stripes.push(on(new THREE.PlaneGeometry(2 * r.wall - 1.4, 0.5).rotateX(-Math.PI / 2).translate(0, 0.035, 0)));
      const map = canvasTex(1024, 224, () => {}), flash = new THREE.Group(); put(mergeGeometries([0, Math.PI].map(a => on(new THREE.PlaneGeometry(9, 1.9).translate(0, 0, 0.17).rotateY(a).translate(0, 6.85, 0)))), basic(0xffffff, { map }));
      const spark = new THREE.SpriteMaterial({ map: halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); let born = 0;
      for (const e of [1, -1]) { const s = new THREE.Sprite(spark); s.position.set(...on(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([e * (X - 2.4), 5.6, 0], 3))).attributes.position.array); s.scale.setScalar(9); s.renderOrder = 8; s.onBeforeRender = () => { spark.opacity = Math.max(0, 1 - (performance.now() - born) / 450); if (!spark.opacity) flash.visible = false; }; flash.add(s); } flash.visible = false; free3.add(flash);
      gates[r.id] = { flash() { born = performance.now(); spark.opacity = 1; flash.visible = true; }, draw(best, goal) { // painel: recorde à esquerda, o que falta à direita
        const c = map.image, g = c.getContext('2d'), w = c.width, h = c.height; g.fillStyle = '#080914'; g.fillRect(0, 0, w, h); g.textBaseline = 'middle'; g.textAlign = 'center';
        for (const [x, small, big, color] of [[w * 0.27, diz('SEU RECORDE'), best ? `${best} km/h` : diz('sem marca'), '#ffc53d'], [w * 0.73, goal ? diz('PRÓXIMA META') : diz('META'), goal ? `${goal} km/h` : diz('completo'), goal ? '#c9a8ff' : '#5dffa0']]) { g.font = 'bold 40px Bahnschrift, Arial'; g.fillStyle = '#aab2cc'; g.fillText(small, x, 52); g.font = 'bold 96px Bahnschrift, Arial'; g.fillStyle = color; g.fillText(big, x, 140, w * 0.44); }
        g.fillStyle = '#30344e'; g.fillRect(w / 2 - 2, 30, 4, h - 60); map.needsUpdate = true; } };
    }
    put(mergeGeometries(steel), dark); put(mergeGeometries(glow), violet); put(mergeGeometries(stripes), basic(0xb98cff, { transparent: true, opacity: 0.5, depthWrite: false }), { order: 3 }); }

  await breathe();
  // ---------- Decoração de corrida: muros de neon fechando o circuito, placas, setas, largada e traçado ----------
  const courses = new Map();
  // Põe uma malha pronta em cima do relevo da Serra
  function climb(m, long) {
    const g = m.geometry, a = {}; if (g.groups.length || g.attributes.position?.isInterleavedBufferAttribute) return; for (const k in g.attributes) a[k] = [g.attributes[k].array, g.attributes[k].itemSize];
    const r = drape(a, g.index?.array, long); if (!r) return; const n = new THREE.BufferGeometry(); for (const k in r.attrs) n.setAttribute(k, new THREE.Float32BufferAttribute(...r.attrs[k])); if (r.index) n.setIndex(r.index instanceof Array ? r.index : [...r.index]); m.geometry = n;
  }
  // Reta de arrancada: faixas, muros, placas de quanto falta, semáforo e chegada
  function dragStrip(id) {
    const { from, dir, length: L } = STRIPS[id], group = new THREE.Group(), put = adder(group), D = W - 0.04, turn = Math.atan2(...dir); scene.add(group);
    const on = (g, s = 0) => g.translate(0, 0, s).rotateY(turn).translate(from[0], 0, from[1]), box = (w, h, d, x, y, s) => on(new THREE.BoxGeometry(w, h, d).translate(x, y, 0), s), all = L + 260, mid = all / 2 - 20, flatAt = (w, d, x, s, y = 0.03) => on(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, 0), s);
    for (const s of [1, -1]) { put(box(0.12, 0.85, all, s * D, 0.42, mid), basic(0x1a1c2a)); put(box(0.14, 0.12, all, s * D, 0.91, mid), basic(s > 0 ? 0x18b8ff : 0xff2f8e)); }
    put(mergeGeometries([0, 3.4, -3.4].map(x => flatAt(0.14, L, x, L / 2)).concat(LANES.map(x => flatAt(2.6, 0.35, x, 2.6)))), basic(0xdfe3ee, { transparent: true, opacity: 0.85, depthWrite: false }), { order: 3 });
    const check = canvasTex(256, 64, (g, w, h) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 2 ? '#f4f4f4' : '#101116'; g.fillRect(x * 16, y * 16, 16, 16); } });
    put(flatAt(2 * D, 3.4, 0, L, 0.035), basic(0xffffff, { map: check, transparent: true, depthWrite: false }), { order: 3 });
    const steel = []; for (const [s, h] of [[9, 6.4], [L, 6.8]]) { for (const e of [1, -1]) steel.push(box(0.3, h, 0.3, e * (D + 0.5), h / 2, s)); steel.push(box(2 * D + 1.3, 0.3, 0.3, 0, h, s)); } put(mergeGeometries(steel), new THREE.MeshLambertMaterial({ color: 0x3a3d4a, emissive: 0x14161f }));
    put(on(new THREE.PlaneGeometry(2 * D, 1.5).rotateY(Math.PI).translate(0, 5.9, -0.2), L), basic(0xffffff, { map: check }));
    const lamps = [0, 1, 2, 3].map(k => put(mergeGeometries([1, -1].map(e => on(new THREE.SphereGeometry(0.34, 16, 12).translate(e * 3.4 + 1.35 - 0.9 * k, 5.75, 0), 9))), basic(0x23252f))), hues = [0xffa21a, 0xffa21a, 0xffa21a, 0x2bff7a];
    for (let left = 100; left < L; left += 100) for (const s of [1, -1]) put(on(new THREE.PlaneGeometry(2, 1.1).rotateY(Math.PI).translate(s * (D + 1.1), 1.8, 0), L - left), basic(0xffffff, { map: canvasTex(160, 88, (g, w, h) => { g.fillStyle = '#12131c'; g.fillRect(0, 0, w, h); g.fillStyle = '#e6ff3d'; g.font = 'bold 52px Bahnschrift, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(left + ' m', w / 2, h / 2 + 3, w - 12); }) }));
    let lit = -1; const lights = clock => { const n = clock >= 0 ? 4 : Math.max(0, Math.floor(clock + 3.02) + 1); if (n === lit) return; lit = n; lamps.forEach((m, k) => m.material.color.set(n === 4 ? k === 3 ? hues[3] : 0x23252f : k < Math.min(3, n) ? hues[k] : 0x23252f)); };
    const out = { id, group, guide: {}, paint() {}, lights }; courses.set(id, out); return out;
  }
  function course(id) {
    if (courses.has(id)) return courses.get(id);
    if (STRIPS[id]) return dragStrip(id);
    const t = trackBy(id), { N, pts, tan, line } = t, fast = t.wall > W, D = t.wall - 0.04, S = fast ? 1.7 : 1, group = new THREE.Group(); scene.add(group);
    const put = adder(group), on = (g, i) => g.rotateY(Math.atan2(tan[i][0], tan[i][1])).translate(pts[i][0], 0, pts[i][1]);
    if (!t.y) road(id, put, 2); // desenhado antes: cobre os cruzamentos da cidade
    for (const s of [1, -1]) {
      put(ribbon(t, () => [s * D, 0], () => [s * D, 0.85]), basic(0x1a1c2a));
      put(ribbon(t, () => [s * D, 0.85], () => [s * (D + 0.02), 0.97]), basic(s > 0 ? 0x18b8ff : 0xff2f8e));
    }
    // placas de distância até o ápice: referência de freada para quem corre sem o traçado
    for (const m of fast ? [300, 200, 100] : [150, 100, 50]) put(mergeGeometries(t.corners.map(c => {
      const i = (c.apex - Math.round(m / t.ds) + N) % N, s = line[c.apex] > 0 ? -1 : 1;
      const hung = !fast && covered(...pts[i]); return on(new THREE.PlaneGeometry(1.7 * S, 1.1 * S).rotateY(Math.PI).translate(s * (hung ? D - 0.9 : D + 0.7 * S), hung ? 4.2 : 1.7 * S, 0), i); // no túnel da Serra ela fica pendurada na parede
    })), basic(0xffffff, { map: canvasTex(128, 80, (g, w, h) => {
      g.fillStyle = '#a9abb4'; g.fillRect(0, 0, w, h); g.fillStyle = '#c4122b'; g.fillRect(0, h - 12, w, 12);
      g.fillStyle = '#111'; g.font = 'bold 56px Bahnschrift, Arial'; g.textAlign = 'center'; g.fillText(m, w / 2, 55);
    }) }));
    const arrows = [];
    for (const c of t.corners) {
      const inside = Math.sign(line[c.apex]);
      for (let k = -3; k <= 6; k++) { // o carro vê o muro externo de frente: a seta aponta para dentro da curva
        const g = on(new THREE.PlaneGeometry(3.4 * S, 1.5 * S).rotateY(inside * Math.PI / 2).translate(-inside * (D + 0.1), 1.9 * S, 0), (c.apex + k * 2 + N) % N), uv = g.attributes.uv;
        if (inside > 0) for (let q = 0; q < 4; q++) uv.setX(q, 1 - uv.getX(q));
        arrows.push(g);
      }
    }
    put(mergeGeometries(arrows), basic(0xffffff, { map: canvasTex(128, 64, (g, w, h) => {
      g.fillStyle = '#12131c'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffb52e';
      g.beginPath(); for (const [x, y] of [[36, 6], [64, 6], [96, 32], [64, 58], [36, 58], [68, 32]]) g.lineTo(x, y); g.fill();
    }) }));
    put(on(new THREE.BoxGeometry(D * 2, 0.9, 0.3).translate(0, 6, 0), 0), basic(0xffb52e));
    put(on(new THREE.PlaneGeometry(t.half * 2, 1.2).rotateX(-Math.PI / 2).translate(0, 0.02, 0), 0), basic(0xdddddd, { transparent: true }), { order: 3 });
    // traçado ideal, com cor conforme a sua velocidade
    const geo = ribbon(t, i => [line[i] + 0.22, 0.03], i => [line[i] - 0.22, 0.03]); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array((N + 1) * 6), 3));
    const guide = put(geo, basic(0xffffff, { vertexColors: true, transparent: true, opacity: 0.75, depthWrite: false }), { order: 4 });
    const paint = w => {
      const c = guide.geometry.attributes.color; // na Serra a linha ganhou uma malha nova, que sobe o morro
      for (let j = 0; j < 70; j++) {
        const i = (w.idx + j) % N, over = w.vx - w.track.ideal.v[i], [r, g, b] = over > 2 ? [1, 0.08, 0.1] : over > -3 ? [1, 0.65, 0.05] : [0.05, 0.85, 0.4];
        for (const q of i === 0 ? [0, N] : [i]) { c.setXYZ(2 * q, r, g, b); c.setXYZ(2 * q + 1, r, g, b); }
      }
      c.needsUpdate = true;
    };
    if (t.y) group.traverse(({ geometry: g }) => { if (!g) return; const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + HIGH(p.getX(i))); }); // rodovia: tudo sobe para cima do viaduto
    else for (const m of group.children) climb(m, m === guide ? Infinity : undefined); // e na Serra, junto com o morro. O traçado não é partido: as cores dele andam pela ordem dos pontos
    const out = { id, track: t, group, guide, paint }; courses.set(id, out); return out;
  }
  const arch = new THREE.Group(); arch.visible = false; scene.add(arch);
  // Chegada de um desafio: pórtico e faixa xadrez no fim do trecho
  { const put = adder(arch), chess = canvasTex(256, 32, (g, w, h) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 2; y++) { g.fillStyle = (x + y) % 2 ? '#f4f4f4' : '#101116'; g.fillRect(x * 16, y * 16, 16, 16); } });
    put(new THREE.PlaneGeometry(2 * W, 2).rotateX(-Math.PI / 2).translate(0, 0.035, 0), basic(0xffffff, { map: chess, transparent: true, depthWrite: false }), { order: 4.1 }); put(new THREE.PlaneGeometry(2 * W, 1.1).rotateY(Math.PI).translate(0, 6, 0), basic(0xffffff, { map: chess, side: THREE.DoubleSide })); put(new THREE.BoxGeometry(2 * W, 0.12, 0.2).translate(0, 5.35, 0), basic(new THREE.Color(0.7, 1.2, 3))); }
  function bow({ pts, tan }, i) { const [gx, gz] = slant(...pts[i]); arch.position.set(pts[i][0], rise(...pts[i]), pts[i][1]); arch.rotation.set(-Math.atan(gx * tan[i][0] + gz * tan[i][1]), Math.atan2(tan[i][0], tan[i][1]), 0, 'YXZ'); }
  // Mostra um circuito montado, ou a cidade livre com id = null
  function show(id, span) {
    const now = id && course(id); arch.visible = !!span; if (span) bow(trackBy(id), span[1]);
    for (const c of courses.values()) c.group.visible = c === now;
    free3.visible = !id; return now;
  }
  await breathe();
  createAutodromo({ add, basic, additive, canvasTex, copies, ribbon, asphalt: plain }); thicket(trackBy('autodromo').pts.filter((_, i) => i % 3 === 0), 48, 5, 6, 130);
  await breathe();
  for (const m of [...scene.children]) if (m.isMesh && !m.isInstancedMesh && m.frustumCulled && m !== ground) { climb(m, m.geometry === landGeo ? Infinity : undefined); await breathe(); }
  for (const l of lamps) l[1] += rise(l[0], l[2]);
  // Malha opaca que cobre o mapa inteiro vira ladrilhos com os mesmos vértices: só vão para a placa os que estão à vista
  const TILE = 1200, own = m => Object.hasOwn(m, 'onBeforeRender');
  for (const m of [...scene.children]) {
    await breathe();
    const g = m.geometry; if (!m.isMesh || m.isInstancedMesh || m.material.transparent || own(m)) continue; const p = g.attributes.position, ix = g.index?.array, n = ix?.length ?? p.count; if (n < 90000) continue;
    g.computeBoundingSphere(); if (g.boundingSphere.radius < 1000) continue; const tiles = new Map();
    for (let i = 0; i < n; i += 3) { const a = ix ? ix[i] : i, key = Math.floor(p.getX(a) / TILE) * 1000 + Math.floor(p.getZ(a) / TILE); if (!tiles.has(key)) tiles.set(key, []); tiles.get(key).push(a, ix ? ix[i + 1] : i + 1, ix ? ix[i + 2] : i + 2); }
    for (const list of tiles.values()) { const q = new THREE.BufferGeometry(), box = new THREE.Box3(), v = new THREE.Vector3(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(list); for (const i of list) box.expandByPoint(v.fromBufferAttribute(p, i)); q.boundingBox = box; q.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); const t = m.clone(); t.geometry = q; scene.add(t); }
    scene.remove(m);
  }
  await breathe();
  const still = m => { m.updateMatrix(); m.matrixAutoUpdate = false; }; // cenário não anda: não precisa refazer a posição a cada quadro
  for (const m of scene.children) if (m.isMesh && !own(m) && m.position.lengthSq() === 0) still(m); free3.traverse(m => { if (!own(m)) still(m); });
  // Nas qualidades menores, o que já sumiu na neblina nem é desenhado. Por camada, e não por visible, que outros trechos já usam
  const loose = scene.children.filter(m => m.isMesh && !m.isInstancedMesh && !own(m) && m.frustumCulled).map(m => { m.geometry.boundingSphere ?? m.geometry.computeBoundingSphere(); return [m, m.geometry.boundingSphere]; });
  nearby.push((x, z) => { const far = detail > 0.75 ? Infinity : detail > 0.5 ? 620 : detail > 0.4 ? 470 : 340; for (const [m, { center: c, radius: r }] of loose) m.layers.mask = +(Math.hypot(c.x - x, c.z - z) - r < far); });
  scene.traverse(m => {
    if (m.isMesh && m.material.isMeshLambertMaterial && !m.isInstancedMesh) m.receiveShadow = true;
    if (m.material && !m.material.isMeshStandardMaterial) m.material.forceSinglePass = true; // sem isto o Three.js desenha cada transparente duas vezes e reconfere o material a cada quadro: um quinto do trabalho do processador
  });
  // Qualidade: alta com mapa fino, média com mapa menor, baixa sem sombra. Desligar castShadow refaz todos os shaders e trava o jogo por um segundo: só na mínima, que ganha com isso em cada ponto da tela
  function setDetail(v) {
    detail = v; px = Infinity; RELIEF.value = +(v > 0.5); SHEEN.force.value = v > 0.5 ? 3 : 0; moon0.autoUpdate = v > 0.5; moon0.intensity = +(v > 0.5); moon0.radius = v > 0.75 ? SOFT : 1; moonlight.castShadow = v > 0.4; const n = v > 0.75 ? 2048 : 1024;
    if (moon0.mapSize.x !== n) { moon0.mapSize.set(n, n); moon0.map?.dispose(); moon0.map = null; }
  }
  const people = createPeople(scene, kerb.loops, hard, placed, district, breathe, Promise.all(files)); // entra depois do resto da cidade, sem segurar a saída da garagem
  built(); await Promise.all(files);
  return { sign, shedding, people, yards, show, shadow, detail: setDetail };
}
