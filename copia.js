// Cópia de segurança: todo o progresso num arquivo só. As configurações ficam de fora, porque são de cada computador
const KEY = /^ucg-(?!config$)[\w@~-]{1,60}$/, parse = text => { try { return JSON.parse(text); } catch { return undefined; } };
const keys = box => Array.from({ length: box.length }, (_, i) => box.key(i)).filter(k => KEY.test(k));

export const pack = (box, day = new Date()) => JSON.stringify({ jogo: 'ucg', dia: day.toISOString(), dados: Object.fromEntries(keys(box).map(k => [k, parse(box.getItem(k))]).filter(([, v]) => v !== undefined)) });

// Lê o texto de um arquivo escolhido. Devolve null se não for uma cópia deste jogo; quem confere cada valor é o próprio jogo, ao abrir
export function unpack(text) {
  const raw = parse(text), day = new Date(raw?.dia); if (raw?.jogo !== 'ucg' || typeof raw.dados !== 'object' || !Number.isFinite(raw.dados?.['ucg-loja']?.money) || isNaN(day)) return null;
  const data = Object.fromEntries(Object.entries(raw.dados).filter(([k]) => KEY.test(k))), shop = data['ucg-loja'];
  return { data, day, money: Math.max(0, Math.round(shop.money)), cars: Array.isArray(shop.cars) ? new Set(shop.cars).size : 1, stars: Object.values(data['ucg-carreira'] ?? {}).reduce((t, v) => t + ([1, 2, 3].includes(v) ? v : 0), 0) };
}

// Troca o progresso inteiro pelo da cópia. Se faltar espaço no meio, devolve tudo como estava e avisa com false
export function restore(box, data) {
  const old = keys(box).map(k => [k, box.getItem(k)]), clear = () => keys(box).forEach(k => box.removeItem(k));
  try { clear(); for (const [k, v] of Object.entries(data)) box.setItem(k, JSON.stringify(v)); return true; }
  catch { clear(); for (const [k, v] of old) box.setItem(k, v); return false; }
}
