// Missões: o que fazer agora, por quê, e quanto falta. Lógica pura, testada em missoes.test.mjs
import { diz } from './idioma.js';
import { EVENTS, HIGHWAYS, MEDALS, goals, venue, stars, region, isOpen } from './cidade.js';
import { BOSSES } from './corrida.js';
import { LESSON } from './aula.js';

const FINAL = EVENTS.find(e => e.id === 'final'), CHIEFS = EVENTS.filter(e => e.boss && e !== FINAL), chiefOf = e => CHIEFS.find(c => region(c).includes(e));
const many = (n, one, more) => `${n} ${n === 1 ? one : more}`, lacks = n => n === 1 ? diz('Falta') : diz('Faltam');
export const CROWNS = [...CHIEFS, FINAL]; // depois da carreira, cada chefe volta mais forte: vencer de novo vale uma coroa
export const beaten = done => CHIEFS.filter(e => done[e.id]).length;
// Nível dos rivais, 1 a 5: sobe com o número de provas com medalha, de qualquer cor. Buscar ouro não deixa ninguém mais forte
const STEPS = [6, 14, 26, 40], medals = done => EVENTS.filter(e => done[e.id]).length;
export const tierOf = done => 1 + STEPS.filter(n => medals(done) >= n).length;
export const toNext = done => { const n = STEPS.find(n => n > medals(done)); return n ? n - medals(done) : 0; };

// Os grupos da lista: a região vem com o chefe no fim, porque é ele que ela abre
export const GROUPS = [
  ...CHIEFS.map(c => ({ name: venue(c.track).name, main: true, events: [...region(c), c] })).sort((a, b) => Math.min(...a.events.map(e => EVENTS.indexOf(e))) - Math.min(...b.events.map(e => EVENTS.indexOf(e)))),
  { name: diz('Final da carreira'), main: true, events: [FINAL] },
  { name: diz('Autódromo'), events: EVENTS.filter(e => e.track === 'autodromo') },
  { name: diz('Rodovias'), events: EVENTS.filter(e => HIGHWAYS[e.track]) },
  { name: diz('Desafios de curva'), events: EVENTS.filter(e => e.type === 'curve') },
  { name: diz('Provas na chuva'), events: EVENTS.filter(e => e.rain) },
  { name: diz('Arrancadas'), events: EVENTS.filter(e => e.type === 'drag') },
];

// Fora dos circuitos (rodovia, chuva, arrancada...) nada abre chefe. Sem isto, quem só segue a seta chega à final sem ver nenhuma: a cada quatro provas de circuito entra uma dessas, do grupo menos visto
const EXTRAS = GROUPS.filter(g => !g.main), count = (list, done) => list.filter(e => done[e.id]).length, MAIN = EVENTS.filter(e => !e.boss && chiefOf(e));
const variety = (left, done) => count(EXTRAS.flatMap(g => g.events), done) >= Math.floor(count(MAIN, done) / 4) ? null
  : EXTRAS.map(g => [left.find(e => g.events.includes(e)), count(g.events, done)]).filter(p => p[0]).sort((a, b) => a[1] - b[1] || a[0].need - b[0].need)[0]?.[0];

// A próxima missão: a aula, a final, um chefe à espera, os eventos que abrem chefes, os extras e, no fim, as medalhas que dá para melhorar
export function nextMission(done, crowns) {
  const open = EVENTS.filter(e => isOpen(e, done)), left = open.filter(e => !done[e.id]);
  return left.find(e => e.id === LESSON) ?? left.find(e => e === FINAL) ?? left.find(e => e.boss) ?? variety(left, done) ?? left.find(chiefOf) ?? left[0]
    ?? (done.final && crowns ? CROWNS.find(e => !crowns.has(e.id)) : null)
    ?? open.filter(e => done[e.id] < 3).sort((a, b) => done[a.id] - done[b.id])[0] ?? null;
}

// Como se ganha
export const how = e => e.boss ? diz('Só a vitória vale') : { race: diz('Chegue entre os três primeiros'), drag: diz('Chegue entre os três primeiros'), time: diz('Faça uma volta dentro do tempo') }[e.type] ?? diz`Tire nota ${goals(e)[0]} ou mais nas curvas`;
// Por que ir: o que essa missão abre
export function why(e, done) {
  if (done.final && e.boss) return e === FINAL ? diz('Os três últimos chefes voltaram mais fortes. A coroa da cidade está em jogo.') : diz`${BOSSES[e.boss].name} voltou mais forte e quer a revanche. Vencer vale uma coroa.`;
  if (e === FINAL) return diz('Os nove chefes caíram. Esta corrida fecha a carreira.');
  if (e.boss) return diz`${BOSSES[e.boss].name} está esperando você. ${many(beaten(done), diz('chefe vencido'), diz('chefes vencidos'))} de ${CHIEFS.length}.`;
  if (done[e.id]) return diz`Você tem ${MEDALS[done[e.id]].toLowerCase()}. Uma medalha melhor dá mais estrelas, e as estrelas abrem eventos.`;
  if (e.id === LESSON) return diz('Uma medalha aqui começa a carreira e paga a sua primeira peça.');
  const c = chiefOf(e); if (!c) return diz('Uma prova diferente, para variar. A medalha dá estrelas, e as estrelas abrem eventos.');
  const n = region(c).filter(o => o !== e && !done[o.id]).length, who = diz`o duelo com ${BOSSES[c.boss].name}, chefe daqui`;
  return n ? diz`Depois desta, ${lacks(n).toLowerCase()} ${many(n, diz('evento'), diz('eventos'))} para abrir ${who}.` : diz`É a última que falta para abrir ${who}.`;
}
// O que falta para um evento fechado abrir
export function lock(e, done) {
  if (isOpen(e, done)) return ''; if (!e.boss) { const n = e.need - stars(done); return `${lacks(n)} ${many(n, diz('estrela'), diz('estrelas'))}`; }
  const n = region(e).filter(o => !done[o.id]).length; return `${lacks(n)} ${e === FINAL ? many(n, diz('chefe'), diz('chefes')) : many(n, diz('evento'), diz('eventos'))}`;
}
// O caminho da carreira, em três passos: [nome, andamento, feito]
export const path = (done, crowns) => [[diz('Primeira corrida'), '', !!done[LESSON]], [diz('Vencer os nove chefes'), diz`${beaten(done)} de ${CHIEFS.length}`, beaten(done) === CHIEFS.length], [diz('A Última Volta'), '', !!done.final], ...(done.final && crowns ? [[diz('Revanches'), diz`${crowns.size} de ${CROWNS.length} coroas`, crowns.size >= CROWNS.length]] : [])];
