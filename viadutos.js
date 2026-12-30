// Rodovias suspensas e túneis: tabuleiro, muretas, pilares, montanhas furadas e a luz lá dentro. O traçado e as alturas vêm de cidade.js
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TRACK } from './sim.js';
import { HIGHWAYS, SLOPES, TUNNELS, curbs, edge, nearest } from './cidade.js';

const W = TRACK.wall, GLOW = { leste: [0.25, 1.5, 2.1], oeste: [2.2, 0.45, 1.25] };
const NAMES = ['TÚNEL DA ENSEADA', 'TÚNEL DO LESTE', 'TÚNEL DO POENTE', 'TÚNEL DA MATA', 'TÚNEL DO VALE', 'TÚNEL DA SERRA', 'TÚNEL DO MIRANTE', 'TÚNEL DA NEBLINA'];
// Cada rodovia e cada rampa no mesmo formato das ruas de cenario.js, com a altura de cada ponto em y
export const skyways = [...Object.entries(HIGHWAYS).map(([id, { track: t }]) => ({ id, n: t.N, pts: [...t.pts, t.pts[0]], y: [...t.y, t.y[0]], nor: i => t.nor[i % t.N], tan: i => t.tan[i % t.N], ds: t.ds })),
  ...SLOPES.map(({ id, pts, y }) => { const tan = i => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }; return { id, ramp: true, n: pts.length - 1, pts, y, tan, nor: i => { const t = tan(i); return [t[1], -t[0]]; }, ds: 6 }; })];
// Montanha de cada túnel: s = metros a partir da entrada, o = metros para o lado
const smooth = f => (f = Math.min(1, Math.max(0, f))) * f * (3 - 2 * f);
const SMALL = [[60, 95, 17], [42, 62, 12]]; // [comprimento das pontas, até onde vai para os lados, altura] dos dois da Serra: entre as curvas não cabe montanha larga
export const tunnels = TUNNELS.map(({ track: t, from, n }, k) => {
  const [FLANK, REACH, HIGHEST] = SMALL[k - 6] ?? [70, 120, 17.5];
  const L = n * t.ds, i = s => ((from + s / t.ds) % t.N + t.N) % t.N, w = t.wall, y = s => { const f = i(s), a = Math.floor(f); return t.y ? t.y[a] + (t.y[(a + 1) % t.N] - t.y[a]) * (f - a) : 0; };
  const at = (s, o) => { const f = i(s), a = Math.floor(f), b = (a + 1) % t.N, q = f - a, m = c => t.pts[a][c] + (t.pts[b][c] - t.pts[a][c]) * q + (t.nor[a][c] + (t.nor[b][c] - t.nor[a][c]) * q) * o; return [m(0), m(1)]; };
  const tall = (s, o) => { const [x, z] = at(s, o), k = smooth(s < 0 ? 1 + s / FLANK : s > L ? 1 - (s - L) / FLANK : 1) * (0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, Math.abs(o) / REACH))); return (y(Math.min(L, Math.max(0, s))) + HIGHEST + (HIGHEST - 2.5) * Math.sin(Math.PI * Math.min(1, Math.max(0, s / L))) + 3.5 * Math.sin(x * 0.06) * Math.cos(z * 0.05)) * k - 2 * (1 - k); };
  return { FLANK, REACH, name: NAMES[k], L, w, y, at, tall, cut: w + 2.6, roof: w > W ? 9.6 : 7.4, pts: Array.from({ length: n + 1 }, (_, q) => t.pts[(from + q) % t.N]) };
});
// Dentro de algum túnel, ou na boca dele?
export const covered = (x, z, more = 0) => tunnels.some(t => t.pts.some(p => Math.hypot(p[0] - x, p[1] - z) < t.w + 4 + more));
export const piers = []; // onde os pilares pisam: createHighways preenche
// Há viaduto por cima deste lugar, mais baixo do que h metros?
export const roofed = (x, z, h) => { const q = nearest(x, z, false, 'alto'); return q.d < W + 1.8 && q.y - 2.4 < h; };

export function createHighways({ add, basic, additive, canvasTex, asphalt, marks, land, plant, pick, rnd }) {
  const quad = (out, a, b, c, d) => out.push(...a, ...b, ...c, ...c, ...b, ...d), geo = (p, u) => { const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); if (u) g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.computeVertexNormals(); return g; };
  const P = (c, i, o, up = 0) => { const n = c.nor(i), p = c.pts[i]; return [p[0] + n[0] * o, c.y[i] + up, p[1] + n[1] * o]; }, flatUv = p => p.flatMap((v, i) => i % 3 ? [] : [v / (2 * W), p[i + 2] / (2 * W)]);
  // ---------- Tabuleiro: opaco, para tapar a rua de baixo. O pé das rampas, ainda no chão, é pintado junto com as ruas ----------
  const solid = (map, bias) => { const m = map.clone(); Object.assign(m, { transparent: false, depthWrite: true, stencilWrite: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -3 * bias }); m.onBeforeCompile = map.onBeforeCompile; m.customProgramCacheKey = map.customProgramCacheKey; return m; };
  const decks = [[], []], ramps = [], foot = [], belly = [];
  for (const c of skyways) for (let i = 0; i < c.n; i++) {
    const dip = j => c.ramp && c.y[j] > 9 && skyways.slice(0, 2).some(d => d.pts.some(p => Math.hypot(p[0] - c.pts[j][0], p[1] - c.pts[j][1]) < 2 * W)) ? -0.06 : 0; // na junção a rampa passa por baixo da pintura da rodovia
    const u = dip(i), v = dip(i + 1), [a, b, d, e] = [P(c, i, W, u), P(c, i, -W, u), P(c, i + 1, W, v), P(c, i + 1, -W, v)];
    if (c.ramp) { quad(c.y[i + 1] < 0.001 ? foot : ramps, a, b, d, e); } else { quad(decks[0], a, b, d, e); const s = i * c.ds / 76, S = (i + 1) * c.ds / 76; decks[1].push(0, s, 1, s, 0, S, 0, S, 1, s, 1, S); }
    if (c.y[i + 1] > 1.3) for (const [o, h, O, H] of [[W + 0.4, -1.1, 4, -1.3], [4, -1.3, 2.8, -2.3], [2.8, -2.3, -2.8, -2.3], [-2.8, -2.3, -4, -1.3], [-4, -1.3, -W - 0.4, -1.1]]) quad(belly, P(c, i, o, h), P(c, i, O, H), P(c, i + 1, o, h), P(c, i + 1, O, H)); // viga caixão
  }
  add(geo(foot, flatUv(foot)), asphalt, { order: 2.37 });
  const rim = curbs('alto'), level = (x, z) => nearest(x, z, false, 'alto').y ?? 0;
  for (const [x, z, k] of rim.fill) { const q = [[x, z], [x, z + k], [x + k, z], [x + k, z + k]].map(p => [p[0], level(...p) - 0.06, p[1]]); quad(ramps, ...q); } // bicos entre a rampa e a rodovia
  add(geo(...decks), solid(marks, 2)); add(geo(ramps, flatUv(ramps)), solid(asphalt, 1));

  // ---------- Mureta e lateral, pelo mesmo contorno que segura o carro, com um fio de luz na cor da rodovia ----------
  const wall = [], line = { leste: [], oeste: [] }, eyes = []; let run = 0;
  for (const ring of rim.loops) { const n = ring.length, dir = i => { const a = ring[(i + n) % n], b = ring[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l, l]; };
    const out = ring.map((p, i) => { const a = dir(i - 1), b = dir(i), k = 1 / Math.max(0.5, 1 + a[0] * b[0] + a[1] * b[1]); return [(a[0] + b[0]) * k, (a[1] + b[1]) * k]; }); // para fora, na bissetriz
    for (let i = 0; i < n; i++) { const l = dir(i)[2], m = Math.ceil(l / 6), a = ring[i], b = ring[(i + 1) % n], A = out[i], B = out[(i + 1) % n];
      for (let k = 0; k < m; k++) { const cut = [k / m, (k + 1) / m].map(f => { const x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f; return { x, z, y: level(x, z), n: [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f] }; }), [p, q] = cut;
        const mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2, my = (p.y + q.y) / 2; if (edge(mx, mz, false, my).d < W - 0.1) continue; // boca da rampa: aberta
        const at = (c, o, h) => [c.x + c.n[0] * o, c.y + h, c.z + c.n[1] * o], low = c => c.y < 5 ? -c.y - 0.3 : -1.1; // rampa baixa é cheia até o chão
        for (const [o, h, O, H] of [[0, 0, 0.08, 0.9], [0.08, 0.9, 0.4, 0.9]]) quad(wall, at(p, o, h), at(q, o, h), at(p, O, H), at(q, O, H));
        quad(wall, at(p, 0.4, 0.9), at(q, 0.4, 0.9), at(p, 0.4, low(p)), at(q, 0.4, low(q)));
        if (my > 3) quad(line[nearest(mx, mz, false, 'alto').s[8] === HIGHWAYS.leste.name ? 'leste' : 'oeste'], at(p, 0.43, -0.42), at(q, 0.43, -0.42), at(p, 0.43, -0.6), at(q, 0.43, -0.6));
        for (run += l / m; run > 9; run -= 9) { const [x, y, z] = at(q, 0.24, 0.96); eyes.push(new THREE.BoxGeometry(0.1, 0.1, 0.1).translate(x, y, z)); } } } }
  const concrete = new THREE.MeshLambertMaterial({ color: 0x8d9099, emissive: 0x13141a, side: THREE.DoubleSide }); add(geo(wall), concrete); add(geo(belly), new THREE.MeshLambertMaterial({ color: 0x6d707b, emissive: 0x15161e, side: THREE.DoubleSide }));
  for (const id in line) add(geo(line[id]), basic(new THREE.Color(...GLOW[id]))); add(mergeGeometries(eyes), basic(new THREE.Color(2.2, 0.9, 0.12)));

  // ---------- Pilares: a cada 36 m, desviando das ruas de baixo ----------
  const legs = []; piers.length = 0; for (const c of skyways) for (let i = 3; i < c.n - 2; i += Math.round(36 / c.ds)) for (const k of [0, 1, -1, 2, -2]) {
    const j = Math.min(c.n, Math.max(0, i + k)), [x, z] = c.pts[j], y = c.y[j], t = c.tan(j), h = Math.atan2(t[0], t[1]); if (y < 5.5) break; if (edge(x, z).d < W + 3 || covered(x, z, -6)) continue; if (c.ramp && nearest(x, z, false, y).s && skyways.slice(0, 2).some(d => d.pts.some(p => Math.hypot(p[0] - x, p[1] - z) < 2 * W))) break;
    const put = g => legs.push(g.rotateY(h).translate(x, 0, z)); piers.push([x, z]); put(new THREE.BoxGeometry(2.6, y - 1.6, 1.9).translate(0, (y - 1.6) / 2 - 1, 0)); put(new THREE.BoxGeometry(8.4, 0.9, 2.2).translate(0, y - 2.75, 0)); put(new THREE.BoxGeometry(5, 0.7, 2.1).translate(0, y - 3.5, 0)); put(new THREE.BoxGeometry(4, 0.9, 3.4).translate(0, 0.1, 0)); break; }
  add(mergeGeometries(legs), new THREE.MeshLambertMaterial({ color: 0x858892, emissive: 0x111218 })).castShadow = true;

  // ---------- Túneis ----------
  const tile = canvasTex(256, 1024, (g, w, h) => { // meio arco: embaixo o rodapé, azulejo claro até 3 m e concreto escurecido no teto; a luz vem em ondas de 12 m
    const band = (a, b, c) => { g.fillStyle = c; g.fillRect(0, h * (1 - b), w, h * (b - a)); }; band(0, 1, '#4a4038'); band(0, 0.07, '#25252b'); band(0.07, 0.4, '#b9a88c'); band(0.4, 0.425, '#7a3d1e');
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${Math.random() < 0.6 ? '10,8,8' : '255,230,190'},.07)`; g.fillRect(Math.random() * w, Math.random() * h, 3 + 20 * Math.random(), 2 + 9 * Math.random()); }
    g.strokeStyle = 'rgba(40,30,25,.35)'; g.lineWidth = 2; for (let y = 0.07; y < 0.4; y += 0.033) { g.beginPath(); g.moveTo(0, h * (1 - y)); g.lineTo(w, h * (1 - y)); g.stroke(); } for (let x = 0; x < w; x += 21.33) { g.beginPath(); g.moveTo(x, h * 0.6); g.lineTo(x, h * 0.93); g.stroke(); }
    const l = g.createLinearGradient(0, 0, w, 0); l.addColorStop(0, 'rgba(0,0,0,.5)'); l.addColorStop(0.5, 'rgba(0,0,0,0)'); l.addColorStop(1, 'rgba(0,0,0,.5)'); g.fillStyle = l; g.fillRect(0, 0, w, h); const d = g.createLinearGradient(0, 0, 0, h); d.addColorStop(0, 'rgba(255,170,80,.25)'); d.addColorStop(0.45, 'rgba(255,190,120,.12)'); d.addColorStop(1, 'rgba(0,0,0,.35)'); g.fillStyle = d; g.fillRect(0, 0, w, h); });
  const inside = { p: [], u: [] }, bulbs = [], pools = [], face = [], ribs = [];
  for (const T of tunnels) {
    const { FLANK, REACH } = T;
    const at = (s, o, h) => { const [x, z] = T.at(s, o); return [x, h, z]; }, R = T.w + 0.55, side = T.roof * 0.52, arch = [...[0, side].map(h => [R, h]), ...Array.from({ length: 9 }, (_, k) => { const a = (k + 1) / 9 * Math.PI / 2; return [R * Math.cos(a) ** 0.72, side + (T.roof - side) * Math.sin(a)]; })]; arch.at(-1)[0] = 0;
    const len = [0]; arch.forEach((p, k) => k && len.push(len[k - 1] + Math.hypot(p[0] - arch[k - 1][0], p[1] - arch[k - 1][1])));
    const step = T.L / Math.round(T.L / 6), S = Array.from({ length: Math.round(T.L / 6) + 1 }, (_, k) => k * step);
    for (let q = 1; q < S.length; q++) for (const e of [1, -1]) for (let k = 1; k < arch.length; k++) { const [s, r] = [S[q - 1], S[q]], c = (s, k) => at(s, e * arch[k][0], T.y(s) + arch[k][1]), v = k => len[k] / len.at(-1); quad(inside.p, c(s, k - 1), c(r, k - 1), c(s, k), c(r, k)); inside.u.push(s / 12, v(k - 1), r / 12, v(k - 1), s / 12, v(k), s / 12, v(k), r / 12, v(k - 1), r / 12, v(k)); }
    for (let s = 6; s < T.L; s += 12) { const [x, z] = T.at(s, 0), [X, Z] = T.at(s + 1, 0), h = Math.atan2(X - x, Z - z), y = T.y(s); for (const e of [1, -1]) bulbs.push(new THREE.BoxGeometry(0.5, 0.12, 5).translate(e * T.w * 0.5, T.roof * 0.93 - (T.w > W ? 0.45 : 0.3), 0).rotateY(h).translate(x, y, z)); pools.push(new THREE.PlaneGeometry(2.3 * T.w, 17).rotateX(-Math.PI / 2).rotateY(h).translate(x, y + 0.05, z)); }
    // Boca: muro de concreto com o arco vazado, moldura acesa e o nome em cima; dos lados, o corte na montanha
    for (const [s0, out] of [[0, -1], [T.L, 1]]) {
      const y = T.y(s0), edgeOf = Array.from({ length: 9 }, (_, k) => -T.cut + 2 * T.cut * k / 8), shape = new THREE.Shape([[-T.cut, -1], ...edgeOf.map(o => [o, T.tall(s0, o) + 0.9]), [T.cut, -1]].map(p => new THREE.Vector2(...p)));
      shape.holes.push(new THREE.Path([...arch, ...arch.slice(0, -1).reverse().map(([o, h]) => [-o, h])].map(([o, h]) => new THREE.Vector2(o, h + y)))); const g = new THREE.ShapeGeometry(shape).toNonIndexed(), pos = g.attributes.position;
      for (let k = 0; k < pos.count; k++) pos.setXYZ(k, ...at(s0 + out * 0.3, pos.getX(k), pos.getY(k))); g.computeVertexNormals(); g.deleteAttribute('uv'); face.push(g);
      const ring = []; for (const e of [1, -1]) for (let k = 1; k < arch.length; k++) { const c = (k, m) => at(s0 + out * 0.4, e * (arch[k][0] + (k < arch.length - 1 ? m : 0)), y + arch[k][1] + (k > 1 ? m : 0)); quad(ring, c(k - 1, 0.12), c(k, 0.12), c(k - 1, 0.4), c(k, 0.4)); } ribs.push(geo(ring));
      const cheek = []; for (const e of [1, -1]) for (let k = 0; k < 14; k++) { const [a, b] = [k, k + 1].map(q => s0 + out * FLANK * q / 14), top = s => Math.max(-0.9, T.tall(s, T.cut * e) + 0.7), c = (s, h) => at(s, e * T.cut, h); quad(cheek, c(a, -1), c(b, -1), c(a, top(a)), c(b, top(b))); const d = s => at(s, e * (T.cut + 0.9), top(s)); quad(cheek, c(a, top(a)), c(b, top(b)), d(a), d(b)); } const q = geo(cheek); face.push(q);
      const [x, z] = T.at(s0 + out * 0.5, 0), [X, Z] = T.at(s0 + out * 1.5, 0); add(new THREE.PlaneGeometry(13, 1.7).rotateY(Math.atan2(X - x, Z - z)).translate(x, y + T.roof + 1.9, z), basic(0xffffff, { side: THREE.FrontSide, map: canvasTex(1024, 134, (g, w, h) => { g.fillStyle = '#0b0d14'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd9a0'; g.font = 'bold 96px Bahnschrift, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(T.name, w / 2, h / 2 + 6, w - 60); }) }));
    }
    // A montanha: dois lados com o corte da estrada, e o topo só entre as duas bocas
    const lat = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(k => T.cut + (REACH + 4 - T.cut) * k / 12), along = Array.from({ length: Math.round((T.L + 2 * FLANK) / 7) + 1 }, (_, k, a) => k).map((k, _, a) => -FLANK + (T.L + 2 * FLANK) * k / (a.length - 1)); for (const v of [0, T.L]) { let b = 0; along.forEach((s, k) => { if (Math.abs(s - v) < Math.abs(along[b] - v)) b = k; }); along[b] = v; }
    const grid = os => { const V = along.map(s => os.map(o => { const p = at(s, o, T.tall(s, o)), a = at(s + 2, o, T.tall(s + 2, o)), b = at(s, o + 2, T.tall(s, o + 2)), u = [a[0] - p[0], a[1] - p[1], a[2] - p[2]], v = [b[0] - p[0], b[1] - p[1], b[2] - p[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; return [...p, n[0] / n[1], n[2] / n[1]]; }));
      for (let i = 1; i < along.length; i++) for (let k = 1; k < os.length; k++) { if (os[0] * os.at(-1) < 0 && (along[i - 1] < -0.01 || along[i] > T.L + 0.01)) continue; for (const [a, b, c] of [[V[i - 1][k - 1], V[i][k - 1], V[i - 1][k]], [V[i - 1][k], V[i][k - 1], V[i][k]]]) land.push(...((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0 ? [a, b, c] : [a, c, b])); } };
    grid(lat); grid(lat.map(o => -o)); grid([-T.cut, -T.cut / 2, 0, T.cut / 2, T.cut]);
    for (let i = 0; i < T.L / 3; i++) { const s = rnd(-40, T.L + 40), o = (rnd() < 0.5 ? -1 : 1) * rnd(s < 4 || s > T.L - 4 ? T.cut + 4 : 0, REACH * 0.85), h = T.tall(s, o); if (h > 2) plant(pick(['abeto', 'pinho', 'betula', 'bordo', 'abeto2']), T.at(s, o)[0], h - 0.4, T.at(s, o)[1], 0.7, 1.15, true); }
  }
  add(geo(inside.p, inside.u), basic(0xffffff, { map: tile })); add(mergeGeometries(bulbs), basic(new THREE.Color(3.2, 2.1, 1))); add(mergeGeometries(pools), additive(0xffa860, 0.55), { order: 3 });
  add(mergeGeometries(face), new THREE.MeshLambertMaterial({ color: 0x7f828c, emissive: 0x111218, side: THREE.DoubleSide })); add(mergeGeometries(ribs), basic(new THREE.Color(2.4, 1.4, 0.5)));
}
