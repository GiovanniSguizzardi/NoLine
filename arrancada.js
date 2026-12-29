// Arrancada (sem gráficos): linha reta, marcha trocada na mão e rivais com a mesma física e as mesmas regras.
// Módulo à parte de propósito: não usa nem altera a direção e o freio das corridas.
import { diz } from './idioma.js';
import { DT, TUNES, NPC, clamp, upgrade, carStats, createWorld } from './sim.js';
import { trackOf } from './corrida.js';
import { trackBy } from './cidade.js';

export const GEARS = [16, 27, 39, 52, 66, 90]; // m/s no corte de cada marcha (o carro mais rápido estica todas)
export const LANES = [1.7, -5.1, 5.1, -1.7], START = 3; // faixa de cada carro (o jogador é o último) e segundos de contagem
export const CUT = 0.99, LAUNCH = [0.36, 0.5, 0.72, 0.84]; // corte de giro; na largada: [aceitável, boa, boa, aceitável]
// Acerto das trocas: tempo sem força e empurrão. A de tempo perfeito quase não corta
const SHIFT = { perfect: 0.06, good: 0.17, late: 0.27, early: 0.3 }, GRIP = { perfect: 1.06, good: 0.96, low: 0.74, spin: 0.66 };
export const QUALITY = { perfect: diz('Troca perfeita'), good: diz('Boa troca'), late: diz('Passou do giro'), early: diz('Cedo demais') };
export const TAKEOFF = { perfect: diz('Largada perfeita'), good: diz('Boa largada'), low: diz('Faltou giro'), spin: diz('Patinou') };

// p = chance de troca perfeita; late = quanto dos erros é por passar do giro; go = chance de largar perfeito
const DRIVERS = [
  { name: 'Navalha', level: diz('Veterano'), p: 0.72, slack: 0.85, late: 0.5, go: 0.7, bio: diz('Quase não erra a marcha') },
  { name: 'Neblina', level: diz('Intermediário'), p: 0.45, slack: 0.7, late: 0.1, go: 0.45, bio: diz('Poupa o motor: troca cedo') },
  { name: 'Faísca', level: diz('Novato'), p: 0.25, slack: 0.5, late: 0.9, go: 0.95, bio: diz('Larga voando, depois passa do giro') },
];
const GROW = 0.026; // quanto os rivais encurtam o tempo a cada nível da carreira: na reta as peças rendem mais que na pista, uns 10%
const pull = r => r >= 1 ? 0 : r > 0.92 ? 1 - 14 * (r - 0.92) ** 2 : Math.max(0.25, 1 - 1.5 * (0.92 - r) ** 2); // força conforme o giro: cheia perto do corte, fraca embaixo, nunca nenhuma
const force = (C, v) => Math.min(C.maxDrive, C.power / Math.max(v, 1)), against = (C, v) => C.drag * v * v + C.roll;

// Uma marcha vista pelo piloto: a faixa verde dura uns 0,28 s em qualquer uma, mas nunca fica fina demais para ler no mostrador
function windows(C, tops) {
  return tops.map(top => { const rate = Math.max(0, (force(C, top) - against(C, top)) / C.mass / top), lo = CUT - clamp(rate * 0.28, 0.04, 0.16); return [lo - clamp(rate * 0.35, 0.05, 0.2), lo]; });
}
export function createDriver(id, mods, lane = 0) {
  const C = upgrade(TUNES[id], mods), stretch = carStats(C).top / 283, tops = GEARS.map(g => g * stretch);
  return { id, C, tops, zones: windows(C, tops), lane, s: 0, v: 0, a: 0, gear: 1, rev: 0.12, hold: 0, cut: 0, kick: 0, over: 0, heat: 0, grip: 0, scale: 1, nitro: 0, out: false, gone: false, time: null, dist: 0, shifts: [], launch: null, input: { steer: 0, throttle: 0, brake: 0, nitro: false } };
}
export const rate = (c, r = c.rev) => { const [lo2, lo] = c.zones[c.gear - 1]; return c.over > 0.04 || r >= CUT ? 'late' : r >= lo ? 'perfect' : r >= lo2 ? 'good' : 'early'; };
export function shiftUp(c) {
  if (c.gear >= 6 || c.cut > 0 || !c.gone || c.time !== null || c.out) return null;
  const q = rate(c); c.gear++; c.cut = SHIFT[q]; c.kick = q === 'perfect' ? 0.5 : 0; c.over = 0; c.shifts.push(q); return q;
}
const CLUTCH = 0.45; // na primeira, a embreagem não deixa o giro cair abaixo disso
const takeoff = r => r < LAUNCH[0] ? 'low' : r < LAUNCH[1] ? 'good' : r <= LAUNCH[2] ? 'perfect' : r <= LAUNCH[3] ? 'good' : 'spin';
function release(c, q) { c.gone = true; c.launch = q; c.grip = GRIP[q]; c.hold = Math.max(CLUTCH, c.rev); return q; }

// Um passo de um carro já largado. thr 0..1, boost = nitro ligado
function roll(c, thr, boost, length) {
  const { C } = c, before = c.s; let a;
  if (c.time !== null || c.out) { // cruzou a linha (ou quebrou): só reduz
    a = -(c.out && c.time === null ? 4 : 12); while (c.gear > 1 && c.v < c.tops[c.gear - 2] * 0.8) c.gear--; c.w && (c.w.boosting = false); thr = 0;
  } else {
    const push = c.boost = boost && c.nitro > 0 && thr > 0.1 && c.v > 5; if (push) c.nitro = Math.max(0, c.nitro - C.nitroUse * DT);
    const F = c.cut > 0 ? 0 : force(C, c.v) * pull(c.rev) * thr * c.scale * c.grip * (c.kick > 0 ? 1.12 : 1) * (push ? C.nitroGain : 1);
    a = (F - against(C, c.v) - C.engineBrake * (c.cut > 0 ? 0 : 1 - thr)) / C.mass; c.grip += (1 - c.grip) * DT * 0.9;
  }
  c.cut -= DT; c.kick -= DT; c.hold = Math.max(CLUTCH, c.hold - DT * 0.5);
  c.v = Math.max(0, c.v + a * DT); c.a = a; c.s += c.v * DT; c.dist = c.s;
  const real = Math.min(1.02, Math.max(c.v / c.tops[c.gear - 1], c.gear === 1 && c.time === null ? c.hold : 0)); c.rev = c.cut > 0 ? c.rev + (real - c.rev) * 0.12 : c.time === null && !c.out ? real : Math.max(0.12, real);
  if (c.rev >= CUT && c.time === null && c.gear < 6) { c.over += DT; if (thr > 0.5) c.heat += DT / 1.7; } else c.heat = Math.max(0, c.heat - DT * 0.25);
  if (c.heat >= 1) c.out = true;
  return before < length && c.s >= length; // cruzou agora
}

// ---------- RIVAL: decide cada troca ao engatar a marcha ----------
function plan(c, rnd) {
  const [lo2, lo] = c.zones[c.gear - 1], u = rnd();
  const kind = rnd() < c.p ? 'perfect' : rnd() < c.slack ? 'good' : rnd() < c.late ? 'late' : 'early';
  return { kind, at: kind === 'perfect' ? lo + u * (CUT - lo) * 0.8 : kind === 'good' ? lo2 + u * (lo - lo2) * 0.9 : kind === 'early' ? lo2 - 0.05 - 0.06 * u : 0.12 + 0.22 * u };
}
function think(c, race) {
  if (c.next?.gear !== c.gear) c.next = { gear: c.gear, ...plan(c, race.rnd) };
  if (c.next.kind === 'late' ? c.over >= c.next.at : c.rev >= c.next.at) { const kind = shiftUp(c); if (kind === 'late' || kind === 'early') race.slips.push({ car: c, by: null, slip: kind === 'late' ? 'over' : 'soon' }); }
}
// Tempo de quem larga e troca perfeito, sem nitro: é a régua para nivelar os rivais
export function ideal(id, mods, length, scale = 1) {
  const c = createDriver(id, mods); c.scale = scale; c.rev = 0.6; release(c, 'perfect'); let t = 0;
  while (t < 60) { t += DT; if (c.rev >= (c.zones[c.gear - 1][1] + CUT) / 2) shiftUp(c); if (roll(c, 1, false, length)) return t - (c.s - length) / c.v; }
  return Infinity;
}
const known = new Map(), remember = (key, make) => { if (!known.has(key)) known.set(key, make()); return known.get(key); };
// Os três carros de arrancada mais próxima da sua; cada um recebe a força que o deixa no ritmo do SEU carro sem melhorias (o que você compra é vantagem sua)
export function createDrag(strip, player, playerId, { mods, ease = 0, tier = 1, rnd = Math.random } = {}) {
  const L = strip.length, times = Object.fromEntries(Object.keys(TUNES).filter(id => !NPC.includes(id)).map(id => [id, remember(id + L, () => ideal(id, undefined, L))])), mine = times[playerId];
  const ids = Object.keys(times).filter(id => id !== playerId).sort((a, b) => Math.abs(times[a] - mine) - Math.abs(times[b] - mine)).slice(0, 3).sort((a, b) => times[a] - times[b]);
  const cars = ids.map((id, i) => {
    const target = mine * (1 + ease - GROW * (tier - 1)), scale = remember([id, L, target].join(), () => { let lo = 0.5, hi = 2; for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; ideal(id, undefined, L, m) > target ? lo = m : hi = m; } return hi; });
    return Object.assign(createDriver(id, undefined, LANES[i]), DRIVERS[i], { p: DRIVERS[i].p + (1 - DRIVERS[i].p) * 0.1 * (tier - 1), scale, w: {} });
  });
  cars.push(Object.assign(createDriver(playerId, mods, LANES[3]), { name: diz('Você'), player: true, w: player, nitro: 0.45 }));
  const h = Math.atan2(...strip.dir);
  for (const c of cars) { Object.assign(c.w, createWorld(trackOf(trackBy('c122'), c.id, c.player ? mods : undefined)), { h, nitro: c.nitro, boosting: false }); settle(strip, c); }
  return { drag: true, strip, cars, player: cars.at(-1), clock: -START, length: L, N: L, ds: 1, laps: 1, par: mine, best: null, notes: [], slips: [], shift: false, rnd };
}
function settle({ from, dir }, c) { // o carro de cena acompanha: posição, velocidade, inclinação e nitro
  const { w } = c; w.x = from[0] + dir[0] * c.s + dir[1] * c.lane; w.z = from[1] + dir[1] * c.s - dir[0] * c.lane;
  w.vx = c.v; w.ax += (c.a - w.ax) * 0.07; w.nitro = c.nitro; w.boosting = !!c.boost && c.time === null && !c.out;
}
export function stepDrag(race, input) {
  race.clock += DT; const me = race.player, want = race.shift; race.shift = false;
  for (const c of race.cars) {
    const thr = c.player ? c.time === null && !c.out ? input.throttle : 0 : 1;
    if (race.clock < 0) { // na linha: o giro sobe e desce com o acelerador
      if (c.player) c.rev = clamp(c.rev + (thr > 0.1 ? 1.05 * thr : -0.85) * DT, 0.12, 1); else c.rev = 0.6 + 0.05 * Math.sin(race.clock * 9 + c.lane);
      Object.assign(c.input, { throttle: thr, brake: 0 }); continue;
    }
    if (!c.gone) { const q = c.player ? takeoff(c.rev) : race.rnd() < c.go ? 'perfect' : race.rnd() < 0.7 ? 'good' : race.rnd() < c.late ? 'spin' : 'low'; release(c, q); if (c.player) c.w.events.push({ type: 'launch', quality: q }); }
    if (!c.player && c.time === null) think(c, race);
    if (c.player && want) { const q = shiftUp(c); if (q) c.w.events.push({ type: 'shift', quality: q }); }
    const wasOut = c.out; if (roll(c, thr, c.player && input.nitro, race.length)) c.time ??= race.clock - (c.s - race.length) / c.v;
    if (c.out && !wasOut) { c.broke = race.clock; c.w.events.push({ type: 'broke' }); }
    Object.assign(c.input, { throttle: c.time === null && !c.out ? thr : 0, brake: c.time !== null && c.v > 1 ? 1 : 0 }); settle(race.strip, c); if (!c.player) c.w.events.length = 0;
  }
  if (me.out && me.time === null && race.clock > me.broke + 1.8) { // motor quebrado: fecha o resultado sem esperar
    for (const c of race.cars) if (c !== me) c.time ??= race.clock + (race.length - c.s) / Math.max(c.v, 30);
    me.time = Math.max(...race.cars.filter(c => c !== me).map(c => c.time)) + 5;
  }
}
