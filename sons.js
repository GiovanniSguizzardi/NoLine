// Gravações de sons/cidade: laços e sons soltos. Nada aqui é gerado: autores e licenças estão nos créditos (index.html)
const PAD = 0.1; // folga nas pontas de cada laço: só o miolo repete
export function createBank(ctx) {
  const kept = {}, last = {};
  const open = name => fetch(`sons/cidade/${name}.ogg`).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b)).catch(e => { console.error('sem o som ' + name, e); return null; });
  const get = name => kept[name] ??= open(name).then(b => { if (!b) delete kept[name]; return b; });
  const source = (buffer, to, rate) => { const n = ctx.createBufferSource(); n.buffer = buffer; n.playbackRate.value = rate; n.connect(to); return n; };
  return {
    get,
    // Laço contínuo. O fundo da cidade é pesado na memória: stop() solta tudo, e um novo loop() lê o arquivo de novo
    loop(name, to) {
      const h = { node: null, gone: false, rate: 1, speed(v) { h.rate = v; h.node?.playbackRate.setTargetAtTime(v, ctx.currentTime, 0.04); }, stop() { h.gone = true; h.node?.stop(); h.node?.disconnect(); h.node = null; } };
      open(name).then(b => { if (!b || h.gone) return; const n = h.node = source(b, to, h.rate); n.loop = true; n.loopStart = PAD; n.loopEnd = b.duration - PAD; n.start(0, PAD + Math.random() * (b.duration - 2 * PAD)); });
      return h;
    },
    // Som solto. Com vários nomes, sorteia sem repetir o último. keep = fica na memória, para os que têm de sair na hora
    shot(names, to, { gain = 1, rate = 1, keep = true } = {}) {
      const all = [names].flat(), pool = all.length > 1 ? all.filter(n => n !== last[all[0]]) : all, name = last[all[0]] = pool[Math.floor(Math.random() * pool.length)], g = ctx.createGain(); g.gain.value = gain; g.connect(to);
      (keep ? get : open)(name).then(b => { if (!b) return g.disconnect(); const n = source(b, g, rate); n.onended = () => g.disconnect(); n.start(); }); return g;
    },
  };
}
