// Rivais soltos pela cidade: um deles passeia pelas ruas; colando nele e piscando o farol começa o desafio, e ganha quem abrir distância. Lógica pura, testada em rivais.test.mjs
import { diz } from './idioma.js';
import { DT, TUNES, upgrade, clamp, createWorld, step, autopilot, locate } from './sim.js';
import { RIVALS, KIT, GROW } from './corrida.js';
import { nearest, roam, trackBy } from './cidade.js';
import { stroll, tree, route } from './rota.js';

export const GAP = 200, LIMIT = 120, READY = 1.8; // metros para vencer, segundos de desafio (depois vence quem está na frente) e a espera até valer
export const REACH = 38; // até onde o farol chama a atenção
export const PURSE = [1200, 1800, 2600, 3400, 4500]; // prêmio por nível da carreira
export const LINES = {
  Navalha: { yes: diz('Piscou, agora aguenta.'), win: diz('Achou uma brecha. Não acostuma.'), lose: diz('Sumi do seu retrovisor. E do para-brisa.') },
  Neblina: { yes: diz('Vamos ver até onde você enxerga.'), win: diz('Você apareceu do nada.'), lose: diz('Procurou e só achou neblina.') },
  Faísca: { yes: diz('Até que enfim! Bora!'), win: diz('Queimei a largada e o resto também.'), lose: diz('Rápido demais para você!') },
};
const STEP = 4, HALF = 7, ROOM = HALF - 1.3, KEEP = -3.4, CRUISE = 14; // metros entre pontos do caminho, meia rua, onde cabe o carro, faixa da direita e m/s de passeio

// Um caminho aberto pelas ruas vira pista: pontos, traçado que usa a largura toda e velocidade em cada ponto
export function pathTrack(raw, car, skill = 1) {
  const near = []; for (const p of raw) if (!near.length || Math.hypot(p[0] - near.at(-1)[0], p[1] - near.at(-1)[1]) > 2.5) near.push(p);
  let pts = [near[0]]; for (let i = 1, left = STEP; i < near.length; i++) { let [ax, az] = near[i - 1]; const [bx, bz] = near[i]; for (let l; (l = Math.hypot(bx - ax, bz - az)) >= left; left = STEP) { ax += (bx - ax) * left / l; az += (bz - az) * left / l; pts.push([ax, az]); } left -= Math.hypot(bx - ax, bz - az); }
  const N = pts.length; if (N < 8) return null;
  for (let k = 0; k < 8; k++) pts = pts.map((p, i) => i && i < N - 1 ? [0, 1].map(c => (pts[i - 1][c] + 2 * p[c] + pts[i + 1][c]) / 4) : p); // as esquinas do mapa são quinas: arredonda
  const at = i => pts[clamp(i, 0, N - 1)], tan = pts.map((_, i) => { const a = at(i - 1), b = at(i + 1), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }), nor = tan.map(([x, z]) => [z, -x]);
  // a mesma ideia do traçado dos circuitos (sim.js), só que em um caminho com começo e fim
  const tight = pts.map(p => ROOM + Math.min(0, nearest(p[0], p[1]).s?.[4] ?? 0)), room = tight.map((_, i) => Math.max(0.7, Math.min(...tight.slice(Math.max(0, i - 3), i + 4)))); // no beco sobra pouco para os lados
  const line = new Array(N).fill(0);
  for (const s of [8, 4, 2, 1]) for (let it = 0; it < 40; it++) for (let i = 2 * s; i < N - 2 * s; i++) {
    const q = j => [pts[j][0] + nor[j][0] * line[j], pts[j][1] + nor[j][1] * line[j]], a = q(i - s), b = q(i + s), c = q(i - 2 * s), d = q(i + 2 * s), g = m => (4 * (a[m] + b[m]) - c[m] - d[m]) / 6 - pts[i][m];
    line[i] = clamp(g(0) * nor[i][0] + g(1) * nor[i][1], 0.6 - room[i], room[i] - 0.6);
  }
  const P = pts.map((p, i) => [p[0] + nor[i][0] * line[i], p[1] + nor[i][1] * line[i]]), seg = P.map((p, i) => i < N - 1 ? Math.hypot(P[i + 1][0] - p[0], P[i + 1][1] - p[1]) : STEP);
  const k = P.map((p, i) => { const a = P[Math.max(0, i - 2)], b = P[Math.min(N - 1, i + 2)], x1 = p[0] - a[0], z1 = p[1] - a[1], x2 = b[0] - p[0], z2 = b[1] - p[1], l = Math.hypot(x1, z1) + Math.hypot(x2, z2); return i < 2 || i > N - 3 || !l ? 0 : 2 * Math.atan2(z1 * x2 - x1 * z2, x1 * x2 + z1 * z2) / l; });
  const grip = car.mu * 9.81 * skill, v = k.map(c => Math.min(85, Math.sqrt(grip / Math.max(Math.abs(c), 1e-5))));
  for (let i = N - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * 14 * skill * seg[i]));
  return { N, pts, tan, nor, ds: STEP, half: HALF, wall: 99, car, line, lane: room.map(q => Math.max(KEEP, -q)), room, v, ideal: { k, v } };
}

// Rastro de um carro: o meio da rua por onde ele passou, a cada 4 m
export function trail(list, w) {
  const l = list.at(-1), d = l ? Math.hypot(w.x - l[3], w.z - l[4]) : 99; if (d < 4) return; if (d > 20) list.length = 0; // foi teletransportado
  const q = nearest(w.x, w.z, false, w.y); if (q.d < 12) list.push([q.px, q.pz, q.y, w.x, w.z]); if (list.length > 160) list.shift();
}

// i = qual dos rivais; id = carro; tier = nível da carreira. Nasce uns 220 m à frente do jogador, no mesmo sentido
export function createRival(i, id, tier, player, rnd = Math.random) {
  const who = RIVALS[i], car = upgrade(TUNES[id], KIT[tier - 1]), w = Object.assign(createWorld({ ...trackBy('c122'), car }), { roam });
  const r = { ...who, id, w, tier, skill: 0.95 * (1 + GROW * (tier - 1)) / who.pace, /* na rua corre um pouco abaixo da pista: há trânsito, e perder logo de cara cansa */ input: { steer: 0, throttle: 0, brake: 0, nitro: false, handbrake: false }, shift: 0, stuck: 0, err: 0, calmIn: 6, look: 0, rnd, trail: [], racing: false };
  const way = stroll(player.x, player.z, player.y, player.h, 700, 1200, false, rnd); if (!way) return null;
  let left = 220, k = 1; for (; k < way.length - 2 && left > 0; k++) left -= Math.hypot(way[k][0] - way[k - 1][0], way[k][1] - way[k - 1][1]);
  if (left > 0 || !take(r, way.slice(k))) return null;
  w.y = way[k][2] ?? 0; put(r, 1); w.vx = CRUISE; // a altura do caminho: na rodovia suspensa ele nasce em cima, não embaixo
  r.trail.length = 0; return r;
}
export function take(r, raw) { // troca o caminho sem sair do lugar
  const t = raw && pathTrack(raw, r.w.track.car, r.skill); if (!t) return false; const { w } = r; w.track = t;
  let low = Infinity; for (let i = 0; i < Math.min(t.N, 40); i++) { const d = Math.hypot(t.pts[i][0] - w.x, t.pts[i][1] - w.z); if (d < low) { low = d; w.idx = i; } }
  w.s = w.idx; locate(w); r.shift = clamp(w.e - (r.racing ? t.line : t.lane)[w.idx], -8, 8); return true;
}
export function put(r, i) { const { w } = r, { pts, tan, nor } = w.track, e = r.racing ? 0 : KEEP; Object.assign(w, { x: pts[i][0] + nor[i][0] * e, z: pts[i][1] + nor[i][1] * e, h: Math.atan2(...tan[i]), vx: 4, vy: 0, r: 0, ax: 0, steer: 0, idx: i, s: i, e }); w.y = nearest(w.x, w.z, false, r.w.y).y ?? 0; r.shift = r.stuck = 0; }
export const headed = (a, b) => Math.cos(a.h - b.h), along = (a, b) => (b.x - a.x) * Math.sin(a.h) + (b.z - a.z) * Math.cos(a.h), apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Refaz o caminho quando é preciso. chase = ele vai atrás de foe: segue o rastro dele e adivinha o resto
export function plan(r, foe, marks, chase) {
  const { w } = r, t = w.track, left = (t.N - w.idx) * STEP;
  if (chase) {
    const off = Math.min(...t.pts.slice(Math.max(0, w.idx - 10)).map(p => Math.hypot(p[0] - foe.x, p[1] - foe.z))); if (off < 11 && left > 200) return;
    let from = marks.length - 1; while (from >= 0 && Math.hypot(marks[from][0] - w.x, marks[from][1] - w.z) > 14) from--;
    const past = from >= 0 ? marks.slice(from) : route(tree(foe.x, foe.z, foe.y, 1500), w.x, w.z, w.y)?.pts, next = stroll(foe.x, foe.z, foe.y, foe.h, 260, 420, true, r.rnd);
    if (past && next) take(r, [...past, ...next.slice(1)]);
  } else if (left < 240) {
    const end = t.pts[t.N - 1], a = t.tan[t.N - 1], y = nearest(...end, false, w.y).y ?? nearest(...end, false, 0).y ?? 0, next = stroll(...end, y, Math.atan2(...a), 500, 1300, false, r.rnd);
    if (next) take(r, [...t.pts.slice(Math.max(0, w.idx - 3)), ...next.slice(1)]);
  }
}

// Por onde seguir o rival: o rastro dele a partir do jogador e, depois dele, os próximos far metros que ele já decidiu. known = o jogador está no rastro; fora dele, o caminho pelas ruas
export function chasePath(r, me, far = 200) {
  const { w } = r, { pts } = w.track, m = r.trail; let k = -1, low = 16;
  for (let i = m.length - 1; i >= 0; i--) { const d = Math.hypot(m[i][0] - me.x, m[i][1] - me.z); if (d < low && Math.abs(m[i][2] - me.y) < 3) { low = d; k = i; } else if (k >= 0) break; } // a passagem mais recente
  let y = w.y; const past = k >= 0 ? m.slice(k) : route(tree(w.x, w.z, w.y, 1200), me.x, me.z, me.y)?.pts ?? [], next = pts.slice(w.idx, w.idx + Math.ceil(far / STEP)).map(p => [...p, y = nearest(...p, false, y).y ?? y]);
  return { pts: [[me.x, me.z, me.y], ...past, ...next], known: k >= 0 };
}

// Desvia de quem está à frente, mexendo em r.shift, e devolve o teto de velocidade. wish = lado preferido; o.block = carro atravessado na rua
export function weave(r, others, base, wish = 0) {
  const { w } = r, t = w.track, sn = Math.sin(w.h), cs = Math.cos(w.h); let cap = Infinity; const seen = [];
  for (const o of others) {
    const dx = o.w.x - w.x, dz = o.w.z - w.z, ahead = dx * sn + dz * cs; if (ahead < -5 || ahead > 110 || Math.abs(o.w.y - w.y) > 3) continue;
    const speed = o.w.vx * Math.cos(o.w.h - w.h), range = 14 + Math.max(0, w.vx - speed) * 1.7; if (ahead > range) continue;
    let e = 99, low = Infinity; for (let j = -6, i0 = w.idx + Math.round(ahead / STEP); j <= 6; j++) { const i = clamp(i0 + j, 0, t.N - 1), ex = o.w.x - t.pts[i][0], ez = o.w.z - t.pts[i][1], d = Math.hypot(ex, ez); if (d < low) { low = d; e = ex * t.nor[i][0] + ez * t.nor[i][1]; } }
    if (low < 9) seen.push({ e, ahead, speed, range, wide: (o.block ? 2 * (o.w.track.car.long ?? 2.3) + 1.9 : (o.w.track.car.wide ?? 1.9) + 1.9) / 2 + (o.block ? 0.25 : 0.6), long: (o.w.track.car.long ?? 2.3) - 2.3 });
  }
  const now = base[w.idx], hits = (e, o) => Math.abs(e - o.e) < o.wide; let want = wish;
  if (r.racing) { // desvia para o lado que custa menos
    let low = Infinity; for (let e = -ROOM; e <= ROOM + 0.01; e += ROOM / 5) { const s = e - now; let c = Math.abs(s - wish) * 0.12 + Math.abs(s - r.shift) * 0.12; for (const o of seen) if (hits(e, o)) c += 2 + 5 * (1 - Math.max(0, o.ahead) / o.range); if (c < low) { low = c; want = s; } }
    if (!seen.length) want = wish;
  }
  for (const o of seen) if (o.ahead > 2 && hits(now + r.shift, o) && (!r.racing || hits(now + want, o) || o.ahead < 9)) cap = Math.min(cap, Math.max(0, o.speed + (o.ahead - 8 - o.long) * 0.8));
  const fit = s => clamp(now + s, -t.room[w.idx], t.room[w.idx]) - now; r.shift += clamp(fit(want) - r.shift, -5 * DT, 5 * DT);
  return cap;
}

// Um passo. cars = trânsito [{ w }]; foe = o jogador; marks = rastro dele; chase = o jogador está na frente no desafio
export function stepRival(r, cars, foe, marks, chase = false) {
  const { w } = r; if ((r.look -= DT) <= 0) { r.look = 0.3; plan(r, foe, marks, r.racing && chase); }
  locate(w); const t = w.track, base = r.racing ? t.line : t.lane; let cap = weave(r, [...cars, { w: foe }], base);
  // erra mais com o adversário colado atrás; é a hora de passar
  const d = apart(w, foe), back = along(w, foe); if (r.racing && (r.calmIn -= DT) <= 0) { r.calmIn = 5; if (r.rnd() < (back < 0 && back > -20 ? r.tense : r.calm)) r.err = 0.9; }
  if (r.err > 0) { r.err -= DT; cap = Math.min(cap, w.vx * 0.96); }
  if (!r.racing) cap = Math.min(cap, d < 45 && headed(w, foe) > 0.3 ? clamp(foe.vx, 12, 24) : CRUISE);
  const [tx, tz] = t.tan[w.idx], straight = Math.sin(w.h) * tx + Math.cos(w.h) * tz; if (straight < 0.3) cap = Math.min(cap, 6); // atravessado ou ao contrário: manobra devagar
  Object.assign(r.input, autopilot(w, base, t.v, r.shift, cap));
  step(w, r.input); w.events.length = 0;
  r.stuck = Math.abs(w.vx) < 1.5 ? r.stuck + DT : 0; if (r.stuck > (r.racing ? 1.8 : 6)) put(r, w.idx);
}

// Dá para desafiar? '' = sim; senão, o que falta
export const offer = (r, me) => Math.abs(r.w.y - me.y) > 3 || apart(r.w, me) > REACH ? null : headed(r.w, me) < 0.3 ? diz('Siga na mesma direção') : Math.abs(r.w.vx - me.vx) > 15 ? diz('Ande na velocidade dele') : '';
export const startDuel = (r, me) => ({ r, clock: -READY, mine: along(me, r.w) < 0, gap: 0, over: null }); // mine = o jogador está na frente
// Quem está na frente só troca quando um passa pelo outro, na mesma direção. over = 'win' | 'lose'
export function stepDuel(d, me) {
  const { r } = d, { w } = r; d.clock += DT; if (d.clock > -0.6) r.racing = true; d.gap = apart(w, me);
  if (d.gap < 45 && headed(w, me) > 0 && Math.abs(w.y - me.y) < 3) { if (d.mine ? along(me, w) > 4 : along(w, me) > 4) { d.mine = !d.mine; r.look = 0; } }
  if (d.clock > 0 && (d.gap >= GAP || d.clock >= LIMIT)) d.over = d.mine ? 'win' : 'lose';
  return d;
}
