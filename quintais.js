// Miolo das quadras: o que existe onde não há prédio. Postos, estacionamentos, quintais, quadras e muros nos vãos.
// Só ocupa lugar vazio: nada encosta em rua, calçada, prédio ou embaixo de rodovia. Sorteio próprio, para a cidade não mudar de lugar.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { edge } from './cidade.js';
import { floodlit, paint } from './industria.js';
let seed = 1977; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; }, pick = a => a[Math.floor(rnd(0, a.length))];

// Retângulos [x, z, giro, meia largura, meio comprimento]: verdadeiro se encostam. t sem tamanho = círculo
export function touches(x, z, h, a, b, t, gap = 0.4) {
  const dx = t[0] - x, dz = t[1] - z, r = Math.hypot(a, b) + t[2] + gap; if (dx * dx + dz * dz > r * r) return false;
  const c = Math.cos(h), s = Math.sin(h);
  if (t[3] === undefined) { const u = Math.max(0, Math.abs(dx * c - dz * s) - a), v = Math.max(0, Math.abs(dx * s + dz * c) - b); return Math.hypot(u, v) < t[2] + gap; }
  const [, , , H, w, d] = t, C = Math.cos(H), S = Math.sin(H), A = w / 2, B = d / 2, k = Math.abs(Math.cos(h - H)), q = Math.abs(Math.sin(h - H));
  return Math.abs(dx * c - dz * s) < a + A * k + B * q + gap && Math.abs(dx * s + dz * c) < b + A * q + B * k + gap && Math.abs(dx * C - dz * S) < A + a * k + b * q + gap && Math.abs(dx * S + dz * C) < B + a * q + b * k + gap;
}

export function createYards({ add, copies, plant, taken, streets, allowed, box: [X0, X1, Z0, Z1], W, DEEP, basic, additive, canvasTex }) {
  const solid = [], lit = [], cold = [], pools = [], floors = { asfalto: [], vaga: [], grama: [], piso: [], quadra: [] }, shops = [], signs = [], totems = [], cars = [], glow = [], CAR = ['#c9ccd2', '#23262d', '#7d1c20', '#1f3f73', '#8b8f98', '#5a5f4c'];
  const SIDE = W + DEEP + 0.35, cellOf = (x, z) => Math.floor(x / 60) * 1000 + Math.floor(z / 60), index = new Map();
  const note = t => { const r = t[2] + 1; for (let i = Math.floor((t[0] - r) / 60); i <= Math.floor((t[0] + r) / 60); i++) for (let j = Math.floor((t[1] - r) / 60); j <= Math.floor((t[1] + r) / 60); j++) { const k = i * 1000 + j; index.has(k) ? index.get(k).push(t) : index.set(k, [t]); } }; taken.forEach(note);
  const hit = (x, z, h, a, b, gap) => { const seen = new Set(), r = Math.hypot(a, b); for (let i = Math.floor((x - r) / 60); i <= Math.floor((x + r) / 60); i++) for (let j = Math.floor((z - r) / 60); j <= Math.floor((z + r) / 60); j++) for (const t of index.get(i * 1000 + j) ?? []) if (!seen.has(t)) { seen.add(t); if (touches(x, z, h, a, b, t, gap)) return true; } return false; };
  const fits = (x, z, h, w, d, gap) => {
    const a = w / 2, b = d / 2, s = Math.sin(h), c = Math.cos(h); if (!allowed(x, z) || edge(x, z).d < SIDE + Math.min(a, b) - 0.1 || hit(x, z, h, a, b, gap)) return false;
    const n = Math.ceil(w / 5), m = Math.ceil(d / 5); for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { if (i && j && i < n && j < m && Math.min(w, d) < 30) continue; const u = i / n * w - a, v = j / m * d - b, p = [x + u * c + v * s, z - u * s + v * c]; if (edge(...p).d < SIDE || edge(...p, false, 'alto').d < W + 2.5) return false; }
    const t = [x, z, Math.hypot(a, b), h, w, d]; taken.push(t); note(t); return true;
  };
  // Cada lote desenha num sistema próprio: a = para longe da rua, b = ao longo dela
  const site = (x, z, h) => ({
    put: (g, color, list = solid) => list.push((color ? paint(g, color) : g).rotateY(h).translate(x, 0, z)),
    at: (a, b) => [x + a * Math.cos(h) + b * Math.sin(h), z - a * Math.sin(h) + b * Math.cos(h)],
    floor(kind, a0, a1, b0, b1, uv) { const g = new THREE.PlaneGeometry(b1 - b0, a1 - a0).rotateX(-Math.PI / 2).rotateY(Math.PI / 2).translate((a0 + a1) / 2, 0.02, (b0 + b1) / 2), t = g.attributes.uv; for (let i = 0; i < 4; i++) t.setXY(i, t.getX(i) * (uv?.[0] ?? (b1 - b0) / 8), t.getY(i) * (uv?.[1] ?? (a1 - a0) / 8)); this.put(g, null, floors[kind]); },
    pool(a, b, r, list = pools) { this.put(new THREE.PlaneGeometry(r, r).rotateX(-Math.PI / 2).translate(a, 0.05, b), null, list); },
    mast(a, b, reach = 1.3, white) { this.put(new THREE.CylinderGeometry(0.07, 0.11, 7, 6).translate(a, 3.5, b), '#5b6070'); this.put(new THREE.BoxGeometry(Math.abs(reach), 0.08, 0.08).translate(a + reach / 2, 7, b), '#5b6070'); this.put(new THREE.BoxGeometry(0.7, 0.1, 0.34).translate(a + reach, 6.95, b), null, white ? cold : lit); this.pool(a + reach, b, 17); },
    wall(a0, b0, a1, b1, y, color) { this.put(new THREE.BoxGeometry(Math.abs(a1 - a0) + 0.18, y, Math.abs(b1 - b0) + 0.18).translate((a0 + a1) / 2, y / 2, (b0 + b1) / 2), color); this.put(new THREE.BoxGeometry(Math.abs(a1 - a0) + 0.3, 0.1, Math.abs(b1 - b0) + 0.3).translate((a0 + a1) / 2, y + 0.05, (b0 + b1) / 2), '#8f8b86'); },
    car(a, b, turn) { const [X, Z] = this.at(a, b); cars.push([X, 0.02, Z, h + turn, rnd(0.96, 1.05)]); },
  });
  const WALL = ['#7d6a5c', '#8a8378', '#6d7480', '#8a5f4c', '#777068', '#5f6f68'];
  // Estacionamento: vagas nos fundos e, se couber, nas laterais da faixa do meio
  function parking(x, z, h, w, d, street) {
    const s = site(x, z, h), A = w / 2 - 0.4, B = d / 2 - 0.4, n = Math.floor(2 * B / 2.6), b0 = -n * 1.3; s.floor('asfalto', -A - 0.4, A + 0.4, -B - 0.4, B + 0.4);
    const row = (a, dir) => { s.floor('vaga', a - 2.5, a + 2.5, b0, b0 + n * 2.6, [n, 1]); for (let i = 0; i < n; i++) if (rnd() < 0.62) s.car(a + rnd(-0.25, 0.25), b0 + (i + 0.5) * 2.6, (dir > 0 ? Math.PI / 2 : -Math.PI / 2) + (rnd() < 0.3 ? Math.PI : 0) + rnd(-0.03, 0.03)); };
    row(A - 2.6, 1); if (2 * A > 17) row(-A + 2.6 + (street ? 1.2 : 0), -1); if (2 * A > 32) { row(-2.5, 1); row(2.5, -1); }
    const c = pick(WALL); s.wall(A, -B, A, B, 1.9, c); s.wall(-A, -B, A, -B, 1.1, c); s.wall(-A, B, A, B, 1.1, c);
    if (street) { const gap = 3.2; s.wall(-A, -B, -A, B - 2 * gap, 0.7, c); s.put(new THREE.BoxGeometry(0.1, 0.12, 2 * gap - 1).rotateX(-0.9).translate(-A, 2.5, B - gap - 0.8), '#d8d2c8'); // cancela levantada, guarita e placa
      s.put(new THREE.BoxGeometry(1.7, 2.5, 1.7).translate(-A + 1.4, 1.25, B - 2 * gap - 1.2), '#b9b3a6'); s.put(new THREE.BoxGeometry(1.74, 0.8, 1.74).translate(-A + 1.4, 1.6, B - 2 * gap - 1.2), null, lit); s.put(new THREE.BoxGeometry(2, 0.14, 2).translate(-A + 1.4, 2.57, B - 2 * gap - 1.2), '#2b2e36');
      s.put(new THREE.BoxGeometry(0.14, 5.4, 0.14).translate(-A + 0.2, 2.7, -B + 0.5), '#3a3d48'); for (const q of [0, Math.PI]) s.put(new THREE.PlaneGeometry(1.7, 1.7).rotateY(q).translate(-A + 0.2, 5, -B + 0.5 + (q ? -0.09 : 0.09)), null, signs); }
    else s.wall(-A, -B, -A, B, 1.1, c);
    for (let b = -B + 5; b < B; b += 17) s.mast(A - 0.5, b, -1.8, true); if (2 * A > 26) s.mast(-A + 0.6, 0, 1.8, true);
  }
  // Quintal: muro com portão, grama, árvores, casinha, varal
  function garden(x, z, h, w, d, street) {
    const s = site(x, z, h), A = w / 2 - 0.3, B = d / 2 - 0.3, c = pick(WALL), y = rnd(1.8, 2.5), gate = Math.min(3, B); s.floor('grama', -A, A, -B, B);
    s.wall(A, -B, A, B, y, c); s.wall(-A, -B, A, -B, y, c); s.wall(-A, B, A, B, y, c);
    if (street) { s.wall(-A, -B, -A, B - gate, y, c); for (let b = B - gate + 0.2; b < B - 0.05; b += 0.28) s.put(new THREE.BoxGeometry(0.05, y - 0.1, 0.05).translate(-A, y / 2, b), '#23252c'); } else s.wall(-A, -B, -A, B, y, c);
    if (w > 11 && d > 11 && rnd() < 0.75) { const a = A - 2.6, b = pick([-1, 1]) * (B - 3), tone = pick(['#a89a86', '#8f9aa6', '#a07a66', '#b3a47c']); // casinha de fundos, com janela acesa
      s.put(new THREE.BoxGeometry(4, 2.6, 4.6).translate(a, 1.3, b), tone); s.put(new THREE.BoxGeometry(5, 0.14, 5.4).rotateZ(0.14).translate(a - 0.1, 2.95, b), '#5c3a30'); s.put(new THREE.BoxGeometry(0.06, 1, 1.2).translate(a - 2.02, 1.5, b - 1), null, lit); s.put(new THREE.BoxGeometry(0.06, 2, 0.9).translate(a - 2.02, 1, b + 1), '#3a2c24'); s.pool(a - 3.4, b, 7); }
    if (d > 9 && rnd() < 0.6) { const b = rnd(-0.3, 0.3) * B, l = Math.min(4.6, A - 1); for (const q of [-l / 2, l / 2]) s.put(new THREE.BoxGeometry(0.08, 2.1, 0.08).translate(q - A * 0.25, 1.05, b), '#6b6f7a'); s.put(new THREE.BoxGeometry(l, 0.03, 0.03).translate(-A * 0.25, 2.05, b), '#c9ccd4'); for (let q = -l / 2 + 0.6; q < l / 2 - 0.3; q += 0.85) s.put(new THREE.BoxGeometry(0.62, rnd(0.6, 1.1), 0.03).translate(q - A * 0.25, 1.55, b), pick(['#d8d4cc', '#b5483c', '#4a78a8', '#c9a24a', '#6f9a6a'])); }
    for (let i = 0, n = Math.min(4, 1 + Math.floor(w * d / 130)); i < n; i++) { const [X, Z] = s.at(rnd(-0.62, 0.5) * A, (i + 0.5) / n * 1.5 * B - 0.75 * B); plant(pick(['freixo', 'ameixa', 'bordo', 'freixo', 'betulaouro']), X, -0.05, Z, 0.42, 0.62); }
  }
  // Quadra de bairro, com tabelas e luz branca
  function court(x, z, h, w, d) {
    const s = site(x, z, h), A = w / 2 - 0.5, B = d / 2 - 0.5; s.floor('piso', -A, A, -B, B); s.floor('quadra', -7.5, 7.5, -B + 1.2, B - 1.2, [1, 1]);
    for (const q of [-1, 1]) { const b = q * (B - 1.6); s.put(new THREE.BoxGeometry(0.16, 3.4, 0.16).translate(0, 1.7, b), '#4a4e5a'); s.put(new THREE.BoxGeometry(1.8, 1.05, 0.06).translate(0, 3.3, b - q * 0.7), '#dfe3ea'); s.put(new THREE.BoxGeometry(0.1, 0.1, 0.8).translate(0, 3.2, b - q * 0.35), '#4a4e5a'); s.put(new THREE.TorusGeometry(0.23, 0.025, 5, 12).rotateX(Math.PI / 2).translate(0, 3, b - q * 0.98), '#d0522a'); s.mast(-A + 0.4, b * 0.55, 1.8, true); s.mast(A - 0.4, -b * 0.55, -1.8, true); }
    for (const y of [0.5, 1.7, 3]) { for (const a of [-A, A]) s.put(new THREE.BoxGeometry(0.05, 0.05, 2 * B).translate(a, y, 0), '#7d828e'); for (const b of [-B, B]) s.put(new THREE.BoxGeometry(2 * A, 0.05, 0.05).translate(0, y, b), '#7d828e'); } for (let b = -B; b <= B + 0.1; b += B / 4) for (const a of [-A, A]) s.put(new THREE.BoxGeometry(0.08, 3, 0.08).translate(a, 1.5, b), '#7d828e');
  }
  // Posto: cobertura acesa, bombas, loja nos fundos e totem de preços
  const airy = []; // lotes sem muro: um vão ao lado deles não pede muro
  function station(x, z, h, w, d) {
    airy.push([x, z, Math.hypot(w, d) / 2, h, w, d]);
    const s = site(x, z, h), A = w / 2, B = d / 2, hue = ['#ff5a2e', '#25c0ff', '#46e08c'][totems.length / 2 % 3]; s.floor('piso', -A, A, -B, B); const a = -A + 9.5;
    s.put(new THREE.BoxGeometry(11, 0.7, 17).translate(a, 5.5, 0), '#c9ccd4'); for (const [q, r, u, v] of [[-5.55, 0, 0.08, 17.1], [5.55, 0, 0.08, 17.1], [0, -8.55, 11.1, 0.08], [0, 8.55, 11.1, 0.08]]) s.put(paint(new THREE.BoxGeometry(u, 0.26, v), hue).translate(a + q, 5.5, r), null, glow);
    for (const q of [-3, 3]) for (const b of [-5.5, 0, 5.5]) s.put(new THREE.BoxGeometry(1.5, 0.06, 1.5).translate(a + q, 5.12, b), null, cold);
    for (const b of [-4.6, 4.6]) { s.put(new THREE.BoxGeometry(0.4, 5.2, 0.4).translate(a, 2.6, b), '#9aa0ac'); s.put(new THREE.BoxGeometry(1.3, 0.2, 5.4).translate(a, 0.1, b), '#8d8f96'); for (const q of [-1.5, 1.5]) { s.put(new THREE.BoxGeometry(0.62, 1.75, 0.9).translate(a, 1.05, b + q), '#d9dce2'); s.put(new THREE.BoxGeometry(0.66, 0.34, 0.6).translate(a, 1.6, b + q), null, cold); s.put(paint(new THREE.BoxGeometry(0.66, 0.2, 0.92).translate(a, 1.95, b + q), hue), null, glow); } }
    s.pool(a, 0, 26); s.pool(a, 0, 15); for (const [q, b, t] of [[2.7, 4.4, 0], [-2.7, -4.8, Math.PI]]) if (rnd() < 0.75) s.car(a + q, b, t);
    const L = Math.min(2 * B - 3, 18); s.put(new THREE.BoxGeometry(5.4, 3.9, L).translate(A - 3, 1.95, 0), '#aeb2ba'); s.put(new THREE.BoxGeometry(5.8, 0.4, L + 0.5).translate(A - 3, 4.05, 0), '#4a4e5a'); s.put(new THREE.PlaneGeometry(L, 3.75).rotateY(-Math.PI / 2).translate(A - 5.73, 1.9, 0), null, shops); s.pool(A - 7.5, 0, 14);
    s.put(new THREE.BoxGeometry(0.4, 7.4, 2.5).translate(-A + 1, 3.7, -B + 1.8), '#2b2e36'); for (const q of [-1, 1]) { const g = new THREE.PlaneGeometry(2.3, 5.6).rotateY(q * Math.PI / 2).translate(-A + 1 + q * 0.22, 4.4, -B + 1.8); s.put(g, null, totems); }
    s.wall(A - 0.1, -B, A - 0.1, B, 2.2, '#777068');
  }
  // Pracinha de esquina: aberta, com canteiro, banco, árvores e um poste
  function square(x, z, h, w, d) {
    airy.push([x, z, Math.hypot(w, d) / 2, h, w, d]);
    const s = site(x, z, h), A = w / 2, B = d / 2; s.floor('piso', -A, A, -B, B); s.floor('grama', 0.2, A - 0.6, -B + 0.6, B - 0.6); for (const [a0, b0, a1, b1] of [[0.2, -B + 0.6, A - 0.6, -B + 0.6], [0.2, B - 0.6, A - 0.6, B - 0.6], [0.2, -B + 0.6, 0.2, B - 0.6], [A - 0.6, -B + 0.6, A - 0.6, B - 0.6]]) s.put(new THREE.BoxGeometry(a1 - a0 + 0.24, 0.34, b1 - b0 + 0.24).translate((a0 + a1) / 2, 0.17, (b0 + b1) / 2), '#8d8f96');
    for (const b of [-B * 0.45, B * 0.45]) { s.put(new THREE.BoxGeometry(0.5, 0.08, 1.7).translate(-0.7, 0.45, b), '#7a4f30'); s.put(new THREE.BoxGeometry(0.08, 0.5, 1.7).translate(-0.42, 0.8, b), '#7a4f30'); for (const q of [-0.6, 0.6]) s.put(new THREE.BoxGeometry(0.4, 0.42, 0.08).translate(-0.7, 0.21, b + q), '#3a3d48'); }
    for (const b of B > 6 ? [-B * 0.5, B * 0.5] : [0]) { const [X, Z] = s.at(A * 0.45, b); plant(pick(['ameixa', 'freixo', 'betulaouro']), X, 0, Z, 0.45, 0.6); } s.mast(-A + 1, 0, 1.2);
  }
  // ---------- Onde cada coisa vai ----------
  const lot = { posto: 0, vagas: 0, quintal: 0, quadra: 0, praca: 0, muro: 0 }, kept = [];
  const facing = (d, k, side, w, len) => { const o = SIDE + 0.15 + w / 2, x = d.s[0] + d.t[0] * k + d.t[1] * side * o, z = d.s[1] + d.t[1] * k - d.t[0] * side * o; return [x, z, Math.atan2(d.t[0] * side, d.t[1] * side)]; };
  // Antes dos prédios: guarda frentes de rua para postos (perto das esquinas) e estacionamentos, longe uns dos outros
  function reserve() {
    taken.forEach(note); const cross = d => streets.filter(e => Math.abs(e.t[0] * d.t[0] + e.t[1] * d.t[1]) < 0.1).map(e => (e.s[0] - d.s[0]) * d.t[0] + (e.s[1] - d.s[1]) * d.t[1]).filter(k => k > 20 && k < d.l - 20); // onde outra rua atravessa ou sai desta
    for (const [kind, w, len, most, apart, steps] of [['posto', 27, 25, 6, 270, d => cross(d).flatMap(k => [k - SIDE - 13.2, k + SIDE + 13.2])], ['vagas', 19, 32, 9, 150, d => Array.from({ length: Math.floor(d.l / 40) }, (_, i) => 30 + i * 40)]]) for (let i = 0; i < 900 && lot[kind] < most; i++) {
      const d = pick(streets), [x, z, h] = facing(d, pick(steps(d)), pick([1, -1]), w, len); if (kept.some(p => Math.hypot(p[0] - x, p[1] - z) < apart) || !fits(x, z, h, w, len, 3)) continue; kept.push([x, z]); lot[kind]++; kind === 'posto' ? station(x, z, h, w, len) : parking(x, z, h, w, len, true); }
  }
  // Depois de tudo no lugar: o que sobrou
  async function fill(breathe) {
  index.clear(); taken.forEach(note);
  for (const [w, len] of [[36, 34], [19, 30], [19, 18], [12, 15], [9, 10]]) for (const d of streets) if (await breathe(), true) for (const side of [1, -1]) for (let k = 10; k < d.l - 6; k += 3) { const [x, z, h] = facing(d, k, side, w, len); if (!fits(x, z, h, w, len)) continue; if (w > 18 && rnd() < 0.7) { parking(x, z, h, w, len, true); lot.vagas++; } else if (w < 13) { square(x, z, h, w, len); lot.praca++; } else { garden(x, z, h, w, len, true); lot.quintal++; } }
  for (const [w, len] of [[36, 44], [36, 24], [18, 28], [19, 19], [12, 14], [8, 9]]) for (let x = X0; x < X1; x += 5) if (await breathe(), true) for (let z = Z0; z < Z1; z += 5) for (const h of w === len ? [0] : [0, Math.PI / 2]) { if (!fits(x, z, h, w, len, 0.8)) continue; const q = rnd(); if (w === 18 && q < 0.45) { court(x, z, h, w, len); lot.quadra++; } else if (w > 17 && q < 0.8) { parking(x, z, h, w, len); lot.vagas++; } else { garden(x, z, h, w, len); lot.quintal++; } }
  // Vãos estreitos entre dois prédios: muro com portão, um pouco para dentro da calçada
  for (const d of streets) if (await breathe(), true) for (const side of [1, -1]) { let from = null, held = false; const o = SIDE + 0.9, p = k => [d.s[0] + d.t[0] * k + d.t[1] * side * o, d.s[1] + d.t[1] * k - d.t[0] * side * o]; for (let k = 6; k < d.l - 5; k += 0.5) { const [x, z] = p(k), full = hit(x, z, 0, 0.9, 0.9, 0), open = !full && allowed(x, z) && edge(x, z).d > SIDE + 0.6 && edge(x, z, false, 'alto').d > W + 2.5; if (open) { if (held) from ??= k; continue; } held = full; if (from !== null && full && k - from > 1 && k - from < 11) { const [mx, mz] = p((from + k - 0.5) / 2), l = k - from + 1.4, h = Math.atan2(d.t[0] * side, d.t[1] * side); if (airy.some(t => touches(mx, mz, h, 0.5, l / 2 + 0.6, t))) { from = null; continue; } const s = site(mx, mz, h), y = rnd(2, 2.7), g = l > 4.5 ? 2.4 : 0; s.wall(0.6, -l / 2, 0.6, l / 2 - g, y, pick(WALL)); for (let b = l / 2 - g + 0.2; b < l / 2 - 0.1; b += 0.26) s.put(new THREE.BoxGeometry(0.05, y, 0.05).translate(0.6, y / 2, b), '#23252c'); lot.muro++; } from = null; } }
  await breathe();
  // ---------- Materiais ----------
  const grit = (base, more) => canvasTex(512, 512, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < 12000; i++) { const v = Math.random() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${0.05 + 0.06 * Math.random()})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + 3 * Math.random(), 1 + 2 * Math.random()); } more?.(g, w, h); });
  const tile = t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }, floor = (map, l = 0.3) => floodlit(new THREE.MeshLambertMaterial({ map: tile(map) }), l, l * 0.95, l * 0.95);
  const stain = (g, w, h) => { for (let i = 0; i < 9; i++) { const x = Math.random() * w, y = Math.random() * h, r = 14 + 40 * Math.random(), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(10,10,12,.4)'); q.addColorStop(1, 'rgba(10,10,12,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); } };
  { // chão das quadras: calçamento até a parede dos prédios, em quadrados que diminuem perto do meio-fio (escondidos embaixo da calçada)
    const p = [], u = [], lay = (x, z, l) => { const d = edge(x, z).d - W - DEEP * 0.5, r = l * 0.71; if (d < -r) return; if (d < r && l > 1.3) { for (const a of [-0.25, 0.25]) for (const b of [-0.25, 0.25]) lay(x + a * l, z + b * l, l / 2); return; } if (d < 0) return; const q = l / 2; for (const [a, b] of [[-q, -q], [-q, q], [q, -q], [q, -q], [-q, q], [q, q]]) { p.push(x + a, 0, z + b); u.push((x + a) / 6, (z + b) / 6); } };
    for (let x = X0 - 30; x < X1; x += 20) for (let z = Z0 + 6; z < Z1 - 12; z += 20) if (allowed(x + 10, z + 10)) lay(x + 10, z + 10, 20);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.computeVertexNormals(); const m = floor(grit('#5b5c65', (g, w, h) => { stain(g, w, h); g.strokeStyle = 'rgba(16,16,22,.5)'; g.lineWidth = 4; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) g.strokeRect(i * w / 4, j * h / 4, w / 4, h / 4); }), 0.27); Object.assign(m, { polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 }); add(g, m); }
  const own = (list, mat, more) => { if (list?.length) add(mergeGeometries(list.map(g => g.index ? g.toNonIndexed() : g)), mat, more); };
  own(floors.asfalto, floor(grit('#54565e', stain))); own(floors.piso, floor(grit('#83858b', (g, w, h) => { stain(g, w, h); g.strokeStyle = 'rgba(20,20,26,.45)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); g.strokeRect(0, 0, w / 2, h); g.strokeRect(0, 0, w, h / 2); })));
  own(floors.vaga, floor(grit('#4d4f57', (g, w, h) => { stain(g, w, h); g.fillStyle = 'rgba(225,226,230,.85)'; g.fillRect(0, 0, 14, h); g.fillRect(w - 14, 0, 14, h); })));
  own(floors.grama, floor(canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#3f5233'; g.fillRect(0, 0, w, h); for (let i = 0; i < 16000; i++) { g.fillStyle = `hsla(${70 + 45 * Math.random()},${22 + 18 * Math.random()}%,${14 + 22 * Math.random()}%,.6)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2 + 6 * Math.random()); } for (let i = 0; i < 7; i++) { const x = Math.random() * w, y = Math.random() * h, r = 20 + 45 * Math.random(), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(112,88,58,.8)'); q.addColorStop(1, 'rgba(112,88,58,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); } }), 0.34));
  own(floors.quadra, floor(canvasTex(512, 1024, (g, w, h) => { g.fillStyle = '#2f6a58'; g.fillRect(0, 0, w, h); g.fillStyle = '#a5482f'; g.fillRect(w * 0.3, 0, w * 0.4, h * 0.22); g.fillRect(w * 0.3, h * 0.78, w * 0.4, h * 0.22); g.strokeStyle = '#e8e8ea'; g.lineWidth = 7; g.strokeRect(8, 8, w - 16, h - 16); g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke(); g.beginPath(); g.arc(w / 2, h / 2, 68, 0, 7); g.stroke(); for (const y of [0, h]) { g.beginPath(); g.ellipse(w / 2, y, w * 0.44, h * 0.27, 0, 0, 7); g.stroke(); g.strokeRect(w * 0.3, y ? h * 0.78 : 0, w * 0.4, h * 0.22); } }), 0.42));
  await breathe(); const cell = new Map(); for (const g of solid) { const p = g.attributes.position, k = cellOf(p.getX(0) / 3, p.getZ(0) / 3); cell.has(k) ? cell.get(k).push(g) : cell.set(k, [g]); } const mat = floodlit(new THREE.MeshLambertMaterial({ vertexColors: true }), 0.22, 0.19, 0.17); for (const l of cell.values()) own(l, mat); // pedaços de 180 m: o que está fora da vista não é desenhado
  const hot = (r, g, b) => basic(new THREE.Color(r, g, b)); own(lit, hot(1.5, 1.08, 0.58)); own(cold, hot(2.1, 2.3, 2.6)); own(glow, basic(new THREE.Color(1.7, 1.7, 1.7), { vertexColors: true })); own(pools, additive(0xffdcb4, 0.26), { order: 3.1 });
  own(signs, basic(0xffffff, { map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#1559c9'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 12; g.strokeRect(12, 12, w - 24, h - 24); g.fillStyle = '#fff'; g.font = 'bold 190px Bahnschrift, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', w / 2, h / 2 + 10); }) }));
  own(totems, basic(0xffffff, { map: canvasTex(256, 640, (g, w, h) => { g.fillStyle = '#10131c'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff5a2e'; g.fillRect(0, 0, w, 150); g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = 'italic bold 64px Bahnschrift, Arial'; g.fillText('POSTO', w / 2, 70, 220); g.fillText('122', w / 2, 132); [['COMUM', '5,89'], ['ADITIVADA', '6,09'], ['ETANOL', '3,99'], ['DIESEL', '5,79']].forEach(([n, v], i) => { const y = 205 + i * 118; g.fillStyle = '#c9ccd4'; g.font = 'bold 28px Bahnschrift, Arial'; g.fillText(n, w / 2, y); g.fillStyle = '#ffb52e'; g.font = 'bold 66px Bahnschrift, Arial'; g.fillText(v, w / 2, y + 62); }); }) }));
  own(shops, basic(0xffffff, { map: canvasTex(1024, 220, (g, w, h) => { g.fillStyle = '#3a3d46'; g.fillRect(0, 0, w, h); g.fillStyle = '#c8401f'; g.fillRect(0, 0, w, 58); g.fillStyle = '#fff'; g.font = 'italic bold 42px Bahnschrift, Arial'; g.textAlign = 'center'; g.fillText('CONVENIÊNCIA 24H', w / 2, 44); const q = g.createLinearGradient(0, 70, 0, h); q.addColorStop(0, '#fff0cf'); q.addColorStop(1, '#b98f58'); g.fillStyle = q; g.fillRect(24, 72, w - 48, h - 84); for (let y = 0; y < 3; y++) for (let x = 40; x < w - 50; x += 15) { if (x > 460 && x < 570) continue; g.fillStyle = `hsl(${360 * Math.random()},50%,42%)`; g.fillRect(x, 98 + y * 38 + 8 * Math.random(), 11, 24); } g.fillStyle = '#20222a'; for (let x = 24; x < w; x += 122) g.fillRect(x, 72, 6, h); g.fillRect(24, h - 14, w - 48, 6); }) }));
  { // carro estacionado: de longe e à noite, basta a silhueta certa
    const shape = (pts, wide) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth: wide - 0.16, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2, curveSegments: 1 }).translate(0, 0, -(wide - 0.16) / 2).rotateY(-Math.PI / 2); // o perfil é desenhado de lado: x = comprimento, frente para +z
    const low = [[-2.05, 0.34], [1.98, 0.34], [2.08, 0.6], [1.95, 0.78], [0.95, 0.9], [-1.5, 0.94], [-2.08, 0.86], [-2.12, 0.55]], top = [[-1.62, 0.92], [0.98, 0.9], [0.22, 1.34], [-0.95, 1.36]], roof = [[-0.98, 1.3], [0.22, 1.29], [0.1, 1.4], [-0.86, 1.41]];
    const parts = c => mergeGeometries([paint(shape(low, 1.76), c), paint(shape(top, 1.42), '#0c0e13'), paint(shape(roof, 1.36), c), ...[-1.32, 1.3].flatMap(z => [1, -1].flatMap(q => [paint(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 14).rotateZ(Math.PI / 2).translate(q * 0.79, 0.32, z), '#101114'), paint(new THREE.CylinderGeometry(0.19, 0.19, 0.24, 10).rotateZ(Math.PI / 2).translate(q * 0.79, 0.32, z), '#8b8f98')])), ...[1, -1].flatMap(q => [paint(new THREE.BoxGeometry(0.42, 0.13, 0.08).translate(q * 0.58, 0.68, 2.1), '#e6e8ee'), paint(new THREE.BoxGeometry(0.4, 0.13, 0.08).translate(q * 0.6, 0.74, -2.14), '#a8161a')])].map(g => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); return g; }));
    CAR.forEach((c, i) => { const list = cars.filter((_, k) => k % CAR.length === i); if (list.length) copies(parts(c), mat, list, 300); }); }
  return { ...lot, carros: cars.length, kept };
  }
  return { reserve, fill };
}
