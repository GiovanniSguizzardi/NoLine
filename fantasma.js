// Fantasma: grava o caminho da volta e diz onde o carro estava em cada instante dela. Lógica pura, testada em corrida.test.mjs
const HZ = 10; // fotos por segundo; entre elas o caminho é interpolado
const round = v => Math.round(v * 100) / 100;

// Chamar a cada passo da física: path = [x, z, direção, x, z, direção, ...]
export function record(path, w) { if (w.lapT * HZ + 1e-6 >= path.length / 3) path.push(round(w.x), round(w.z), round(w.h)); }

// [x, z, direção] aos t segundos de volta, ou null se a volta já acabou ou não foi gravada
export function ghostAt(best, t) {
  const p = best?.path, last = p?.length / 3 - 1; if (!(last > 0) || t < 0 || t > best.time) return null;
  const i = Math.min(last - 1, Math.floor(t * HZ)), f = t * HZ - i, [x, z, h, X, Z, H] = p.slice(i * 3, i * 3 + 6);
  return [x + (X - x) * f, z + (Z - z) * f, h + Math.atan2(Math.sin(H - h), Math.cos(H - h)) * f];
}
export const validPath = p => Array.isArray(p) && p.length % 3 === 0 && p.every(Number.isFinite);
