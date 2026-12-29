// Idioma do jogo: português, inglês ou espanhol. Todo texto nasce em português no código, dentro de diz('...') ou diz`... ${valor}`, e a frase em
// português é a chave da tradução em textos.js. Quem escolhe o idioma é o começo do index.html, que o deixa em <html lang>
export const lang = typeof document === 'undefined' ? 'pt' : document.documentElement.lang.slice(0, 2);
export const LOCALE = { pt: 'pt-BR', en: 'en-US', es: 'es-AR' }[lang] ?? 'pt-BR', COMMA = lang === 'en' ? '.' : ',';
const at = ['en', 'es'].indexOf(lang), book = at < 0 ? {} : (await import('./textos.js')).default;

// Os valores entram como {0}, {1}... porque a ordem muda de um idioma para o outro
export function diz(text, ...values) {
  const key = typeof text === 'string' ? text : text.reduce((s, part, i) => `${s}{${i - 1}}${part}`), to = book[key]?.[at] ?? key;
  return values.length ? to.replace(/\{(\d)\}/g, (_, i) => values[i]) : to;
}
export const nth = n => lang === 'en' ? n + (['st', 'nd', 'rd'][n - 1] ?? 'th') : lang === 'es' ? `${n}.º` : `${n}º`; // colocação: vai só até 4º

// A página pronta: troca os textos e as etiquetas que já vêm no index.html. Nos créditos, "de Fulano" vale para todos sem uma linha de tradução para cada um
const LABELS = ['aria-label', 'title', 'data-pad'], by = { en: ', by ', es: ', de ' }[lang];
export const htmlKey = s => s.replace(/\s+/g, ' ').trim();
if (at >= 0) {
  const say = s => { const key = htmlKey(s), to = diz(key); return key && to !== key ? s.match(/^\s*/)[0] + to + s.match(/\s*$/)[0] : s; }, walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), list = document.getElementById('clist');
  for (let n; (n = walk.nextNode());) {
    if (n.parentNode.closest('script, style')) continue;
    if (list.contains(n) && /^(, de|, ©) /.test(n.data)) n.data = n.data.replace(/^, de /, by).replace(/\(([^)]*)\)/, (_, s) => `(${diz(s)})`); else n.data = say(n.data);
  }
  for (const k of LABELS) for (const e of document.querySelectorAll(`body [${k}]`)) e.setAttribute(k, say(e.getAttribute(k)));
}
