// A cidade (sem gráficos): malha de ruas, paredes, circuitos, trânsito, eventos e carreira.
import { diz } from './idioma.js';
import { CIRCUIT, TRACK, TUNES, FLEET, DT, clamp, roundedPath, buildTrack, withCar, createWorld, place, step, bounce, BODY, autopilot, speedProfile } from './sim.js';
import { collide, ranking } from './corrida.js';

// ---------- RUAS: [x1, z1, x2, z2]. +z é norte, +x é oeste (esquerda de quem olha para o norte) ----------
const v = (x, a, b) => [x, a, x, b], h = (z, a, b) => [a, z, b, z];
export const STREETS = [
  v(-200, -520, 700), v(0, -460, 640), v(200, 250, 640), v(330, 250, 640), v(330, -460, -260), v(560, -460, 640), v(760, -520, 700), // as pontas em 700 entram na Serra, as em -520 na Orla
  h(-460, -200, 760), h(640, -200, 760), h(420, -200, 200), h(430, 330, 1300), h(250, -200, 760), h(40, -720, 1400), // a 40 sai da cidade dos dois lados, até a Via Expressa
  h(-100, -200, 760), h(-260, -200, 0), h(-260, 330, 1250),
  v(1250, -260, -60), h(-60, 1030, 1250), v(1030, -60, 180), h(180, 1030, 1300), v(1300, 180, 430), // Zona Industrial, com as duas ruas acima que passam da 760
  h(-300, -360, -200), h(600, 760, 810), // entradas das rodovias suspensas
  [...v(430, -985, -837.5), 0, 1], [...v(945, 1324, 1470), 0, 1], // ligações da Orla e da Serra com a Via Expressa
  [...h(200, 1680, 1840), 0, 1], // e a do autódromo
];
// ---------- CIRCUITOS: fechados, sempre em cima das ruas ----------
export const CIRCUITS = {
  c122: { name: diz('Circuito 122'), verts: CIRCUIT, start: 170, N: 672 },
  porto: { name: diz('Porto'), start: 200, N: 736, verts: [[-200, -460, 26], [-200, 40, 24], [0, 40, 22], [0, -100, 24], [560, -100, 30], [560, -260, 24], [330, -260, 22], [330, -460, 26]] },
  anel: { name: diz('Anel Norte'), start: 300, N: 1152, verts: [[-200, -460, 45], [-200, 250, 32], [0, 250, 32], [0, 640, 38], [560, 640, 45], [560, 250, 34], [760, 250, 34], [760, -460, 50]] },
  serra: { name: diz('Serra'), start: 260, N: 1136, verts: [[-200, 640, 28], [760, 640, 40], [760, 850, 80], [990, 930, 55], [800, 1090, 26], [1070, 1170, 30], [930, 1350, 60], [670, 1290, 90], [560, 1080, 55], [420, 1290, 60], [270, 1080, 58], [120, 1300, 70], [-90, 1240, 130], [-200, 1000, 170]] },
  orla: { name: diz('Orla'), start: 300, N: 800, verts: [[760, -460, 28], [-200, -460, 28], [-200, -640, 160], [-70, -860, 130], [180, -720, 140], [480, -860, 130], [640, -800, 150], [760, -600, 160]] },
  historico: { name: diz('Centro Histórico'), start: 1500, N: 608, verts: [[-200, 250, 18], [-320, 250, 16], [-335, 345, 16], [-450, 325, 16], [-470, 220, 16], [-610, 245, 16], [-630, 390, 16], [-520, 430, 16], [-545, 600, 16], [-410, 615, 16], [-395, 500, 16], [-300, 480, 16], [-285, 570, 16], [-200, 570, 18]] },
  industrial: { name: diz('Zona Industrial'), start: 300, N: 704, verts: [[760, -260, 22], [1250, -260, 18], [1250, -60, 24], [1030, -60, 18], [1030, 180, 28], [1300, 180, 18], [1300, 430, 20], [760, 430, 30]] },
  chinatown: { name: diz('Chinatown'), start: 120, N: 608, verts: [[-262, 40, 17], [-262, -72, 16], [-352, -80, 16], [-340, -212, 17], [-462, -236, 16], [-474, -122, 16], [-566, -104, 16], [-584, -222, 16], [-684, -196, 18], [-676, -34, 17], [-566, -26, 16], [-548, 40, 17]] },
  // Fora da cidade, a oeste. Pista de verdade: asfalto de 16 m e, até o muro, 8 m de brita (grit), que segura o carro. Sem trânsito e sem chefe
  autodromo: { name: diz('Autódromo'), start: 330, N: 960, half: 8, wall: 16, lim: 6.6, grit: true, verts: [[1840, -300, 38], [1840, 540, 45], [2080, 540, 40], [2080, 330, 45], [2260, 250, 70], [2420, 420, 60], [2640, 380, 60], [2600, 60, 90], [2400, -20, 50], [2380, -220, 45], [2160, -60, 55], [2060, -300, 45]] },
  via: { name: diz('Via Expressa'), start: 420, N: 1904, half: 12, wall: 14.5, top: 120, hold: 0.78, lim: 9, verts: [[-720, -900, 200], [-860, -260, 420], [-820, 420, 500], [-680, 760, 260], [-800, 1130, 150], [-640, 1500, 170], [-200, 1660, 260], [220, 1500, 170], [560, 1640, 200], [1260, 1580, 220], [1440, 1220, 180], [1360, 860, 200], [1560, 420, 260], [1500, -340, 500], [1580, -760, 200], [1240, -1010, 170], [900, -980, 200], [640, -1120, 260], [100, -1080, 400], [-300, -1200, 190]] },
};
// ---------- RETAS DE ARRANCADA: linha de largada, direção e metros até a chegada; depois dela sobram 240 m para parar ----------
export const STRIPS = {
  'arr-neon': { name: diz('Avenida do Neon'), from: [-560, 40], dir: [1, 0], length: 400 },
  'arr-porto': { name: diz('Avenida do Porto'), from: [720, -460], dir: [-1, 0], length: 400 },
  'arr-docas': { name: diz('Reta das Docas'), from: [340, 40], dir: [1, 0], length: 800 },
  'arr-oeste': { name: diz('Avenida Oeste'), from: [760, -470], dir: [0, 1], length: 800 },
};
export const venue = id => CIRCUITS[id] ?? STRIPS[id] ?? HIGHWAYS[id];
const tracks = new Map();
export const trackBy = id => { if (!tracks.has(id)) tracks.set(id, CIRCUITS[id] ? buildTrack(CIRCUITS[id]) : deck(id)); return tracks.get(id); };

// ---------- Onde há asfalto ----------
const CELL = 40, REACH = 30, grid = new Map(), code = (i, j) => (i + 8192) * 16384 + j + 8192, cellKey = (x, z) => code(Math.floor(x / CELL), Math.floor(z / CELL)); // code = dois inteiros num número só: chave bem mais rápida que texto
// Trecho: [x1, z1, x2, z2, largura a mais de cada lado (negativa = mais estreito), 1 = Via Expressa e acessos]
export const SEGMENTS = [...STREETS];
for (const c of Object.values(CIRCUITS)) {
  const wide = (c.wall ?? TRACK.wall) - TRACK.wall; let p = roundedPath(c.verts), last;
  if (wide) p = p.filter(q => !last || Math.hypot(q[0] - last[0], q[1] - last[1]) > 4 ? last = q : false); // curvas de raio grande dispensam um ponto por metro
  p.forEach((a, i) => { const b = p[(i + 1) % p.length]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.01) SEGMENTS.push([...a, ...b, wide, wide && !c.grit ? 1 : 0]); });
}
// Acessos: da ponta de cada ligação saem duas alças, uma para cada sentido, que encostam na Via Expressa já alinhadas com ela
export const RAMPS = [[-720, 40, -1, 0], [1400, 40, 1, 0], [430, -985, 0, -1], [945, 1470, 0, 1], [1680, 200, -1, 0]].flatMap(([x, z, dx, dz]) => {
  const t = trackBy('via'), wide = t.wall - TRACK.wall; let i0 = 0, best = Infinity;
  t.pts.forEach(([a, b], i) => { const along = (a - x) * dx + (b - z) * dz, off = Math.abs((a - x) * dz - (b - z) * dx); if (along > 0 && along < 400 && off < best) { best = off; i0 = i; } });
  return [1, -1].map(s => {
    const i = (i0 + s * 27 + t.N) % t.N, tx = t.tan[i][0] * s, tz = t.tan[i][1] * s, side = Math.sign((x - t.pts[i][0]) * t.nor[i][0] + (z - t.pts[i][1]) * t.nor[i][1]) * wide;
    const ex = t.pts[i][0] + t.nor[i][0] * side, ez = t.pts[i][1] + t.nor[i][1] * side, r = Math.hypot(ex - x, ez - z) * 0.4, P = [[x, z], [x + dx * r, z + dz * r], [ex - tx * r, ez - tz * r], [ex, ez]];
    return Array.from({ length: 45 }, (_, q) => { const f = q / 44, u = 1 - f; return [0, 1].map(c => u ** 3 * P[0][c] + 3 * u * u * f * P[1][c] + 3 * u * f * f * P[2][c] + f ** 3 * P[3][c]); });
  });
});
for (const p of RAMPS) for (let i = 1; i < p.length; i++) SEGMENTS.push([...p[i - 1], ...p[i], 0, 1]);
// Ilhota que sobrava entre a diagonal do 122 e a avenida: vira asfalto
export const PLAZA = [547, 417]; SEGMENTS.push([PLAZA[0] - 1, PLAZA[1], PLAZA[0] + 1, PLAZA[1]]);
// Garagem: um pátio à beira da avenida e, no fundo dele, um box coberto. HOME = dentro do box; EXIT = [x, z, direção] de quem sai, já de frente para a rua
export const HOME = [-156, -30], EXIT = [-180, -30, -Math.PI / 2];
SEGMENTS.push([-180, -40, -180, -20, 3.4], [-180, -30, ...HOME, -3.1]);
// Becos: atalhos estreitos que cortam as quadras. Entram na mesma conta das ruas (batida, meio-fio, prédios), só que sem trânsito e fora dos circuitos.
// Cada um é uma linha de pontos; começa e termina no meio de uma rua ou de outro beco
export const LANE = 3.8; // do meio do beco até o meio-fio
export const ALLEYS = [
  // Porto
  [[-110, -460], [-110, -380], [-70, -380], [-70, -260]], [[-90, -260], [-90, -180], [-130, -180], [-130, -100]],
  [[0, -340], [120, -340], [120, -233]], [[190, -227], [190, -100]], [[120, -340], [210, -340], [210, -460]], [[445, -460], [445, -260]], [[560, -350], [660, -350], [660, -300], [760, -300]],
  // Bairro do Neon
  [[-90, -100], [-90, 40]], [[-200, 120], [-100, 120], [-100, 180], [0, 180]], [[-60, 180], [-60, 250]], [[690, -100], [690, -30], [630, -30], [630, 40]], [[560, 150], [660, 150], [660, 110], [760, 110]], [[660, 150], [660, 250]], [[140, 40], [140, 150], [240, 150], [240, 250]],
  // Centro
  [[-110, 250], [-110, 330], [-60, 330], [-60, 420]], [[-200, 510], [-110, 510], [-110, 580], [0, 580]], [[200, 530], [330, 530]], [[445, 430], [445, 510], [400, 510], [400, 640]], [[445, 510], [560, 510]], [[560, 330], [660, 330], [660, 430]], [[690, 430], [690, 540], [630, 540], [630, 640]], [[80, 250], [80, 340], [120, 340], [120, 420]], [[0, 520], [100, 520], [100, 640]], [[445, 250], [445, 340], [400, 340], [400, 430]],
  // Chinatown
  [[-262, -16], [-404, -16], [-404, 40]], [[-404, -16], [-404, -110], [-468, -170]], [[-404, -60], [-470, -60], [-470, 40]], [[-346, -150], [-262, -150], [-200, -150]], [[-262, -150], [-262, -300]], [[-575, -160], [-680, -120]], [[-625, -30], [-625, -142]],
  // Orla
  [[-110, -460], [-110, -560], [-40, -600], [-40, -809]], [[230, -460], [230, -600], [290, -640], [290, -770]], [[560, -460], [560, -560], [620, -620], [620, -804]],
  // Centro Histórico
  [[-380, 338], [-372, 410], [-350, 430], [-350, 490]], [[-372, 410], [-440, 440], [-532, 500]],
  // Zona Industrial
  [[910, -260], [910, -210], [952, -210], [952, 40]], [[952, -60], [1030, -60]], [[952, 40], [952, 430]], [[1160, -60], [1160, 40]], [[1190, 180], [1190, 250], [1230, 250], [1230, 430]],
  // Serra: atalhos de terra entre as curvas
  [[271, 1121], [330, 1070], [500, 1070], [560, 1132]], [[829, 1080], [790, 1115], [800, 1200], [860, 1290], [895, 1341]],
];
for (const a of ALLEYS) for (let i = 1; i < a.length; i++) SEGMENTS.push([...a[i - 1], ...a[i], LANE - TRACK.wall]);
// ---------- RODOVIAS SUSPENSAS: anéis de viaduto por cima da cidade e das terras em volta. Só elas têm altura; todo o resto do mapa fica em 0 ----------
export const HIGHWAYS = {
  leste: { name: diz('Rodovia Leste'), N: 1040, verts: [[100, -150, 60], [-560, -150, 300], [-1050, -330, 300], [-1750, -330, 400], [-2250, 60, 380], [-2250, 800, 330], [-1750, 1180, 300], [-1230, 930, 260], [-1000, 360, 260], [-640, 100, 260], [100, 100, 60]] },
  oeste: { name: diz('Rodovia Oeste'), N: 1056, verts: [[625, -355, 60], [625, 535, 60], [1250, 535, 300], [1750, 780, 350], [2350, 1000, 350], [2900, 700, 330], [2950, 0, 380], [2500, -470, 330], [1800, -560, 350], [1350, -355, 300]] },
};
const smooth = f => (f = clamp(f, 0, 1)) * f * (3 - 2 * f);
export const HIGH = x => 11 + 6 * smooth((Math.abs(x - 280) - 1650) / 500); // 11 m na cidade, 17 m lá fora
for (const id in HIGHWAYS) { const t = buildTrack({ ...HIGHWAYS[id], start: 0, ideal: false }); t.y = t.pts.map(p => HIGH(p[0])); HIGHWAYS[id].track = t; }
// A mesma rodovia como pista de corrida: com traçado ideal, largada no trecho reto e a altura de cada ponto
function deck(id) { const t = buildTrack({ ...HIGHWAYS[id], verts: HIGHWAYS[id].verts, hold: 0.9 }); t.y = t.pts.map(p => HIGH(p[0])); return t; }
const spotOn = (t, [x, z]) => t.pts.reduce((b, p, i) => Math.hypot(p[0] - x, p[1] - z) < Math.hypot(t.pts[b][0] - x, t.pts[b][1] - z) ? i : b, 0);
// Rampas: [rodovia, ponto onde encosta nela, e de onde sai: [x, z, direção] na ponta de uma rua, ou [x, z] na beira da Via Expressa]
export const SLOPES = [['leste', [-780, -230], [-360, -300, -1, 0]], ['leste', [-1200, -330], [-812, -540]], ['leste', [-1060, 520], [-860, -185]],
  ['oeste', [1160, 535], [810, 600, 1, 0]], ['oeste', [1850, 818], [1372, 900]], ['oeste', [1950, -542], [1560, -690]]].map(([id, to, [x, z, dx, dz]]) => {
  const t = HIGHWAYS[id].track, via = trackBy('via'), j = spotOn(t, to), P3 = t.pts[j], turn = (T, a, b) => T[0] * (b[0] - a[0]) + T[1] * (b[1] - a[1]) < 0 ? [-T[0], -T[1]] : T;
  let P0 = [x, z], T0 = [dx, dz]; const ring = dx === undefined;
  if (ring) { const i = spotOn(via, P0), p = via.pts[i], n = via.nor[i], side = Math.sign((P3[0] - p[0]) * n[0] + (P3[1] - p[1]) * n[1]) * (via.wall - TRACK.wall); P0 = [p[0] + n[0] * side, p[1] + n[1] * side]; T0 = turn(via.tan[i], P0, P3); }
  const T3 = turn(t.tan[j], P0, P3), r = Math.hypot(P3[0] - P0[0], P3[1] - P0[1]) * 0.42, P = [P0, [P0[0] + T0[0] * r, P0[1] + T0[1] * r], [P3[0] - T3[0] * r, P3[1] - T3[1] * r], P3], n = Math.ceil(r / 0.42 / 6);
  const pts = Array.from({ length: n + 1 }, (_, q) => { const f = q / n, u = 1 - f; return [0, 1].map(c => u ** 3 * P[0][c] + 3 * u * u * f * P[1][c] + 3 * u * f * f * P[2][c] + f ** 3 * P[3][c]); }), run = [0]; for (let i = 1; i <= n; i++) run.push(run[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  // sobe só entre o ponto em que já largou a rua de baixo e o ponto em que começa a encostar na de cima
  const far = (list, p) => Math.min(...list.map(q => Math.hypot(q[0] - p[0], q[1] - p[1]))), W2 = 2 * TRACK.wall + 3, a = run[ring ? pts.findIndex(p => far(via.pts, p) > via.wall + TRACK.wall + 3) : 3], b = run[pts.findIndex(p => far(t.pts, p) < W2)];
  return { id, to: j, pts, y: run.map(q => HIGH(P3[0]) * smooth((q - a) / (b - a))), climb: b - a };
});
const raised = []; for (const id in HIGHWAYS) { const t = HIGHWAYS[id].track; t.pts.forEach((p, i) => { const k = (i + 1) % t.N; raised.push([...p, ...t.pts[k], 0, 1, t.y[i], t.y[k], HIGHWAYS[id].name]); }); }
for (const r of SLOPES) for (let i = 1; i < r.pts.length; i++) raised.push([...r.pts[i - 1], ...r.pts[i], 0, 1, r.y[i - 1], r.y[i], HIGHWAYS[r.id].name]);
SEGMENTS.push(...raised); // com [6] e [7] = altura das duas pontas e [8] = nome
// ---------- TÚNEIS: [rodovia, entrada, saída] ----------
export const TUNNELS = [['leste', [-1290, -330], [-1640, -330]], ['leste', [-2250, 200], [-2250, 640]], ['oeste', [2915, 560], [2942, 120]], ['oeste', [2040, 890], [2260, 965]], ['via', [1427, 1160], [1385, 975]], ['via', [300, 1533], [500, 1615]], ['serra', [-98, 1213], [-181, 1041]], ['serra', [786, 1316], [700, 1296]]].map(([id, a, b]) => {
  const t = HIGHWAYS[id]?.track ?? trackBy(id); let i = spotOn(t, a), j = spotOn(t, b); if ((j - i + t.N) % t.N > t.N / 2) [i, j] = [j, i]; return { id, track: t, from: i, n: (j - i + t.N) % t.N };
});
// d desconta a largura a mais: o meio-fio fica sempre em d = TRACK.wall; y = altura do asfalto ali
const near = (s, x, z) => { const dx = s[2] - s[0], dz = s[3] - s[1], t = clamp(((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz), 0, 1), px = s[0] + dx * t, pz = s[1] + dz * t, r = Math.sqrt((x - px) ** 2 + (z - pz) ** 2); return { d: r - (s[4] ?? 0), r, px, pz, s, y: s[8] ? s[6] + (s[7] - s[6]) * t : 0 }; };
for (const s of SEGMENTS) for (let R = REACH + (s[4] ?? 0), x = Math.floor((Math.min(s[0], s[2]) - R) / CELL); x <= (Math.max(s[0], s[2]) + R) / CELL; x++) for (let z = Math.floor((Math.min(s[1], s[3]) - R) / CELL); z <= (Math.max(s[1], s[3]) + R) / CELL; z++) {
  if (near(s, (x + 0.5) * CELL, (z + 0.5) * CELL).d > REACH + CELL * 0.71) continue;
  const k = code(x, z); grid.has(k) ? grid.get(k).push(s) : grid.set(k, [s]);
}
// Só valem os trechos perto da altura y: quem está na rua não vê o viaduto, e quem está nele não vê a rua. y = 'baixo' ou 'alto' escolhe tudo o que é do chão ou tudo o que é rodovia suspensa
const LEVEL = 2.5, fits = (q, y) => y === 'alto' ? !!q.s[8] : y === 'baixo' ? !(q.s[6] || q.s[7]) : Math.abs(q.y - y) < LEVEL;
// Rua mais próxima; d = Infinity quando não há nenhuma a menos de 30 m
export function nearest(x, z, all = false, y = 0) {
  let best = { d: Infinity };
  for (const s of all ? SEGMENTS : grid.get(cellKey(x, z)) ?? []) { const q = near(s, x, z); if (q.d < best.d && fits(q, y)) best = q; }
  return best;
}
// ---------- MEIO-FIO: um contorno só para o que se vê (asfalto, calçada) e para a batida ----------
// Distância até a rua com as esquinas arredondadas: onde duas ruas em direções diferentes ficam perto, as distâncias se fundem.
// O meio-fio passa onde d = TRACK.wall; (nx, nz) aponta da rua para a calçada; raw = distância sem o arredondamento
const FILLET = 6, W = TRACK.wall;
export function edge(x, z, all = false, y = 0) {
  let list = all ? SEGMENTS : grid.get(cellKey(x, z)) ?? [], best = { d: Infinity }; const found = [];
  for (const s of list) { const q = near(s, x, z); if (!fits(q, y)) continue; if (q.d < best.d) best = q; if (q.d < W + 2 * FILLET) found.push(q); }
  if (best.d === Infinity) return { d: Infinity, raw: Infinity, nx: 0, nz: 0 };
  const ax = (x - best.px) / (best.r || 1), az = (z - best.pz) / (best.r || 1); let d = best.d, nx = ax, nz = az;
  for (const q of found) if (q.d - best.d < FILLET && q !== best) {
    const bx = (x - q.px) / (q.r || 1), bz = (z - q.pz) / (q.r || 1), k = FILLET * Math.min(1, 1 - ax * bx - az * bz), h = 1 - (q.d - best.d) / k;
    if (!(k > 1e-6 && h > 0)) continue; const m = best.d - h * h * k / 4;
    if (m < d) { d = m; nx = ax * (1 - h / 2) + bx * h / 2; nz = az * (1 - h / 2) + bz * h / 2; }
  }
  const l = Math.hypot(nx, nz) || 1; return { d, raw: best.d, nx: nx / l, nz: nz / l, y: best.y };
}
const rim = (x, z, y) => edge(x, z, false, y);
// Voltas fechadas do meio-fio, sempre com a rua do mesmo lado de quem segue os pontos, e quadradinhos de asfalto que faltam nas esquinas
export function curbs(level = 'baixo') { // 'alto' = o contorno dos viadutos e rampas
  const S = 1.5, edge = (x, z) => rim(x, z, level),  seen = new Map(), val = (i, j) => { const k = code(i, j); let v = seen.get(k); if (!v) { const e = edge(i * S, j * S); seen.set(k, v = [Math.min(e.d, 99) - W, Math.min(e.raw, 99) - W]); } return v; };
  const queue = [], cells = new Set(), patch = new Map(), next = new Map(), spot = new Map();
  for (const s of SEGMENTS) { if (!fits({ s }, level)) continue; const l = Math.hypot(s[2] - s[0], s[3] - s[1]), n = Math.max(1, Math.ceil(l / 3)), t = [(s[2] - s[0]) / l, (s[3] - s[1]) / l];
    for (let k = 0; k <= n; k++) for (const o of [W + (s[4] ?? 0), -W - (s[4] ?? 0)]) { const x = s[0] + t[0] * l * k / n + t[1] * o, z = s[1] + t[1] * l * k / n - t[0] * o, i = Math.floor(x / S), j = Math.floor(z / S), near = edge(x, z).d < W - 0.02;
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { if (Math.max(Math.abs(a), Math.abs(b)) < 2) queue.push([i + a, j + b]); if (near) patch.set(code(i + a, j + b), [i + a, j + b]); } } }
  // [canto a, canto b] de cada lado do quadrado, em volta dele
  const C = [[0, 0], [1, 0], [1, 1], [0, 1]], side = (i, j, e) => e === 0 ? code(i, j) * 2 : e === 1 ? code(i + 1, j) * 2 + 1 : e === 2 ? code(i, j + 1) * 2 : code(i, j) * 2 + 1;
  while (queue.length) {
    const [i, j] = queue.pop(), key = code(i, j); if (cells.has(key)) continue; cells.add(key);
    const v = C.map(([a, b]) => val(i + a, j + b)[0]), ins = v.map(q => q < 0), cross = [0, 1, 2, 3].filter(e => ins[e] !== ins[(e + 1) % 4]); if (!cross.length) continue;
    for (const e of cross) {
      const id = side(i, j, e); if (!spot.has(id)) { const [a, b] = [C[e], C[(e + 1) % 4]], f = v[e] / (v[e] - v[(e + 1) % 4]); let x = (i + a[0] + (b[0] - a[0]) * f) * S, z = (j + a[1] + (b[1] - a[1]) * f) * S; for (let q = 0; q < 7; q++) { const g = edge(x, z), c = clamp(g.d - W, -0.4, 0.4); if (Math.abs(c) < 0.001) break; x -= g.nx * c; z -= g.nz * c; } spot.set(id, [x, z]); }
      queue.push([[i, j - 1], [i + 1, j], [i, j + 1], [i - 1, j]][e]);
    }
    // cada lado em que se sai da rua liga com um em que se entra; no caso ambíguo, o meio do quadrado decide
    const outs = cross.filter(e => ins[e]), joined = cross.length === 4 && edge((i + 0.5) * S, (j + 0.5) * S).d < W;
    for (const e of outs) { let k = e; do k = (k + (joined ? 1 : 3)) % 4; while (ins[k] || !ins[(k + 1) % 4]); next.set(side(i, j, e), side(i, j, k)); }
  }
  const loops = [];
  while (next.size) { const ids = [], first = next.keys().next().value; let k = first; while (next.has(k)) { ids.push(k); const n = next.get(k); next.delete(k); k = n; } loops.push(Object.assign(thin(ids.map(q => spot.get(q)), 0.02), { closed: k === first })); }
  const fill = [...patch.values()].filter(([i, j]) => { const v = C.map(([a, b]) => val(i + a, j + b)); return v.every(q => q[0] <= 0) && v.some(q => q[1] > -0.05); }).map(([i, j]) => [i * S, j * S, S]);
  return { loops, fill };
}
// Tira os pontos que não mudam o desenho (Douglas-Peucker)
function thin(p, tol) {
  const keep = new Set([0]), far = p.reduce((b, q, i) => Math.hypot(q[0] - p[0][0], q[1] - p[0][1]) > Math.hypot(p[b][0] - p[0][0], p[b][1] - p[0][1]) ? i : b, 0); p = [...p, p[0]]; keep.add(far);
  const todo = [[0, far], [far, p.length - 1]];
  while (todo.length) { const [a, b] = todo.pop(); let m = 0, at = -1; const dx = p[b][0] - p[a][0], dz = p[b][1] - p[a][1], l = Math.hypot(dx, dz) || 1; for (let i = a + 1; i < b; i++) { const e = Math.abs((p[i][0] - p[a][0]) * dz - (p[i][1] - p[a][1]) * dx) / l; if (e > m) { m = e; at = i; } } if (m > tol) { keep.add(at); todo.push([a, at], [at, b]); } }
  return p.slice(0, -1).filter((_, i) => keep.has(i));
}
// Quanto o asfalto sobe na frente do carro, em radianos: só as rampas têm
export function tilt(w) { if (!(w.y > 0.02) && !w.roam) return 0; const s = 2.2 * Math.sin(w.h), c = 2.2 * Math.cos(w.h), a = nearest(w.x + s, w.z + c, false, w.y).y ?? w.y, b = nearest(w.x - s, w.z - c, false, w.y).y ?? w.y; return Math.atan2(a - b, 4.4); }
// Batida no passeio livre: vale o canto do carro que mais passou do meio-fio
export function roam(w) {
  if (!w.boosting) w.nitro = Math.min(1, w.nitro + 0.035 * DT); // na cidade o nitro volta sozinho, menos enquanto é usado
  const s = Math.sin(w.h), c = Math.cos(w.h); let hit = null;
  for (const [a, b] of BODY) { const x = w.x + a * c + b * s, z = w.z - a * s + b * c; let e = edge(x, z, false, w.y); if (e.d === Infinity) e = edge(x, z, true, w.y); if (e.d > W && !(hit?.d > e.d)) hit = e; }
  const q = nearest(w.x, w.z, false, w.y); w.y = q.y ?? w.y; // sobe e desce com a rampa
  w.grit = q.s?.[4] === CIRCUITS.autodromo.wall - W && q.r > CIRCUITS.autodromo.half + 0.9; if (w.pilot) w.loose = w.grit || q.pz > 1050 && q.s[4] === LANE - W; // a brita do autódromo e os atalhos de terra da Serra
  if (!hit) return;
  w.x -= hit.nx * (hit.d - W); w.z -= hit.nz * (hit.d - W);
  bounce(w, hit.nx, hit.nz, hit.nz, -hit.nx);
}
// Põe o carro parado na rua mais próxima, no sentido em que já olhava
export function park(w, x, z, h = 0, y = 0) {
  const q = nearest(x, z, true, y), a = Math.atan2(q.s[2] - q.s[0], q.s[3] - q.s[1]);
  Object.assign(w, { x: q.px, z: q.pz, y: q.y, h: Math.cos(a - h) < 0 ? a + Math.PI : a, vx: 0, vy: 0, r: 0, ax: 0, steer: 0, corner: null, streak: 0, roam });
}

// ---------- CARREIRA ----------
// race: chegar na frente | time: melhor volta contra o relógio | line: média das notas das curvas
// prize = dinheiro do ouro; need = em que ordem abre (as estrelas de verdade saem da conta logo antes dos chefes); ease = folga no ritmo dos rivais
export const EVENTS = [
  { id: 'porto-corrida', prize: 4000, type: 'race', track: 'porto', laps: 2, ease: 0.18, need: 0, at: [-200, -200] },
  { id: 'c122-tracado', prize: 4000, type: 'line', track: 'c122', laps: 2, notes: [40, 60, 80], need: 0, at: [0, 150] },
  { id: 'c122-corrida', prize: 6000, type: 'race', track: 'c122', laps: 3, ease: 0.14, need: 0, at: [0, -180] },
  { id: 'serra-tracado', prize: 5000, type: 'line', track: 'serra', laps: 1, notes: [50, 68, 84], need: 0, at: [760, 745] },
  { id: 'orla-tempo', prize: 5000, type: 'time', track: 'orla', laps: 2, need: 0, at: [-200, -535] },
  { id: 'historico-tracado', prize: 5000, type: 'line', track: 'historico', laps: 2, notes: [50, 68, 84], need: 0, at: [-260, 250] },
  { id: 'porto-tempo', prize: 8000, type: 'time', track: 'porto', laps: 3, need: 3, at: [330, -380] },
  { id: 'via-tempo', prize: 9000, type: 'time', track: 'via', laps: 1, need: 4, at: [-845.4, -11.4] },
  { id: 'anel-corrida', prize: 10000, type: 'race', track: 'anel', laps: 2, ease: 0.03, need: 5, at: [-200, 540] },
  { id: 'industrial-corrida', prize: 11000, type: 'race', track: 'industrial', laps: 3, ease: 0.03, need: 6, at: [880, 430] },
  { id: 'anel-tempo', prize: 12000, type: 'time', track: 'anel', laps: 2, need: 7, at: [560, 550] },
  { id: 'orla-corrida', prize: 12000, type: 'race', track: 'orla', laps: 3, ease: 0.03, need: 8, at: [760, -540] },
  { id: 'serra-corrida', prize: 13000, type: 'race', track: 'serra', laps: 2, ease: 0.03, need: 9, at: [-200, 780] },
  { id: 'porto-tracado', prize: 14000, type: 'line', track: 'porto', laps: 2, need: 10, at: [660, -100] },
  { id: 'industrial-tracado', prize: 14500, type: 'line', track: 'industrial', laps: 2, need: 11, at: [960, -260] },
  { id: 'historico-corrida', prize: 15000, type: 'race', track: 'historico', laps: 2, ease: 0.03, need: 11, at: [-240, 570] },
  { id: 'via-tracado', prize: 15500, type: 'line', track: 'via', laps: 1, need: 12, at: [943.2, 1607.2] },
  { id: 'c122-tempo', prize: 16000, type: 'time', track: 'c122', laps: 3, need: 13, at: [330, 340] },
  { id: 'orla-tracado', prize: 17000, type: 'line', track: 'orla', laps: 2, need: 14, at: [330, -790] },
  { id: 'serra-tempo', prize: 18000, type: 'time', track: 'serra', laps: 2, need: 15, at: [1000, 1260] },
  { id: 'industrial-tempo', prize: 19000, type: 'time', track: 'industrial', laps: 3, need: 15, at: [1300, 310] },
  { id: 'historico-tempo', prize: 20000, type: 'time', track: 'historico', laps: 2, need: 16, at: [-540, 232.5] },
  { id: 'via-corrida', prize: 21000, type: 'race', track: 'via', laps: 1, ease: 0.03, need: 16, at: [428.9, -1104.4] },
  { id: 'anel-final', prize: 25000, type: 'race', track: 'anel', laps: 3, ease: 0, need: 17, at: [760, 80] },
];
EVENTS.push( // Chinatown
  { id: 'chinatown-tracado', prize: 6500, type: 'line', track: 'chinatown', laps: 2, need: 3, at: [-676.8, -49.6] },
  { id: 'chinatown-corrida', prize: 10500, type: 'race', track: 'chinatown', laps: 3, ease: 0.03, need: 6, at: [-262, -50] },
  { id: 'chinatown-tempo', prize: 12500, type: 'time', track: 'chinatown', laps: 3, need: 9, at: [-472.1, -140] });
// Arrancada: a marcha é trocada na mão (arrancada.js)
EVENTS.push(
  { id: 'arr-neon', prize: 4000, type: 'drag', track: 'arr-neon', ease: 0.025, need: 0, at: [-500, 40] },
  { id: 'arr-porto', prize: 8000, type: 'drag', track: 'arr-porto', ease: -0.01, need: 5, at: [680, -460] },
  { id: 'arr-docas', prize: 12000, type: 'drag', track: 'arr-docas', ease: -0.015, need: 10, at: [400, 40] },
  { id: 'arr-oeste', prize: 17000, type: 'drag', track: 'arr-oeste', ease: -0.025, need: 15, at: [760, -400] });
// Rodovias suspensas: provas longas, e é preciso subir até elas. O quarto número do lugar é a altura do viaduto
const onDeck = (id, i) => { const t = HIGHWAYS[id].track; return [...t.pts[i], 0, t.y[i]]; };
EVENTS.push(
  { id: 'leste-tempo', prize: 7000, type: 'time', track: 'leste', laps: 1, need: 3, at: onDeck('leste', 172) },
  { id: 'oeste-corrida', prize: 12000, type: 'race', track: 'oeste', laps: 1, ease: 0.04, need: 7, at: onDeck('oeste', 285) },
  { id: 'leste-corrida', prize: 14000, type: 'race', track: 'leste', laps: 1, ease: 0.03, need: 10, at: onDeck('leste', 845) },
  { id: 'oeste-tempo', prize: 15000, type: 'time', track: 'oeste', laps: 1, need: 12, at: onDeck('oeste', 870) },
  { id: 'leste-longa', prize: 22000, type: 'race', track: 'leste', laps: 2, ease: 0.02, need: 16, at: onDeck('leste', 390) },
  { id: 'oeste-longa', prize: 24000, type: 'race', track: 'oeste', laps: 2, ease: 0.035, need: 18, at: onDeck('oeste', 690) });
// Provas na chuva: as únicas em que o temporal muda a direção. O aviso vem no ponto da rua e na largada, e o prêmio é maior
EVENTS.push(
  { id: 'porto-chuva', prize: 7500, type: 'race', track: 'porto', rain: true, laps: 2, ease: 0.06, need: 4, at: [116, -100] },
  { id: 'historico-chuva', prize: 11000, type: 'line', track: 'historico', rain: true, laps: 1, need: 8, at: [-523, 449] },
  { id: 'orla-chuva', prize: 17000, type: 'race', track: 'orla', rain: true, laps: 2, ease: 0.03, need: 12, at: [668, -754] },
  { id: 'serra-chuva', prize: 21000, type: 'race', track: 'serra', rain: true, laps: 2, ease: 0.03, need: 16, at: [42, 1278] },
  { id: 'anel-chuva', prize: 24000, type: 'time', track: 'anel', rain: true, laps: 2, need: 19, at: [236, 640] });
EVENTS.push( // Autódromo: as provas em que a brita castiga quem erra a freada
  { id: 'autodromo-tempo', prize: 9000, type: 'time', track: 'autodromo', laps: 2, need: 5, at: [1840, -120] },
  { id: 'autodromo-tracado', prize: 13000, type: 'line', track: 'autodromo', laps: 2, need: 9, at: [2080, 450] },
  { id: 'autodromo-corrida', prize: 18000, type: 'race', track: 'autodromo', laps: 3, ease: 0.03, need: 14, at: [1840, 380] });
// Desafios de curva: um trecho curto de um circuito, valendo a nota de cada curva. Ficam fora da conta dos chefes. span = [início, fim] nos pontos da pista
const CURVES = [['c122', 2000, 0, [372, 578], diz('Cotovelo do Neon'), diz('Freada forte no fim da reta')], ['porto', 2000, 0, [8, 206], diz('Ziguezague do Porto'), diz('Três curvas coladas: a saída de uma é a entrada da outra')], ['historico', 3000, 3, [34, 260], diz('Pedra Fechada'), diz('Curvas lentas de paralelepípedo: paciência no ápice')],
  ['orla', 3500, 5, [278, 560], diz('Curvas do Mar'), diz('Rápidas e abertas: quase não se freia, só se confia')], ['industrial', 4500, 8, [690, 223], diz('Portões da Zona'), diz('Quatro esquinas largas: freie reto e saia forte')], ['anel', 5500, 11, [215, 568], diz('Esquinas do Anel'), diz('De alta para média, três vezes seguidas')], ['chinatown', 4000, 6, [490, 112], diz('Esquinas do Mercado'), diz('Quatro esquinas coladas nos prédios: freie cedo e saia reto')], ['serra', 6500, 14, [530, 771], diz('Cotovelos da Serra'), diz('Uma rápida e três fechadas, sem respirar')]];
EVENTS.push(...CURVES.map(([track, prize, need, span, title, tip]) => ({ id: track + '-curva', prize, type: 'curve', track, span, title, tip, laps: 1, need, at: trackBy(track).pts[span[0]] })));
// As provas abrem aos poucos, uma nova a cada estrela e meia: sobra o que escolher para quem só pega bronze e prata, e quem ganha tudo ainda tem prova nova na metade da carreira
const PACE = 1.5, queue = EVENTS.filter(e => e.need).sort((a, b) => a.need - b.need || a.prize - b.prize), from = queue[0].need; queue.forEach((e, i) => { e.need = Math.round(from + PACE * i); });
// Chefes: abrem com medalha em todos os outros eventos do mesmo circuito. Só a vitória vale, e vale ouro
const BOSS_AT = [['porto', 8000, 2, [275, -100]], ['c122', 8000, 2, [61.8, 420]], ['historico', 10000, 2, [-542.8, 585.8]], ['chinatown', 11000, 2, [-342, -190.3]], ['orla', 10000, 2, [-7.7, -813.6]],
  ['industrial', 12000, 2, [1245.9, -70.6]], ['serra', 12000, 2, [381.8, 1232]], ['via', 14000, 1, [-370.3, 1598.1]], ['anel', 16000, 2, [586.3, 250.9]]]; // circuito, prêmio, voltas e lugar
EVENTS.push(...BOSS_AT.map(([boss, prize, laps, at]) => ({ id: boss + '-chefe', prize, type: 'race', track: boss, boss, laps, need: 0, at })),
  { id: 'final', prize: 30000, type: 'race', track: 'c122', boss: ['anel', 'via', 'serra'], laps: 4, need: 0, at: [200, 340] }); // o fim da carreira: abre com os nove chefes vencidos
export const TYPES = { race: { name: diz('Corrida'), color: '#ff2e93' }, time: { name: diz('Contra o relógio'), color: '#35d0ff' }, line: { name: diz('Traçado perfeito'), color: '#5dffa0' }, curve: { name: diz('Desafio de curva'), color: '#5a8cff' }, rain: { name: diz('Prova na chuva'), color: '#a9dcff' }, drag: { name: diz('Arrancada'), color: '#e6ff3d' }, boss: { name: diz('Duelo com o chefe'), color: '#ff7a1a' }, final: { name: diz('A Última Volta'), color: '#ffffff' } };
export const typeOf = e => TYPES[e.id === 'final' ? 'final' : e.boss ? 'boss' : e.rain ? 'rain' : e.type];
export const MEDALS = [diz('Sem medalha'), diz('Bronze'), diz('Prata'), diz('Ouro')]; // valem 0, 1, 2 e 3 estrelas
const TIMES = [1.16, 1.09, 1.045], NOTES = [60, 75, 88]; // bronze, prata, ouro. As primeiras provas da carreira têm notas próprias (notes), mais leves
export const stars = done => EVENTS.reduce((s, e) => s + (done[e.id] ?? 0), 0);
export const region = e => EVENTS.filter(o => e.id === 'final' ? o.boss && o !== e : o.track === e.track && !o.boss && o.type !== 'curve' && !o.rain); // o que abre o chefe ou a final
export const isOpen = (e, done) => e.boss ? region(e).every(o => done[o.id]) : !!done[e.id] || stars(done) >= e.need; // prova com medalha nunca fecha de novo
// O que é preciso para cada medalha: posição, segundos ou nota
export const goals = (e, race) => e.type === 'race' || e.type === 'drag' ? [3, 2, 1] : graded(e) ? e.notes ?? NOTES : TIMES.map(k => k * race.par + (e.laps === 1 ? 5 : 0)); // com uma volta só, a largada parada entra na conta
const graded = e => e.type === 'line' || e.type === 'curve';
// Nota média; no desafio, curva que você pulou vale zero
export const average = race => { const n = race.curves && race.player.time !== null ? Math.max(race.curves, race.notes.length) : race.notes.length; return n ? race.notes.reduce((a, b) => a + b, 0) / n : 0; };
export function medal(e, race) {
  if (e.boss) return ranking(race)[0] === race.player ? 3 : 0;
  if (e.type === 'race' || e.type === 'drag') return Math.max(0, 3 - ranking(race).indexOf(race.player));
  return goals(e, race).filter(g => graded(e) ? average(race) >= g : (race.best ?? Infinity) <= g).length;
}

// ---------- TRÂNSITO: carros comuns, na mão direita, nos dois sentidos dos circuitos e das rodovias. A Via Expressa tem duas faixas de cada lado ----------
let lanes = null; const cruising = new Map();
const HEAVY = ['bus', 'garbage', 'school', 'tow', 'road'], RESCUE = ['police', 'ambulance', 'fire'];
function lane(i, id, quick) { // um circuito visto por um carro do trânsito; guardado porque ele volta sempre
  const k = i + id + quick; if (cruising.has(k)) return cruising.get(k);
  const track = withCar(lanes[i], TUNES[id] ?? FLEET[id]), wide = track.half > TRACK.half, offsets = new Array(track.N).fill(wide ? quick ? -5.6 : -10 : -3.6), out = { track, offsets, v: speedProfile(track, offsets).v, pace: wide ? quick ? 2.3 : 1.9 : lanes[i].y ? 1.7 : 1 };
  cruising.set(k, out); return out;
}
export function createTraffic(ids, n, rnd = Math.random) {
  lanes ??= [...Object.values(CIRCUITS).filter(c => !c.grit), ...Object.values(HIGHWAYS)].flatMap(c => [c.verts, [...c.verts].reverse()].map(verts => { const t = buildTrack({ ...c, verts, start: 0, ideal: false }); t.y = c.track ? t.pts.map(p => HIGH(p[0])) : null; t.name = c.name; return t; }));
  return Array.from({ length: n }, (_, i) => {
    const id = ids[i % ids.length], c = { id, w: createWorld(lanes[0]), cruise: 11 + rnd() * 6, quick: RESCUE.includes(id) || i % 2 === 1 && !HEAVY.includes(id), stuck: 0, shift: 0, siren: RESCUE.includes(id) ? -10 - rnd() * 40 : null, input: { steer: 0, throttle: 0, brake: 0 } };
    join(c, i % lanes.length, Math.floor(rnd() * lanes[i % lanes.length].N)); c.w.vx = 0; return c;
  });
}
function join(c, l, i) { // põe o carro numa rua
  const to = lane(l, c.id, c.quick), limit = k => to.v.map(q => Math.min(q, c.cruise * to.pace * k)), { w } = c; w.track = to.track; c.on = l; c.offsets = to.offsets; c.v = limit(1); c.slow = c.cruise * to.pace * 0.6; c.rush = c.siren === null ? c.v : limit(1.5);
  place(w, i, c.offsets[i]); w.y = to.track.y?.[i] ?? 0; w.vx = 10 * to.pace; c.stuck = c.shift = 0;
}
// Rodovia em que o jogador está (os dois sentidos dela, em lanes); fora delas, nada
function highway(p) {
  const { s, d } = nearest(p.x, p.z, false, p.y ?? 0); if (!s || d > TRACK.wall) return null;
  const has = s[8] ? l => l.y && l.name === s[8] : s[4] > 5 ? l => l.half > TRACK.half : null; return has && lanes.flatMap((l, i) => has(l) ? [i] : []);
}
// Quantos carros o lugar pede: a rodovia usa todos, a rua uns dois terços do que cabe na tela; de madrugada (late = 1), menos
export const demand = (cars, late = 0) => Math.round(cars.length * (cars.road ? 1 - 0.35 * late : 0.55 * (1 - 0.6 * late)));
// most = quantos carros a rua pede agora: de madrugada, quem ficou para trás não volta. others = quem mais está na rua, além do jogador
export function stepTraffic(cars, player, rnd = Math.random, most = cars.length, others = []) {
  const all = [...cars, { w: player }, ...others], ps = Math.sin(player.h), pc = Math.cos(player.h); if (((cars.beat = (cars.beat ?? -1) + 1) & 63) === 0) cars.road = highway(player);
  const alarm = others.find(o => o.siren > 0) ?? cars.find(c => c.siren > 0); // a polícia atrás de você cala as outras sirenes
  for (const c of cars) {
    const { w } = c, sn = Math.sin(w.h), cs = Math.cos(w.h); let cap = Infinity;
    if (c.stuck < 5) for (const o of all) if (o !== c) { // freia para quem está na frente
      const dx = o.w.x - w.x, dz = o.w.z - w.z, ahead = dx * sn + dz * cs, side = dx * cs - dz * sn;
      const more = (w.track.car.long ?? 2.3) + (o.w.track.car.long ?? 2.3) - 4.6; // ônibus e caminhão pedem mais espaço
      if (Math.abs(o.w.y - w.y) < 3 && ahead > 0 && ahead < 8 + more + w.vx * 1.4 && Math.abs(side) < 2.1 + more * 0.06) cap = Math.min(cap, Math.max(0, (ahead - 6.5 - more) * 0.8));
    }
    // Sirene: um atendimento por vez, pelo meio da rua; quem está na frente dele encosta e vai devagar
    let to = 0;
    if (c.siren !== null) { c.siren += DT; if (c.siren > 26 && !all.some(o => o !== c && Math.hypot(o.w.x - w.x, o.w.z - w.z) < 16)) c.siren = -30 - rnd() * 40; /* só volta para a faixa com a lateral livre */ else if (c.siren > 0 && alarm && alarm !== c) c.siren = -8; if (c.siren > 0) { const dx = player.x - w.x, dz = player.z - w.z, d = dx * sn + dz * cs; to = d > -6 && d < 130 && Math.abs(player.y - w.y) < 3 ? 1 : 1.8; } /* com o jogador pela frente, deixa o meio livre para ele */ }
    if (alarm && alarm !== c) { const a = alarm.w, dx = w.x - a.x, dz = w.z - a.z, ahead = dx * Math.sin(a.h) + dz * Math.cos(a.h); if (ahead > -14 && ahead < 45 + a.vx * 1.6 && Math.abs(dx * Math.cos(a.h) - dz * Math.sin(a.h)) < 9 + ahead * 0.08 && Math.abs(a.y - w.y) < 3) { to = -2; cap = Math.min(cap, c.slow); } }
    c.shift += clamp(to - c.shift, -1.6 * DT, 1.6 * DT);
    c.stuck = Math.abs(w.vx) < 1 ? c.stuck + DT : Math.max(0, c.stuck - DT * 2); // impasse no cruzamento: depois de 5 s alguém força a passagem
    Object.assign(c.input, autopilot(w, c.offsets, c.siren > 0 ? c.rush : c.v, c.shift, cap));
    step(w, c.input); w.events.length = 0; w.y = w.track.y?.[w.idx] ?? 0;
    // longe do jogador, ou preso, reaparece em outra rua fora da vista
    // na rodovia ele volta mais cedo e sempre nela: quem ficou para trás, ou está nas ruas de baixo, reaparece lá na frente
    const { road } = cars, fx = w.x - player.x, fz = w.z - player.z, off = Math.hypot(fx, fz), fast = player.vx > 12, gone = road ? off > 320 && !road.includes(c.on) || off > 130 && fast && fx * ps + fz * pc < 0 : false;
    if (c.stuck > 9 || (off > 420 || gone) && cars.indexOf(c) < most) for (let k = 0; k < 60; k++) {
      const l = road ? road[Math.floor(rnd() * road.length)] : Math.floor(rnd() * lanes.length), i = Math.floor(rnd() * lanes[l].N), [x, z] = lanes[l].pts[i], d = Math.hypot(x - player.x, z - player.z);
      if (d < (road ? 305 : 260) || d > (road ? 345 : 400) || road && fast && (x - player.x) * ps + (z - player.z) * pc < 0 || cars.some(o => o !== c && Math.hypot(o.w.x - x, o.w.z - z) < 20)) continue;
      join(c, l, i); break;
    }
  }
  collide({ cars: all });
}
