// Câmbio manual (sem tela nem jogo). Só vale para o jogador e só quando ligado em Configurações: no automático nada disto entra na conta
import { GEARS } from './arrancada.js';
import { clamp } from './sim.js';
// top = quanto as marchas deste carro esticam. rev = 0 a 1 do giro máximo daquela marcha
const rev = (gear, v, top) => Math.abs(v) / (GEARS[gear - 1] * top);
// Quanto da força do motor passa: fraco com a marcha alta demais, nada no corte de giro e 4% a mais no ponto certo, que o automático nunca tem
export function pull(gear, v, top) {
  if (v < 0.5) return 1; const r = rev(gear, v, top);
  return (gear === 1 ? 1 : clamp(0.3 + 0.7 * (r - 0.2) / 0.35, 0.3, 1)) * (gear === GEARS.length ? 1 : clamp((1 - r) / 0.025, 0, 1)) * (r > 0.72 && r < 0.97 ? 1.04 : 1);
}
// d = +1 sobe, -1 reduz. Reduzir cedo demais estouraria o motor: a marcha não entra
export const shift = (gear, d, v, top) => { const to = clamp(gear + d, 1, GEARS.length); return d < 0 && rev(to, v, top) > 1 ? gear : to; };
// Luz de troca: 'up' na hora de subir, 'cut' no corte
export const hint = (gear, v, top) => { const r = rev(gear, v, top); return gear === GEARS.length ? '' : r > 0.97 ? 'cut' : r > 0.85 ? 'up' : ''; };
