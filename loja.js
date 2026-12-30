// Dinheiro da carreira: preços, prêmios e o que já foi comprado. Lógica pura, testada em loja.test.mjs
import { LOCALE } from './idioma.js';
import { EVENTS, stars } from './cidade.js';

export const START = 2000; // dá para a primeira peça antes da primeira corrida
export const CAR_PRICES = { // quem anda mais custa mais (conferido em loja.test.mjs)
  e34: 0, zx: 8000, phoenix: 9000, brisa: 11000, dodge: 14000, azura: 16000, kiri: 19000, nfr: 22000, asti: 24000, thunder: 26000, toyama: 29000, suzume: 30000, z280: 20000,
  kaze7: 32000, porsche: 33000, r34: 34000, rd00: 38000, vette: 42000, cheetah84: 50000, ferrao: 54000, cheetah: 58000, saba: 68000, goblin: 80000, vortex: 95000,
};
// Estrelas da carreira para o carro ser vendido (são 180 ao todo). Os que não estão aqui já começam à venda; quem já tem o carro não perde
export const CAR_STARS = { nfr: 16, asti: 19, thunder: 23, toyama: 28, suzume: 30, kaze7: 32, porsche: 33, r34: 38, rd00: 44, vette: 50, cheetah84: 58, ferrao: 62, cheetah: 66, saba: 76, goblin: 87, vortex: 100 };
// Versão → carro de origem: compra-se em cima dele, e as peças valem para os dois
export const VERSIONS = { z280: 'zx' };
// Saíram do jogo: quem tinha comprado recebe de volta o que pagou
const GONE = { minivan: 3000, compact: 5000, offroad: 5000, hatch: 8000, wagon: 8000, pickup: 10000, suv: 12000, sedan: 12000, sport: 35000, c63: 55000, punto: 9000, fiat: 80000, impala: 11000, elantra: 17000, jade: 62000,
  jzx81: 19000, rx7: 22000, r32: 26000, tesla: 46000, audi: 50000, lambo: 68000, countach: 80000 };
// O Cupê era o carro inicial e deu lugar ao BMW E34, que herda peças, pintura e recordes
const FIRST = 'e34', OLD_FIRST = 'coupe';
// Pintura e cor do aro são livres. O kit de neon libera todas as cores
const WHEEL = 1200, NEON = 1500;
export const PART_PRICES = { drop: { low: 1000, slam: 1800 },
  engine: { s1: 4000, s2: 9000, s3: 18000 }, tires: { s1: 3000, s2: 7000, s3: 14000 }, weight: { s1: 2500, s2: 6000, s3: 12000 },
  gearbox: { s1: 2500, s2: 5000, s3: 10000 }, diff: { s1: 2500, s2: 5500, s3: 11000 }, aero: { s1: 1500, s2: 3500, s3: 7000 }, nitro: { s1: 1500, s2: 3500, s3: 7000 }, brakes: { s1: 3000, s2: 6500, s3: 13000 } };
// Peças que saíram da garagem: também devolvem o que foi pago
const GONE_PARTS = { wheels: { c63: WHEEL, fiat: WHEEL, impala: WHEEL, elantra: WHEEL, jade: WHEEL, ...Object.fromEntries(['wheel_1', 'wheel_H', 'wheel_B', 'wheel_C', 'Wheel_A', 'wheel_E', 'wheel_G', 'wheel_D', 'punto', 'jzx81', 'rx7', 'r32', 'tesla', 'audi', 'lambo', 'countach'].map(v => [v, WHEEL])) }, wing: { lip: 800, rally: 2000, gt: 2500 }, hood: { scoop: 1000, twin: 1500 }, kit: { street: 2500, race: 5000 } };
const KINDS = ['wheels', 'drop', 'neon', 'engine', 'gearbox', 'diff', 'tires', 'weight', 'aero', 'nitro', 'brakes'];
const priceOf = (kind, v) => kind === 'wheels' ? WHEEL : kind === 'neon' ? NEON : (PART_PRICES[kind] ?? GONE_PARTS[kind])?.[v];

export const cash = n => `R$ ${n.toLocaleString(LOCALE)}`;
export const prize = (e, medal) => Math.round(e.prize * [0, 0.4, 0.65, 1][medal]);
// Medalha melhor paga a diferença; repetir paga 40% do prêmio
export const pay = (e, old, got) => Math.max(prize(e, got) - prize(e, old), Math.round(prize(e, got) * 0.4));

// bases = configuração de fábrica de cada carro; done = medalhas já ganhas
export function createShop(store, bases, done) {
  const keyOf = (id, kind, v) => v === bases[id][kind] || v === '' || v === 'none' ? null : kind === 'neon' ? 'neon' : `${kind}:${v}`;
  const was = store.get('ucg-setup-' + OLD_FIRST);
  if (was && !store.get('ucg-setup-' + FIRST)) store.set('ucg-setup-' + FIRST, { ...was, wheels: was.wheels === 'wheel_1' ? bases[FIRST].wheels : was.wheels });
  const raw = store.get('ucg-loja'), s = { money: START, cars: [FIRST], parts: {} };
  if (raw?.parts?.[OLD_FIRST]) raw.parts[FIRST] ??= raw.parts[OLD_FIRST];
  if (raw && Number.isFinite(raw.money)) {
    s.money = Math.max(0, Math.round(raw.money));
    for (const id in bases) {
      if (id !== FIRST && Array.isArray(raw.cars) && raw.cars.includes(id)) s.cars.push(id);
      if (Array.isArray(raw.parts?.[id])) s.parts[id] = raw.parts[id].filter(k => {
        const [kind, v] = String(k).split(':'), back = GONE_PARTS[kind]?.[v]; s.money += back ?? 0; return typeof k === 'string' && !back;
      });
    }
    if (Array.isArray(raw.cars)) for (const id of new Set(raw.cars)) if (GONE[id]) {
      s.money += GONE[id];
      if (Array.isArray(raw.parts?.[id])) for (const k of raw.parts[id]) { const [kind, v] = String(k).split(':'); s.money += priceOf(kind, v) ?? 0; }
    }
  } else { // primeira vez com loja: paga as medalhas antigas e mantém as peças já montadas
    for (const e of EVENTS) s.money += prize(e, done[e.id] ?? 0);
    for (const id in bases) {
      const old = store.get('ucg-setup-' + id); if (!old) continue;
      s.parts[id] = KINDS.filter(k => typeof old[k] === 'string').map(k => keyOf(id, k, old[k])).filter(Boolean);
    }
  }
  for (const [v, base] of Object.entries(VERSIONS)) { // quem já tinha a versão fica com o carro de origem e junta as peças
    if (hasCar(v) && !hasCar(base)) s.cars.push(base);
    if (s.parts[v]) { s.parts[base] = [...new Set([...(s.parts[base] ?? []), ...s.parts[v]])]; delete s.parts[v]; }
  }
  save();
  function save() { store.set('ucg-loja', s); }
  const spend = price => { if (!(price <= s.money)) return false; s.money -= price; return true; };
  function hasCar(id) { return s.cars.includes(id); }
  const partsOf = id => VERSIONS[id] ?? id, carPrice = id => hasCar(id) ? 0 : CAR_PRICES[id] + (VERSIONS[id] ? carPrice(VERSIONS[id]) : 0); // versão sem o carro: paga os dois
  const opensAt = id => hasCar(id) ? 0 : CAR_STARS[partsOf(id)] ?? 0, lacks = id => Math.max(0, opensAt(id) - stars(done)); // estrelas que faltam para poder comprar
  // Primeira peça da configuração que ainda não é sua, ou null
  function missing(id, setup) {
    for (const kind of KINDS) { const key = keyOf(id, kind, setup[kind]); if (key && !s.parts[partsOf(id)]?.includes(key)) return { kind, v: setup[kind], key, price: priceOf(kind, setup[kind]) }; }
    return null;
  }
  return {
    get money() { return s.money; }, get entry() { return ['ucg-loja', s]; }, hasCar, missing, carPrice, opensAt, lacks,
    earn(n) { s.money += n; save(); },
    buyCar(id) { if (hasCar(id) || lacks(id) || !spend(carPrice(id))) return false; for (const c of [VERSIONS[id], id]) if (c && !hasCar(c)) s.cars.push(c); save(); return true; },
    buyPart(id, setup) { const m = missing(id, setup); if (!m || !hasCar(id) || !spend(m.price)) return false; (s.parts[partsOf(id)] ??= []).push(m.key); save(); return true; },
  };
}
