// Caminho pelas ruas até um destino. Lógica pura, testada em rota.test.mjs
import { STREETS, ALLEYS, RAMPS, SLOPES, HIGHWAYS, HOME, trackBy } from './cidade.js';

// Todas as ruas viram pontos a cada 5 m; pontos de ruas diferentes a menos de 4 m um do outro, na mesma altura, se ligam. É o que basta para todo cruzamento
const STEP = 5, LINK = 4, LEVEL = 2.5, NEAR = 14, CELL = 14, slim = new Set(), X = [], Z = [], Y = [], line = [], links = [], grid = new Map();
const cell = (x, z) => Math.floor(x / CELL) * 1e4 + Math.floor(z / CELL);
function around(x, z, y, r) { // [distância, ponto] até r metros, só na mesma altura
  const out = [], n = Math.ceil(r / CELL); for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (const i of grid.get(cell(x + a * CELL, z + b * CELL)) ?? []) { const d = Math.hypot(X[i] - x, Z[i] - z); if (d <= r && Math.abs(Y[i] - y) < LEVEL) out.push([d, i]); }
  return out;
}
const join = (i, j, d, k) => { links[i].push([j, d, d * k]); links[j].push([i, d, d * k]); };
// k = quanto pesa cada metro: a via larga rende mais, e o beco só compensa quando corta muito caminho
function road(pts, k = 1) {
  const id = line.length ? line.at(-1) + 1 : 0; let last = -1, first = -1;
  const put = (x, z, y) => {
    const i = X.length; X.push(x); Z.push(z); Y.push(y); line.push(id); links.push([]);
    if (last >= 0) join(last, i, Math.hypot(x - X[last], z - Z[last]), k); else first = i;
    for (const [d, j] of around(x, z, y, LINK)) if (line[j] !== id) join(i, j, d, 1);
    const c = cell(x, z); grid.has(c) ? grid.get(c).push(i) : grid.set(c, [i]); last = i;
  };
  pts.forEach(([x, z, y = 0], q) => { if (!q) return put(x, z, y); const [a, b, c = 0] = pts[q - 1], n = Math.ceil(Math.hypot(x - a, z - b) / STEP); for (let s = 1; s <= n; s++) { const f = s / n; put(a + (x - a) * f, b + (z - b) * f, c + (y - c) * f); } });
  return [first, last];
}
const loop = id => { const p = trackBy(id).pts; return [...p, p[0]]; }, ends = [];
for (const s of STREETS) ends.push(...road([[s[0], s[1]], [s[2], s[3]]]));
for (const id of ['c122', 'serra', 'orla', 'historico', 'industrial', 'chinatown', 'autodromo']) ends.push(...road(loop(id)));
ends.push(...road(loop('via'), 0.8), ...road([[-200, HOME[1]], HOME]));
for (const id in HIGHWAYS) { const t = HIGHWAYS[id].track, p = t.pts.map((q, i) => [...q, t.y[i]]); ends.push(...road([...p, p[0]], 0.8)); }
for (const r of RAMPS) ends.push(...road(r)); for (const r of SLOPES) ends.push(...road(r.pts.map((p, i) => [...p, r.y[i]])));
for (const a of ALLEYS) { ends.push(...road(a, 1.7)); slim.add(line.at(-1)); }
for (const i of ends) { const best = around(X[i], Z[i], Y[i], NEAR).filter(q => line[q[1]] !== line[i]).sort((a, b) => a[0] - b[0])[0]; if (best) join(i, best[1], best[0], 1); } // a alça encosta na beira da via larga, longe do meio dela

const seeds = (x, z, y) => { for (const r of [NEAR, 60, 400]) { const s = around(x, z, y, r); if (s.length) return s; } return []; };
// De um lugar para a cidade inteira: de cada ponto, para onde ir (next) e quantos metros faltam. Serve enquanto o destino não muda, por onde quer que o carro vá. limit = para de procurar depois de tantos metros
export function tree(x, z, y = 0, limit = Infinity) {
  const n = X.length, cost = new Float64Array(n).fill(Infinity), meters = new Float64Array(n), next = new Int32Array(n).fill(-1), heap = [];
  const push = (c, i) => { let k = heap.push([c, i]) - 1; while (k) { const p = k - 1 >> 1; if (heap[p][0] <= c) break; heap[k] = heap[p]; k = p; } heap[k] = [c, i]; };
  const pop = () => { const top = heap[0], e = heap.pop(); if (heap.length) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= e[0]) break; heap[k] = heap[c]; k = c; } heap[k] = e; } return top; };
  for (const [d, i] of seeds(x, z, y)) { cost[i] = meters[i] = d; push(d, i); }
  while (heap.length) { const [c, i] = pop(); if (c > limit) break; if (c > cost[i]) continue; for (const [j, d, k] of links[i]) if (c + k < cost[j]) { cost[j] = c + k; meters[j] = meters[i] + d; next[j] = i; push(c + k, j); } }
  return { at: [x, z], cost, meters, next };
}
// O caminho de quem está em (x, z) até a raiz da árvore: pontos e metros
export function route(t, x, z, y = 0) {
  let best = -1, low = Infinity; for (const [d, i] of seeds(x, z, y)) if (d + t.cost[i] < low) { low = d + t.cost[i]; best = i; }
  const away = Math.hypot(t.at[0] - x, t.at[1] - z); if (best < 0) return null; if (away < NEAR && t.meters[best] < 2 * NEAR) return { pts: [[x, z], t.at], meters: away };
  const pts = [[x, z]]; for (let i = best; i >= 0; i = t.next[i]) pts.push([X[i], Z[i], Y[i]]); pts.push(t.at);
  return { pts, meters: Math.hypot(X[best] - x, Z[best] - z) + t.meters[best] };
}
// O ponto do caminho alguns metros à frente: é para lá que a seta aponta
export function ahead(pts, far) { for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (d >= far) return pts[i]; far -= d; } return pts.at(-1); }
// Faixa no chão: o caminho em passos de 3 m, com as esquinas arredondadas e puxado para a mão da direita. Devolve [x, z, altura, direção x, direção z]
export function lane(pts, far = 90, side = 3) {
  const step = 3, raw = [], from = pts[0], n = pts.findIndex(p => Math.hypot(p[0] - from[0], p[1] - from[1]) > 14); let left = 0; if (n > 1) pts = [from, ...pts.slice(n)]; // o ponto mais perto pode estar ao lado do carro: a faixa sai em diagonal, sem cotovelo
  for (let i = 1; i < pts.length && raw.length * step < far + 24; i++) { const [a, b, c = 0] = pts[i - 1], [x, z, y = c] = pts[i], l = Math.hypot(x - a, z - b); for (; left <= l && l; left += step) { const k = left / l; raw.push([a + (x - a) * k, b + (z - b) * k, c + (y - c) * k]); } left -= l; }
  const soft = raw.map((_, i) => { const r = Math.min(4, i, raw.length - 1 - i), s = raw.slice(i - r, i + r + 1); return [0, 1, 2].map(k => s.reduce((t, p) => t + p[k], 0) / s.length); }).slice(0, far / step);
  return soft.map(([x, z, y], i) => { const p = soft[Math.max(0, i - 1)], q = soft[Math.min(soft.length - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, u = (q[0] - p[0]) / l, v = (q[1] - p[1]) / l, off = side * Math.min(1, i / 5); return [x - v * off, z + u * off, y, u, v]; });
}
// Passeio: um caminho que sai de (x, z) na direção h e tem entre min e max metros, sem becos. straight = o que menos vira, para adivinhar aonde alguém vai; sem ele, um qualquer
export function stroll(x, z, y, h, min, max, straight = false, rnd = Math.random) {
  const t = tree(x, z, y, max), far = [], sn = Math.sin(h), cs = Math.cos(h); let best = null, low = Infinity;
  for (let i = 0; i < X.length; i++) if (t.meters[i] >= min && t.meters[i] <= max && t.cost[i] < Infinity && !slim.has(line[i])) far.push(i);
  for (let k = 0; k < 40 && far.length; k++) {
    const pts = [[x, z, y]]; let narrow = false; { const back = []; for (let i = far[Math.floor(rnd() * far.length)]; i >= 0; i = t.next[i]) { back.push([X[i], Z[i], Y[i]]); narrow ||= slim.has(line[i]); } pts.push(...back.reverse()); }
    // a direção de cada trecho de uns 20 m: o primeiro diz se é preciso dar meia-volta, a soma diz quanto o caminho vira
    let turn = 0, last = null, at = pts[0], back = false; for (const p of pts) { const dx = p[0] - at[0], dz = p[1] - at[1], l = Math.hypot(dx, dz); if (l < 20) continue; const u = [dx / l, dz / l]; if (!last && u[0] * sn + u[1] * cs < 0.6) back = true; if (last) turn += Math.acos(Math.max(-1, Math.min(1, u[0] * last[0] + u[1] * last[1]))); last = u; at = p; }
    const score = (back ? 100 : 0) + (narrow ? 20 : 0) + (straight ? turn : 0); if (score < low) { low = score; best = pts; if (!straight && !score) break; }
  }
  return best;
}
