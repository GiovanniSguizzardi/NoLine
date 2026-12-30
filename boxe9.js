// A cara do Boxe 9, a oficina que Yan herdou: verde-garrafa, creme e âmbar, tudo pintado à mão e gasto. A placa da rua e a de dentro da garagem são a mesma.
export const GREEN = '#1d4a3e', CREAM = '#e6d9b8', AMBER = '#e09a2c', BRICK = '#a5372a', LETTER = 'Rockwell, "Roboto Slab", Georgia, serif';

const wear = (g, w, h, n) => { for (let i = 0; i < n; i++) { const x = Math.random() * w, y = Math.random() * h, r = h * (0.004 + 0.016 * Math.random() ** 3); g.fillStyle = Math.random() < 0.6 ? 'rgba(74,44,28,.75)' : 'rgba(20,26,24,.5)'; g.beginPath(); g.ellipse(x, y, r * (1 + Math.random()), r, Math.random() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < n / 5; i++) { const x = Math.random() * w, y = Math.random() * h * 0.6, l = h * (0.1 + 0.3 * Math.random()), q = g.createLinearGradient(0, y, 0, y + l); q.addColorStop(0, 'rgba(70,44,28,.32)'); q.addColorStop(1, 'rgba(70,44,28,0)'); g.fillStyle = q; g.fillRect(x, y, h * 0.012, l); } };
// Letra de pintor de placa: sombra âmbar deslocada e por cima a cor cheia
const paint = (g, text, x, y, size, max, color = CREAM) => { g.font = `bold ${size}px ${LETTER}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(0,0,0,.45)'; g.fillText(text, x + size * 0.07, y + size * 0.08, max); g.fillStyle = AMBER; g.fillText(text, x + size * 0.035, y + size * 0.04, max); g.fillStyle = color; g.fillText(text, x, y, max); };

// lamps = quantas luminárias iluminam a placa por cima; 0 = sem luz própria
const shade = (g, w, h, lamps) => { if (!lamps) return; g.globalCompositeOperation = 'multiply'; g.fillStyle = '#7d7568'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'soft-light'; for (let i = 0; i < lamps; i++) { const x = w * (i + 0.5) / lamps, q = g.createRadialGradient(x, 0, 0, x, 0, h * 1.15); q.addColorStop(0, 'rgba(255,226,170,1)'); q.addColorStop(1, 'rgba(255,226,170,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); } g.globalCompositeOperation = 'source-over'; };
export function plate(g, w, h, { sub = 'OFICINA MECÂNICA', lamps = 0 } = {}) {
  g.fillStyle = GREEN; g.fillRect(0, 0, w, h); g.strokeStyle = CREAM; g.lineWidth = h * 0.022; g.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h * 0.88); g.lineWidth = h * 0.008; g.strokeRect(h * 0.1, h * 0.1, w - h * 0.2, h * 0.8);
  paint(g, 'BOXE 9', w / 2, h * (sub ? 0.42 : 0.52), h * (sub ? 0.56 : 0.66), w * 0.86); if (sub) paint(g, sub, w / 2, h * 0.79, h * 0.15, w * 0.8, AMBER);
  wear(g, w, h, 90); shade(g, w, h, lamps);
}
// O 9 num disco, como número de carro de corrida antigo
export function disc(g, s, lamps = 0) {
  const ring = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(s / 2, s / 2, s * r, 0, 7); g.fill(); }; g.fillStyle = GREEN; g.fillRect(0, 0, s, s); ring(0.5, GREEN); ring(0.46, AMBER); ring(0.42, GREEN); ring(0.39, CREAM);
  g.font = `bold ${s * 0.66}px ${LETTER}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const m = g.measureText('9'), y = s / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2; g.fillStyle = 'rgba(0,0,0,.3)'; g.fillText('9', s * 0.515, y + s * 0.015); g.fillStyle = BRICK; g.fillText('9', s / 2, y); wear(g, s, s, 60); shade(g, s, s, lamps);
}
