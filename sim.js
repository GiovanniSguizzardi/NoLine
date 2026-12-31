// Simulação pura (sem gráficos): pista, traçado ideal, física do carro e avaliação de curvas.
// Unidades: metros, segundos, radianos. Rumo h=0 aponta para +z; positivo = esquerda.
import { diz } from './idioma.js';

const G = 9.81;
export const DT = 1 / 120;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ---------- AJUSTE DE SENSAÇÃO: mexa aqui ----------
export const CAR = {
  mass: 1250, inertia: 1700, a: 1.2, b: 1.35, cgH: 0.3,
  mu: 1.7,           // aderência dos pneus
  rearGrip: 1.3,     // >1 = traseira firme; perto de 1 = mais solta
  stability: 20000,   // amortecimento de rabeada; 0 = carro cru
  stiff: 20,         // resposta do pneu (maior = mais direto)
  power: 235e3,      // W
  maxDrive: 8800,    // N
  brake: 30000,      // N
  brakeGrip: 1.2,    // aderência extra só para frear
  brakeTurn: 0.75,   // quanto a freada rouba da curva (1 = realista, 0 = nada)
  engineBrake: 3000, // N ao soltar o acelerador
  brakeFront: 0.78,   // distribuição de freio na dianteira
  drag: 0.45, roll: 220,
  nitroGain: 1.5, nitroUse: 0.22, // fração do tanque por segundo
};

// ---------- PERSONALIDADE: kg, kW, aderência em curva, resposta do volante/pneu, arranque, arrasto, inclinação da carroceria ----------
// O BMW E34 é o acerto de referência (CAR). O freio não entra aqui: de fábrica, todos param na mesma distância que ele.
const tune = (mass, kW, mu, stiff, launch, drag, lean) => ({
  ...CAR, mass, power: kW * 1000, mu, stiff, drag, lean,
  maxDrive: CAR.maxDrive * launch * mass / CAR.mass,
  inertia: CAR.inertia * mass / CAR.mass, stability: CAR.stability * mass / CAR.mass, roll: CAR.roll * mass / CAR.mass,
  brake: CAR.brake * mass / CAR.mass, engineBrake: CAR.engineBrake * mass / CAR.mass, brakeGrip: CAR.brakeGrip * CAR.mu / mu,
});
// Veículos de serviço, só do trânsito: o acerto e o tamanho (meio comprimento e largura, em metros) para a batida e a distância de quem vem atrás
const service = (mass, kW, long, wide) => ({ ...tune(mass, kW, 1.6, 18, 0.9, 0.6, 0.6), long, wide });
export const FLEET = { taxi: service(1750, 190, 2.6, 2.05), bus: service(9000, 1100, 5.2, 2.6), police: service(1850, 230, 2.7, 2.05), post: service(2300, 260, 2.8, 2.25), ambulance: service(3800, 470, 3.6, 2.5), garbage: service(9000, 1100, 4, 2.6), road: service(2400, 270, 2.75, 2.3), fire: service(9000, 1100, 4.35, 2.65), school: service(8000, 1000, 4.1, 2.6), tow: service(4500, 560, 3.6, 2.4) };
export const NPC = ['sport', 'sedan', 'punto', ...Object.keys(FLEET)]; // só no trânsito: não aparecem na garagem nem como rivais
export const TUNES = {
  e34: tune(1250, 235, 1.7, 20, 1, 0.45, 1),
  sport: tune(1180, 275, 1.8, 23, 1.08, 0.44, 0.6),
  sedan: tune(1420, 265, 1.64, 18, 0.98, 0.44, 1.3),
  r34: tune(1540, 330, 1.77, 21, 1.1, 0.46, 0.8),
  dodge: tune(1900, 410, 1.56, 16, 1, 0.5, 1.6),
  punto: tune(1000, 145, 1.71, 24, 0.95, 0.43, 1.2),
  phoenix: tune(1720, 330, 1.56, 16, 1.02, 0.5, 1.7),
  porsche: tune(1300, 290, 1.74, 21, 1.12, 0.45, 0.9),
  zx: tune(1290, 205, 1.63, 18, 0.98, 0.44, 1.4),
  z280: tune(1120, 245, 1.77, 22, 1.02, 0.45, 0.9),
  vette: tune(1500, 350, 1.8, 22, 1.1, 0.46, 0.7),
  kiri: tune(1400, 285, 1.7, 20, 1.04, 0.46, 1.1),
  nfr: tune(1200, 235, 1.79, 24, 1, 0.42, 0.8),
  thunder: tune(1450, 295, 1.75, 21, 1.09, 0.46, 0.9),
  cheetah84: tune(1560, 390, 1.79, 21, 1.12, 0.48, 0.6),
  saba: tune(1420, 420, 1.83, 23, 1.12, 0.5, 0.5),
  goblin: tune(1595, 480, 1.85, 23, 1.12, 0.52, 0.5),
  brisa: tune(960, 180, 1.73, 24, 1, 0.43, 1.1),
  asti: tune(1250, 280, 1.745, 21, 1.35, 0.55, 1), // rali: arranca mais que todos e perde na reta longa
  rd00: tune(880, 230, 1.81, 25, 1.06, 0.42, 0.6),
  suzume: tune(1240, 270, 1.77, 22, 1.03, 0.44, 0.9),
  kaze7: tune(1430, 300, 1.775, 21, 1.05, 0.45, 0.8),
  ferrao: tune(1430, 385, 1.81, 22, 1.11, 0.47, 0.7),
  vortex: tune(1500, 470, 1.86, 23, 1.13, 0.52, 0.5),
  azura: tune(1290, 265, 1.68, 20, 1.02, 0.45, 1.1),
  toyama: tune(1400, 295, 1.76, 21, 1.1, 0.46, 0.9),
  cheetah: tune(1500, 410, 1.81, 22, 1.12, 0.5, 0.6),
};

// ---------- JEITO DE DIRIGIR: carros que rendem de lado. Sem usar a técnica, a direção é a de sempre; os outros carros ganham no traçado ----------
// angle = até quanto o carro fica de lado (rad); quick = rapidez para girar (rad/s²); front = parte da força que vai para a frente; keep = quanto da velocidade o atrito de lado não come; flick = aceita o pêndulo escandinavo; bite = pneu a mais enquanto está de lado; loose = aderência na terra (os outros: LOOSE)
const RALLY = { angle: 0.72, quick: 13, front: 0.5, keep: 0.35, flick: true, bite: 1, loose: 1 }, MUSCLE = { angle: 0.85, quick: 7.5, front: 0, keep: 0.3, flick: false, bite: 0.96, loose: 0.8 };
export const STYLES = { asti: RALLY, thunder: RALLY, toyama: RALLY, dodge: MUSCLE, phoenix: MUSCLE }, styleOf = id => STYLES[id] === RALLY ? 'rali' : STYLES[id] ? 'muscle' : '';
for (const id in STYLES) TUNES[id].slide = STYLES[id];
export const LOOSE = 0.72;

// ---------- MELHORIAS COMPRADAS: quanto cada nível muda. Sem nenhuma, devolve o acerto original intacto ----------
export const STAGES = { engine: { s1: 1.07, s2: 1.14, s3: 1.22 }, tires: { s1: 1.025, s2: 1.05, s3: 1.08 }, weight: { s1: 0.96, s2: 0.92, s3: 0.88 },
  gearbox: { s1: 1.015, s2: 1.03, s3: 1.045 },  // troca mais rápida: mais força sempre, e o dobro disso nas marchas baixas
  diff: { s1: 0.83, s2: 0.67, s3: 0.5 },      // quanto a frente ainda alivia ao acelerar: menos = o carro não abre na saída da curva. Abaixo de 0.5 a traseira solta
  aero: { s1: 0.94, s2: 0.88, s3: 0.8 },      // arrasto
  nitro: { s1: 1.15, s2: 1.3, s3: 1.5 },      // duração do tanque; o empurrão cresce menos
  brakes: { s1: 1.05, s2: 1.1, s3: 1.16 } };  // força da freada; a parte do pneu que sobra para curvar freando continua a mesma
export const upgrade = (C, mods = {}) => trimmed(parts(C, mods), mods.trim);
function parts(C, mods) {
  const all = Object.keys(STAGES).map(k => STAGES[k][mods[k]] ?? 1), [p, g, m, t, d, a, n, b] = all;
  if (all.every(x => x === 1)) return C;
  // arrancada sobe pouco (0.15): com 0.3 os carros mais fortes já raspam o muro na saída, mesmo no traçado ideal
  // brakeGrip e brake compensam pneu e peso: só a peça de freio muda a freada
  return { ...C, power: C.power * p * t, maxDrive: Math.min(C.maxDrive * m * t ** 2 * (1 + 0.15 * (p / m - 1)), (C.slide?.front ? 6 : 4.8) * C.mu * g * C.mass * m), // teto: o que o pneu segura; nas quatro, mais
    mu: C.mu * g, brakeGrip: C.brakeGrip / g * b, bite: b, cgH: C.cgH / b, // freia mais forte sem aliviar mais a traseira: o equilíbrio na entrada da curva é o de fábrica
    mass: C.mass * m, inertia: C.inertia * m, stability: C.stability * m * (1 + 0.5 * (1 - d)), roll: C.roll * m, brake: C.brake * m * b, engineBrake: C.engineBrake * m,
    drag: C.drag * a, nitroUse: C.nitroUse / n, nitroGain: C.nitroGain + 0.3 * (n - 1),
    squat: C.cgH * (m / p / t ** 2) ** 2 * d }; // só ao acelerar: a força extra não alivia a frente, senão o carro abre na saída da curva
}

// ---------- ACERTO: [câmbio, asa, suspensão, aspereza da pista], de graça, de -2 a 2. Tudo no zero devolve o carro intacto ----------
// Nada aqui muda a freada: a asa só segura de lado, e brakeGrip desconta o que a suspensão dá ao pneu
export function trimmed(C, t) {
  if (!Array.isArray(t) || !t[0] && !t[1] && !t[2]) return C;
  const [gear, wing, firm, rough = 0.5] = t, pull = 1 + 0.04 * gear, g = 1 + 0.012 * firm * (1 - 2 * rough); // câmbio curto (+) puxa mais embaixo e perde em cima; firme (+) segura no liso e pula no áspero
  return { ...C, maxDrive: C.maxDrive * pull, power: C.power * (1 + 0.015 * gear), drag: C.drag * (1 + 0.08 * gear) * (1 + 0.07 * wing), squat: (C.squat ?? C.cgH) / Math.max(1, pull) ** 2,
    wing: 0.03 * wing, mu: C.mu * g, brakeGrip: C.brakeGrip / g, stiff: C.stiff * (1 + 0.06 * firm), lean: C.lean * (1 - 0.18 * firm) };
}
// Aderência de lado que a asa dá (ou tira) na velocidade v: cheia a 200 km/h, quase nada em curva lenta
const press = (C, v2) => C.wing ? 1 + C.wing * Math.min(1.3, v2 / 3086) : 1;

// Pista molhada, só nas provas na chuva: menos aderência para curvar, frear e tracionar, igual para todos. Fora delas ninguém passa por aqui
export const wet = C => ({ ...C, mu: C.mu * 0.76, maxDrive: C.maxDrive * 0.82, wet: 0.76 });

export const TRACK = { half: 7, wall: 8.6 }; // meia largura do asfalto e distância do muro; um circuito pode ter as suas, e o próprio teto de velocidade (top, m/s) e a sua margem de aderência (hold) no traçado ideal, que usa até lim metros de cada lado

// Vértices [x, z, raio da curva]
export const CIRCUIT = [
  [0, -260, 35], [0, 420, 45], [200, 420, 30], [200, 250, 28], [330, 250, 28],
  [330, 430, 40], [560, 430, 70], [560, 40, 25], [430, 130, 25], [300, -60, 90],
  [330, -260, 40], [165, -225, 150],
];

export function roundedPath(verts) {
  const pts = [], n = verts.length;
  for (let i = 0; i < n; i++) {
    const [px, pz] = verts[(i + n - 1) % n], [x, z, r] = verts[i], [qx, qz] = verts[(i + 1) % n];
    const l1 = Math.hypot(x - px, z - pz), l2 = Math.hypot(qx - x, qz - z);
    const ux = (x - px) / l1, uz = (z - pz) / l1, vx = (qx - x) / l2, vz = (qz - z) / l2;
    const turn = Math.atan2(uz * vx - ux * vz, ux * vx + uz * vz); // + = esquerda
    const tl = r * Math.tan(Math.abs(turn) / 2), s = Math.sign(turn);
    const sx = x - ux * tl, sz = z - uz * tl;
    const cx = sx + s * uz * r, cz = sz - s * ux * r; // centro à esquerda (+) ou direita (-)
    const steps = Math.ceil(Math.abs(turn) * r);
    for (let k = 0; k <= steps; k++) {
      const h = Math.atan2(ux, uz) + turn * k / steps;
      pts.push([cx - s * Math.cos(h) * r, cz + s * Math.sin(h) * r]);
    }
  }
  return pts;
}

// start em metros: põe a largada em uma reta
function resample(path, N, start) {
  const cum = [0], n = path.length;
  for (let i = 0; i < n; i++) {
    const q = path[(i + 1) % n];
    cum.push(cum[i] + Math.hypot(q[0] - path[i][0], q[1] - path[i][1]));
  }
  const length = cum[n], out = [];
  for (let i = 0, j = 0; i < N; i++) {
    const d = (i * length / N + start) % length;
    if (d < cum[j]) j = 0;
    while (cum[j + 1] <= d) j++;
    const f = (d - cum[j]) / (cum[j + 1] - cum[j]), p = path[j], q = path[(j + 1) % n];
    out.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]);
  }
  return { pts: out, length };
}

// Velocidade máxima possível em cada ponto de uma linha (curva, frenagem e aceleração)
// Quanto o chão sobe por metro para +x e para +z. Plano até morro.js pôr o relevo da Serra aqui
export const land = { slant: () => [0, 0] };
export function speedProfile(track, offsets, C = track.car) {
  const { N, pts, nor } = track;
  const P = pts.map((p, i) => [p[0] + nor[i][0] * offsets[i], p[1] + nor[i][1] * offsets[i]]);
  const seg = P.map((p, i) => Math.hypot(P[(i + 1) % N][0] - p[0], P[(i + 1) % N][1] - p[1]));
  const k = P.map((p, i) => {
    const a = P[(i + N - 2) % N], b = P[(i + 2) % N];
    const x1 = p[0] - a[0], z1 = p[1] - a[1], x2 = b[0] - p[0], z2 = b[1] - p[1];
    return 2 * Math.atan2(z1 * x2 - x1 * z2, x1 * x2 + z1 * z2) / (Math.hypot(x1, z1) + Math.hypot(x2, z2));
  });
  const hold = track.hold ?? 1, aLat = C.mu * G * 1.05 * hold, aBrk = CAR.mu * G * 1.12 * hold * (C.wet ?? 1) * (1 + 0.8 * ((C.bite ?? 1) - 1)); // freada igual para todos, menos quem troca o freio: esse freia mais tarde (0.8 = margem para não raspar o muro)
  const v = k.map(c => { let v2 = aLat / Math.max(Math.abs(c), 1e-5); if (C.wing) for (let q = 0; q < 6; q++) v2 = aLat * press(C, v2) / Math.max(Math.abs(c), 1e-5); return Math.min(track.top ?? 85, Math.sqrt(v2)); });
  const left = (vi, i) => Math.sqrt(Math.max(0, 1 - (vi * vi * Math.abs(k[i]) / (aLat * press(C, vi * vi))) ** 2));
  for (let j = 2 * N; j > 0; j--) {
    const i = j % N, n = (i + 1) % N;
    v[i] = Math.min(v[i], Math.sqrt(v[n] ** 2 + 2 * aBrk * left(v[n], n) * seg[i]));
  }
  const climb = i => { const [gx, gz] = land.slant(...P[i]), q = P[(i + 1) % N]; return gx || gz ? (gx * (q[0] - P[i][0]) + gz * (q[1] - P[i][1])) / seg[i] : 0; };
  for (let j = 0; j < 2 * N; j++) {
    const i = j % N, n = (i + 1) % N;
    const f = Math.min(C.maxDrive, C.power / v[i]) * left(v[i], i) - C.drag * v[i] ** 2 - C.roll - C.mass * G * climb(i);
    v[n] = Math.min(v[n], Math.sqrt(Math.max(1, v[i] ** 2 + 2 * f / C.mass * seg[i])));
  }
  let lap = 0;
  for (let i = 0; i < N; i++) lap += 2 * seg[i] / (v[i] + v[(i + 1) % N]);
  return { v, k, seg, lap };
}

// N precisa ser múltiplo de 16; ideal = false pula a busca do traçado (trânsito)
export function buildTrack({ verts = CIRCUIT, start = 170, N = 672, ideal = true, half = TRACK.half, wall = TRACK.wall, top = 85, hold = 1, lim = half - 1.3, grit } = {}) {
  const { pts, length } = resample(roundedPath(verts), N, start);
  const at = i => pts[(i % N + N) % N];
  const tan = pts.map((_, i) => {
    const a = at(i - 1), b = at(i + 1), l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  });
  const nor = tan.map(([x, z]) => [z, -x]); // esquerda

  // Traçado ideal: linha de menor curvatura dentro da pista, do grosso ao fino
  const line = new Array(N).fill(0);
  if (ideal) for (const s of [16, 8, 4, 2, 1]) {
    const X = Float64Array.from(pts, (p, i) => p[0] + nor[i][0] * line[i]), Z = Float64Array.from(pts, (p, i) => p[1] + nor[i][1] * line[i]); // onde a linha passa agora
    for (let it = 0; it < 400; it++) for (let i = 0; i < N; i += s) {
      const a = (i - s + N) % N, b = (i + s) % N, c = (i - 2 * s + N) % N, d = (i + 2 * s) % N, p = pts[i], n = nor[i];
      const x = (4 * (X[a] + X[b]) - X[c] - X[d]) / 6 - p[0], z = (4 * (Z[a] + Z[b]) - Z[c] - Z[d]) / 6 - p[1];
      const l = line[i] = clamp(x * n[0] + z * n[1], -lim, lim); X[i] = p[0] + n[0] * l; Z[i] = p[1] + n[1] * l;
    }
    if (s > 1) for (let i = 0; i < N; i += s) line[i + s / 2] = (line[i] + line[(i + s) % N]) / 2;
  }

  return withCar({ N, pts, tan, nor, length, ds: length / N, line, half, wall, top, hold, ...(grit && { grit }) }, CAR);
}

// A mesma pista vista por um carro: velocidades ideais e pontos de freada dele
export function withCar(base, car) {
  const track = { ...base, car }, { N, line } = track;
  track.ideal = speedProfile(track, line);
  track.corners = findCorners(track.ideal.v, N);
  for (const c of track.corners) {
    c.entryTime = 0;
    for (let i = c.start; i !== c.apex; i = (i + 1) % N) c.entryTime += track.ideal.seg[i] / track.ideal.v[i];
  }
  return track;
}

// Curva = queda relevante de velocidade: começo da freada, ápice (mínimo) e saída
function findCorners(v, N) {
  const corners = [], D = 3, top = v.indexOf(Math.max(...v));
  let hi = top, lo = top, falling = false;
  for (let j = 1; j <= N; j++) {
    const i = (top + j) % N;
    if (!falling) {
      if (v[i] >= v[hi]) hi = i;
      else if (v[i] < v[hi] - D) { falling = true; lo = i; }
    } else if (v[i] < v[lo]) lo = i;
    else if (v[i] > v[lo] + D) { corners.push({ start: hi, apex: lo }); falling = false; hi = i; }
  }
  corners.forEach((c, n) => {
    const next = corners[(n + 1) % corners.length].start, room = (next - c.apex + N) % N;
    c.exit = (c.apex + Math.min(12, Math.max(1, room - 1))) % N;
  });
  return corners;
}

// ---------- Mundo ----------
export function createWorld(track) {
  const w = {
    track, x: 0, z: 0, y: 0, /* altura do asfalto: só a cidade muda (viadutos) */ h: 0, vx: 0, vy: 0, r: 0, ax: 0, steer: 0, idx: 0, s: 0, e: 0,
    slipF: 0, slipR: 0, nitro: 0.3, frail: false, /* sente as batidas fortes: só o jogador */ daze: 0, /* segundos que o motor ainda falha */ burn: 0, beat: 0, /* cavalinho de pau */ pilot: false, /* pode usar a derrapagem do carro: só o jogador */ slide: 0, /* 0 a 1: quanto já está de lado */ sway: 0, loose: false, /* está na terra */ boosting: false, dry: false, score: 0, streak: 0,
    lapT: 0, lapOn: false, half: false, times: [], corner: null, events: [],
    roam: null, // na cidade, vira a função que cuida das paredes no lugar da pista
  };
  place(w, track.N - 10);
  return w;
}

export function place(w, idx, e = 0) { // e = distância do centro, + à esquerda
  const { pts, tan, nor } = w.track;
  Object.assign(w, {
    idx, s: idx, e, x: pts[idx][0] + nor[idx][0] * e, z: pts[idx][1] + nor[idx][1] * e, h: Math.atan2(tan[idx][0], tan[idx][1]),
    vx: 0, vy: 0, r: 0, ax: 0, steer: 0, corner: null, streak: 0,
  });
}

export function steerLimit(v, C = CAR) {
  return Math.min(0.6, Math.atan((C.a + C.b) * C.mu * G / Math.max(v * v, 1)) + 0.12);
}

// Derrapagem controlada: decide se ela começa, segue ou acaba. Começa com um toque no freio de mão, com freio e acelerador juntos ou, no rali, com o pêndulo (vira para fora, solta o pé e joga para dentro)
function glide(w, input, st) {
  const { steer } = input, side = Math.sign(steer), hard = Math.abs(steer) > 0.3, both = input.brake > 0.3 && input.throttle > 0.3;
  const swing = st.flick && w.vx > 13 && Math.abs(steer) > 0.6 && w.sway * side < -0.3 && (input.brake > 0.2 || input.throttle < 0.2);
  w.sway += (steer - w.sway) * 3.5 * DT; // para que lado o peso estava há um instante
  if (hard && w.vx > 8 && (input.handbrake || both || swing)) w.sliding = true;
  else if (w.vx < 6 || Math.abs(steer) < 0.12 && Math.abs(w.vy) < 0.1 * w.vx) w.sliding = false; // soltou o volante e o carro já endireitou: agarra de novo
  w.slide = clamp(w.slide + (w.sliding ? 5 : -4) * DT, 0, 1);
}

const SPIN = 2.25; // rad/s do cavalinho de pau já embalado, no carro de referência: uma volta em 2,8 s. O pesado roda mais devagar
// input: steer -1..1 (+ esquerda), throttle 0..1, brake 0..1, handbrake, nitro, pull (só no câmbio manual)
export function step(w, input) {
  let C = w.track.car; const L = C.a + C.b, dt = DT, st = w.pilot ? C.slide : null;
  if (w.track.grit) { w.grit = Math.abs(w.e) > w.track.half + 0.9; if (w.pilot) w.loose = w.grit; } // autódromo: fora do asfalto é brita
  if (w.pilot && w.loose) C = { ...C, mu: C.mu * (st?.loose ?? LOOSE), maxDrive: C.maxDrive * (st?.loose ?? LOOSE) }; // ponytail: na terra só o jogador perde aderência; trânsito e polícia quase nunca passam nos atalhos
  if (st) glide(w, input, st); const sl = st ? w.slide : 0;

  // Volante: mais fechado em alta; ajuda parcial de contraesterço se a traseira sair
  const drift = w.vx > 5 ? Math.atan2(w.vy, w.vx) : 0;
  const assist = Math.sign(drift) * Math.max(0, Math.abs(drift) - 0.06) * 0.8;
  const target = clamp(input.steer * steerLimit(w.vx, C) + assist, -0.7, 0.7);
  w.steer += clamp(target - w.steer, -5 * dt, 5 * dt);

  // Transferência de peso: frear carrega a frente, acelerar carrega a traseira
  const cg = w.ax > 0 ? C.squat ?? C.cgH : C.cgH;
  const Fzf = Math.max(500, C.mass * (G * C.b - cg * w.ax) / L);
  const Fzr = Math.max(500, C.mass * (G * C.a + cg * w.ax) / L);

  if (w.nitro >= 0.1) w.dry = false; // tanque seco só volta a empurrar com 10%: sem isto, o pinguinho que a cidade devolve a cada passo valia um empurrão inteiro. Toda curva boa dá mais que isso
  if (w.daze > 0) w.daze = Math.max(0, w.daze - dt);
  w.boosting = !!input.nitro && !w.dry && !w.daze && w.nitro > 0 && input.throttle > 0.1 && w.vx > 5;
  if (w.boosting) { w.nitro = Math.max(0, w.nitro - C.nitroUse * dt); w.dry = w.nitro === 0; }
  const throttle = input.throttle * (1 - input.brake * (1 - 0.6 * sl)); // o freio sempre vence o acelerador; de lado, menos: é a técnica do pé esquerdo
  let drive = throttle * Math.min(C.maxDrive, C.power / Math.max(w.vx, 1));
  if (w.boosting) drive *= C.nitroGain;
  if (w.daze > 0) drive *= 0.45;
  if (input.pull !== undefined) drive *= input.pull; // câmbio manual (cambio.js)
  let brk = input.brake * C.brake;
  if (w.vx < 1 && input.brake > 0.1 && input.throttle < 0.1) { drive = w.vx > -14 ? -5.2 * C.mass * input.brake : 0; brk = 0; } // ré: até 50 km/h, igual para carro leve e pesado
  const dir = clamp(w.vx * 2, -1, 1);
  // Limites de freio (ABS) e tração: sobra pouco pneu para curvar quando se pisa tudo
  const mu = sl ? C.mu * (1 + (st.bite - 1) * sl) : C.mu, capF = mu * Fzf, capR = mu * C.rearGrip * Fzr;
  let FxF = -dir * Math.min(brk * C.brakeFront, 0.95 * C.brakeGrip * capF); if (sl) { FxF += drive * st.front * sl; drive *= 1 - st.front * sl; } // nas quatro: a frente puxa o carro para onde ela aponta
  // Controle de tração: quanto mais a traseira já está curvando, menos potência passa
  const slide = Math.atan2(w.vy - C.b * w.r, Math.max(Math.abs(w.vx), 3)) / 0.16;
  let traction = 0.86 * Math.max(0.15, 1 - slide * slide); if (sl) traction += (0.86 - traction) * sl;
  let FxR = clamp(drive - dir * (brk * (1 - C.brakeFront) + C.engineBrake * (1 - throttle)), -0.75 * C.brakeGrip * capR, traction * capR);
  if (input.handbrake) FxR = -dir * 0.55 * capR;
  // Cavalinho de pau: freio de mão com o volante virado. Parado ou devagar, acelerar faz a traseira varrer em volta da frente; andando, o carro dá meia-volta. Acima de 120 km/h fica só o freio de mão
  const pace = Math.hypot(w.vx, w.vy), whirl = !!input.handbrake && Math.abs(input.steer) > 0.3 && pace < 33 && (pace > 4 || input.throttle > 0.5), donut = whirl && input.throttle > 0.5 && pace < 7;
  if (whirl || w.burn) { w.burn = clamp((w.burn ?? 0) + (whirl ? 1.1 : -2.5) * dt, 0, 1); w.beat = whirl ? (w.beat ?? 0) + 5.2 * dt : 0; } // burn = quanto já embalou, 0 a 1; beat = o vaivém do pneu que agarra e solta

  const vref = Math.max(Math.abs(w.vx), 5);
  w.slipF = Math.atan2(w.vy + C.a * w.r, vref) - w.steer * (w.vx < 0 ? w.vx / vref : dir); // de ré, bem devagar, ela roda junto com o volante em vez de rodopiar no lugar
  w.slipR = Math.atan2(w.vy - C.b * w.r, vref);
  const stiff = sl ? C.stiff + (5 - C.stiff) * sl : C.stiff; // de lado o pneu responde aos poucos: mais volante, mais curva
  const tyre = (cap, slip, fx) => {
    const used = fx * w.vx < 0 ? fx * C.brakeTurn / (cap * C.brakeGrip) : fx / cap;
    return -cap * Math.sin(1.3 * Math.atan(stiff * slip)) * Math.sqrt(1 - Math.min(0.96, used ** 2));
  };
  const air = press(C, w.vx * w.vx), FyF = tyre(capF, w.slipF, FxF) * air;
  const FyR = tyre(capR, w.slipR, FxR) * air * (input.handbrake ? 0.5 : 1);

  const cs = Math.cos(w.steer), sn = Math.sin(w.steer);
  const ax = (FxF * cs - FyF * sn + FxR - C.drag * w.vx * Math.abs(w.vx) - C.roll * dir) / C.mass;
  const ay = (FyF * cs + FxF * sn + FyR) / C.mass, drag = w.grit ? dir * Math.min(3.4, 0.6 + Math.abs(w.vx) * 0.12) : 0; // a brita segura o carro
  // Estabilidade: amortece só o giro que não corresponde à curva feita (não rouba aderência)
  const esc = w.vx > 5 && !input.handbrake ? C.stability * (w.r - ay / w.vx) : 500 * w.r;
  const vx0 = w.vx, vy0 = w.vy, r0 = w.r, [gx, gz] = land.slant(w.x, w.z);
  w.vx += (ax - drag + w.vy * w.r) * dt;
  if ((gx || gz) && (Math.abs(w.vx) > 1 || throttle > 0.1)) w.vx -= G * (gx * Math.sin(w.h) + gz * Math.cos(w.h)) * (1 - input.brake) * dt; // subida segura, descida embala. Freando não conta: o freio é o mesmo em todo lugar; e parado o carro não escorre
  w.vy += (ay - w.vx * w.r) * dt;
  w.r += (C.a * (FyF * cs + FxF * sn) - C.b * FyR - esc) / C.inertia * dt;
  if (whirl) {
    const want = input.steer * SPIN * (CAR.mass / C.mass) ** 0.35 * w.burn * w.burn * (3 - 2 * w.burn) * (1 + 0.16 * Math.sin(w.beat));
    w.r += clamp(want - w.r, -7 * dt, 7 * dt);
    if (donut) { w.vx = vx0 + clamp(2.8 * w.burn - vx0, -7 * dt, 7 * dt); w.vy = vy0 + clamp(-C.a * w.r - vy0, -9 * dt, 9 * dt); w.r = r0 + clamp(want - r0, -4 * dt, 4 * dt); } // a frente quase parada, a traseira por fora
  }
  if (sl && !whirl) { // o piloto pede um ângulo com o volante e o carro gira até ele; a velocidade segue a curva que os pneus fazem
    const now = Math.atan2(w.vy, Math.max(w.vx, 3)), want = -input.steer * st.angle * (1 - 0.2 * throttle), v = Math.max(8, Math.hypot(w.vx, w.vy));
    const bend = (ay * Math.cos(now) - ax * Math.sin(now)) / v, turn = bend + 4.5 * (now - want);
    w.r = r0 + (w.r - r0) * (1 - sl) + clamp(turn - r0, -st.quick * dt, st.quick * dt) * sl;
    w.vx += st.keep * sl * Math.abs(FyR * Math.sin(now)) / C.mass * throttle * dt;
    const show = sl > 0.5 && Math.abs(now) > 0.15 && w.vx > 8; if (show && w.corner) w.corner.glide += dt; // vale nota na curva da corrida
    if (show && w.roam && !w.boosting) w.nitro = Math.min(1, w.nitro + 0.11 * Math.min(1, w.vx / 22) * dt); // na cidade não há nota: enche direto
  }
  w.ax += (ax - w.ax) * Math.min(1, 8 * dt);
  w.h += w.r * dt;
  const sh = Math.sin(w.h), ch = Math.cos(w.h);
  w.x += (w.vx * sh + w.vy * ch) * dt;
  w.z += (w.vx * ch - w.vy * sh) * dt;

  if (w.roam) return w.roam(w);
  locate(w);
  walls(w);
  progress(w);
}

// Quanto cada eixo está no limite do pneu (0..1): [frente, trás]. Só para marcas, fumaça e vibração do controle
export function skid(w, input) {
  const v = Math.abs(w.vx), side = s => v > 6 ? clamp((Math.abs(s) - 0.11) * 8, 0, 1) : 0, brake = w.vx > 4 ? clamp((input.brake - 0.6) / 0.4, 0, 1) : 0;
  const launch = w.vx > 0.3 && v < 7 && input.throttle > 0.8 ? 1 - v / 7 : 0;
  return [Math.max(brake, side(w.slipF)), Math.max(brake * 0.55, side(w.slipR), launch * 0.8, input.handbrake && (v > 3 || input.throttle > 0.5 && Math.abs(w.r) > 1) ? 1 : 0)];
}

export function locate(w) {
  const { N, pts, tan, nor, ds } = w.track;
  let best = Infinity, bi = w.idx;
  for (let j = -4; j <= 4; j++) {
    const i = (w.idx + j + N) % N, d = (w.x - pts[i][0]) ** 2 + (w.z - pts[i][1]) ** 2;
    if (d < best) { best = d; bi = i; }
  }
  const dx = w.x - pts[bi][0], dz = w.z - pts[bi][1];
  w.idx = bi;
  w.prevS = w.s;
  w.s = (bi + clamp((dx * tan[bi][0] + dz * tan[bi][1]) / ds, -0.5, 0.5) + N) % N;
  w.e = dx * nor[bi][0] + dz * nor[bi][1];
}

// Cantos do carro (lado, frente): valem para o muro da corrida e para o meio-fio da cidade
export const BODY = [[0.85, 1.95], [-0.85, 1.95], [0.85, -1.95], [-0.85, -1.95]];
function walls(w) {
  const { N, pts, wall } = w.track; if (Math.abs(w.e) < wall - 2.3) return; // nenhum canto alcança o muro
  const sh = Math.sin(w.h), ch = Math.cos(w.h); let over = 0, nx = 0, nz = 0;
  for (const [a, b] of BODY) { // distância do canto até o meio da pista, medida pela curva
    const x = w.x + a * ch + b * sh, z = w.z - a * sh + b * ch; let best = Infinity, bx = 0, bz = 0;
    for (let j = -3; j < 3; j++) {
      const p = pts[(w.idx + j + N) % N], q = pts[(w.idx + j + 1 + N) % N], ux = q[0] - p[0], uz = q[1] - p[1];
      const t = clamp(((x - p[0]) * ux + (z - p[1]) * uz) / (ux * ux + uz * uz), 0, 1), dx = x - p[0] - ux * t, dz = z - p[1] - uz * t, d = Math.hypot(dx, dz);
      if (d < best) { best = d; bx = dx / d; bz = dz / d; }
    }
    if (best - wall > over) { over = best - wall; nx = bx; nz = bz; }
  }
  if (!over) return;
  w.x -= nx * over; w.z -= nz * over; w.e -= Math.sign(w.e) * over;
  const into = bounce(w, nx, nz, nz, -nx);
  if (into > 0.8) { w.streak = 0; if (w.corner) w.corner.hit = true; }
}

// O preço de uma batida forte, só para quem é frail: perde mais velocidade, parte do nitro, e o motor falha por alguns segundos. Raspar de leve não custa nada a mais
export function hurt(w, force) {
  if (!w.frail || !(force > 4)) return false; const hard = Math.min(1, (force - 4) / 12);
  w.vx *= 1 - 0.5 * hard; w.vy *= 1 - 0.5 * hard; w.nitro *= 1 - 0.5 * hard;
  if (force < 7) return false; w.daze = Math.max(w.daze, 1 + 2 * hard); return true;
}

// Bate em uma parede: (nx, nz) aponta para ela, (tx, tz) corre ao longo dela. Devolve a força
export function bounce(w, nx, nz, tx, tz) {
  const sh = Math.sin(w.h), ch = Math.cos(w.h);
  let X = w.vx * sh + w.vy * ch, Z = w.vx * ch - w.vy * sh;
  const into = X * nx + Z * nz;
  if (into <= 0) return 0;
  let vt = X * tx + Z * tz;
  vt *= 1 - 0.5 * DT - Math.min(0.5, into * 0.025);
  const vn = -into * 0.25;
  X = tx * vt + nx * vn; Z = tz * vt + nz * vn;
  w.vx = X * sh + Z * ch; w.vy = X * ch - Z * sh;
  // raspar o muro alinha o carro com a pista
  const th = Math.atan2(tx, tz) + (vt < 0 ? Math.PI : 0), dh = Math.atan2(Math.sin(th - w.h), Math.cos(th - w.h));
  if (Math.abs(dh) < 1.4) w.r = w.r * 0.8 + dh * 0.6;
  w.touch = [nx, nz, Math.max(into, w.touch?.[2] ?? 0)]; // só para as faíscas
  const daze = hurt(w, into);
  if (into > 1.5) w.events.push({ type: 'hit', force: into, n: [nx, nz], daze }); // n aponta para onde bateu
  return into;
}

const grade = (v, zero, full) => 100 * clamp((v - zero) / (full - zero), 0, 1);

function progress(w) {
  const { N, corners, line, ideal } = w.track;
  const d = (w.s - w.prevS + N) % N;
  const crossed = m => d < N / 2 && (m - w.prevS + N) % N < d;
  w.lapT += DT;

  if (crossed(0)) {
    if (w.lapOn && w.half) w.events.push({ type: 'lap', time: w.lapT, times: w.times });
    w.lapOn = true; w.half = false; w.lapT = 0; w.times = [];
  }
  if (crossed(N / 2)) w.half = true;
  if (w.lapOn && w.times[w.idx] === undefined) w.times[w.idx] = w.lapT;

  for (const c of corners) if (crossed(c.start)) w.corner = { c, t: 0, min: Infinity, dev: null, hit: false, nitro: false, glide: 0 };
  const k = w.corner;
  if (!k) return;
  k.t += DT;
  if (w.boosting) k.nitro = true;
  // Ápice: menor distância da linha ideal ao passar por ele
  if (crossed(k.c.apex)) { k.dev = Math.abs(w.e - line[k.c.apex]); k.entryT = k.t; k.vApex = w.vx; }
  if (!crossed(k.c.exit)) return;
  w.corner = null;
  if (k.dev === null) return;
  const entry = grade(k.c.entryTime / k.entryT, 0.72, 0.97);
  const apex = grade(k.dev, 5, 1);
  const exit = grade(w.vx / ideal.v[k.c.exit], 0.65, 0.96);
  const clean = 0.35 * entry + 0.3 * apex + 0.35 * exit, side = k.glide ? grade(k.glide / k.t, 0.05, 0.35) : 0, slid = 0.2 * entry + 0.4 * side + 0.4 * exit, glided = k.glide > 0.3 && slid >= clean; // nos carros de derrapar vale a melhor das duas: pelo traçado ou de lado
  const total = k.hit ? 0 : Math.round(Math.max(clean, slid));
  w.streak = total >= 70 ? w.streak + 1 : 0;
  const points = total * Math.max(1, Math.min(5, w.streak)), gain = total >= 50 ? total / 100 * (glided ? 0.28 : 0.22) : 0;
  w.score += points; w.nitro = Math.min(1, w.nitro + gain);
  let tip = '';
  if (k.hit) tip = diz('Bateu no muro: curva zerada');
  else if (total < 90 && glided) tip = side < exit ? diz('Segure o carro de lado por mais tempo') : diz('Pise fundo antes de endireitar');
  else if (total < 90) {
    const worst = Math.min(entry, apex, exit);
    tip = worst === apex ? diz('Passe mais perto do ápice')
      : worst === exit ? diz('Prepare a saída e acelere mais cedo')
      : k.vApex < ideal.v[k.c.apex] * 0.88 ? diz('Freou demais: leve mais velocidade para a curva') : diz('Freie mais tarde e mais forte');
  }
  w.events.push({ type: 'corner', entry, apex: glided ? side : apex, glided, exit, total, points, streak: w.streak, tip });
}

// Piloto automático: segue uma linha e um perfil de velocidade (testes e rivais)
// shift = desvio da linha para ultrapassar; fora dela a curva é pior, então vai mais devagar
export function autopilot(w, offsets, v, shift = 0, cap = Infinity) {
  const { N, pts, nor, ds, half, car: C } = w.track, ahead = 5 + Math.abs(w.vx) * 0.26;
  const i = Math.round(w.s + ahead / ds) % N;
  const o = shift ? clamp(offsets[i] + shift, 1.3 - half, half - 1.3) : offsets[i];
  const dx = pts[i][0] + nor[i][0] * o - w.x, dz = pts[i][1] + nor[i][1] * o - w.z;
  const a = Math.atan2(dx, dz) - w.h, alpha = Math.atan2(Math.sin(a), Math.cos(a)) - Math.atan2(w.vy, Math.max(w.vx, 3));
  const kappa = 2 * Math.sin(alpha) / Math.hypot(dx, dz);
  const delta = Math.atan((C.a + C.b) * kappa) + clamp(kappa * w.vx ** 2 / (C.mu * G), -1, 1) * 0.02;
  const n = Math.round(w.s + 1 + w.vx * 0.04 / ds) % N, bend = Math.min(1, Math.abs(w.track.ideal.k[n]) * 80);
  const err = Math.min(cap, v[n] * (1 - 0.03 * Math.abs(shift) * bend)) - w.vx;
  return { steer: clamp(delta / steerLimit(w.vx, C), -1, 1), throttle: clamp(err * 0.7 + 0.25, 0, 1), brake: clamp(-err * 0.35, 0, 1) };
}

// Números de ficha técnica, calculados da própria física
export function carStats(C) {
  let v = 0, t = 0, t100 = 0;
  while (t < 90) {
    v += (Math.min(C.maxDrive, C.power / Math.max(v, 1)) - C.drag * v * v - C.roll) / C.mass * DT; t += DT;
    if (!t100 && v >= 100 / 3.6) t100 = t;
  }
  const w = { track: { car: C }, x: 0, z: 0, h: 0, vx: 100 / 3.6, vy: 0, r: 0, ax: 0, steer: 0, nitro: 0, roam() {} }; while (w.vx > 0.5) step(w, { steer: 0, throttle: 0, brake: 1 }); // metros para parar, na física de verdade
  const push = Math.min(C.maxDrive, C.power / 16.7) / C.mass; // acelerando fundo a 60 km/h, como no fim da curva
  return { t100, top: v * 3.6, grip: C.mu, mass: C.mass, exit: C.mu * (1 - (C.squat ?? C.cgH) * push / G / C.b), tank: 1 / C.nitroUse, stop: w.z };
}
