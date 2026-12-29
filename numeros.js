// Números anônimos de uso, para o painel (pasta painel/): quantas pessoas jogam, até onde chegam, o que trava e o que dá erro. Nada de nome, e-mail,
// endereço ou texto digitado; o código do jogador é sorteado aqui. Só envia na versão do link, e para na hora se a pessoa desligar em Configurações
const PANEL = 'https://noline-painel.giovanni-sguiconde.workers.dev', SITE = 'giovannisguizzardi.github.io'; // endereço do painel, sem barra no fim; vazio = não envia nada
export const STEPS = { abriu: 1, carregou: 2, cidade: 4, largou: 8, terminou: 16, medalha: 32, comprou: 64, chefe: 128 }; // igual a painel/worker.js
const WHO = 'noline-visitante', BEAT = 60_000, IDLE = 180_000, page = typeof document !== 'undefined';
const read = (box, k) => { try { return JSON.parse(box().getItem(k)); } catch { return null; } }, write = (box, k, v) => { try { box().setItem(k, JSON.stringify(v)); return true; } catch { return false; } }, mine = () => localStorage, tab = () => sessionStorage;
const active = page && !!PANEL && location.hostname === SITE && !new URLSearchParams(location.search).has('demo');
export const usual = page && !navigator.globalPrivacyControl; // quem pediu ao navegador para não ser contado já começa desligado
let on = active && (read(mine, 'ucg-config')?.stats ?? usual), me = null, about = () => ({}), timer = 0, going = false;
export let firstTime = false; // primeira visita: a tela inicial avisa

// O texto de um erro, sem endereços completos: basta o arquivo e a linha
export const plain = e => { const s = String(e?.message ?? e), at = String(e?.stack ?? '').match(/[^/\s(]+\.m?js[^\s)]*:\d+:\d+/)?.[0] ?? ''; return `${s}${at ? ` (${at})` : ''}`.replace(/(?:https?|blob|file):\/*[^\s)]*\/([^/\s)]*)/g, '$1').replace(/\?[^:\s)]*/g, '').replace(/\s+/g, ' ').slice(0, 160); };
export function machine(ua) {
  const first = (list, or) => list.find(([, re]) => re.test(ua))?.[0] ?? or;
  return { browser: first([['Edge', /Edg/], ['Opera', /OPR/], ['Firefox', /Firefox|FxiOS/], ['Chrome', /Chrome|CriOS/], ['Safari', /Safari/]], 'Outro'), os: first([['Android', /Android/], ['iOS', /iPhone|iPad/], ['Windows', /Windows/], ['ChromeOS', /CrOS/], ['Mac', /Mac OS/], ['Linux', /Linux/]], 'Outro') };
}

function begin() {
  let who = read(mine, WHO); if (typeof who !== 'string') { who = crypto.randomUUID(); firstTime = true; write(mine, WHO, who); }
  const old = read(tab, WHO); me = old?.player === who && Date.now() - old.at < 1_800_000 ? old : { id: crypto.randomUUID(), player: who, secs: 0, steps: 1, next: 0, events: [], errors: [] }; // recarregar a página continua a mesma visita
}
// Tempo de jogo: só com a página à vista e alguém mexendo
let last = page ? performance.now() : 0, touched = last, frames = 0, spent = 0; const touch = () => { touched = performance.now(); };
function count() { const now = performance.now(); if (me && !document.hidden && now - touched < IDLE) me.secs += (now - last) / 1000; last = now; }
export function driving(dt, moving) { if (moving) touch(); if (dt < 0.5) { frames++; spent += dt; } } // a cada quadro na rua ou na pista

function pack() {
  count(); if (spent > 10) me.fps = frames / spent; Object.assign(me, about()); me.at = Date.now(); write(tab, WHO, me);
  const { id, player, secs, steps, fps, load, stars, car, quality, pad, block, events } = me; return JSON.stringify({ id, player, secs, steps, fps, load, stars, car, quality, pad, block, phone: matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches, lang: document.documentElement.lang.slice(0, 2), ...machine(navigator.userAgent), events: events.slice(0, 40) });
}
async function send() { // o que não chegou fica na fila para a próxima; o painel ignora repetidos
  if (!on || going) return; going = true; const body = pack(), n = Math.min(40, me.events.length), upTo = me.events[n - 1]?.n;
  try { const r = await fetch(PANEL + '/n', { method: 'POST', body, keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer' }); if (r.ok || r.status === 400) { me.events = me.events.filter(e => e.n > upTo); write(tab, WHO, me); } } catch { /* sem internet ou bloqueado: o jogo segue igual */ }
  going = false;
}
const soon = () => { clearTimeout(timer); timer = setTimeout(send, 2000); };
export function step(name) { if (on && !(me.steps & STEPS[name])) { me.steps |= STEPS[name]; soon(); } }
export function note(kind, what, value = 0, car) { if (!on || me.next >= 1000) return; me.events.push({ n: me.next++, kind, what: String(what), value: Math.round(+value), car }); if (me.events.length > 200) me.events.shift(); soon(); }
export function loaded(tell) { about = tell; if (!on) return; me.load ??= performance.now() / 1000; step('carregou'); }
export function allow(yes) { // Configurações: desligar apaga também o código
  if (!active || yes === on) return; on = yes; if (yes) { begin(); firstTime = false; count(); me.steps |= STEPS.carregou; soon(); } else { clearTimeout(timer); me = null; try { localStorage.removeItem(WHO); sessionStorage.removeItem(WHO); } catch { /* sem armazenamento */ } }
}
function fault(e, file) { // cada erro conta uma vez por visita; os de extensões do navegador não são do jogo
  if (!on || /-extension:/.test(`${file ?? ''} ${e?.stack ?? ''}`) || e?.name === 'AbortError') return; const what = plain(e); if (me.errors.length < 8 && !me.errors.includes(what)) { me.errors.push(what); note('erro', what); }
}
if (active) {
  if (on) { begin(); soon(); }
  addEventListener('error', e => { if (e.error || e.message) fault(e.error ?? e.message, e.filename); }); addEventListener('unhandledrejection', e => fault(e.reason));
  const say = console.error; console.error = (...a) => { fault(a.find(x => x instanceof Error) ?? a.join(' ')); say.apply(console, a); };
  addEventListener('barrado', e => { if (on) { me.block = e.detail; soon(); } }); // aviso do começo do index.html
  for (const k of ['pointerdown', 'pointermove', 'keydown', 'wheel']) addEventListener(k, touch, { passive: true, capture: true });
  setInterval(() => { if (on && !document.hidden && performance.now() - touched < IDLE) send(); }, BEAT);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) return void (last = performance.now()); if (!on) return; const now = performance.now(); if (now - touched < IDLE) me.secs += (now - last) / 1000; last = now; navigator.sendBeacon?.(PANEL + '/n', pack()); });
}
