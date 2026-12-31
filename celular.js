// O celular de Yan: o aviso pequeno de mensagem nova e a página de conversas. O que cada um diz e quando está em historia.js
import { diz } from './idioma.js';
import { PEOPLE, ME, thread, script } from './historia.js';

const FIRST = 3, GAP = 7, LOUD = 9, PACE = 1100; // segundos até a primeira mensagem e entre uma e outra; aviso completo na tela; ms entre as mensagens de uma conversa
const $ = id => document.getElementById(id), make = (tag, text = '', more) => Object.assign(document.createElement(tag), { textContent: text }, more);

// now() = o que já aconteceu no jogo; ring = o som do aviso; open = abre a página; close = volta ao jogo
export function createPhone({ story, now, ring, open, close }) {
  let coming = null, wait = FIRST, loud = 0, who = null, live = null, timer = 0, since = 0; // live = { chat, pick, n }: a conversa na tela e quantas mensagens dela já apareceram
  const lines = () => script(live.chat, live.pick), whole = () => live.n >= lines().length, at = () => thread(live.chat, live.saved), hint = chat => chat.lines[0]?.[1] ?? diz('Você tem algo a dizer.'), asks = () => whole() && live.pick === null && !!live.chat.ask;
  function face(name, own) { const p = PEOPLE[name] ?? { color: '#e6ff3d' }, i = make('i', p.face ? '' : name[0], { className: 'face' }); i.style.setProperty('--c', p.color); if (p.face) i.append(make('img', '', { src: `retratos/${own ?? p.face}.webp`, alt: '' })); i.setAttribute('aria-hidden', 'true'); return i; }

  function bubble([name, text, own, kind]) {
    if (!name) return make('p', text, { className: 'note' }); // entrou ou saiu do grupo
    const draft = kind === 'draft', p = make('p', '', { className: name === ME ? 'me' : draft ? 'draft' : '' }), s = make('span', kind && !draft ? '' : text); if (kind && !draft) s.append(make('img', '', { src: `retratos/${kind}.jpg`, alt: text, width: 1080, height: 720 }));
    if (name !== ME && name !== who) { const b = make('b', draft ? diz`${name} (não enviada)` : name); b.style.color = PEOPLE[name].color; s.prepend(b); } p.append(face(name, own), s); return p;
  }
  function draw() {
    const list = story.threads(coming), here = live && who === at();
    $('pwho').replaceChildren(...list.map(name => {
      const b = make('button', '', { onclick() { who = name; draw(); keepReading(); } }), old = story.past(name).at(-1), fresh = coming?.from === name && !live?.saved, said = fresh ? hint(coming) : old && script(...old).at(-1)[1], t = make('span', name);
      if (name === who) b.setAttribute('aria-current', 'true'); if (fresh) { b.className = 'new'; b.append(make('em', diz('nova'))); } t.append(make('small', said ?? '')); b.prepend(face(name), t); return b;
    }));
    const past = who ? story.past(who).filter(([c]) => c !== live?.chat).map(p => script(...p)) : [], fresh = here ? lines().slice(0, live.n) : [], all = [...past.flat(), ...fresh];
    $('pwith').textContent = who ?? diz('Mensagens'); $('plog').replaceChildren(...(all.length ? all.map(bubble) : [make('p', diz('Nenhuma mensagem ainda. Elas chegam enquanto você dirige pela cidade.'), { className: 'none' })]));
    const last = all.findLast(l => l[0] && l[0] !== ME), seen = !!last && !!PEOPLE[last[0]].face; $('pface').hidden = !seen; if (seen) { const p = PEOPLE[last[0]], src = `retratos/${last[2] ?? p.face}.webp`; $('pface').style.setProperty('--c', p.color); if ($('pimg').getAttribute('src') !== src) $('pimg').src = src; }
    const act = (text, onclick, more) => make('button', text, { onclick, ...more });
    $('pact').replaceChildren(...(here && !whole() ? [act(diz('Mostrar a próxima'), step, { className: 'quiet' })] : here && asks() ? live.chat.ask.map(([say], i) => act(say, () => answer(i))) : [act(diz('Fechar'), close, { className: 'quiet' })]));
    $('plog').scrollTop = 1e6; // depois dos botões, que encolhem a conversa
    if (!$('pwho').contains(document.activeElement)) $('pact').firstChild.focus({ preventScroll: true }); // quem está com o controle ou o teclado continua no lugar
  }
  function step() { clearTimeout(timer); if (!live || whole()) return; live.n++; settle(); draw(); keepReading(); }
  function keepReading() { clearTimeout(timer); if (live && who === at() && !whole()) timer = setTimeout(step, PACE); }
  // Lida até o fim e sem nada a responder: está guardada. A resposta de Yan guarda na hora em que é escolhida
  function settle() { if (!whole()) return; since = performance.now(); if (!live.chat.ask && !live.saved) keep(0); }
  function keep(i) { const here = who === at(); live.saved = true; if (here) who = at(); story.finish(live.chat, i); coming = null; wait = GAP; ping(); }
  function answer(i) { if (performance.now() - since < 350) return; /* o toque que adiantou a conversa não escolhe a resposta */ live.pick = i; live.n++; keep(i); draw(); keepReading(); }
  function ping(on = false) { $('ping').hidden = !on || !coming; }

  $('ping').addEventListener('click', open);
  return {
    get coming() { return coming; },
    // Um passo por quadro, com o jogo andando. calm = boa hora para avisar: dirigindo pela cidade, sem fuga nem desafio. Na garagem, nunca
    tick(dt, calm) {
      if (!coming && calm && (wait -= dt) <= 0) {
        coming = story.next(now()); wait = 1;
        if (coming) { loud = LOUD; const name = coming.lines[0]?.[0] ?? coming.from, key = make('kbd', document.body.classList.contains('pad') ? 'R3' : 'P'); key.dataset.pad = 'R3'; key.dataset.key = 'P'; $('ping').replaceChildren(face(name), make('span', coming.from), key); $('ping').children[1].append(make('small', hint(coming))); ring(); }
      }
      ping(calm); if (coming && calm) $('ping').classList.toggle('small', (loud -= dt) <= 0);
    },
    show() { // a página abriu
      coming ??= story.next(now()); if (coming && live?.chat !== coming) live = { chat: coming, pick: null, n: Math.min(1, coming.lines.length) }; if (coming) who = coming.from; who ??= story.threads(null)[0] ?? null;
      if (live) settle(); draw(); keepReading();
    },
    hide() { clearTimeout(timer); if (live?.saved) live = null; ping(); }, // a página fechou: o que falta de uma conversa já respondida fica no histórico
    move(d) { const all = [...$('pact').children], i = all.indexOf(document.activeElement); all[(i + d + all.length) % all.length].focus(); },
  };
}
