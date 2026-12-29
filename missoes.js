// Missões: o que fazer agora, por quê, e quanto falta. Lógica pura, testada em missoes.test.mjs
import { EVENTS, HIGHWAYS, MEDALS, goals, venue, stars, region, isOpen } from './cidade.js';
import { BOSSES } from './corrida.js';
import { LESSON } from './aula.js';

const FINAL = EVENTS.find(e => e.id === 'final'), CHIEFS = EVENTS.filter(e => e.boss && e !== FINAL), chiefOf = e => CHIEFS.find(c => region(c).includes(e));
const many = (n, one, more) => `${n} ${n === 1 ? one : more}`, lacks = n => n === 1 ? 'Falta' : 'Faltam';
export const CROWNS = [...CHIEFS, FINAL]; // depois da carreira, cada chefe volta mais forte: vencer de novo vale uma coroa
export const beaten = done => CHIEFS.filter(e => done[e.id]).length;
// Nível dos rivais, 1 a 5: sobe com o número de provas com medalha, de qualquer cor. Buscar ouro não deixa ninguém mais forte
const STEPS = [6, 14, 26, 40], medals = done => EVENTS.filter(e => done[e.id]).length;
export const tierOf = done => 1 + STEPS.filter(n => medals(done) >= n).length;
export const toNext = done => { const n = STEPS.find(n => n > medals(done)); return n ? n - medals(done) : 0; };

// Os grupos da lista: a região vem com o chefe no fim, porque é ele que ela abre
export const GROUPS = [
  ...CHIEFS.map(c => ({ name: venue(c.track).name, main: true, events: [...region(c), c] })).sort((a, b) => Math.min(...a.events.map(e => EVENTS.indexOf(e))) - Math.min(...b.events.map(e => EVENTS.indexOf(e)))),
  { name: 'Final da carreira', main: true, events: [FINAL] },
  { name: 'Rodovias', events: EVENTS.filter(e => HIGHWAYS[e.track]) },
  { name: 'Desafios de curva', events: EVENTS.filter(e => e.type === 'curve') },
  { name: 'Provas na chuva', events: EVENTS.filter(e => e.rain) },
  { name: 'Arrancadas', events: EVENTS.filter(e => e.type === 'drag') },
];

// A próxima missão: a aula, a final, um chefe à espera, os eventos que abrem chefes, os extras e, no fim, as medalhas que dá para melhorar
export function nextMission(done, crowns) {
  const open = EVENTS.filter(e => isOpen(e, done)), left = open.filter(e => !done[e.id]);
  return left.find(e => e.id === LESSON) ?? left.find(e => e === FINAL) ?? left.find(e => e.boss) ?? left.find(chiefOf) ?? left[0]
    ?? (done.final && crowns ? CROWNS.find(e => !crowns.has(e.id)) : null)
    ?? open.filter(e => done[e.id] < 3).sort((a, b) => done[a.id] - done[b.id])[0] ?? null;
}

// Como se ganha
export const how = e => e.boss ? 'Só a vitória vale' : { race: 'Chegue entre os três primeiros', drag: 'Chegue entre os três primeiros', time: 'Faça uma volta dentro do tempo' }[e.type] ?? `Tire nota ${goals(e)[0]} ou mais nas curvas`;
// Por que ir: o que essa missão abre
export function why(e, done) {
  if (done.final && e.boss) return e === FINAL ? 'Os três últimos chefes voltaram mais fortes. A coroa da cidade está em jogo.' : `${BOSSES[e.boss].name} voltou mais forte e quer a revanche. Vencer vale uma coroa.`;
  if (e === FINAL) return 'Os nove chefes caíram. Esta corrida fecha a carreira.';
  if (e.boss) return `${BOSSES[e.boss].name} está esperando você. ${many(beaten(done), 'chefe vencido', 'chefes vencidos')} de ${CHIEFS.length}.`;
  if (done[e.id]) return `Você tem ${MEDALS[done[e.id]].toLowerCase()}. Uma medalha melhor dá mais estrelas, e as estrelas abrem eventos.`;
  if (e.id === LESSON) return 'Uma medalha aqui começa a carreira e paga a sua primeira peça.';
  const c = chiefOf(e); if (!c) return 'Cada medalha dá estrelas, e as estrelas abrem eventos.';
  const n = region(c).filter(o => o !== e && !done[o.id]).length, who = `o duelo com ${BOSSES[c.boss].name}, chefe daqui`;
  return n ? `Depois desta, ${lacks(n).toLowerCase()} ${many(n, 'evento', 'eventos')} para abrir ${who}.` : `É a última que falta para abrir ${who}.`;
}
// O que falta para um evento fechado abrir
export function lock(e, done) {
  if (isOpen(e, done)) return ''; if (!e.boss) { const n = e.need - stars(done); return `${lacks(n)} ${many(n, 'estrela', 'estrelas')}`; }
  const n = region(e).filter(o => !done[o.id]).length; return `${lacks(n)} ${e === FINAL ? many(n, 'chefe', 'chefes') : many(n, 'evento', 'eventos')}`;
}
// O caminho da carreira, em três passos: [nome, andamento, feito]
export const path = (done, crowns) => [['Primeira corrida', '', !!done[LESSON]], ['Vencer os nove chefes', `${beaten(done)} de ${CHIEFS.length}`, beaten(done) === CHIEFS.length], ['A Última Volta', '', !!done.final], ...(done.final && crowns ? [['Revanches', `${crowns.size} de ${CROWNS.length} coroas`, crowns.size >= CROWNS.length]] : [])];
