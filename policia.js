// Polícia: quem provoca vira procurado. Uma, três ou quatro viaturas perseguem em formação, uma por vez tenta fechar a frente, e no nível 3 há bloqueios com uma passagem. Foge quem sai da vista. Lógica pura, testada em policia.test.mjs
import { diz } from './idioma.js';
import { DT, FLEET, TRACK, upgrade, clamp, createWorld, step, autopilot, locate } from './sim.js';
import { KIT } from './corrida.js';
import { nearest, edge, roam, trackBy } from './cidade.js';
import { stroll } from './rota.js';
import { take, put, plan, weave, along, apart, headed } from './rivais.js';

export const HIDE = [0, 8, 10, 11], RISE = [0, 30, 80], HOLD = 4.5; // segundos fora da vista para escapar, em cada nível; segundos de fuga em que o nível sobe; segundos cercado até ser pego
export const VIEW = 120, NEAR = 24; // até onde a viatura enxerga em linha reta, e a distância em que ela vê sempre
export const RATE = [0, 20, 30, 40], WORTH = [1, 1.4, 1.9, 2.4, 3], TOP = [0, 1000, 1800, 3000]; // R$ por segundo em cada nível, quanto isso cresce na carreira e o máximo que uma fuga paga em cada nível: voltar para a vista da polícia não rende sem fim
export const NICE = 300, FINE = 300; // bônus por passar limpo no bloqueio e multa, vezes o mesmo fator
export const WARM = 10; // segundos por nível em que a central acompanha você: até lá, sumir da vista ainda não conta
export const NEED = 3; // medalhas para a polícia aparecer
export const TEAM = [0, 1, 3, 4]; // viaturas atrás de você em cada nível
const GAP = 5.4, STEP = 4; // passagem deixada no bloqueio
const LOSE = 200, CALL = 10; // metros para uma viatura desistir e segundos até o reforço seguinte
const PUSH = 0.3; // quanto uma viatura longe e fora da vista ganha para alcançar
const POST = [[0, 6.5], [3.4, 14], [-3.4, 22], [0, 31]]; // formação: [para o lado, metros atrás] de cada posto

// Missões de fuga: começam em um ponto do mapa, com o nível fixo. times = segundos até escapar para bronze, prata e ouro
export const ESCAPES = [
  { id: 'fuga-centro', name: diz('Primeira fuga'), level: 1, near: [560, 100], times: [115, 70, 45] },
  { id: 'fuga-neon', name: diz('Fuga no Neon'), level: 1, near: [330, 60], times: [115, 70, 45] },
  { id: 'fuga-historico', name: diz('Fuga nas pedras'), level: 2, near: [-450, 640], times: [145, 95, 55] },
  { id: 'fuga-porto', name: diz('Fuga no Porto'), level: 2, near: [60, -330], times: [145, 95, 55] },
  { id: 'fuga-chinatown', name: diz('Fuga na Chinatown'), level: 3, near: [-450, -260], times: [165, 105, 65] },
  { id: 'fuga-industrial', name: diz('Cerco na Zona Industrial'), level: 3, near: [1050, -300], times: [165, 105, 65] },
].map(e => { const q = nearest(...e.near, true, 0); return { ...e, at: [q.px, q.pz], flee: true, color: '#ff3b30' }; });
const PAY = [0, 500, 1100, 2000]; // vezes o nível
export const medalOf = (e, t) => t > 0 ? e.times.filter(g => t <= g).length : 0;
export function createEscapes(store) { // melhor tempo de cada missão; a medalha paga uma vez, e só a diferença
  const raw = store.get('ucg-fugas'), best = {}; for (const e of ESCAPES) if (Number.isFinite(raw?.[e.id]) && raw[e.id] > 0) best[e.id] = raw[e.id];
  return {
    best: e => best[e.id] ?? 0,
    done(e, time) {
      const old = best[e.id] ?? 0, from = medalOf(e, old), record = !old || time < old, level = medalOf(e, record ? time : old);
      if (record) { best[e.id] = +time.toFixed(2); store.set('ucg-fugas', best); }
      return { old, record, level, now: medalOf(e, time), up: level > from, paid: (PAY[level] - PAY[from]) * e.level };
    },
  };
}

// Dá para ver de um ao outro? Só pela rua: fora do asfalto há sempre um prédio, um muro ou o mato
export function sees(a, b) {
  const d = apart(a, b); if (Math.abs(a.y - b.y) > 4 || d > VIEW) return false; if (d < NEAR) return true;
  for (let i = 1, n = Math.ceil(d / 9); i < n; i++) { const f = i / n; if (nearest(a.x + (b.x - a.x) * f, a.z + (b.z - a.z) * f, false, a.y + (b.y - a.y) * f).d > TRACK.wall + 3) return false; }
  return true;
}
// Uma viatura do trânsito que viu você correndo; devolve a viatura
export function spotted(cars, me) {
  const wide = (nearest(me.x, me.z, false, me.y).s ?? [])[4] > 5 || me.y > 5; if (me.vx < (wide ? 60 : 36)) return null; // 216 km/h nas vias rápidas, 130 nas ruas
  return cars.find(c => c.id === 'police' && apart(c.w, me) < 55 && sees(c.w, me)) ?? null;
}
// Direção perigosa: bater na viatura, bater em outro carro à vista de uma, ou passar raspando nela. events = o que aconteceu com o seu carro neste passo; devolve a viatura e o motivo
export function reckless(cars, me, events) {
  const cops = cars.filter(c => c.id === 'police');
  for (const e of events) if (e.car) {
    const from = cops.find(c => c.w === e.car); if (from && e.was > 1.5) return { from, why: 'bump' }; // andando, a culpa é sempre sua
    const near = e.force > 3 && e.mine > 1.5 && /* só se foi você quem bateu */ cops.filter(c => apart(c.w, me) < 90 && sees(c.w, me)).sort((a, b) => apart(a.w, me) - apart(b.w, me))[0]; if (near) return { from: near, why: 'crash' };
  }
  if (me.vx < 20) return null; const sn = Math.sin(me.h), cs = Math.cos(me.h);
  const from = cops.find(({ w }) => { const dx = w.x - me.x, dz = w.z - me.z; return Math.abs(w.y - me.y) < 3 && Math.abs(dx * sn + dz * cs) < 4 && Math.abs(dx * cs - dz * sn) < 2.9 && me.vx - w.vx * headed(me, w) > 12; }); // menos de 1 m de folga e 43 km/h de diferença
  return from ? { from, why: 'scrape' } : null;
}

const walk = (way, far) => { let k = 1; for (; k < way.length - 1 && far > 0; k++) far -= Math.hypot(way[k][0] - way[k - 1][0], way[k][1] - way[k - 1][1]); return far > 0 ? 0 : k; };
function patrol(tier) {
  const base = upgrade(FLEET.police, KIT[tier - 1]), car = { ...base, power: base.power * 1.45, maxDrive: base.maxDrive * 1.2 }; // forte na reta
  return Object.assign(createWorld({ ...trackBy('c122'), car }), { roam });
}
// Põe a viatura na rua, sempre atrás de você. from = onde ela já estava
function enter(u, c, me, from) {
  const { w } = u; u.far = u.stuck = u.err = u.extra = u.back = u.tries = 0; u.look = 0.3; u.passed = false; u.siren = 0.1; u.post = u.slot;
  if (from) { Object.assign(w, { x: from.x, z: from.z, y: from.y, h: from.h, vx: from.vx, vy: 0, r: 0 }); w.track = { ...w.track, pts: [], N: 0 }; plan(u, me, c.trail, true); if (w.track.N) return true; }
  for (const far of c.clock ? [130 + 70 * c.rnd()] : [70, 95, 120, 150, 220]) { // no meio da fuga, uma tentativa por vez: a conta é pesada
    const way = stroll(me.x, me.z, me.y, me.h + Math.PI, far + 60, far + 420, true, c.rnd), k = way && walk(way, far); if (!k) continue;
    const next = stroll(me.x, me.z, me.y, me.h, 260, 420, true, c.rnd); if (!next || !take(u, [...way.slice(0, k + 1).reverse(), ...next.slice(1)])) continue;
    const old = { x: w.x, z: w.z, y: w.y, h: w.h }; w.y = way[k][2] ?? 0; put(u, 0); w.y = way[k][2] ?? w.y; w.vx = clamp(me.vx, 14, 34);
    if (c.clock && sees(w, me) || c.units.some(o => o !== u && o.on && apart(o.w, w) < 14)) { Object.assign(w, old); continue; } // ninguém brota à sua vista
    return true;
  }
  return false;
}
// level = nível; fixed = missão: não sobe; from = a viatura do trânsito que viu você
export function createHunt(me, { tier = 1, level = 1, fixed = null, from = null, marks = [], rnd = Math.random } = {}) {
  const c = { tier, level, fixed, rnd, clock: 0, hidden: 0, held: 0, seen: true, last: { ...me }, trail: [], bounty: 0, clean: 0, hits: 0, block: null, wait: 6, call: 0, sort: 0, dash: 9, over: null, news: [] };
  c.units = [0, 1, 2, 3].map(slot => ({ id: 'police', slot, w: patrol(tier), skill: 0.8 + 0.02 * tier, racing: true, input: { steer: 0, throttle: 0, brake: 0, nitro: false, handbrake: false }, shift: 0, look: slot * 0.17, stuck: 0, far: 0, siren: 0, rnd, on: false }));
  c.trail = marks.slice(); for (const u of c.units.slice(0, TEAM[level])) u.on = enter(u, c, me, u.slot ? null : from) || enter(u, c, me, null); return c;
}
export const squad = c => [...c.units.filter(u => u.on), ...(c.block?.cars ?? [])]; // quem está na rua agora

// Quem ocupa cada posto: o mais perto cola atrás, os outros abrem pelos lados. Só troca se a diferença for clara, para ninguém ficar indeciso
function formation(c, me) {
  const on = c.units.filter(u => u.on && u !== c.ahead).map(u => [apart(u.w, me) + (along(u.w, me) < 0 ? 60 : 0) + u.post * 7, u]).sort((a, b) => a[0] - b[0]); on.forEach(([, u], i) => { u.post = i; });
}
const tired = c => clamp((c.clock - 150) / 60, 0, 1); // fuga longa: a polícia vai cansando, para toda perseguição ter fim
export const hide = c => HIDE[c.level] * (1 - 0.5 * tired(c)); // segundos fora da vista que faltam para escapar agora
function drive(u, c, me, others, team) {
  const { w } = u, warm = c.clock < WARM * c.level, mark = c.seen || warm ? me : c.last; // no começo a central avisa por onde você foi
  u.skill = 0.82 + 0.02 * c.tier + 0.025 * c.level - 0.14 * tired(c); // no nível mais alto elas curvam melhor
  if ((u.look -= DT) <= 0) { u.look = 0.35; u.passed = !c.seen && !warm && (u.passed || apart(w, mark) < 18); const p = w.track.pts[w.idx]; if (!u.passed && p && Math.hypot(p[0] - w.x, p[1] - w.z) > 11) { const old = w.track; w.track = { ...old, pts: [] }; plan(u, mark, c.trail, true); if (!w.track.pts.length) w.track = old; } else plan(u, mark, c.trail, !u.passed); } // chegou aonde viu você por último: dali em diante procura ao acaso. Passou reto da esquina: rota nova de onde está, e não através do muro
  locate(w); const t = w.track, base = t.line, d = apart(w, me), ahead = along(w, me), close = c.seen && d < 60 && headed(w, me) > 0.4, now = base[w.idx], dash = c.ahead === u, [side, gap] = POST[u.post]; let wish = 0;
  if (close) {
    const i = clamp(w.idx + Math.round(ahead / STEP), 0, t.N - 1), e = (me.x - t.pts[i][0]) * t.nor[i][0] + (me.z - t.pts[i][1]) * t.nor[i][1]; // de que lado da rua você está
    wish = clamp(dash ? ahead > -7 ? e + (e > 0 ? -3.6 : 3.6) : e : Math.abs(e + side) > 5.4 ? e : e + side, -5.4, 5.4) - now; // passa pelo lado mais livre e só então fecha
  }
  let cap = weave(u, others, base, wish);
  if (close && dash) { if (ahead < -7) cap = Math.min(cap, Math.max(7, me.vx * 0.72)); } // está na frente: fecha a passagem e segura
  else if (close && ahead > -2) cap = Math.min(cap, Math.max(0, me.vx + 2 + (ahead - gap) * 0.8)); // guarda o posto, sem atropelar
  else if (c.seen && ahead < 0 && headed(w, me) > 0.4) cap = Math.min(cap, Math.max(9, me.vx * 0.6)); // passou de você: espera
  // comboio: ninguém ultrapassa colega, a não ser quem vai fechar a frente
  if (!dash) for (const o of team) { if (o === c.ahead || o.post > u.post) continue; const f = along(w, o.w), l = (o.w.x - w.x) * Math.cos(w.h) - (o.w.z - w.z) * Math.sin(w.h); if (f > 1 && f < 45 && Math.abs(l) < 5 && Math.abs(o.w.y - w.y) < 3) cap = Math.min(cap, Math.max(0, o.w.vx * Math.max(0, headed(w, o.w)) + (f - 8.5) * 0.7)); }
  if (!c.seen && u.passed) cap = Math.min(cap, 20);
  if (c.clock > 270) cap = Math.min(cap, Math.max(8, me.vx * 0.75)); // depois de 4 minutos e meio ficam para trás de vez: só alcançam quem para
  const [tx, tz] = t.tan[w.idx], sn = Math.sin(w.h), cs = Math.cos(w.h);
  u.turn = sn * tx + cs * tz < 0.5; if (u.turn) { // o caminho é para o outro lado: cavalo de pau, no lugar
    if (team.some(o => o.turn && o.post < u.post && apart(o.w, w) < 7)) cap = 0; // uma manobra por vez
    else if (w.vx < 9) { w.h += (tx * cs - tz * sn < 0 ? -2.4 : 2.4) * DT; w.r = 0; w.vy *= 0.98; cap = 3; } else cap = 0;
  }
  Object.assign(u.input, autopilot(w, base, t.v, u.shift, cap)); if (u.back > 0) { u.back -= DT; Object.assign(u.input, { steer: -u.input.steer, throttle: 0, brake: 1 }); } /* presa: dá ré e tenta de novo */ step(w, u.input); w.events.length = 0; u.siren += DT;
  u.stuck = Math.abs(w.vx) < 1.5 && d > 14 && cap > 4 && !(u.back > 0) ? /* esperar na fila não é estar presa */ u.stuck + DT : 0; if (u.stuck > 1.2 && !(u.back > 0)) { u.stuck = 0; if (++u.tries > 2 && !sees(w, me)) { put(u, w.idx); u.tries = 0; } else u.back = 1.3; } if (w.vx > 8) u.tries = 0;
}

// Bloqueio: carros atravessados num trecho reto, à frente, com uma passagem de um dos lados
export function barrier(c, me) {
  const way = stroll(me.x, me.z, me.y, me.h, 330, 700, true, c.rnd), k = way && walk(way, 235 + c.rnd() * 60); if (!k || k > way.length - 5) return null;
  const [x, z, y = 0] = way[k], a = way[k - 4], b = way[k + 4], h = Math.atan2(b[0] - a[0], b[1] - a[1]), sn = Math.sin(h), cs = Math.cos(h); if (!a || Math.hypot(b[0] - a[0], b[1] - a[1]) < Math.hypot(x - a[0], z - a[1]) + Math.hypot(b[0] - x, b[1] - z) - 0.5) return null; // só em reta
  const side = s => { let e = 0; while (e < 22 && edge(x + cs * s * e, z - sn * s * e, false, y).d < TRACK.wall - 0.1) e += 0.4; return e; }, L = side(1), R = side(-1); if (L + R < 14 || L + R > 34) return null; // cruzamento largo ou beco: não
  if (apart({ x, z }, me) < 170 && sees({ x, z, y }, me)) return null;
  const long = 2 * FLEET.police.long + 0.3, n = Math.min(3, Math.floor((L + R - GAP) / long)), s = c.rnd() < 0.5 ? 1 : -1, wall = s > 0 ? L : R; if (n < 1) return null; // s = lado onde os carros encostam no muro
  const list = Array.from({ length: n }, (_, i) => { const e = s * (wall - 0.4 - long * (i + 0.5)), w = patrol(c.tier); Object.assign(w, { x: x + cs * e, z: z - sn * e, y, h: h + Math.PI / 2 + (i % 2 ? 0.14 : -0.14), vx: 0, vy: 0, r: 0 }); return { id: 'police', slot: 4 + i, block: true, w, siren: 0.1 + i * 0.3, input: { steer: 0, throttle: 0, brake: 0, handbrake: true } }; });
  const open = s * (wall - 0.4 - long * n), mid = (open - s * (s > 0 ? R : L)) / 2; // meio da passagem
  return { x, z, y, h, gap: [x + cs * mid, z - sn * mid], cars: list, was: null, age: 0, hit: false, passed: false };
}

export const top = c => TOP[c.level] * WORTH[c.tier - 1]; // teto do prêmio no nível de agora
const earn = (c, sum) => { const old = c.bounty; c.bounty = Math.max(old, Math.min(top(c), old + sum)); return c.bounty - old; };
// Um passo da fuga, depois do trânsito (é ele quem calcula as batidas). all = trânsito; c.over = 'free' | 'caught'; c.news = o que aconteceu, para o jogo avisar
export function stepHunt(c, all, me) {
  if (c.over) return c; c.clock += DT; const worth = WORTH[c.tier - 1], active = c.units.filter(u => u.on);
  if (Math.floor(c.clock / 0.15) !== Math.floor((c.clock - DT) / 0.15)) { c.seen = active.some(u => apart(u.w, me) < VIEW * (1 - 0.45 * tired(c)) && sees(u.w, me)) || !!c.block?.cars.some(b => sees(b.w, me) && apart(b.w, me) < 90); if (c.seen) Object.assign(c.last, { x: me.x, z: me.z, y: me.y, h: me.h, vx: me.vx }); }
  if (c.seen || c.clock < WARM * c.level) { const l = c.trail.at(-1); if (!l || Math.hypot(me.x - l[3], me.z - l[4]) > 4) { const q = nearest(me.x, me.z, false, me.y); if (q.d < 12) c.trail.push([q.px, q.pz, q.y, me.x, me.z]); if (c.trail.length > 160) c.trail.shift(); } }
  c.hidden = c.seen || c.clock < WARM * c.level ? 0 : c.hidden + DT; if (c.seen) earn(c, RATE[c.level] * worth * DT);
  if ((c.sort -= DT) <= 0) { c.sort = 0.5; formation(c, me); }
  // uma por vez dispara para fechar a sua frente; desiste em 7 s, e a próxima espera
  if (c.ahead) { if ((c.dash += DT) > 7 || !c.ahead.on || apart(c.ahead.w, me) > 45) { c.ahead = null; c.dash = 6 + 5 * c.rnd(); } }
  else if (c.level > 1 && c.seen && (c.dash -= DT) <= 0) { const u = active.find(u => u.post === 1 && apart(u.w, me) < 30 && along(u.w, me) > 0 && headed(u.w, me) > 0.8); if (u && me.vx > 10 && u.w.track.v.slice(u.w.idx, u.w.idx + 30).every(v => v > me.vx + 8)) { // só numa reta
      c.ahead = u; c.dash = 0; } }
  for (const u of active) {
    const team = active.filter(o => o !== u), others = [...all, ...team, ...(c.block?.cars ?? [])], d = apart(u.w, me); drive(u, c, me, others, team);
    // longe, ela anda até PUSH vezes mais: alcança você pela rua, em vez de ser recolocada. À vista, quase nada
    u.extra = c.seen || c.clock < WARM * c.level ? u.extra + clamp((d - 55) / 90, 0, sees(u.w, me) ? 0.25 : PUSH * (1 - tired(c))) : 0; if (u.extra >= 1) { u.extra -= 1; drive(u, c, me, others, team); }
  }
  // sobe de nível só com a polícia vendo
  if (!c.fixed && c.seen && c.level < 3 && c.clock > RISE[c.level]) { c.level++; c.wait = 4; c.news.push('level'); }
  // quem perdeu você de vez sai da fuga; o reforço chega por trás, fora da vista
  if ((c.call -= DT) <= 0) {
    c.call = 1; const n = active.length; for (const u of active) { u.far = apart(u.w, me) > LOSE - 80 * tired(c) ? u.far + 1 : 0; if (u.far > 4 && n > 1) { u.on = false; c.call = CALL * (1 + 3 * tired(c)); } }
    const most = Math.max(1, TEAM[c.level] - Math.max(0, Math.floor((c.clock - 170) / 40))), last = n > most && active.reduce((a, b) => b.post > a.post ? b : a); if (last && last !== c.ahead && !sees(last.w, me)) last.on = false; // depois de uns 3 minutos, desistem uma a uma
    const u = n < most && c.call <= 1 && c.seen && c.clock > 7 && c.units.slice(0, TEAM[c.level]).find(u => !u.on); if (u && (u.on = enter(u, c, me, null))) c.call = CALL;
  }
  // bloqueios, no nível 3
  const b = c.block;
  if (b) {
    b.age += DT; const f = (me.x - b.x) * Math.sin(b.h) + (me.z - b.z) * Math.cos(b.h), d = apart(b, me);
    for (const o of b.cars) { if (Math.hypot(o.w.vx, o.w.vy) > 0.4) { b.hit = true; step(o.w, o.input); } o.w.events.length = 0; o.siren += DT; }
    if (!b.passed && b.was < 0 && f >= 0 && d < 16) { b.passed = true; if (!b.hit) { c.clean++; c.extra = earn(c, NICE * worth); } c.news.push(b.hit ? 'crash' : 'clean'); } b.was = f;
    if (d > 60 && (b.passed || b.age > 14) && (d > 300 || !sees(b, me))) { c.block = null; c.wait = 9; }
  } else if (c.level > 2 && c.seen && c.clock > 5 && (c.wait -= DT) <= 0) { c.wait = 1; if (me.vx > 14 && (c.block = barrier(c, me))) c.news.push('block'); }
  // cercado, parado ou se arrastando a menos de 20 km/h
  const pace = Math.hypot(me.vx, me.vy), round = far => active.filter(u => apart(u.w, me) < far && Math.abs(u.w.y - me.y) < 3).length >= Math.min(c.level, 2, active.length); // uma só não cerca, do nível 2 em diante
  const grip = !c.seen ? 0 : pace < 3 && round(11) ? 1 : pace < 5.5 && round(16) ? 0.5 : 0; c.held = Math.max(0, c.held + (grip || -2.5) * DT); // se arrastando, demora o dobro
  if (c.held >= HOLD) c.over = 'caught'; else if (c.hidden >= hide(c)) c.over = 'free';
  return c;
}
export const purse = c => Math.round(c.bounty / 50) * 50; // prêmio, em notas redondas
export const ticket = (c, money) => Math.min(money, Math.round(FINE * WORTH[c.tier - 1] * c.level / 50) * 50);
