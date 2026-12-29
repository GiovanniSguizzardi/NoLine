// Conta-giros da arrancada: ponteiro, faixas de troca e de largada, luzes de troca, motor quente e posição na reta
import { diz } from './idioma.js';
import { CUT, LAUNCH } from './arrancada.js';
const A0 = Math.PI * 0.8, SPAN = Math.PI * 1.4, MAX = 1.06, ang = r => A0 + SPAN * Math.min(MAX, Math.max(0, r)) / MAX;
export function createGauge(canvas) {
  const g = canvas.getContext('2d'), W = 520, H = 372, X = W / 2, Y = 214, R = 142; canvas.width = W * 2; canvas.height = H * 2;
  const arc = (a, b, r, w, color) => { g.beginPath(); g.arc(X, Y, r, ang(a), ang(b)); g.lineWidth = w; g.strokeStyle = color; g.stroke(); };
  const text = (s, x, y, px, color, align = 'center') => { g.font = `italic bold ${px}px Bahnschrift, Arial`; g.textAlign = align; g.fillStyle = color; g.fillText(s, x, y); };
  let shown = 0;
  return (race, colorOf, dt) => {
    const c = race.player, waiting = race.clock < 0, [lo2, lo] = waiting ? [LAUNCH[1], LAUNCH[1]] : c.zones[c.gear - 1], done = c.time !== null || c.out, last = c.gear >= 6;
    shown += (c.rev - shown) * (1 - Math.exp(-dt * 40)); g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, W, H); g.textBaseline = 'middle';
    // a reta, com todos
    g.fillStyle = '#05060cc0'; g.fillRect(20, 4, W - 40, 26); g.fillStyle = '#cfd6ea'; g.fillRect(34, 16, W - 68, 3); g.fillRect(W - 36, 8, 4, 18);
    for (const o of race.cars) { const x = 34 + (W - 70) * Math.min(1, o.s / race.length); g.beginPath(); g.arc(x, 17.5, o.player ? 8 : 6, 0, 7); g.fillStyle = o.player ? '#ffc53d' : colorOf(o); g.fill(); g.lineWidth = 2; g.strokeStyle = '#05060c'; g.stroke(); }
    g.beginPath(); g.arc(X, Y, R + 18, 0, 7); g.fillStyle = '#05060cd0'; g.fill();
    arc(0, MAX, R, 16, '#2a2e42');
    if (waiting) { arc(LAUNCH[0], LAUNCH[3], R, 16, '#8a6a1c'); arc(LAUNCH[1], LAUNCH[2], R, 20, '#38e07f'); arc(LAUNCH[3], MAX, R, 16, '#d8323f'); }
    else { if (!last && !done) { arc(lo2, lo, R, 16, '#c8942a'); arc(lo, CUT, R, 20, '#38e07f'); } arc(CUT, MAX, R, 16, '#d8323f'); }
    for (let k = 0; k <= 8; k++) { const a = ang(k / 8), s = Math.sin(a), q = Math.cos(a); g.beginPath(); g.moveTo(X + q * (R - 12), Y + s * (R - 12)); g.lineTo(X + q * (R - 24), Y + s * (R - 24)); g.lineWidth = 3; g.strokeStyle = '#cfd6ea'; g.stroke(); text(k, X + q * (R - 38), Y + s * (R - 38), 17, k > 7 ? '#ff6b78' : '#cfd6ea'); }
    const inside = waiting ? c.rev >= LAUNCH[1] && c.rev <= LAUNCH[2] : !last && !done && c.rev >= lo && c.rev < CUT, over = !waiting && !done && !last && c.rev >= CUT, tone = inside ? '#38e07f' : over ? '#ff4d5e' : '#ffffff';
    { const a = ang(shown), q = Math.cos(a), s = Math.sin(a); g.beginPath(); g.moveTo(X - s * 6, Y + q * 6); g.lineTo(X + q * (R + 6), Y + s * (R + 6)); g.lineTo(X + s * 6, Y - q * 6); g.closePath(); g.fillStyle = tone; g.fill(); g.beginPath(); g.arc(X, Y, 34, 0, 7); g.fillStyle = '#12141f'; g.fill(); g.lineWidth = 4; g.strokeStyle = tone; g.stroke(); }
    text(c.gear, X, Y + 2, 46, tone); text(Math.round(c.v * 3.6), X, Y + 74, 44, '#fff'); text('km/h', X, Y + 102, 16, '#cfd6ea');
    // luzes de troca: enchem até a faixa verde e ficam vermelhas no corte
    const from = waiting ? 0.1 : lo2 - 0.22, n = Math.max(0, Math.min(5, Math.floor((c.rev - from) / (lo - from) * 5 + 0.001)));
    for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(X - 64 + 32 * k, 48, 9, 0, 7); g.fillStyle = done || last && !waiting ? '#2a2e42' : over ? '#ff4d5e' : inside ? '#38e07f' : k < n ? '#ffc53d' : '#2a2e42'; g.fill(); }
    if (inside) text(waiting ? diz('SEGURE AQUI') : diz('TROQUE!'), X, Y - 62, 24, '#38e07f'); else if (over) text(diz('TROQUE!'), X, Y - 62, 24, '#ff4d5e');
    const bar = (x, label, f, color) => { g.fillStyle = '#05060cc0'; g.fillRect(x, H - 34, 124, 30); g.fillStyle = '#2a2e42'; g.fillRect(x + 8, H - 12, 108, 5); g.fillStyle = color; g.fillRect(x + 8, H - 12, 108 * Math.max(0, Math.min(1, f)), 5); text(label, x + 62, H - 23, 14, '#fff'); };
    bar(4, diz('Motor quente'), c.heat, c.heat > 0.6 ? '#ff4d5e' : '#ffc53d'); bar(W - 128, diz('Nitro (Shift)'), c.nitro / 0.45, '#35b8ff');
  };
}
