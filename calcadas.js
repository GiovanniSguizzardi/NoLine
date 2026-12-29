// Por onde a gente anda: caminhos na calçada, tirados do mesmo contorno de meio-fio que segura o carro. Ninguém pisa na rua nem atravessa poste, lixeira ou árvore.
import { edge, nearest, HOME } from './cidade.js';
import { TRACK } from './sim.js';
export const BUSY = { 'Centro Histórico': 1, Chinatown: 1.15, 'Bairro do Neon': 0.8 }; // movimento de cada região
const W = TRACK.wall, WIDE = 2.1, HALF = 0.28; // largura livre que a calçada precisa ter; meia largura de uma pessoa
const OPTIONS = Array.from({ length: 13 }, (_, i) => 0.45 + i * 0.1), LANES = [0.6, 1.2], WALL = 1.8; // distância do meio-fio: as duas mãos, e quem está parado perto da parede

// hard = troncos: [x, z, raio]. Primeiro ring() de cada volta de meio-fio; depois copies() e mesh() contam o que ocupa a calçada; por fim solve(), um trecho por chamada até acabar, enche
// loops (voltas fechadas, um ponto a cada meio metro) e stands (quem está parado)
export function createWalks(hard, district, rnd) {
  // O que ocupa a calçada entre o joelho e a cabeça, em quadradinhos de 20 cm, só perto dos caminhos (strip, de metro em metro)
  const FINE = 0.2, LOW = 0.5, TOP = 1.8, strip = new Set(), full = new Set(), code = (x, z, s) => Math.round(x / s) * 100003 + Math.round(z / s), mark = (x, z) => { if (strip.has(code(x, z, 1))) full.add(code(x, z, FINE)); };
  function solid(a, b, c, out, low = LOW, top = TOP) { // triângulo -> pontos no chão
    const lo = Math.min(a[1], b[1], c[1]), hi = Math.max(a[1], b[1], c[1]); if (hi < low || lo > top) return;
    if (hi - lo > 0.3) for (let y = low; y <= top; y += 0.2) { const ends = []; for (const [p, q] of [[a, b], [b, c], [c, a]]) if ((p[1] < y) !== (q[1] < y)) { const f = (y - p[1]) / (q[1] - p[1]); ends.push([p[0] + (q[0] - p[0]) * f, p[2] + (q[2] - p[2]) * f]); }
      if (ends.length === 2) { const [p, q] = ends, n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.15) || 1; for (let i = 0; i <= n; i++) out(p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n); } }
    else { const n = Math.min(40, Math.ceil(Math.max(Math.hypot(a[0] - b[0], a[2] - b[2]), Math.hypot(a[0] - c[0], a[2] - c[2]), Math.hypot(b[0] - c[0], b[2] - c[2])) / 0.15) || 1); for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const f = i / n, g = j / n, k = 1 - f - g; out(a[0] * k + b[0] * f + c[0] * g, a[2] * k + b[2] * f + c[2] * g); } }
  }
  function mesh(p, ix, out = mark, low, top, from = 0, to = Infinity) { const n = Math.min(to, ix ? ix.length : p.length / 3), v = i => { const k = 3 * (ix ? ix[i] : i); return [p[k], p[k + 1], p[k + 2]]; }; // p = x, y, z de cada ponto
    for (let i = from; i < n; i += 3) { const y0 = p[3 * (ix ? ix[i] : i) + 1]; if (y0 > 60) continue; solid(v(i), v(i + 1), v(i + 2), out, low, top); } }
  function copies(p, ix, list) { const shapes = new Map(); // o mesmo objeto muitas vezes: a marca no chão é tirada uma vez por altura
    for (const [x, y, z, turn = 0, k = 1] of list) { if (y > TOP || !strip.has(code(x, z, 1)) && !strip.has(code(x + 2, z, 1)) && !strip.has(code(x - 2, z, 1)) && !strip.has(code(x, z + 2, 1)) && !strip.has(code(x, z - 2, 1))) continue;
      const id = Math.round(y * 5) + '/' + Math.round(k * 5); if (!shapes.has(id)) { const s = new Map(); mesh(p, ix, (a, b) => s.set(code(a, b, 0.12), [a, b]), (LOW - y) / k, (TOP - y) / k); shapes.set(id, [...s.values()]); }
      const c = Math.cos(turn) * k, s = Math.sin(turn) * k; for (const [a, b] of shapes.get(id)) mark(x + a * c + b * s, z - a * s + b * c); } }
  const vacant = (x, z, r) => { const n = Math.ceil(r / FINE); for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) if (Math.hypot(a, b) * FINE < r + 0.05 && full.has(code(x + a * FINE, z + b * FINE, FINE))) return false; return true; };
  const CELL = 5, grid = new Map(), key = (x, z) => Math.floor(x / CELL) * 10007 + Math.floor(z / CELL), put = h => { const k = key(h[0], h[1]); grid.has(k) ? grid.get(k).push(h) : grid.set(k, [h]); }; hard.forEach(put);
  const free = (x, z, r) => { if (!vacant(x, z, r)) return false; for (const a of [-CELL, 0, CELL]) for (const b of [-CELL, 0, CELL]) for (const h of grid.get(key(x + a, z + b)) ?? []) if (Math.hypot(h[0] - x, h[1] - z) < h[2] + r) return false; return true; };
  const loops = [], stands = [], at = (s, o) => [s.x + s.nx * o, s.z + s.nz * o];
  function close(pts, where) { // pontos a cada meio metro, na volta fechada
    const cum = [0]; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; cum.push(cum[i] + Math.hypot(q[0] - p[0], q[1] - p[1])); });
    const long = cum.at(-1), n = Math.round(long / 0.5), out = []; for (let i = 0, j = 0; i < n; i++) { const d = i / n * long; while (cum[j + 1] < d) j++; const a = pts[j], b = pts[(j + 1) % pts.length], f = (d - cum[j]) / (cum[j + 1] - cum[j] || 1); out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); }
    loops.push({ pts: out, long, where });
  }
  function run(list, whole) { // trecho seguido de calçada livre
    const where = list[list.length >> 1].where, busy = BUSY[where];
    for (let i = 6 + Math.floor(rnd() * 20); i < list.length - 6; i += 2) { // conversas e gente no celular, encostadas na parede
      const s = list[i], [x, z] = at(s, WALL), h = Math.atan2(-s.nx, -s.nz), pair = rnd() < 0.68, t = [s.nz, -s.nx];
      const spots = pair ? [-0.46, 0.46].map(u => [x + t[0] * u, z + t[1] * u, Math.atan2(-t[0] * u, -t[1] * u), u < 0 ? 'fala' : 'ouve']) : [[x, z, h + rnd() - 0.5, 'celular']];
      if (!spots.every(p => free(p[0], p[1], 0.34))) continue; // não cabe aqui: tenta dois metros adiante
      i += Math.round((20 + 45 * rnd()) / busy); for (const p of spots) { stands.push([...p, where]); put([p[0], p[1], 0.3]); }
    }
    // cada mão desvia do que está na frente; depois a curva é alisada sem encostar em nada
    // open[i] = um bit por distância do meio-fio em que se cabe; vale para o passo antes e o depois também: na troca de lado ninguém encosta
    const ALL = (1 << OPTIONS.length) - 1, room = list.map(s => { let b = 0; for (let k = 0; k < OPTIONS.length; k++) { const o = OPTIONS[k]; if (free(s.x + s.nx * o, s.z + s.nz * o, HALF)) b |= 1 << k; } return b; }), open = room.map((b, i) => b & (room[i - 1] ?? ALL) & (room[i + 1] ?? ALL));
    const fits = (i, o) => { if (open[i] === ALL) return true; for (let j = Math.max(0, i - 1); j <= i + 1 && j < list.length; j++) { const s = list[j]; if (!free(s.x + s.nx * o, s.z + s.nz * o, HALF)) return false; } return true; };
    const lanes = LANES.map(base => { let last = base; return list.map((s, i) => { let best = null, cost = Infinity; for (let k = 0; k < OPTIONS.length; k++) if (open[i] >> k & 1) { const o = OPTIONS[k], c = Math.abs(o - base) + 2 * Math.abs(o - last); if (c < cost) { cost = c; best = o; } } return last = best ?? last, best; }); });
    let from = 0; const n = list.length, cut = to => { // onde não cabe passar, o caminho dá meia-volta
      if (to - from >= 16) { const all = whole && from === 0 && to === n, [near, far] = lanes.map(l => { let o = l.slice(from, to); for (let k = 0; k < 3; k++) o = o.map((v, i) => { let sum = 0; for (let q = -2; q <= 2; q++) { const j = i + q; sum += o[all ? (j + o.length) % o.length : Math.max(0, Math.min(o.length - 1, j))]; } return fits(from + i, sum / 5) ? sum / 5 : v; }); return o.map((v, i) => at(list[from + i], v)); });
        if (all) { close(near, where); close(far.reverse(), where); } else close([...near, ...far.reverse()], where); }
      from = to + 1;
    };
    for (let i = 0; i < n; i++) if (lanes[0][i] === null || lanes[1][i] === null) cut(i); cut(n);
  }
  const parts = []; function keep(list, whole) { if (list.length < 16) return; parts.push([list, whole]); for (const s of list) for (const o of [0.6, 1.6]) { const [x, z] = at(s, o); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) strip.add(code(x + a, z + b, 1)); } } // com folga: na rua diagonal não sobra buraco
  function ring(points) {
    const list = [], ok = []; let left = 0;
    points.forEach((a, i) => { const b = points[(i + 1) % points.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (; left < l; left++) { const x = a[0] + (b[0] - a[0]) * left / l, z = a[1] + (b[1] - a[1]) * left / l, where = district(x, z); let s = null;
      if (BUSY[where] && Math.hypot(x - HOME[0], z - HOME[1]) > 16 && !(nearest(x, z).s?.[4] < -4)) { const e = edge(x, z); if (Math.abs(e.d - W) < 0.3 && edge(x + e.nx * WIDE, z + e.nz * WIDE).d > W + WIDE * 0.9) s = { x: x + e.nx * (W - e.d), z: z + e.nz * (W - e.d), nx: e.nx, nz: e.nz, where }; }
      list.push(s); ok.push(!!s); } left -= l; });
    if (ok.every(Boolean)) return keep(list, true); const start = ok.indexOf(false), turn = [...list.slice(start), ...list.slice(0, start)]; let part = [];
    for (const s of [...turn, null]) if (s && (!part.length || part[0].where === s.where && Math.hypot(part.at(-1).x - s.x, part.at(-1).z - s.z) < 3)) part.push(s); else { keep(part, false); part = s ? [s] : []; }
  }
  return { ring, mesh, copies, solve: () => { const p = parts.shift(); if (p) run(...p); return !!p; }, loops, stands };
}
// Lugar e direção de quem anda, a d metros do começo da volta
export function spotOn({ pts, long }, d) {
  const n = pts.length, u = ((d / long) % 1 + 1) % 1 * n, i = Math.floor(u), f = u - i, a = pts[i % n], b = pts[(i + 1) % n], p = pts[(i + n - 1) % n], q = pts[(i + 2) % n];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2((b[0] - p[0]) * (1 - f) + (q[0] - a[0]) * f, (b[1] - p[1]) * (1 - f) + (q[1] - a[1]) * f)];
}
// Quanta gente está na rua, de 0 a 1: menos de madrugada, bem menos na chuva, e menos em computador fraco
export const crowdLevel = ({ late = 0, rain = 0, quality = 1 }) => (1 - 0.75 * late) * (1 - 0.7 * Math.min(1, rain)) * (quality > 0.75 ? 1 : quality > 0.5 ? 0.7 : quality > 0.4 ? 0.45 : 0.25);
