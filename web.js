// Só na versão do link (publicar.py): o jogo pede os arquivos de sempre, e aqui eles vêm da forma comprimida
{
  const plain = window.fetch.bind(window), RATE = 44100;
  const engine = async u => { // motor em ogg → o mesmo WAV de 16 bits que audio.js espera
    const r = await plain(u.href.replace(/\.wav$/, '.ogg')); if (!r.ok) return r;
    const x = (await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await r.arrayBuffer())).getChannelData(0), out = new Int16Array(22 + x.length); for (let i = 0; i < x.length; i++) out[22 + i] = Math.max(-1, Math.min(1, x[i])) * 32767;
    return new Response(out.buffer);
  };
  const unpack = async r => { // o contrário de pack(), em publicar.py
    const all = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(all).getUint32(0, true), jobs = JSON.parse(new TextDecoder().decode(new Uint8Array(all, 4, n))), glb = all.slice(4 + n), b = new Uint8Array(glb), out = new DataView(glb);
    for (const [at, count, c, step, e, w] of jobs) {
      const total = count * c, row = c * w, z = new Uint8Array(total * w), size = 2 ** (e ?? 0);
      for (let i = 0; i < count; i++) z.set(b.subarray(at + i * step, at + i * step + row), i * row);
      for (let k = 0; k < c; k++) for (let i = 0, v = 0; i < count; i++) {
        let u = 0; for (let q = 0; q < w; q++) u |= z[q * total + k * count + i] << 8 * q;
        v = v + (u >>> 1 ^ -(u & 1)) | 0; const p = at + i * step + k * w;
        if (e !== null) out.setFloat32(p, v * size, true); else if (w === 2) out.setUint16(p, v, true); else out.setUint32(p, v, true);
      }
    }
    return new Response(glb);
  };
  window.fetch = async (what, how) => {
    const u = new URL(what.url ?? what, location.href); if (u.origin !== location.origin) return plain(what, how);
    if (/\/motor-[^/]*\.wav$/.test(u.pathname)) return engine(u);
    if (!/\.(glb|bin|json|fbx)$/.test(u.pathname)) return plain(what, how);
    u.pathname += '.z'; const r = await plain(u); return !r.ok ? r : /\.(glb|bin)\.z$/.test(u.pathname) ? unpack(r) : new Response(r.body.pipeThrough(new DecompressionStream('gzip')));
  };
}
