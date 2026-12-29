// Peças procedurais: medem a carroceria com raios e se moldam a qualquer carro.
import { diz } from './idioma.js';
import * as THREE from 'three';

export const PARTS = {
  // aerofólio, capô e body kit saíram da garagem; makePart ainda monta os dos rivais
  drop: [['none', diz('Original')], ['low', diz('Baixa')], ['slam', diz('No chão')]],
  // melhorias: mudam a física (upgrade em sim.js), não o visual
  engine: [['none', diz('Original')], ['s1', diz('Rua')], ['s2', diz('Esportivo')], ['s3', diz('Corrida')]],
  tires: [['none', diz('Originais')], ['s1', diz('Rua')], ['s2', diz('Esportivos')], ['s3', diz('Corrida')]],
  gearbox: [['none', diz('Original')], ['s1', diz('Rua')], ['s2', diz('Esportivo')], ['s3', diz('Corrida')]],
  diff: [['none', diz('Original')], ['s1', diz('Rua')], ['s2', diz('Esportivo')], ['s3', diz('Corrida')]],
  aero: [['none', diz('Original')], ['s1', diz('Fundo liso')], ['s2', diz('Dutos selados')], ['s3', diz('Pacote de pista')]],
  nitro: [['none', diz('Original')], ['s1', diz('Tanque médio')], ['s2', diz('Tanque grande')], ['s3', diz('Tanque duplo')]],
  brakes: [['none', diz('Originais')], ['s1', diz('Rua')], ['s2', diz('Esportivos')], ['s3', diz('Corrida')]],
  weight: [['none', diz('Original')], ['s1', diz('Banco leve')], ['s2', diz('Interior vazio')], ['s3', diz('Fibra de carbono')]],
};
export const DROP = { none: 0, low: 0.04, slam: 0.075 };

// Une seções (anéis de pontos) em um sólido de faces planas
function loft(rings) {
  const pos = [], uv = [], M = rings[0].length;
  const tri = (...p) => p.forEach(q => { pos.push(...q); uv.push((q[0] + q[1]) * 9, (q[2] + q[1]) * 9); });
  for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < M; j++) {
    const a = rings[i][j], b = rings[i][(j + 1) % M], c = rings[i + 1][j], d = rings[i + 1][(j + 1) % M];
    tri(a, c, b); tri(b, c, d);
  }
  const e = rings.at(-1);
  for (let j = 1; j + 1 < M; j++) { tri(rings[0][0], rings[0][j], rings[0][j + 1]); tri(e[0], e[j + 1], e[j]); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals(); return g;
}
const box = (w, h, d, x, y, z) => { const X = [x - w / 2, x + w / 2], Y = [y - h / 2, y + h / 2]; return loft([z - d / 2, z + d / 2].map(q => [[X[0], Y[0], q], [X[1], Y[0], q], [X[1], Y[1], q], [X[0], Y[1], q]])); };
const range = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));

// Mede a lataria. Cada função devolve a coordenada da superfície ou null
export function probe(geometry, bounds, axles) {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), rc = new THREE.Raycaster();
  const cast = (o, d, k) => { rc.set(new THREE.Vector3(...o), new THREE.Vector3(...d)); const h = rc.intersectObject(mesh)[0]; return h ? h.point[k] : null; };
  const p = {
    top: (x, z) => cast([x, 4, z], [0, -1, 0], 'y'),
    side: (z, y) => cast([4, y, z], [-1, 0, 0], 'x'),
    end: (x, y, s) => cast([x, y, 6 * s], [0, 0, -s], 'z'),
    bounds, axles,
  };
  p.half = Math.max(...range(0.35, 0.75, 6).map(y => p.side(0, y) ?? 0));
  const lowest = ok => range(bounds.min.y + 0.02, bounds.min.y + 0.5, 25).find(ok) ?? bounds.min.y + 0.12;
  p.endY = s => lowest(y => [0, 0.45 * p.half, -0.45 * p.half].every(x => { const z = p.end(x, y, s); return z !== null && s * z > s * (s > 0 ? bounds.max.z : bounds.min.z) - 0.32; }));
  p.sideY = lowest(y => (p.side(0, y) ?? 0) > p.half - 0.14);
  return p;
}

// Lâmina que acompanha o contorno do para-choque (s = 1 dianteiro, -1 traseiro)
function bumperLip(p, s, ext, thick) {
  const y = p.endY(s), xs = range(-p.half * 0.93, p.half * 0.93, 21);
  let zs = xs.map(x => { const z = p.end(x, y + 0.02, s); return z === null ? null : z * s; });
  const min = Math.min(...zs.filter(z => z !== null));
  zs = zs.map(z => z ?? min).map((z, i, a) => Math.max(z, Math.min(a[i - 1] ?? z, a[i + 1] ?? z))); // fecha buracos de grade
  return { y, zs, xs, geo: loft(xs.map((x, i) => [[x, y - thick, s * (zs[i] - 0.3)], [x * 1.03, y - thick, s * (zs[i] + ext)], [x * 1.03, y - thick * 0.35, s * (zs[i] + ext)], [x, y + 0.02, s * (zs[i] - 0.02)], [x, y + 0.02, s * (zs[i] - 0.3)]])) };
}
function skirts(p, ext, h) {
  const y = p.sideY, a = p.axles.rear + p.axles.radius + 0.1, b = p.axles.front - p.axles.radius - 0.1;
  return [1, -1].map(s => loft(range(a, b, 9).map(z => {
    const x = p.side(z, y + 0.03) ?? p.half - 0.05;
    return [[s * (x - 0.12), y - h, z], [s * (x + ext), y - h, z], [s * (x + ext), y - h * 0.5, z], [s * (x + 0.005), y + 0.05, z], [s * (x - 0.12), y + 0.05, z]];
  })));
}

const blade = (w, y, z, chord, tilt) => loft([-w, w].map(x => [[x, y, z + chord / 2], [x, y + 0.028 + tilt * 0.45, z], [x, y + tilt + 0.012, z - chord / 2], [x, y + tilt - 0.006, z - chord / 2], [x, y + tilt * 0.3 - 0.008, z]]));

// Devolve uma lista de [geometria, 'paint' | 'carbon' | 'dark']
export function makePart(kind, option, p) {
  if (option === 'none') return [];
  const { bounds } = p;
  if (kind === 'kit') {
    const race = option === 'race', front = bumperLip(p, 1, race ? 0.13 : 0.05, race ? 0.035 : 0.075), rear = bumperLip(p, -1, race ? 0.1 : 0.03, race ? 0.035 : 0.06), mat = race ? 'carbon' : 'paint';
    const out = [[front.geo, mat], [rear.geo, mat], ...skirts(p, race ? 0.09 : 0.04, race ? 0.04 : 0.07).map(g => [g, mat])];
    if (race) {
      for (const s of [1, -1]) { // pontas do splitter e aletas do difusor
        const i = s > 0 ? 18 : 2;
        out.push([box(0.02, 0.11, 0.24, s * p.half * 0.93, front.y + 0.035, front.zs[i] - 0.02), 'carbon']);
      }
      for (const x of [-0.42, -0.21, 0, 0.21, 0.42]) out.push([box(0.018, 0.1, 0.3, x * p.half * 1.2, rear.y - 0.05, -rear.zs[10] + 0.06), 'carbon']);
    }
    return out;
  }
  if (kind === 'hood') {
    const zc = p.axles.front + 0.12, at = (x, w) => {
      const t = range(0, 1, 6), y = t.map(k => p.top(x, zc + 0.3 - 0.62 * k)), h = [0.085, 0.09, 0.08, 0.055, 0.03, 0.005];
      const base = t.map((k, i) => y[i] ?? y.find(q => q !== null) ?? bounds.max.y * 0.7);
      const ring = (i, f, z) => [[x - w * f, base[i] - 0.03, z], [x + w * f, base[i] - 0.03, z], [x + w * f * 0.86, base[i] + h[i] * f, z], [x - w * f * 0.86, base[i] + h[i] * f, z]];
      return [[loft(t.map((k, i) => ring(i, 1, zc + 0.3 - 0.62 * k))), 'paint'], [loft([ring(0, 0.84, zc + 0.304), ring(0, 0.84, zc + 0.29)]), 'dark']];
    };
    return option === 'scoop' ? at(0, 0.25) : [...at(p.half * 0.38, 0.13), ...at(-p.half * 0.38, 0.13)];
  }
  if (kind === 'wing') {
    const limit = bounds.max.y * 0.5;
    const z0 = range(bounds.min.z + 0.02, bounds.max.z, 240).find(z => (p.top(0, z) ?? 0) > limit) ?? bounds.min.z + 0.2;
    const zb = z0 + 0.12, y0 = p.top(0, zb), w = range(p.half * 0.95, 0.3, 14).find(x => (p.top(x, zb) ?? 0) > y0 - 0.09) ?? 0.5;
    if (option === 'lip') {
      const back = 0.07, up = 0.09;
      return [[loft(range(-w * 0.98, w * 0.98, 13).map(x => { const y = p.top(x, zb) ?? y0; return [[x, y + 0.012, zb + 0.08], [x, y + up + 0.02, z0 - back], [x, y + up - 0.012, z0 - back], [x, y - 0.03, zb - 0.02]]; })), 'paint']];
    }
    const gt = option === 'gt', h = gt ? 0.27 : 0.2, span = Math.min(p.half * 0.97, w * 1.25), zw = zb - 0.02, tall = gt ? 0.16 : h + 0.16;
    const out = [[blade(span, y0 + h, zw, gt ? 0.3 : 0.26, 0.06), gt ? 'carbon' : 'paint']];
    if (!gt) out.push([blade(span, y0 + h * 0.45, zw + 0.03, 0.2, 0.04), 'paint']);
    for (const s of [1, -1]) {
      out.push([box(0.018, tall, 0.34, s * span, y0 + h + (gt ? 0.02 : 0.08 - tall / 2 + 0.06), zw), gt ? 'carbon' : 'paint']);
      const x = s * w * 0.55, y = p.top(x, zw) ?? y0;
      out.push([box(0.025, y0 + h - y + 0.05, 0.13, x, (y0 + h + y) / 2, zw), 'dark']);
    }
    return out;
  }
  return [];
}

let weave;
export function carbonMaterial(env) {
  if (!weave) {
    const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
    for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 4 < 2 ? '#24272d' : '#101216'; g.fillRect(x * 8, y * 8, 8, 8); }
    weave = new THREE.CanvasTexture(c); weave.colorSpace = THREE.SRGBColorSpace; weave.wrapS = weave.wrapT = THREE.RepeatWrapping; weave.anisotropy = 8;
  }
  return new THREE.MeshStandardMaterial({ map: weave, metalness: 0.35, roughness: 0.28, envMap: env, side: THREE.DoubleSide });
}
