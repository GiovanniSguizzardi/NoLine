// Só na versão do link (publicar.py): o jogo pede os arquivos de sempre, e aqui eles vêm da forma comprimida
{
  const plain = window.fetch.bind(window), RATE = 44100;
  const engine = async u => { // motor em ogg → o mesmo WAV de 16 bits que audio.js espera
    const r = await plain(u.href.replace(/\.wav$/, '.ogg')); if (!r.ok) return r;
    const x = (await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await r.arrayBuffer())).getChannelData(0), out = new Int16Array(22 + x.length); for (let i = 0; i < x.length; i++) out[22 + i] = Math.max(-1, Math.min(1, x[i])) * 32767;
    return new Response(out.buffer);
  };
  window.fetch = async (what, how) => {
    const u = new URL(what.url ?? what, location.href); if (u.origin !== location.origin) return plain(what, how);
    if (/\/motor-[^/]*\.wav$/.test(u.pathname)) return engine(u);
    if (!/\.(glb|bin|json|fbx)$/.test(u.pathname)) return plain(what, how);
    u.pathname += '.z'; const r = await plain(u); return r.ok ? new Response(r.body.pipeThrough(new DecompressionStream('gzip'))) : r;
  };
}
