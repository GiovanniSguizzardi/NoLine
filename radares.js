// Radares de velocidade da cidade: onde ficam, metas, recorde e prêmio. Lógica pura, testada em radares.test.mjs
import { diz } from './idioma.js';
import { trackBy } from './cidade.js';

// track e f = circuito e fração da volta onde fica; goals = km/h de bronze, prata e ouro (medidos com o E34 de fábrica e com todas as peças)
export const RADARS = [
  { id: 'via-leste', name: diz('Reta do Leste'), track: 'via', f: 0.108, goals: [190, 235, 280] },
  { id: 'via-serra', name: diz('Curva da Serra'), track: 'via', f: 0.175, goals: [175, 215, 245] },
  { id: 'via-norte', name: diz('Alto do Norte'), track: 'via', f: 0.375, goals: [180, 225, 260] },
  { id: 'via-oeste', name: diz('Reta do Oeste'), track: 'via', f: 0.592, goals: [190, 235, 275] },
  { id: 'via-ponte', name: diz('Ponte do Mar'), track: 'via', f: 0.858, goals: [190, 230, 270] },
  { id: 'orla-entrada', name: diz('Entrada da Praia'), track: 'orla', f: 0.808, goals: [150, 190, 225] },
  { id: 'orla-mirante', name: diz('Curva do Mirante'), track: 'orla', f: 0.375, goals: [130, 165, 190] },
  { id: 'orla-calcadao', name: diz('Calçadão'), track: 'orla', f: 0.692, goals: [145, 180, 205] },
  { id: 'leste-lagoa', name: diz('Descida do Leste'), track: 'leste', f: 0.29, goals: [200, 245, 290] },
  { id: 'leste-volta', name: diz('Volta das Colinas'), track: 'leste', f: 0.6, goals: [190, 235, 275] },
  { id: 'oeste-mirante', name: diz('Alto do Oeste'), track: 'oeste', f: 0.43, goals: [200, 245, 290] },
  { id: 'oeste-porto', name: diz('Chegada do Porto'), track: 'oeste', f: 0.83, goals: [200, 245, 290] },
].map(r => { const t = trackBy(r.track), i = Math.round(r.f * t.N) % t.N; return { ...r, at: t.pts[i], dir: t.tan[i], y: t.y?.[i] ?? 0, wall: t.wall, open: true, color: '#b98cff' }; });

const PAY = [0, 500, 1200, 2500]; // total pago até cada medalha: só a diferença entra, e uma vez só
export const levelOf = (r, kmh) => r.goals.filter(g => kmh >= g).length;
// O carro atravessou a linha entre dois instantes? Vale nos dois sentidos; um salto (volta à pista) não conta
export function crossed(r, x0, z0, x1, z1) {
  const along = (x, z) => (x - r.at[0]) * r.dir[0] + (z - r.at[1]) * r.dir[1], a = along(x0, z0), b = along(x1, z1);
  return a < 0 !== b < 0 && Math.hypot(x1 - x0, z1 - z0) < 3 && Math.abs((x1 - r.at[0]) * r.dir[1] - (z1 - r.at[1]) * r.dir[0]) < r.wall;
}
export function createRadars(store) {
  const raw = store.get('ucg-radares'), best = {};
  for (const r of RADARS) if (Number.isFinite(raw?.[r.id]) && raw[r.id] > 0 && raw[r.id] < 600) best[r.id] = Math.round(raw[r.id]);
  return {
    best: r => best[r.id] ?? 0,
    // Registra a passagem e diz o que mudou; paid = dinheiro ganho agora
    pass(r, kmh) {
      kmh = Math.round(kmh); const old = best[r.id] ?? 0, from = levelOf(r, old), level = levelOf(r, Math.max(old, kmh)), record = kmh > old;
      if (record) { best[r.id] = kmh; store.set('ucg-radares', best); }
      return { kmh, old, record, level, up: level > from, paid: PAY[level] - PAY[from] };
    },
  };
}
