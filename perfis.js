// Três perfis de progresso no mesmo navegador. O jogo inteiro grava em chaves "ucg-..."; aqui cada perfil ganha as suas: o 1 fica com as de sempre
// (quem já jogava não perde nada) e os outros usam "ucg2-..." e "ucg3-...". As configurações são uma só, porque são do computador.
export const SLOTS = [1, 2, 3], ACTIVE = 'noline-perfil';
const SHARED = 'ucg-config', head = n => n === 1 ? 'ucg-' : `ucg${n}-`;

// O armazenamento visto por um perfil, com a mesma forma do localStorage
export function slotBox(box, n) {
  const mine = head(n), real = k => k === SHARED ? k : mine + k.slice(4);
  const keys = () => Array.from({ length: box.length }, (_, i) => box.key(i)).filter(k => k.startsWith(mine) && k !== SHARED).map(k => 'ucg-' + k.slice(mine.length));
  return { get length() { return keys().length; }, key: i => keys()[i] ?? null, getItem: k => box.getItem(real(k)), setItem: (k, v) => box.setItem(real(k), v), removeItem: k => box.removeItem(real(k)), wipe: () => keys().forEach(k => box.removeItem(real(k))) };
}
export const activeOf = box => { const n = Number(box.getItem(ACTIVE)); return SLOTS.includes(n) ? n : 1; };

// O que mostrar de cada um; valores estranhos viram zero, e quem confere de verdade é o jogo, ao abrir
export function summary(box) {
  const read = k => { try { return JSON.parse(box.getItem(k)); } catch { return null; } }, num = v => Number.isFinite(v) && v > 0 ? v : 0, shop = read('ucg-loja'), done = read('ucg-carreira'), stars = Object.values(done ?? {}).reduce((t, v) => t + ([1, 2, 3].includes(v) ? v : 0), 0);
  return { saved: num(read('ucg-salvo')), used: !!shop || stars > 0, money: Math.round(num(shop?.money)), cars: Array.isArray(shop?.cars) ? new Set(shop.cars).size : 1, stars, car: read('ucg-car'), time: num(read('ucg-numeros')?.time) };
}

// O que já está gravado e o que ainda não. Provas, desafios, radares, fugas e compras gravam na hora; o que se roda pela cidade (tally) espera o próximo salvamento.
// rest() = [[chave, valor], ...] que vai junto; at = hora do último salvamento
export function createKeeper(store, tally, rest) {
  let kept = structuredClone(tally), at = store.get('ucg-salvo') || 0;
  return {
    get at() { return at; }, get time() { return tally.time - kept.time; }, get meters() { return tally.meters - kept.meters; },
    save(now = Date.now()) { const ok = [...rest(), ['ucg-numeros', tally], ['ucg-salvo', now]].every(([k, v]) => store.set(k, v) !== false); if (ok) { kept = structuredClone(tally); at = now; } return ok; }, // false = o navegador não gravou
    undo() { Object.assign(tally, structuredClone(kept)); },
  };
}

// O perfil em uso nesta aba. Sem armazenamento no navegador, local = null e o jogo vale só nesta sessão
export const [slot, local] = (() => { try { const n = activeOf(localStorage); return [n, slotBox(localStorage, n)]; } catch { return [1, null]; } })();
