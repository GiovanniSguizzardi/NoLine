// O autódromo, a oeste da cidade: zebras, brita, pneus empilhados, boxes, arquibancadas e refletores. O traçado e a brita que segura o carro vêm de cidade.js; aqui é só o que se vê.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { trackBy } from './cidade.js';
import { floodlit, paint } from './industria.js';

const ID = 'autodromo', GATE = 200, X = 1840; // a rua de acesso chega na reta dos boxes, que corre por X, na altura de GATE
export const within = (() => { let loop; return (x, z) => { // do lado de dentro da pista?
  if (x < 1800 || x > 2680 || z < -340 || z > 580) return false; loop ??= trackBy(ID).pts.filter((_, i) => i % 4 === 0);
  return loop.reduce((q, b, i) => { const a = loop[i ? i - 1 : loop.length - 1]; return (a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0] ? !q : q; }, false); }; })();
// Quanto de zebra cada ponto tem, de 0 a 1: cheia nas curvas, some aos poucos nas retas
export function kerbing(t) {
  const { N, tan, ds } = t, bent = tan.map((a, i) => { const b = tan[(i + 1) % N]; return Math.abs(a[0] * b[1] - a[1] * b[0]) / ds > 1 / 160 ? 1 : 0; });
  return bent.map((_, i) => { let s = 0; for (let k = -9; k <= 9; k++) s += bent[(i + k + N) % N]; return Math.min(1, s / 6); });
}

export function createAutodromo({ add, basic, additive, canvasTex, copies, ribbon, asphalt }) {
  const t = trackBy(ID), { N, pts, nor, tan, half, wall, ds } = t, kerb = kerbing(t), door = i => pts[i][0] < X + 1 && Math.abs(pts[i][1] - GATE) < 6;
  const on = (g, i) => g.rotateY(Math.atan2(...tan[i])).translate(pts[i][0], 0, pts[i][1]), spot = (i, o) => [pts[i][0] + nor[i][0] * o, pts[i][1] + nor[i][1] * o];
  const speck = (base, n, tones, size) => canvasTex(512, 512, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { g.fillStyle = tones[i % tones.length]; const k = size * (0.4 + Math.random()); g.fillRect(Math.random() * w, Math.random() * h, k, k * (0.6 + 0.6 * Math.random())); } });
  // ---------- Chão ----------
  const grass = new THREE.PlaneGeometry(1010, 1010).rotateX(-Math.PI / 2).translate(2245, -0.01, 125); grass.attributes.uv.array.forEach((v, i, a) => { a[i] = v * 110; });
  add(grass, floodlit(new THREE.MeshLambertMaterial({ map: speck('#4d6139', 26000, ['rgba(20,32,14,.35)', 'rgba(130,150,84,.28)', 'rgba(70,92,46,.4)'], 5), transparent: true, depthWrite: false }), 0.16, 0.17, 0.16), { order: 1.05 });
  const stones = floodlit(new THREE.MeshLambertMaterial({ map: speck('#a3937a', 30000, ['rgba(70,60,46,.5)', 'rgba(225,212,186,.55)', 'rgba(140,124,98,.6)', 'rgba(40,34,28,.35)'], 9), transparent: true, depthWrite: false, side: THREE.DoubleSide }), 0.24, 0.23, 0.22);
  for (const s of [1, -1]) {
    const gravel = ribbon(t, () => [s * (half + 0.85), 0.008], i => [s * (s < 0 && door(i) ? half + 0.85 : wall), 0.008], 4); gravel.attributes.uv.array.forEach((v, i, a) => { if (i % 2 === 0) a[i] = v * 1.8; }); add(gravel, stones, { order: 2.9 });
    add(ribbon(t, () => [s * (half - 0.32), 0.012], () => [s * (half - 0.14), 0.012]), basic(0xd4d7e0, { transparent: true, opacity: 0.8, depthWrite: false }), { order: 3 });
  }
  const stripes = canvasTex(32, 128, (g, w, h) => { g.fillStyle = '#d9d9d9'; g.fillRect(0, 0, w, h); g.fillStyle = '#b3161f'; g.fillRect(0, 0, w, h / 2); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(20,20,24,${0.25 * Math.random()})`; g.fillRect(Math.random() * w, Math.random() * h, 6, 2); } }); // com marca de borracha
  add(mergeGeometries([1, -1].map(s => ribbon(t, () => [s * (half - 0.14), 0.014], i => [s * (half - 0.14 + 1.25 * kerb[i]), 0.014 + 0.05 * kerb[i]], 3))), floodlit(new THREE.MeshLambertMaterial({ map: stripes, side: THREE.DoubleSide, transparent: true, depthWrite: false }), 0.34, 0.34, 0.36), { order: 3.1 });
  // Pista dos boxes: asfalto liso entre a mureta e o prédio
  const PITS = [-115, 145], LANE = [X + wall + 0.4, X + 38], FRONT = LANE[1], L = PITS[1] - PITS[0], MID = (PITS[0] + PITS[1]) / 2;
  const floor = new THREE.PlaneGeometry(LANE[1] - LANE[0], L + 30).rotateX(-Math.PI / 2).translate((LANE[0] + LANE[1]) / 2, 0, MID); floor.attributes.uv.array.forEach((v, i, a) => { a[i] = v * (i % 2 ? 16 : 1.2); }); add(floor, asphalt, { order: 2.5 });
  const flat = (x, z, w, d) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, 0.012, z);
  add(mergeGeometries([flat(X + 24, MID, 0.16, L + 20), ...Array.from({ length: 21 }, (_, k) => flat(FRONT - 4, PITS[0] + 10 + 12 * k, 8, 0.14))]), basic(0xd4d7e0, { transparent: true, opacity: 0.75, depthWrite: false }), { order: 3 });

  // ---------- Prédio dos boxes e torre de controle ----------
  const solid = [], glass = [], box = (color, x, y, z, w, h, d, out = solid) => out.push(paint(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), color));
  const DEEP = 15, C = FRONT + DEEP / 2;
  box('#8d929c', C, 0, MID, DEEP - 0.3, 4.9, L); box('#c9ccd4', C - 1.2, 4.9, MID, DEEP + 2.4, 0.5, L + 2); box('#2b303c', C, 5.4, MID, DEEP - 3, 3.4, L); box('#c9ccd4', C - 0.8, 8.8, MID, DEEP + 1.6, 0.45, L + 1);
  for (let z = PITS[0]; z <= PITS[1]; z += 13) box('#a9adb6', FRONT - 2, 5.4, z, 0.25, 3.5, 0.25); // colunas da varanda
  for (const y of [6, 6.45]) box('#d6d9df', FRONT - 2.2, y, MID, 0.07, 0.07, L); // guarda-corpo
  box('#b9bdc6', C, 0, PITS[1] + 9, 11, 21, 11); box('#c9ccd4', C, 25.2, PITS[1] + 9, 15, 0.6, 15); box('#1c2030', C, 21, PITS[1] + 9, 12.4, 4.2, 12.4); // torre
  const gates = canvasTex(4096, 160, (g, w, h) => { for (let k = 0; k < 20; k++) { const a = k * w / 20, b = w / 20; g.fillStyle = '#6d727d'; g.fillRect(a, 0, b, h); const open = k * 7 % 5 !== 0; // uma ou outra porta fechada
    if (open) { const q = g.createLinearGradient(0, 34, 0, h); q.addColorStop(0, '#fff1d2'); q.addColorStop(0.5, '#c0a67c'); q.addColorStop(1, '#5a4c3c'); g.fillStyle = q; } else g.fillStyle = '#3c414d'; g.fillRect(a + 14, 34, b - 28, h - 34);
    if (open) { g.fillStyle = 'rgba(30,26,24,.65)'; for (let i = 0; i < 6; i++) { const u = 16 + 24 * Math.random(); g.fillRect(a + 20 + (b - 70) * Math.random(), h - u - 6, 12 + 26 * Math.random(), u); } } else { g.fillStyle = 'rgba(0,0,0,.3)'; for (let y = 40; y < h; y += 9) g.fillRect(a + 14, y, b - 28, 2); }
    g.fillStyle = '#14161f'; g.fillRect(a + b / 2 - 26, 3, 52, 28); g.fillStyle = '#e6ff3d'; g.font = 'bold 26px Bahnschrift, Arial'; g.textAlign = 'center'; g.fillText(k + 1, a + b / 2, 26); } });
  add(new THREE.PlaneGeometry(L, 4.9).rotateY(-Math.PI / 2).translate(FRONT + 0.05, 2.45, MID), basic(0xffffff, { map: gates }));
  const panes = canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#0d1220'; g.fillRect(0, 0, w, h); for (let k = 0; k < 8; k++) { g.fillStyle = ['#8fb4d8', '#e8cf9a', '#24304a', '#a8c6df'][k * 5 % 4]; g.fillRect(k * 64 + 4, 8, 56, h - 16); } });
  const band = (w, h, x, y, z, turn, k) => { const g = new THREE.PlaneGeometry(w, h); g.attributes.uv.array.forEach((v, i, a) => { if (i % 2 === 0) a[i] = v * k; }); glass.push(g.rotateY(turn).translate(x, y, z)); };
  band(L, 2.6, FRONT + 1.45, 7, MID, -Math.PI / 2, 14); band(L, 2.6, FRONT + DEEP - 1.45, 7, MID, Math.PI / 2, 14);
  for (const [a, dx, dz] of [[-Math.PI / 2, -6.25, 0], [Math.PI / 2, 6.25, 0], [0, 0, 6.25], [Math.PI, 0, -6.25]]) band(12.3, 3, C + dx, 23.1, PITS[1] + 9 + dz, a, 1);
  add(mergeGeometries(glass), basic(0xffffff, { map: panes }));

  // ---------- Arquibancadas, do outro lado da reta ----------
  const ROWS = 14, LOW = X - wall - 6, STANDS = [[-165, 130], [-22, 130], [112, 110], [292, 120], [428, 110]], seats = [], strips = [];
  for (const [z, l] of STANDS) {
    const g = new THREE.PlaneGeometry(l, Math.hypot(14, 7.6)); g.attributes.uv.array.forEach((v, i, a) => { if (i % 2 === 0) a[i] = v * l / 25; }); seats.push(g.rotateX(-Math.PI / 2 + Math.atan2(7.6, 14)).rotateY(Math.PI / 2).translate(LOW - 7, 1.5 + 3.8, z)); // deitado em degraus, de frente para a pista
    box('#7b808b', LOW - 0.05, 0, z, 0.3, 2.3, l); box('#7b808b', LOW - 14.4, 0, z, 0.5, 13.4, l); for (const s of [1, -1]) for (let k = 0; k < 7; k++) box('#6b707b', LOW - 1 - 2 * k, 0, z + s * (l / 2), 2, 1.9 + 1.09 * k, 0.4);
    for (let u = -l / 2 + 4; u <= l / 2; u += (l - 8) / 6) box('#aeb2bb', LOW - 13.6, 9, z + u, 0.35, 5, 0.35);
    solid.push(paint(new THREE.BoxGeometry(19, 0.35, l + 2).rotateZ(0.09).translate(LOW - 6.4, 14.3, z), '#d5d8df')); strips.push(new THREE.BoxGeometry(0.4, 0.12, l - 6).translate(LOW - 2, 14.35, z));
  }
  add(mergeGeometries(seats), floodlit(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, map: canvasTex(1024, 616, (g, w, h) => {
    const r = h / ROWS, c = w / 42, tops = ['#a83238', '#d8d8dc', '#2c4f86', '#d9a43a', '#22252e', '#3f7a4c', '#8b8f9a'];
    for (let j = 0; j < ROWS; j++) { g.fillStyle = '#7d828d'; g.fillRect(0, j * r, w, r); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, (j + 1) * r - 7, w, 7);
      for (let i = 0; i < 42; i++) { if (i % 21 === 0) continue; g.fillStyle = j < 5 ? '#22407a' : '#b02a30'; g.fillRect(i * c + 3, j * r + 12, c - 6, r - 20); // corredor a cada 21 lugares
        if (Math.random() < 0.4) { const x = (i + 0.5) * c, y = j * r + 4; g.fillStyle = tops[Math.floor(Math.random() * 7)]; g.fillRect(x - 8, y + 12, 16, r - 20); g.fillStyle = ['#c99b78', '#8a5f45', '#e0b896'][i * j % 3]; g.beginPath(); g.arc(x, y + 7, 6, 0, 7); g.fill(); g.fillStyle = '#241c18'; g.fillRect(x - 6, y, 12, 5); } } } }) }), 0.42, 0.42, 0.44));
  add(mergeGeometries(strips), basic(new THREE.Color(2.4, 2.5, 2.7)));
  const net = canvasTex(64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(190,196,208,.8)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke(); }), fence = [];
  for (const [z, l] of STANDS) { const g = new THREE.PlaneGeometry(l, 3.2); g.attributes.uv.array.forEach((v, i, a) => { a[i] = v * (i % 2 ? 10 : l * 3); }); fence.push(g.rotateY(Math.PI / 2).translate(X - wall - 1.6, 2.4, z)); for (let u = -l / 2; u <= l / 2 + 0.1; u += l / Math.round(l / 6)) box('#5d626d', X - wall - 1.6, 0, z + u, 0.12, 4.1, 0.12); }
  add(mergeGeometries(fence), basic(0x9aa0ae, { map: net, transparent: true, depthWrite: false }), { order: 5 });

  // ---------- Pórticos: a largada, dois no meio da volta e a entrada ----------
  const banner = (text, back, ink) => basic(0xffffff, { map: canvasTex(1024, 96, (g, w, h) => { g.fillStyle = back; g.fillRect(0, 0, w, h); g.fillStyle = ink; g.font = 'italic bold 70px Bahnschrift, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 5, w - 60); }) });
  const gantry = (place, reach, text, back, ink) => {
    for (const s of [1, -1]) solid.push(paint(place(new THREE.BoxGeometry(0.8, 9.2, 0.8).translate(s * reach, 4.6, 0)), '#9ba0ab')); solid.push(paint(place(new THREE.BoxGeometry(2 * reach + 0.8, 2.3, 0.7).translate(0, 8, 0)), '#2a2e39'));
    for (const s of [1, -1]) add(place(new THREE.PlaneGeometry(22 * Math.min(1, reach / 12), 2.06).rotateY(s > 0 ? Math.PI : 0).translate(0, 8, -s * 0.37)), banner(text, back, ink));
  };
  gantry(g => on(g, 0), wall + 1.4, 'AUTÓDROMO DE CARTER CITY', '#10131d', '#ffffff');
  gantry(g => on(g, 372), wall + 1.4, 'NOLINE', '#e6ff3d', '#10131d'); gantry(g => on(g, 700), wall + 1.4, 'PNEUS AVANTE', '#c4122b', '#ffffff');
  gantry(g => g.rotateY(Math.PI / 2).translate(1716, 0, GATE), 10.6, 'AUTÓDROMO', '#10131d', '#ffc53d');

  // ---------- Pneus empilhados por fora das curvas e painéis nas retas ----------
  const tyre = canvasTex(64, 128, (g, w, h) => { g.fillStyle = '#17181c'; g.fillRect(0, 0, w, h); for (let k = 0; k < 4; k++) { g.fillStyle = k < 2 ? '#c9c9c9' : '#2b2d33'; g.fillRect(0, k * 32 + 4, w, 22); g.fillStyle = '#050506'; g.fillRect(0, k * 32 + 28, w, 4); } });
  const pile = new THREE.CylinderGeometry(0.42, 0.42, 1.16, 10).translate(0, 0.58, 0), piles = [[], []], tall = new Uint8Array(2 * N); // tall = lugares do muro já ocupados
  for (const c of t.corners) { const s = t.line[c.apex] > 0 ? -1 : 1, from = Math.round(c.start + (c.apex - c.start) * 0.5), n = (c.exit - from + 10 + N) % N; let k = 0;
    for (let i = 0, d = 0; i < n; i++) { const a = (from + i) % N, b = (a + 1) % N, o = s * (wall + 0.12), p = spot(a, o), q = spot(b, o), l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (s < 0 && door(a) || tall[2 * a + (s > 0)]) continue; tall[2 * a + (s > 0)] = 1;
      for (; d < l; d += 0.86, k++) piles[Math.floor(k / 5) % 2].push([p[0] + (q[0] - p[0]) * d / l, 0, p[1] + (q[1] - p[1]) * d / l, k]); d -= l; } }
  ['#ffffff', '#ff5a52'].forEach((c, k) => copies(pile, floodlit(new THREE.MeshLambertMaterial({ map: tyre, color: c }), 0.35, 0.35, 0.35), piles[k], 260));
  const ADS = [['NOLINE', '#10131d', '#e6ff3d'], ['BOXE 9', '#f0c63a', '#17130a'], ['PNEUS AVANTE', '#c4122b', '#ffffff'], ['TURBO COLA', '#2d1466', '#ffffff'], ['CAFÉ 122', '#e9e2d2', '#4a2a16'], ['NORTESUL', '#0e4f8a', '#ffffff']], boards = ADS.map(() => []); let ad = 0;
  for (let i = 0; i < N; i += 4) for (const s of [1, -1]) { // um painel de 11 m no alto do muro, onde não há pneu, boxe nem portão
    const p = spot(i, s * (wall + 0.7)), run = [0, 1, 2, 3, 4].map(k => (i + k) % N); if (run.some(j => tall[2 * j + (s > 0)] || kerb[j] > 0.3) || s < 0 && p[0] < X || s > 0 && p[0] < X + 40 && p[1] > PITS[0] - 25 && p[1] < PITS[1] + 25 || i % 40 >= 24) continue;
    boards[Math.floor(ad++ / 3) % ADS.length].push(on(new THREE.PlaneGeometry(4 * ds - 0.4, 1.15).rotateY(-s * Math.PI / 2).translate(s * (wall + 0.7), 1.5, 2 * ds), i));
  }
  ADS.forEach(([text, back, ink], k) => { if (boards[k].length) add(mergeGeometries(boards[k]), basic(0xb8b8b8, { map: canvasTex(768, 80, (g, w, h) => { g.fillStyle = back; g.fillRect(0, 0, w, h); g.fillStyle = ink; g.font = 'italic bold 60px Bahnschrift, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 4, w - 40); }) })); });

  // ---------- Refletores ----------
  const lamps = [], pools = [];
  for (let i = 40; i < N; i += 64) {
    const s = -1, p = spot(i, 0), main = p[0] < X + 1; pools.push(on(new THREE.PlaneGeometry(64, 150).rotateX(-Math.PI / 2).translate(0, 0.03, 0), i)); if (main) continue;
    const put = (g, y) => on(g.translate(s * (wall + 7), y, 0), i); solid.push(paint(put(new THREE.CylinderGeometry(0.28, 0.5, 27, 8), 13.5), '#a5a9b3'), paint(put(new THREE.BoxGeometry(0.5, 3, 6.4), 27.4), '#30343f'));
    for (let a = 0; a < 3; a++) for (let b = 0; b < 5; b++) lamps.push(on(new THREE.PlaneGeometry(0.95, 0.75).rotateY(-s * Math.PI / 2).translate(s * (wall + 7) - s * 0.27, 26.5 + a * 0.92, -2.4 + b * 1.2), i));
  }
  add(mergeGeometries(lamps), basic(new THREE.Color(3.2, 3.3, 3.6))); add(mergeGeometries(pools), additive(0xd6e2ff, 0.17), { order: 3.2 });
  add(mergeGeometries(solid.map(g => g.index ? g.toNonIndexed() : g)), floodlit(new THREE.MeshLambertMaterial({ vertexColors: true }), 0.3, 0.31, 0.34)).castShadow = true;
}
