// Corrida (sem gráficos): grid, rivais, ultrapassagem, contato entre carros, posição e chegada.
import { diz } from './idioma.js';
import { DT, TUNES, NPC, STAGES, upgrade, wet, clamp, withCar, speedProfile, createWorld, place, step, autopilot, hurt } from './sim.js';

export const LAPS = 3, COUNTDOWN = 3;
// ---------- NÍVEL DOS RIVAIS ----------
// pace: volta em relação à volta ideal do SEU carro sem melhorias (1 = perfeita): o que você compra é vantagem sua. line: quanto aproveita da largura da pista.
// Sem elástico: ninguém ganha potência para te alcançar, e rival não usa nitro.
// Jeito de cada um: bend = mais forte na curva (+) ou na reta (-), com a mesma volta; sprint = segundos de largada no limite;
// block = quanto fecha a porta na reta (0 a 1); calm e tense = chance de errar por curva, sozinho e com alguém colado atrás;
// slip = o erro dele: late (freia tarde e espalha), early (freia cedo demais) ou exit (perde a saída)
export const RIVALS = [
  { name: 'Navalha', level: diz('Veterano'), pace: 1.045, line: 1, bend: 0.01, sprint: 0, block: 0.7, calm: 0.03, tense: 0.3, slip: 'late', bio: diz('Fecha a porta. Cole atrás, que uma hora freia tarde') },
  { name: 'Neblina', level: diz('Intermediário'), pace: 1.1, line: 0.85, bend: 0.02, sprint: 0, block: 0, calm: 0.06, tense: 0.4, slip: 'early', bio: diz('Suave nas curvas. Com pressão, freia cedo demais') },
  { name: 'Faísca', level: diz('Novata'), pace: 1.175, line: 0.6, bend: -0.02, sprint: 10, block: 0, calm: 0.18, tense: 0.4, slip: 'exit', bio: diz('Larga voando, depois perde saídas de curva') },
];
// Um chefe por circuito, em duelo. Usa carro todo melhorado, só para alcançar o ritmo dele; o segundo carro é para quando você tem o mesmo
export const BOSSES = {
  porto: { name: 'Estivador', cars: ['dodge', 'phoenix'], pace: 1.09, line: 0.8, bend: -0.03, sprint: 10, block: 0.6, calm: 0.06, tense: 0.35, slip: 'late', bio: diz('Voa na reta e sofre na curva. Ganhe na freada'), hi: diz('Aqui o asfalto é meu. Escuta o motor.'), again: diz('Mexi no motor a noite inteira. Vem de novo.'), win: diz('Essa doca agora é sua.'), lose: diz('Na reta ninguém me pega.') },
  c122: { name: 'Vitrine', cars: ['nfr', 'porsche'], pace: 1.088, line: 0.95, bend: 0, sprint: 18, block: 0.3, calm: 0.08, tense: 0.35, slip: 'exit', bio: diz('Larga para aparecer. Depois perde saídas: tenha calma'), hi: diz('Pode tirar foto. De longe.'), again: diz('A foto da minha derrota rodou a cidade. Hoje troco ela.'), win: diz('Tá bom, essa volta foi bonita.'), lose: diz('Viu a largada? Pois é.') },
  historico: { name: 'Relíquia', cars: ['z280', 'kiri'], pace: 1.075, line: 0.9, bend: 0.02, sprint: 0, block: 1, calm: 0.03, tense: 0.32, slip: 'early', bio: diz('Fecha qualquer porta. Mostre o carro atrás e espere o erro'), hi: diz('Cada pedra desta rua me conhece.'), again: diz('Decorei onde você passou. Agora fecho ali também.'), win: diz('Conheço cada pedra daqui, e perdi.'), lose: diz('Rua estreita não perdoa pressa.') },
  chinatown: { name: 'Lanterna', cars: ['kiri', 'e34'], pace: 1.078, line: 0.95, bend: 0.025, sprint: 0, block: 0.6, calm: 0.04, tense: 0.33, slip: 'exit', bio: diz('Vive nestas esquinas. Freie reto e ganhe na saída'), hi: diz('Você só vai me ver quando eu quiser.'), again: diz('Apaguei as luzes. Me ache.'), win: diz('Achei que só eu cabia nesses becos.'), lose: diz('Aqui, quem hesita encosta na parede.') },
  orla: { name: 'Maresia', cars: ['cheetah84', 'cheetah'], pace: 1.08, line: 1, bend: 0.015, sprint: 0, block: 0, calm: 0.02, tense: 0.3, slip: 'early', bio: diz('Curva aberta sem tirar o pé. Só freia cedo se você colar'), hi: diz('Respira. A curva é longa.'), again: diz('A maré sempre volta.'), win: diz('A maré virou.'), lose: diz('Curva rápida é paciência.') },
  industrial: { name: 'Martelo', cars: ['r34', 'saba'], pace: 1.08, line: 0.9, bend: -0.01, sprint: 12, block: 0.8, calm: 0.06, tense: 0.35, slip: 'late', bio: diz('Freia sempre no limite. Pressione e passe por dentro'), hi: diz('Eu freio por último. Sempre.'), again: diz('Desta vez freio ainda mais tarde.'), win: diz('Freei tarde demais. De novo.'), lose: diz('Quem freia antes, perde.') },
  serra: { name: 'Serrano', cars: ['thunder', 'r34'], pace: 1.068, line: 1, bend: 0.03, sprint: 0, block: 0.2, calm: 0.03, tense: 0.28, slip: 'exit', bio: diz('O melhor nas curvas. Saia forte e busque na reta'), hi: diz('Lá embaixo você manda. Aqui, não.'), again: diz('Refiz esta serra mil vezes desde aquele dia.'), back: diz('Desci a serra só para isto.'), win: diz('Ninguém me passava aqui em cima.'), lose: diz('A serra escolhe quem desce primeiro.') },
  via: { name: 'Vácuo', cars: ['saba', 'goblin'], pace: 1.068, line: 1, bend: -0.03, sprint: 0, block: 0.5, calm: 0.03, tense: 0.28, slip: 'late', bio: diz('O mais rápido em linha reta. Decida nas curvas'), hi: diz('Pisca e eu já passei.'), again: diz('Agora é você que vai ver a minha traseira.'), back: diz('Desta vez não vou olhar a sua traseira.'), win: diz('Fiquei olhando a sua traseira.'), lose: diz('Acima de duzentos, o assunto é comigo.') },
  anel: { name: 'Compasso', cars: ['porsche', 'goblin'], pace: 1.075, line: 1, bend: 0, sprint: 0, block: 0.4, calm: 0, tense: 0.2, slip: 'late', bio: diz('Quase não erra. Só cede a quem fica colado várias curvas'), hi: diz('Uma volta. Depois outra igual. Acompanhe.'), again: diz('Corrigi o meu erro. Era só um.'), back: diz('Eu não erro duas vezes.'), win: diz('Primeiro erro em muito tempo. Mérito seu.'), lose: diz('Uma volta igual à outra. Assim se vence.') },
};
const FULL = Object.fromEntries(Object.keys(STAGES).map(k => [k, 's3']));
// ---------- OS RIVAIS CRESCEM COM A CARREIRA ----------
// tier = 1 a 5, conforme o andamento da carreira (missoes.js). A cada nível correm GROW mais rápido (fração da volta), erram menos e ganham peças para alcançar o ritmo.
// As suas peças dão uns 7% de volta: quem melhora o carro sai na frente, mas no fim da carreira a folga que sobra pede pilotagem
export const GROW = 0.02, TIERS = 5;
// Quem perde duas vezes seguidas para o mesmo chefe o encontra mais confiante e um pouco mais lento a cada nova derrota, até 6%. Sem isto a carreira trava para quem ainda está aprendendo; quem vence logo nunca vê
export const cocky = losses => Math.min(0.06, 0.015 * Math.max(0, losses - 1));
export const KIT = [undefined, 's1', 's2', 's3', 's3'].map(s => s && Object.fromEntries(Object.keys(STAGES).map(k => [k, s])));

const cache = new WeakMap(); // pista → carro e melhorias → pista vista por ele
export function trackOf(base, id, mods, rain) {
  if (!cache.has(base)) cache.set(base, new Map());
  const m = cache.get(base), key = [rain ? id + '~' : id, ...Object.keys(STAGES).map(k => mods?.[k]), mods?.trim?.join?.()].map(v => !v || v === 'none' ? '' : v).join('|');
  if (!m.has(key)) m.set(key, withCar(base, rain ? wet(upgrade(TUNES[id], mods)) : upgrade(TUNES[id], mods)));
  return m.get(key);
}

// Rivais usam os 3 carros de ritmo mais próximo do seu; o mais rápido vai para o melhor piloto
export function pickRivals(base, playerId) {
  const lap = id => trackOf(base, id).ideal.lap, mine = lap(playerId);
  return Object.keys(TUNES).filter(id => id !== playerId && !NPC.includes(id)).sort((a, b) => Math.abs(lap(a) - mine) - Math.abs(lap(b) - mine)).slice(0, 3).sort((a, b) => lap(a) - lap(b));
}

// Perfil de velocidade no ritmo pedido (target = segundos de volta), forte na curva ou na reta conforme bend
export function pacing(track, offsets, bend, target) {
  const p = speedProfile(track, offsets), shape = p.v.map((x, i) => x * (1 + bend * (2 * Math.min(1, Math.abs(track.ideal.k[i]) * 80) - 1)));
  const time = v => v.reduce((t, x, i) => t + p.seg[i] / x, 0), lap = p.lap * time(shape) / time(p.v), scale = Math.min(1 / (1 + Math.abs(bend)), lap / target);
  return { v: shape.map(x => x * scale), fast: p.v.map(x => x * Math.min(1, scale * 1.05)) }; // fast = na largada
}

// span = [de, até]: só um trecho da pista, com largada em movimento: na contagem o carro anda sozinho pela linha ideal
// rain = pista molhada para todos
// boss = circuito do chefe, para um duelo, ou a lista deles, para a final; mods = melhorias do jogador; solo = sem rivais; ease = folga extra no ritmo deles (0 = nível cheio); tier = nível da carreira
export function createRace(base, player, playerId, { laps = LAPS, solo = false, ease = 0, tier = 1, mods, boss, span, rain, rnd = Math.random } = {}) {
  const mine = trackOf(base, playerId, undefined, rain).ideal.lap;
  Object.assign(player, createWorld(trackOf(base, playerId, mods, rain)));
  const chiefs = boss && [boss].flat().map(b => BOSSES[b]), ids = solo ? [] : chiefs ? chiefs.map(c => c.cars.find(id => id !== playerId)) : pickRivals(base, playerId);
  const cars = ids.map((id, i) => {
    const track = trackOf(base, id, chiefs ? FULL : KIT[tier - 1], rain), r = chiefs ? { ...chiefs[i], level: diz('Chefe') } : RIVALS[i], offsets = track.line.map(x => x * r.line);
    const n = tier - 1, cool = 1 - 0.1 * n; return { ...r, calm: r.calm * cool, tense: r.tense * cool, id, w: createWorld(track), offsets, ...pacing(track, offsets, r.bend, mine * (r.pace + ease - GROW * n)) };
  });
  const t = player.track;
  cars.push({ name: diz('Você'), id: playerId, player: true, w: player, offsets: t.line, v: t.ideal.v.map(x => x * 0.65) }); // depois da chegada, o carro segue sozinho
  cars.forEach((c, i) => { // o jogador larga em último
    place(c.w, base.N - 4 - 2 * i, i % 2 ? -2.6 : 2.6); level(c.w);
    Object.assign(c, { dist: c.w.s - base.N, time: null, marks: new Map(), shift: c.w.e - c.offsets[c.w.idx], stuck: 0, input: { steer: 0, throttle: 0, brake: 0 } });
  });
  const race = { cars, player: cars.at(-1), clock: -COUNTDOWN, N: base.N, ds: base.ds, laps, goal: laps * base.N, par: mine, best: null, notes: [], parts: [], slips: [], rnd };
  if (span) {
    const [from, to] = span, inside = i => (i - from + base.N) % base.N < race.goal, { v, seg } = t.ideal; let i = from, left = COUNTDOWN;
    race.easy = v.map(x => x * 0.9); race.goal = (to - from + base.N) % base.N; race.curves = t.corners.filter(c => inside(c.apex)).length;
    while (left > 0) { i = (i + base.N - 1) % base.N; left -= seg[i] / race.easy[i]; } // volta três segundos na pista
    place(player, i, t.line[i]); player.vx = race.easy[i]; race.player.dist = -wrap(from - player.s, base.N); race.roll = true;
  }
  return race;
}

// Altura do carro na pista: só as rodovias suspensas têm
export function level(w) { const { y, N } = w.track; if (!y) return; const i = Math.floor(w.s), f = w.s - i; w.y = y[i % N] * (1 - f) + y[(i + 1) % N] * f; }
const wrap = (d, N) => d - N * Math.round(d / N);
export const ranking = race => [...race.cars].sort((a, b) => a.time !== null || b.time !== null ? (a.time ?? Infinity) - (b.time ?? Infinity) : b.dist - a.dist);

export function drive(race, c) {
  const { w } = c, { N, ds } = race;
  let want = 0, cap = Infinity, near = Infinity, tail = null;
  for (const o of race.cars) if (o !== c) {
    const gap = wrap(o.w.s - w.s, N) * ds, side = o.w.e - w.e, closing = w.vx - o.w.vx;
    if (gap < -3 && gap > -18 && !(gap < tail?.gap)) tail = { gap, car: o }; // quem está colado atrás
    if (gap < -5 || gap > 14 + Math.max(0, closing) * 1.3 || closing < -3 && gap > 5) continue;
    if (gap > 4.5 && Math.abs(side) < 2) cap = Math.min(cap, o.w.vx + (gap - 9) * 0.8); // sem espaço ainda: não bate atrás
    if (Math.abs(gap) >= near) continue;
    const line = c.offsets[w.idx], room = w.track.half - 1.3, options = [o.w.e + 2.7, o.w.e - 2.7].filter(e => Math.abs(e) <= room);
    if (Math.abs(line - o.w.e) >= 2.5 && Math.sign(line - o.w.e) === -Math.sign(side)) continue; // a linha já passa livre
    near = Math.abs(gap);
    want = options.sort((a, b) => Math.abs(a - w.e) - Math.abs(b - w.e))[0] - line; // o lado mais perto de onde já está
  }
  // Curva nova: pode errar, mais fácil com alguém colado. Nunca duas seguidas
  if (w.corner?.c !== c.turn) {
    c.turn = w.corner?.c;
    if (c.turn) { const again = !!c.err; c.err = !again && race.rnd() < (tail ? c.tense : c.calm) ? c.slip : null; if (c.err) race.slips.push({ car: c, by: tail?.car ?? null }); }
  }
  if (w.corner && c.err) {
    const late = w.corner.dev !== null, v = c.v[w.idx]; // late = já passou do ápice
    if (c.err === 'late') { if (near === Infinity) want = -2.6 * Math.sign(c.offsets[c.turn.apex]); if (late) cap = Math.min(cap, v * 0.86); }
    else if (late === (c.err === 'exit')) cap = Math.min(cap, v * 0.8);
  } else if (tail && c.block && near === Infinity && !w.corner) want = clamp(tail.car.w.e - c.offsets[w.idx], -2.5, 2.5) * c.block; // fecha a porta
  c.shift += clamp(want - c.shift, -3.5 * DT, 3.5 * DT);
  Object.assign(c.input, autopilot(w, c.offsets, race.clock < c.sprint ? c.fast : c.v, c.shift, cap));
  const [tx, tz] = w.track.tan[w.idx], across = Math.sin(w.h) * tx + Math.cos(w.h) * tz < 0.5; // atravessado na pista
  c.stuck = Math.abs(w.vx) < 2 || across && w.vx < 8 ? c.stuck + DT : 0;
  if (c.stuck > 1.5) { place(w, w.idx, clamp(w.e, -4, 4)); c.stuck = 0; }
}

// Cada carro são dois discos; o contato separa e troca velocidade conforme o peso
const REACH = 1.2, WIDTH = 1.9;
// Círculos ao longo do carro: dois no carro comum; no ônibus e no caminhão, quantos couberem
const circles = C => C.long ? C.circles ??= Array.from({ length: Math.ceil((C.long * 2 - C.wide) / 1.6) + 1 }, (_, i, a = Math.ceil((C.long * 2 - C.wide) / 1.6)) => (C.long - C.wide / 2) * (1 - 2 * i / a)) : PAIR, PAIR = [REACH, -REACH];
export function collide({ cars }) {
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
    const a = cars[i].w, b = cars[j].w;
    const A0 = a.track.car, B0 = b.track.car, near = 5 + Math.max(0, (A0.long ?? 0) - 2) + Math.max(0, (B0.long ?? 0) - 2), wide = ((A0.wide ?? WIDTH) + (B0.wide ?? WIDTH)) / 2;
    if (Math.abs(a.x - b.x) > near || Math.abs(a.z - b.z) > near || Math.abs(a.y - b.y) > 3) continue; // um no viaduto, outro na rua de baixo
    let deep = 0, nx = 0, nz = 0;
    for (const p of circles(A0)) for (const q of circles(B0)) {
      const dx = b.x + Math.sin(b.h) * q - a.x - Math.sin(a.h) * p, dz = b.z + Math.cos(b.h) * q - a.z - Math.cos(a.h) * p, d = Math.hypot(dx, dz);
      if (wide - d > deep) { deep = wide - d; nx = d > 1e-6 ? dx / d : 1; nz = d > 1e-6 ? dz / d : 0; }
    }
    if (!deep) continue;
    const ma = a.track.car.mass, mb = b.track.car.mass, sum = ma + mb;
    a.x -= nx * deep * mb / sum; a.z -= nz * deep * mb / sum; b.x += nx * deep * ma / sum; b.z += nz * deep * ma / sum;
    const vel = w => [w.vx * Math.sin(w.h) + w.vy * Math.cos(w.h), w.vx * Math.cos(w.h) - w.vy * Math.sin(w.h)];
    const A = vel(a), B = vel(b), into = (A[0] - B[0]) * nx + (A[1] - B[1]) * nz;
    if (into <= 0) continue;
    a.touch = [nx, nz, into]; b.touch = [-nx, -nz, into];
    const push = (w, V, k, car) => { // car = em quem bateu; mine = quanto deste carro ia contra o outro: é de quem é a culpa; was = velocidade antes da batida
      const X = V[0] + nx * k, Z = V[1] + nz * k;
      w.vx = X * Math.sin(w.h) + Z * Math.cos(w.h); w.vy = X * Math.cos(w.h) - Z * Math.sin(w.h);
      const n = k < 0 ? [nx, nz] : [-nx, -nz]; const mine = V[0] * n[0] + V[1] * n[1], daze = hurt(w, Math.min(into, mine)); // só paga quem foi para cima: levar batida não custa
      if (into > 1.5) w.events.push({ type: 'hit', force: into, n, car, mine, was: Math.hypot(...V), daze });
    };
    push(a, A, -1.15 * into * mb / sum, b); push(b, B, 1.15 * into * ma / sum, a);
  }
}

// Segundos entre dois carros, medidos quando cada um passou pelo mesmo ponto: + = b está atrás de a
export function gap(race, a, b) {
  const [front, rear, sign] = a.dist >= b.dist ? [a, b, 1] : [b, a, -1], m = Math.floor(rear.dist);
  return front.marks.has(m) && rear.marks.has(m) ? sign * (rear.marks.get(m) - front.marks.get(m)) : 0;
}

// Um passo da corrida. Antes do verde ninguém anda
export function stepRace(race, input) {
  race.clock += DT;
  if (race.clock < 0) {
    if (!race.roll) return; const { w } = race.player, s = w.s;
    step(w, autopilot(w, w.track.line, race.easy)); race.player.dist += wrap(w.s - s, race.N); Object.assign(w, { corner: null, lapOn: false, streak: 0, nitro: 0.3 }); w.events.length = 0; return;
  }
  for (const c of race.cars) {
    if (c.player && c.time === null) Object.assign(c.input, input); else { drive(race, c); c.input.nitro = c.input.handbrake = false; if (c.player) c.input.pull = 1; }
    const s = c.w.s, seen = c.w.events.length;
    step(c.w, c.input);
    if (c.player && c.time === null) for (const e of c.w.events.slice(seen)) { // melhor volta e notas valem até a bandeirada
      if (e.type === 'lap') race.best = Math.min(race.best ?? Infinity, e.time);
      if (e.type === 'corner') { race.notes.push(e.total); race.parts.push([e.entry, e.apex, e.exit]); }
    }
    level(c.w);
    c.dist += wrap(c.w.s - s, race.N);
    const m = Math.floor(c.dist); if (!c.marks.has(m)) c.marks.set(m, race.clock);
    if (c.time === null && c.dist >= race.goal) c.time = race.clock;
    if (!c.player) c.w.events.length = 0;
  }
  collide(race);
}
