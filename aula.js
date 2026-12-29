// Aula da primeira corrida: o que dizer a cada instante. Lógica pura, testada em corrida.test.mjs
import { diz } from './idioma.js';
export const LESSON = 'porto-corrida'; // vale até a primeira medalha nela
const CORNERS = 6; // curvas com instrução completa; depois vêm nitro e rivais, e a aula acaba

// w = seu carro; n = curvas já feitas; ahead = metros até o rival da frente (Infinity = nenhum); pad = joga com controle
export function lesson(w, { clock, n, ahead = Infinity, pad = false }) {
  if (clock < 0) return pad ? diz('Gatilho direito acelera, esquerdo freia. Siga a faixa no chão') : diz('W acelera, S freia, A e D viram. Siga a faixa no chão');
  const { N, ds, ideal, corners } = w.track, k = w.corner, left = Math.min(...corners.map(c => (c.apex - w.s + N) % N)) * ds; // metros até o próximo ápice
  if (n < CORNERS) {
    if (k && k.dev !== null) return diz('Agora acelere forte e deixe o carro abrir');
    const v = ideal.v[Math.round(w.s + 1 + w.vx * 0.12 / ds) % N];
    if (w.vx > v * 1.015 + 0.3) return left < 28 ? diz('Freie mais um pouco') : diz('Freie agora, com o carro reto');
    if (left < 32) return diz('Solte o freio e encoste por dentro da curva');
    return left < 130 ? diz('Curva chegando. Freie quando a faixa ficar vermelha') : diz('Acelere fundo e siga a faixa');
  }
  if (n < CORNERS + 3) return k ? null : pad ? diz('Curva bem feita enche o nitro. Segure A na reta') : diz('Curva bem feita enche o nitro. Segure Shift na reta');
  if (n < CORNERS + 7 && ahead < 40) return diz('Cole atrás dele. Com pressão, rival erra');
  return null;
}
