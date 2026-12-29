// Prédios da cidade: fachadas desenhadas em metros, térreo com lojas, marquise, sacadas, coberturas e letreiros.
// Todas as fachadas moram em camadas de uma só textura: um quarteirão inteiro é uma chamada de desenho.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RELIEF, CARVE, SHEEN, GLOSS } from './relevo.js';
import { createShops } from './lojas.js';

export const LATE = { value: 0 }; // 0 = noite, 1 = madrugada (clima.js)
const TILE = 24, FLOOR = 3.5, TALL = 8 * FLOOR, BASE = 4.4, PX = 1024; // cada camada: 24 m x 28 m
let s = 91; const rnd = (a = 0, b = 1) => { s = s * 16807 % 2147483647; return a + (b - a) * s / 2147483647; }, pick = a => a[Math.floor(rnd(0, a.length))];
const WARM = ['#ffd49a', '#ffc27a', '#ffe3b8', '#ffb765'], COOL = ['#cfe2ff', '#e6efff', '#b9d2ff'], LIFE = [...WARM, ...WARM, '#ffd49a', '#dfe8ff', '#9ec4ff', '#ffc9a8'];

// Desenha uma fachada duas vezes com o mesmo sorteio: a parede e só o que brilha
function layer(draw) {
  const seed = s; return [0, 1].map(glow => {
    s = seed; const c = document.createElement('canvas'); c.width = c.height = glow ? PX / 2 : PX; const g = c.getContext('2d', { willReadFrequently: true }), k = c.width; g.setTransform(k / TILE, 0, 0, -k / TALL, 0, k);
    const box = (color, x, y, w, h) => { g.fillStyle = color; g.fillRect(x, y, w, h); }, wall = (...a) => { if (!glow) box(...a); }; box(glow ? '#000' : '#888', 0, 0, TILE, TALL);
    const pane = (x, y, w, h, on, kind = 'casa') => { // vidro apagado reflete o céu; aceso mostra cortina, sombra de gente e móveis
      if (!glow) { const l = g.createLinearGradient(0, y, 0, y + h); l.addColorStop(0, '#10131f'); l.addColorStop(1, '#39415f'); g.fillStyle = l; g.fillRect(x, y, w, h); wall('rgba(190,205,255,.10)', x, y + h * 0.55, w * 0.4, h * 0.45); }
      const tone = pick(kind === 'casa' ? LIFE : COOL), power = rnd(0.45, 1), q = rnd(), at = rnd(0.15, 0.7); if (!on) return;
      g.globalAlpha = glow ? power : 0.9; const l = g.createLinearGradient(0, y, 0, y + h); l.addColorStop(0, tone); l.addColorStop(1, '#fff6e4'); g.fillStyle = l; g.fillRect(x, y, w, h); g.globalAlpha = 1;
      if (kind !== 'casa') return box('rgba(10,14,30,.5)', x, y, w, h * 0.22);
      if (q < 0.45) { box('rgba(60,25,10,.55)', x, y, w * 0.24, h); box('rgba(60,25,10,.55)', x + w * 0.76, y, w * 0.24, h); } else if (q < 0.65) box('rgba(40,24,18,.6)', x, y + h * 0.5, w, h * 0.5); else if (q < 0.8) { box('rgba(12,8,8,.8)', x + w * at, y, 0.34, h * 0.55); box('rgba(12,8,8,.8)', x + w * at + 0.06, y + h * 0.55, 0.22, 0.26); }
    };
    const dirt = n => { if (!glow) for (let i = 0; i < n; i++) box(`rgba(${rnd() < 0.6 ? '10,10,16' : '255,240,220'},${rnd(0.02, 0.07)})`, rnd(0, TILE), rnd(0, TALL), rnd(0.1, 0.8), rnd(0.8, 5)); };
    draw({ g, glow, box, wall, pane, dirt }); return g.getImageData(0, 0, k, k).data;
  });
}
const floors = f => { for (let y = 0; y < 8; y++) f(y * FLOOR, y); };
const LAYERS = [
  layer(({ wall, pane, box, glow }) => { // 0 vidro: torre de escritórios, andares acesos em trechos
    floors((y, q) => { let on = rnd() < 0.5; wall('#1b2136', 0, y, TILE, FLOOR); for (let x = 0; x < TILE; x += 1.5) { if (rnd() < 0.22) on = !on; pane(x, y + 0.85, 1.5, 2.65, on, 'sala'); wall('#46506e', x - 0.05, y, 0.1, FLOOR); } wall('#2b3350', 0, y, TILE, 0.85); wall('#59648a', 0, y + 0.8, TILE, 0.07); if (glow && q === 3) box('#2a55b8', 0, y + 0.3, TILE, 0.16); });
  }),
  layer(({ wall, pane, dirt }) => { // 1 sacada: apartamentos com porta de vidro larga
    wall('#b9b3aa', 0, 0, TILE, TALL); dirt(120); floors(y => { for (let x = 0; x < TILE; x += 6) { wall('#8d867d', x, y, 0.35, FLOOR); wall('#e2ddd2', x + 0.7, y + 0.1, 3, 2.6); pane(x + 0.8, y + 0.15, 1.35, 2.4, rnd() < 0.42); pane(x + 2.25, y + 0.15, 1.35, 2.4, rnd() < 0.3); wall('#e2ddd2', x + 4.3, y + 0.95, 1.2, 1.5); pane(x + 4.4, y + 1.05, 1, 1.3, rnd() < 0.3); } wall('#7d776f', 0, y + 3.1, TILE, 0.4); wall('rgba(0,0,0,.35)', 0, y + 2.75, TILE, 0.35); });
  }),
  layer(({ wall, pane, dirt }) => { // 2 tijolo: janelas altas com moldura clara
    wall('#8a4b3a', 0, 0, TILE, TALL); for (let y = 0, k = 0; y < TALL; y += 0.16, k++) { wall('rgba(35,16,14,.30)', 0, y, TILE, 0.03); for (let x = k % 2 ? 0 : 0.18; x < TILE; x += 0.36) wall(rnd() < 0.5 ? 'rgba(40,16,12,.18)' : 'rgba(230,140,110,.12)', x, y, 0.33, 0.13); } dirt(70);
    floors(y => { for (let x = 0; x < TILE; x += 3) { wall('#d8cdb8', x + 0.68, y + 0.72, 1.64, 0.2); wall('#d8cdb8', x + 0.68, y + 2.72, 1.64, 0.26); wall('#20222b', x + 0.8, y + 0.9, 1.4, 1.84); pane(x + 0.88, y + 0.96, 0.58, 1.7, rnd() < 0.36); pane(x + 1.54, y + 0.96, 0.58, 1.7, rnd() < 0.36); } if (y === 0) wall('#c4b8a2', 0, 0, TILE, 0.3); });
  }),
  layer(({ wall, pane, dirt }) => { // 3 pastilha: prédio brasileiro dos anos 70, faixas de cor e ar-condicionado
    wall('#d6d0c0', 0, 0, TILE, TALL); for (let x = 0; x < TILE; x += 0.25) wall('rgba(60,60,70,.07)', x, 0, 0.03, TALL); for (let y = 0; y < TALL; y += 0.25) wall('rgba(60,60,70,.07)', 0, y, TILE, 0.03); dirt(140);
    floors(y => { for (let x = 0; x < TILE; x += 4) { wall('#4d7f8f', x + 0.4, y, 2.8, 0.95); wall('#f0ece0', x + 0.35, y + 0.95, 2.9, 1.75); for (const e of [0, 1, 2]) pane(x + 0.45 + e * 0.92, y + 1.05, 0.84, 1.55, rnd() < 0.3); if (rnd() < 0.4) { const u = x + rnd(0.6, 2.2); wall('#eeeeea', u, y + 0.3, 0.8, 0.5); wall('#6e7278', u + 0.08, y + 0.36, 0.5, 0.38); wall('rgba(20,20,20,.25)', u + 0.1, y - 0.9, 0.12, 1.2); } } });
  }),
  layer(({ wall, pane, g, glow, dirt }) => { // 4 deco: pilares verticais com luz de baixo para cima
    wall('#a69b86', 0, 0, TILE, TALL); dirt(60); for (let x = 0; x < TILE; x += 3) { wall('#4d473f', x + 0.9, 0, 1.5, TALL); wall('#c9bda4', x, 0, 0.3, TALL); wall('#7c725f', x + 0.7, 0, 0.18, TALL); }
    floors(y => { for (let x = 0; x < TILE; x += 3) { pane(x + 1, y + 0.9, 1.3, 2.2, rnd() < 0.4); wall('#8a7b5c', x + 0.9, y + 0.1, 1.5, 0.7); wall('#c7a760', x + 1.5, y + 0.2, 0.3, 0.5); if (glow) { const l = g.createLinearGradient(0, y, 0, y + 3.3); l.addColorStop(0, 'rgba(255,190,110,.30)'); l.addColorStop(1, 'rgba(255,170,90,0)'); g.fillStyle = l; g.fillRect(x, y, 0.7, 3.3); } } });
  }),
  layer(({ wall, pane, g, glow, dirt }) => { // 5 doca: armazém de tijolo escuro com janelões em arco
    wall('#6d4438', 0, 0, TILE, TALL); for (let y = 0; y < TALL; y += 0.2) wall('rgba(20,10,10,.3)', 0, y, TILE, 0.04); dirt(160);
    floors(y => { for (let x = 0; x < TILE; x += 4) { wall('#4c2e27', x, y, 0.55, FLOOR); if (!glow) { g.fillStyle = '#c2a98c'; g.beginPath(); g.ellipse(x + 2.25, y + 2.2, 1.3, 0.85, 0, 0, Math.PI); g.fill(); } wall('#c2a98c', x + 0.95, y + 0.6, 2.6, 1.6); const on = rnd() < 0.3; for (let e = 0; e < 4; e++) for (const v of [0.72, 1.5]) pane(x + 1.08 + e * 0.6, y + v, 0.52, 0.7, on && rnd() < 0.85); } wall('#8b6250', 0, y + 3.25, TILE, 0.25); });
  }),
  layer(({ g, glow, wall, pane, box }) => { // 6 térreo: seis faixas de 4,4 m com lojas de 6 m; a de cima é de portarias e garagens
    const NAMES = ['PADARIA', 'FARMÁCIA', 'SOM E LUZ', 'AUTOPEÇAS', 'LANCHES', 'MERCADO', 'TATUAGEM', 'DISCOS', 'ÓTICA', 'FLIPER', 'BARBEARIA', 'PASTEL', 'CHAVEIRO', 'FLORES', 'BOTECO', 'LIVROS', 'SUSHI', 'CINE', 'CAFÉ 122', 'PIZZARIA'], HUE = ['#e8434f', '#1fa3d8', '#f2a42c', '#2fae6a', '#8a5be0', '#e85aa8', '#d9d2c0'];
    let n = 0; for (let r = 0; r < 6; r++) { const y = r * BASE; wall('#3a3b46', 0, y, TILE, BASE);
      for (let x = 0; x < TILE; x += 6) {
        wall('#5a5b68', x, y, 0.3, BASE); wall('#24252e', x, y, 6, 0.45);
        if (r === 5) { if (x % 12) { wall('#74777f', x + 0.8, y, 4.4, 3.2); for (let v = 0; v < 3.2; v += 0.24) wall('rgba(0,0,0,.3)', x + 0.8, y + v, 4.4, 0.06); } else { wall('#8a7a62', x + 1, y, 4, 3.6); pane(x + 1.3, y + 0.1, 1.6, 2.9, true); pane(x + 3.1, y + 0.1, 1.6, 2.9, true); } continue; }
        const hue = pick(HUE), open = rnd() < 0.72, name = NAMES[n++ % NAMES.length];
        if (open) { const l = g.createLinearGradient(0, y + 0.45, 0, y + 3); l.addColorStop(0, glow ? '#8a6a44' : '#a98a5e'); l.addColorStop(1, '#ffe9c4'); g.fillStyle = l; g.fillRect(x + 0.45, y + 0.45, 5.2, 2.55); // vitrine: prateleiras, balcão e gente
          for (let v = 0; v < 3; v++) for (let u = 0; u < 9; u++) box(`hsla(${rnd(0, 360)},55%,${glow ? 22 : 40}%,.85)`, x + 0.6 + u * 0.36, y + 0.62 + v * 0.62, 0.27, rnd(0.2, 0.42)); if (rnd() < 0.7) { const u = x + rnd(3.9, 5); box('#120d10', u, y + 0.45, 0.42, 1.25); box('#120d10', u + 0.1, y + 1.7, 0.22, 0.26); }
          for (const u of [2.05, 3.7]) wall('#1a1b22', x + u, y + 0.45, 0.09, 2.55); if (glow) for (const u of [2.05, 3.7]) box('#000', x + u, y + 0.45, 0.09, 2.55); }
        else { wall('#83868f', x + 0.45, y + 0.1, 5.2, 2.9); for (let v = 0; v < 2.9; v += 0.2) wall('rgba(0,0,0,.28)', x + 0.45, y + v, 5.2, 0.05); if (!glow) { g.fillStyle = hue; g.globalAlpha = 0.45; for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(x + rnd(1.2, 4.8), y + rnd(0.7, 1.8), rnd(0.2, 0.8), rnd(0.2, 0.5), rnd(0, 3), 0, 7); g.fill(); } g.globalAlpha = 1; } }
        box(glow ? (open ? hue : '#000') : hue, x + 0.35, y + 3.1, 5.4, 0.95); if (glow) box('rgba(0,0,0,.55)', x + 0.35, y + 3.1, 5.4, 0.95);
        if (!glow || open) { g.save(); g.translate(x + 3.05, y + 3.34); g.scale(1, -1); g.fillStyle = '#fff'; g.font = 'italic bold 0.68px Bahnschrift, Arial'; g.textAlign = 'center'; g.fillText(name, 0, 0, 5); g.restore(); }
      } }
  }),
];
function stack(which, size) {
  const all = new Uint8Array(size * size * 4 * LAYERS.length); LAYERS.forEach((l, i) => all.set(l[which], i * size * size * 4));
  const t = new THREE.DataArrayTexture(all, size, size, LAYERS.length); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
// Letreiros em pé, presos na fachada
const BLADES = [['HOTEL', '#ff3d9a'], ['CINE', '#ffb52e'], ['BAR', '#25d0ff'], ['24H', '#46ff9c'], ['KARAOKÊ', '#9b6bff'], ['DANÇA', '#ff5a3d'], ['RAMEN', '#ff3d5a'], ['SINUCA', '#35e0c8']];
const blades = () => { const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); BLADES.forEach(([t, hue], i) => { const x = i * 128; g.fillStyle = '#0c0b16'; g.fillRect(x, 0, 128, 512); g.shadowColor = hue; g.shadowBlur = 18; g.strokeStyle = hue; g.lineWidth = 5; g.strokeRect(x + 12, 12, 104, 488); g.fillStyle = '#fff'; g.font = `bold ${Math.min(86, 440 / t.length)}px Bahnschrift, Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; const step = 460 / t.length; for (let r = 0; r < 2; r++) [...t].forEach((ch, k) => { g.fillStyle = r ? '#fff' : hue; g.fillText(ch, x + 64, 26 + step * (k + 0.5)); }); g.shadowBlur = 0; }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

export const LOOK = { // estilos e altura de cada bairro
  Porto: [5, 5, 2, 3], Centro: [0, 0, 0, 4, 4, 1], 'Bairro do Neon': [2, 3, 4, 1, 2], Orla: [1, 1, 1, 0], longe: [0, 1, 3, 4],
};
const TINTS = [['#7f95c9', '#93b7c4', '#8a86bd', '#b7c4dd'], ['#ffffff', '#e9d3bd', '#cddbe0', '#e6c9c0'], ['#ffffff', '#d9c2b0', '#c9a08a'], ['#ffffff', '#e8c9a8', '#b9d2c2', '#e3b8b0', '#c3c8e6'], ['#ffffff', '#d8cfe0', '#e6d3b4'], ['#ffffff', '#c9b8b0', '#b0a8a8']].map(l => l.map(c => new THREE.Color(c)));
const NEON = ['#ff3d9a', '#25d0ff', '#ff9a2e', '#9b6bff', '#46ff9c'].map(c => new THREE.Color(c)), LAMP = new THREE.Color(1, 0.6, 0.3);

export function createBuildings(add) {
  const shops = createShops(), CELL = 280, cells = new Map(), M = new THREE.Matrix4();
  const cellOf = (x, z) => { const k = Math.floor(x / CELL) + ',' + Math.floor(z / CELL); if (!cells.has(k)) cells.set(k, { x: (Math.floor(x / CELL) + 0.5) * CELL, z: (Math.floor(z / CELL) + 0.5) * CELL, p: [], t: [], c: [], w: [], trim: [], line: [], blade: [], red: [], ads: [], shop: { p: [], u: [] } }); return cells.get(k); };
  const paint = (g, color) => { const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) color.toArray(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
  // front = lado local que olha para a rua (1 ou -1 em x), ou nada nos prédios de fundo
  function building(x, z, h, w, d, height, front, where) {
    const cell = cellOf(x, z), style = pick(LOOK[where] ?? LOOK.longe), n = Math.max(1, Math.round((height - BASE) / FLOOR)), H = BASE + n * FLOOR, tint = pick(TINTS[style]), hot = where === 'Bairro do Neon' && rnd() < 0.7 ? pick(NEON) : LAMP, power = front ? 0.5 : 0.16; M.makeRotationY(h).setPosition(x, 0, z);
    const bay = [1.5, 6, 3, 4, 3, 4][style], put = (g, list, color) => list.push(paint(g, color).applyMatrix4(M)), v = new THREE.Vector3();
    const quad = (a, b, y0, y1, uv, layerNo, color) => { // parede de a até b [x, z], vista de fora
      const P = [[a, y0], [b, y0], [b, y1], [a, y0], [b, y1], [a, y1]], U = [[0, 1], [2, 1], [2, 3], [0, 1], [2, 3], [0, 3]];
      P.forEach(([q, y], i) => { v.set(q[0], y, q[1]).applyMatrix4(M); cell.p.push(v.x, v.y, v.z); cell.t.push(uv[U[i][0]], uv[U[i][1]], layerNo); cell.c.push(color.r, color.g, color.b); cell.w.push(hot.r * power, hot.g * power, hot.b * power); });
    };
    const ring = (W, D, y0, y1, f) => { const a = W / 2, b = D / 2; [[[a, b], [a, -b], D, 1], [[-a, -b], [-a, b], D, -1], [[-a, b], [a, b], W, 0], [[a, -b], [-a, -b], W, 0]].forEach(([p, q, l, side]) => f(p, q, l, side, y0, y1)); };
    const shaft = (W, D, f0, f1) => ring(W, D, BASE + f0 * FLOOR, BASE + f1 * FLOOR, (p, q, l, _, y0, y1) => { const u = Math.floor(rnd(0, TILE / bay)) * bay / TILE, t = Math.floor(rnd(0, 8)) / 8; quad(p, q, y0, y1, [u, t, u + Math.max(1, Math.round(l / bay)) * bay / TILE, t + (f1 - f0) / 8], style, tint); });
    const white = new THREE.Color(1, 1, 1); ring(w, d, 0, BASE, (p, q, l, side, y0, y1) => { const r = side === front && front ? Math.floor(rnd(0, 5)) : 5, u = Math.floor(rnd(0, 4)) / 4; quad(p, q, y0, y1, [u, r * BASE / TALL, u + Math.max(1, Math.round(l / 6)) * 6 / TILE, (r + 1) * BASE / TALL], 6, white); });
    const cut = n > 9 && rnd() < 0.7 ? Math.round(n * rnd(0.55, 0.8)) : n, k = rnd(0.68, 0.84), W2 = w * k, D2 = d * k, slab = (W, D, y, t, color) => put(new THREE.BoxGeometry(W, t, D).translate(0, y, 0), cell.trim, color), stone = tint.clone().multiplyScalar(0.5);
    shaft(w, d, 0, cut); slab(w + 0.5, d + 0.5, BASE + cut * FLOOR + 0.2, 0.9, stone); if (cut < n) { shaft(W2, D2, cut, n); slab(W2 + 0.5, D2 + 0.5, H + 0.2, 0.9, stone); }
    if (!front && H < 26) return;
    const [tw, td] = cut < n ? [W2, D2] : [w, d], grey = new THREE.Color(0.32, 0.33, 0.38);
    if (front) { // marquise e sacadas
      shops.front({ x, z, h, w, d, side: front, where, H, put, cell });
      const e = front * (w / 2); put(new THREE.BoxGeometry(1.5, 0.28, d * 0.96).translate(e + front * 0.7, BASE - 0.1, 0), cell.trim, stone);
      put(new THREE.BoxGeometry(0.05, 0.09, d * 0.96).translate(e + front * 1.47, BASE - 0.1, 0), cell.line, hot === LAMP ? new THREE.Color(1.1, 0.7, 0.35) : hot.clone().multiplyScalar(1.7));
      if (style === 1) for (let f = 0; f < Math.min(cut, 12); f++) { const y = BASE + f * FLOOR; put(new THREE.BoxGeometry(1.3, 0.16, d * 0.94).translate(e + front * 0.65, y, 0), cell.trim, tint.clone().multiplyScalar(0.62)); put(new THREE.BoxGeometry(0.06, 0.95, d * 0.94).translate(e + front * 1.27, y + 0.55, 0), cell.trim, new THREE.Color(0.2, 0.26, 0.34)); }
      if (H > 13 && rnd() < ({ 'Bairro do Neon': 0.95, Centro: 0.3, Orla: 0.35 }[where] ?? 0.1)) { const i = Math.floor(rnd(0, BLADES.length)), g = new THREE.BoxGeometry(1.5, 6, 0.26), uv = g.attributes.uv; for (let q = 0; q < 24; q++) uv.setX(q, q >= 16 ? (i + uv.getX(q)) / 8 : (i + 0.02) / 8); cell.blade.push(g.translate(e + front * (style === 1 ? 2.2 : 0.95), 8.4, (rnd() < 0.5 ? 1 : -1) * (d / 2 - 0.8)).applyMatrix4(M)); }
    }
    // cobertura: casa de máquinas, caixa d'água, ar-condicionado, antena; torres altas com contorno de luz
    put(new THREE.BoxGeometry(tw * 0.3, 2.8, td * 0.3).translate(tw * 0.15, H + 1.9, -td * 0.12), cell.trim, grey); for (let q = 0; q < 3; q++) put(new THREE.BoxGeometry(1.4, 1, 1.4).translate(rnd(-0.36, 0.36) * tw, H + 1.1, rnd(0.15, 0.4) * td), cell.trim, grey);
    if (style !== 0 && rnd() < 0.6) put(new THREE.CylinderGeometry(1.3, 1.3, 2.2, 10).translate(-tw * 0.25, H + 2.2, -td * 0.25), cell.trim, new THREE.Color(0.3, 0.42, 0.55));
    if (H > 44) { const a = rnd(7, 15); put(new THREE.CylinderGeometry(0.06, 0.2, a, 5).translate(tw * 0.15, H + 3 + a / 2, -td * 0.12), cell.trim, grey); cell.red.push(new THREE.BoxGeometry(0.55, 0.55, 0.55).translate(tw * 0.15, H + 3 + a, -td * 0.12).applyMatrix4(M));
      if (rnd() < 0.55) { const glow = pick(NEON).clone().multiplyScalar(1.5), a = tw / 2 + 0.28, b = td / 2 + 0.28; for (const q of [1, -1]) { put(new THREE.BoxGeometry(2 * a, 0.22, 0.12).translate(0, H + 0.72, q * b), cell.line, glow); put(new THREE.BoxGeometry(0.12, 0.22, 2 * b).translate(q * a, H + 0.72, 0), cell.line, glow); if (style === 0) for (const r of [1, -1]) put(new THREE.BoxGeometry(0.16, (n - (cut < n ? cut : Math.floor(n / 2))) * FLOOR, 0.16).translate(q * (a - 0.2), H - (n - (cut < n ? cut : Math.floor(n / 2))) * FLOOR / 2, r * (b - 0.2)), cell.line, glow); } } }
  }
  function finish() { // devolve quem esconde os quarteirões perdidos na neblina
    const maps = { uLate: LATE, facades: { value: stack(0, PX) }, glows: { value: stack(1, PX / 2) } }, wall = new THREE.MeshLambertMaterial({ vertexColors: true });
    wall.onBeforeCompile = q => {
      Object.assign(q.uniforms, maps, { uRelief: RELIEF, uEnv: SHEEN.env, uSheen: SHEEN.force }); const swap = (k, a, b) => { if (!q[k].includes(a)) console.error('fachada: falta', a); q[k] = q[k].replace(a, b); };
      swap('vertexShader', '#include <common>', '#include <common>\nattribute vec3 tile; attribute vec3 wash; varying vec3 vTile; varying vec3 vWash; varying float vUp;'); swap('vertexShader', '#include <begin_vertex>', '#include <begin_vertex>\nvTile = tile; vWash = wash; vUp = position.y;');
      swap('fragmentShader', '#include <common>', '#include <common>\nuniform mediump sampler2DArray facades; uniform mediump sampler2DArray glows; varying vec3 vTile; varying vec3 vWash; varying float vUp; uniform float uLate;');
      // vidro aceso e vitrine ficam lisos; tijolo, moldura, pilar e porta de enrolar ganham fundo
      swap('fragmentShader', 'void main() {', `${CARVE}${GLOSS}  float high(vec2 uv, float z, vec2 x, vec2 y) { return dot(textureGrad(facades, vec3(uv, z), x, y).rgb, vec3(0.3333)) * 0.3 * uRelief; }\nvoid main() {`);
      swap('fragmentShader', '#include <normal_fragment_maps>', `vec2 ux = dFdx(spot.xy), uy = dFdy(spot.xy); vec3 shine = texture(glows, spot).rgb;
        if (uLate > 0.0 && spot.z < 5.5) { const float BAYS[7] = float[7](16.0, 4.0, 8.0, 6.0, 8.0, 6.0, 4.0); vec2 room = floor(vec2(vTile.x * BAYS[int(spot.z)], vTile.y * 8.0)); float awake = fract(sin(dot(room, vec2(12.9898, 78.233)) + dot(vColor, vec3(3.1, 5.7, 9.2))) * 43758.5453); float off = smoothstep(awake, awake + 0.05, uLate * 0.75); diffuseColor.rgb *= 1.0 - 0.8 * off * smoothstep(0.08, 0.3, max(shine.r, shine.b)); shine *= 1.0 - 0.96 * off; } // madrugada: um a um, os quartos se apagam
        if (uRelief > 0.0) { float h = high(spot.xy, spot.z, ux, uy); normal = carve(normal, (vec2(high(spot.xy + ux, spot.z, ux, uy), high(spot.xy + uy, spot.z, ux, uy)) - h) * (1.0 - smoothstep(0.02, 0.2, max(shine.r, shine.b)))); }`);
      swap('fragmentShader', '#include <map_fragment>', 'vec3 spot = vec3(vTile.x, -vTile.y, floor(vTile.z + 0.5)); vec3 skin = texture(facades, spot).rgb; diffuseColor.rgb *= skin;');
      // um grau de brilho por estilo: concreto, tijolo e pedra foscos; pastilha e porta de enrolar um pouco lisas; vidro liso
      swap('fragmentShader', '#include <opaque_fragment>', `float rough[7] = float[7](0.3, 0.9, 0.96, 0.5, 0.85, 0.96, 0.6); float glass = max(pane(skin), 0.8 * smoothstep(0.1, 0.4, shine.g)); outgoingLight += sheen(normalize(mix(normal, nonPerturbedNormal, glass)), mix(rough[int(spot.z)], 0.06, glass));\n#include <opaque_fragment>`);
      swap('fragmentShader', '#include <emissivemap_fragment>', 'totalEmissiveRadiance += shine * (spot.z > 5.5 ? 0.62 : spot.z < 0.5 ? 0.6 : 0.95) + diffuseColor.rgb * (vWash * exp(-vUp * 0.11) * lean(normal, nonPerturbedNormal, mix(0.7, -0.9, smoothstep(2.0, 8.0, vUp))) + vec3(0.035, 0.04, 0.075));'); // a luz da rua sobe pela parede e se apaga
      const lit = 'reflectedLight.directDiffuse + reflectedLight.indirectDiffuse'; swap('fragmentShader', lit, `min(${lit}, diffuseColor.rgb * 0.6)`); // farol de frente não estoura
    };
    const trim = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x07080d }), line = new THREE.MeshBasicMaterial({ vertexColors: true }), blade = new THREE.MeshBasicMaterial({ map: blades(), color: new THREE.Color(1.25, 1.25, 1.25) }), red = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.25, 0.2) });
    const store = shops.wall(), ads = shops.ads();
    for (const c of cells.values()) {
      const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', c.p], ['tile', c.t], ['color', c.c], ['wash', c.w]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); g.computeVertexNormals();
      c.group = [add(g, wall), ...[[c.trim, trim], [c.line, line], [c.blade, blade], [c.red, red], [c.ads, ads]].filter(([l]) => l.length).map(([l, m]) => add(mergeGeometries(l.map(q => q.index ? q.toNonIndexed() : q)), m))];
      if (c.shop.p.length) { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(c.shop.p, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(c.shop.u, 2)); q.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(c.shop.p.length).fill(1), 3)); q.computeVertexNormals(); c.group.push(add(q, store)); }
      for (const k of ['ads', 'shop', 'p', 't', 'c', 'w', 'trim', 'line', 'blade', 'red']) c[k] = null;
    }
    return (x, z) => { for (const c of cells.values()) { const on = Math.hypot(c.x - x, c.z - z) < 560 + CELL * 0.75; for (const m of c.group) m.visible = on; } };
  }
  return { building, finish };
}
