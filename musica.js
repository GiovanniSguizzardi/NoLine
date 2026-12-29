// Faixas da garagem: gravações de verdade em sons/musica, niveladas para o mesmo volume. Autores e licença nos créditos (index.html)
export const TRACKS = [['Autonymous', 'Beat Mekanik'], ['Only Now', 'Beat Mekanik'], ['A Step Closer', 'Darkfluxx'], ['Thinking Out Loud', 'Kevin MacLeod']]
  .map(([title, by]) => ({ name: `${title} · ${by}`, file: `sons/musica/${title.toLowerCase().replaceAll(' ', '-')}.ogg` }));

// O navegador lê a faixa aos poucos, só quando ela toca: inteira na memória, cada uma ocuparia uns 80 MB
export function createMusic(ctx, to) {
  const out = ctx.createGain(), tape = new Audio(); out.gain.value = 0; out.connect(to); tape.preload = 'none'; ctx.createMediaElementSource(tape).connect(out);
  let k = 0, on = false, rest = 0;
  const play = () => { clearTimeout(rest); if (tape.paused) tape.play().catch(e => { if (e.name !== 'AbortError') console.error('sem a música ' + TRACKS[k].name, e); }); };
  const pick = i => { k = (i + TRACKS.length) % TRACKS.length; tape.src = TRACKS[k].file; if (on) play(); };
  tape.addEventListener('ended', () => pick(k + 1)); pick(0);
  return {
    pick, get track() { return k; },
    // Some aos poucos e para; ao voltar, continua de onde estava
    level(v) { on = v > 0; out.gain.setTargetAtTime(v, ctx.currentTime, 0.04); if (on) play(); else { clearTimeout(rest); rest = setTimeout(() => tape.pause(), 300); } },
  };
}
