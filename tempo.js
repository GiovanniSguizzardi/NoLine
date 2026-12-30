// O tempo que faz na cidade: qual céu vem depois de qual, o quanto chove agora e onde há teto. Só conta, sem desenho nem som, e nada aqui muda a direção
import { TRACK } from './sim.js';
import { HIGHWAYS, SLOPES, TUNNELS } from './cidade.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// rain = quanto chove; mist = neblina; cover = nuvem tapando lua e estrelas; storm = tem trovão. next = o que pode vir depois; stay = segundos que dura
export const SKIES = {
  limpo: { name: 'Noite limpa', rain: 0, mist: 0, cover: 0, next: ['garoa', 'neblina'], stay: [150, 270] },
  garoa: { name: 'Chuva fina', rain: 0.4, mist: 0.28, cover: 0.75, next: ['limpo', 'temporal'], stay: [80, 150] },
  temporal: { name: 'Temporal', rain: 1, mist: 0.5, cover: 1, storm: true, next: ['garoa'], stay: [90, 170] },
  neblina: { name: 'Neblina', rain: 0, mist: 1, cover: 0.7, next: ['limpo', 'limpo', 'garoa'], stay: [100, 170] },
};
const MISTY = { Serra: 1, Orla: 0.95, Porto: 0.8, 'Via Expressa': 0.8, Autódromo: 0.8 }; // a neblina pesa mais no morro e na água
// A noite passa em quatro partes e recomeça; não existe dia claro. stay = segundos; at = o instante mais bonito, usado quando o menu fixa um horário
export const HOURS = { tarde: { name: 'Pôr do sol', stay: 240, at: 0.2 }, noite: { name: 'Noite', stay: 420, at: 1.4 }, madrugada: { name: 'Madrugada', stay: 300, at: 2.5 }, manha: { name: 'Amanhecer', stay: 240, at: 3.62 } };
export const SUNS = { dusk: [0.62, -0.785], dawn: [-0.9, 0.436] }; // para que lado [x, z]: o sol se põe no mar e nasce atrás da cidade
const PARTS = Object.values(HOURS), rise = (a, b, h) => { const k = clamp((h - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
// h de 0 a 4 → quanto há de pôr do sol, de amanhecer e de madrugada, cada um de 0 a 1. No fim, um clarão passa ao outro sem escurecer
export const skyAt = h => ({ dusk: h > 3 ? rise(3.72, 4, h) : 1 - rise(0.3, 1, h), dawn: rise(3, 3.55, h) * (1 - rise(3.72, 4, h)), late: rise(1.6, 2.2, h) * (1 - rise(3, 3.5, h)) });
export function createForecast(rnd = Math.random) {
  const between = ([a, b]) => a + (b - a) * rnd(), f = { sky: 'limpo', left: 60 + 40 * rnd(), rain: 0, mist: 0, cover: 0, wet: 0, flash: 0, bolt: 0, thunder: [], hour: 0.1, ...skyAt(0.1) }; let zone = 0.6, charge = 6;
  // pick = 'auto' ou um céu fixo escolhido no menu. Devolve os trovões que se ouvem agora, de 0 (longe) a 1 (perto)
  f.step = (dt, pick = 'auto', where = '', clock = 'auto') => {
    if (clock === 'auto') f.hour = (f.hour + dt / PARTS[Math.floor(f.hour)].stay) % 4; else f.hour = HOURS[clock].at;
    { const to = skyAt(f.hour), k = 1 - Math.exp(-dt / 1.5); for (const n in to) f[n] += (to[n] - f[n]) * k; } // escolhido no menu, chega em segundos
    if (pick !== 'auto') { f.sky = pick; f.left = 60; } else if ((f.left -= dt) <= 0) { const { next } = SKIES[f.sky]; f.sky = next[Math.min(next.length - 1, Math.floor(rnd() * next.length))]; f.left = between(SKIES[f.sky].stay); }
    const s = SKIES[f.sky], ease = 1 - Math.exp(-dt / (pick === 'auto' ? 11 : 2)); // sozinho muda aos poucos; escolhido no menu, em segundos
    zone += ((MISTY[where] ?? 0.6) - zone) * (1 - Math.exp(-dt / 3));
    f.rain += (s.rain - f.rain) * ease; f.cover += (s.cover - f.cover) * ease; f.mist += (s.mist * zone - f.mist) * ease;
    f.wet = clamp(f.wet + (f.rain > 0.08 ? dt * f.rain / (pick === 'auto' ? 14 : 4) : -dt / 70), 0, 1); // molha depressa, seca devagar
    f.flash *= Math.exp(-dt * 5); if (f.flash < 0.004) f.flash = 0;
    if (s.storm && f.rain > 0.7 && (charge -= dt) <= 0) { const near = rnd(); charge = 9 + 15 * rnd(); f.flash = 0.35 + 0.65 * near; f.bolt = rnd(); f.thunder.push([0.5 + (1 - near) * 3.2, near]); } // um clarão só, sem piscar; o som chega depois
    const now = []; f.thunder = f.thunder.filter(t => (t[0] -= dt) > 0 || !now.push(t[1])); return now;
  };
  return f;
}

// Tudo que segura a chuva: [x1, z1, x2, z2, meia largura, altura do teto, altura do chão ou -1 no viaduto]
export const ROOFS = [];
for (const { track: t } of Object.values(HIGHWAYS)) for (let i = 0; i < t.N; i += 2) { const j = (i + 2) % t.N; ROOFS.push([...t.pts[i], ...t.pts[j], TRACK.wall + 0.4, (t.y[i] + t.y[j]) / 2, -1]); }
for (const { pts, y } of SLOPES) for (let i = 0; i < pts.length - 1; i += 2) { const j = Math.min(pts.length - 1, i + 2); if (y[j] > 3) ROOFS.push([...pts[i], ...pts[j], TRACK.wall + 0.4, (y[i] + y[j]) / 2, -1]); }
for (const { track: t, from, n } of TUNNELS) for (let k = 0; k < n; k += 2) { const i = (from + k) % t.N, j = (from + Math.min(n, k + 2)) % t.N, y = t.y?.[i] ?? 0; ROOFS.push([...t.pts[i], ...t.pts[j], t.wall + 1, y + 60, y]); }
export function reach(r, x, z) { const dx = r[2] - r[0], dz = r[3] - r[1], k = clamp(((x - r[0]) * dx + (z - r[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(r[0] + dx * k - x, r[1] + dz * k - z); }
export const roofsNear = (x, z, far, most) => ROOFS.map(r => [reach(r, x, z), r]).filter(([d]) => d < far).sort((a, b) => a[0] - b[0]).slice(0, most).map(([, r]) => r);
// 'túnel', 'viaduto' ou '' para quem está em (x, z) na altura y
export function shelter(x, z, y, list = ROOFS) {
  let over = ''; for (const r of list) if (reach(r, x, z) < r[4]) { if (r[6] >= 0) { if (Math.abs(y - r[6]) < 6) return 'túnel'; } else if (y < r[5] - 3) over = 'viaduto'; } return over;
}
