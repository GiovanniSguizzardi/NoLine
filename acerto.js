// Acerto do carro: câmbio, asa e suspensão, para todas as pistas ou só para uma. De graça; quem aplica é trimmed(), em sim.js
import { diz } from './idioma.js';
import { CIRCUITS, HIGHWAYS } from './cidade.js';

export const STEPS = [-2, -1, 0, 1, 2]; // 0 = de fábrica
export const DIALS = [
  { name: diz('Câmbio'), steps: [diz('Bem longo'), diz('Longo'), diz('De fábrica'), diz('Curto'), diz('Bem curto')] },
  { name: diz('Asa'), steps: [diz('Mínima'), diz('Pouca'), diz('De fábrica'), diz('Bastante'), diz('Máxima')] },
  { name: diz('Suspensão'), steps: [diz('Bem macia'), diz('Macia'), diz('De fábrica'), diz('Firme'), diz('Bem firme')] },
];
// Aspereza do piso: 0 = asfalto liso, 1 = paralelepípedo. No meio (0.5) a suspensão só muda a resposta, não a aderência
export const ROUGH = { c122: 0.35, porto: 0.6, anel: 0.25, serra: 0.75, orla: 0.2, historico: 1, industrial: 0.8, chinatown: 0.9, autodromo: 0.1, via: 0, leste: 0, oeste: 0 };
export const PLACES = [['', diz('Todas')], ...Object.entries({ ...CIRCUITS, ...HIGHWAYS }).map(([id, c]) => [id, c.name])];
const good = t => Array.isArray(t) && t.length === 3 && t.every(v => STEPS.includes(v));
// O que veio salvo: só passam pistas e valores que existem
export const readTrim = raw => Object.fromEntries(PLACES.filter(([id]) => raw && Object.hasOwn(raw, id) && good(raw[id])).map(([id]) => [id, [...raw[id]]]));
// O acerto que vale nesta pista: o dela ou, se não tiver, o de todas
export const trimOf = (setup, id) => [...(setup?.trim?.[id] ?? setup?.trim?.[''] ?? [0, 0, 0]), ROUGH[id] ?? 0.5];
export const fitted = (setup, id) => ({ ...setup, trim: trimOf(setup, id) });
