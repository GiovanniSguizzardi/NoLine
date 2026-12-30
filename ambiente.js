// Som do lugar: cada região tem um fundo contínuo e alguns sons soltos de vez em quando. Tudo gravação de verdade (sons.js); música continua só na garagem.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// echo = quanto a rua devolve o som do carro; posts = quanto o vento bate em postes e fachadas ao passar
export const BEDS = {
  'Bairro do Neon': { city: 0.6, neon: 1, echo: 0.42, posts: 1, shots: ['siren', 'dog'] },
  Centro: { city: 1, echo: 0.6, posts: 1, shots: ['siren'] },
  Porto: { city: 0.45, machine: 0.15, echo: 0.35, posts: 0.7, shots: ['ship', 'clank', 'gull'] },
  Orla: { city: 0.12, echo: 0.1, posts: 0.35, shots: ['ship', 'gull'] },
  Serra: { night: 1, leaves: 1, echo: 0.14, posts: 0.25, shots: ['owl', 'owl', 'dog'] },
  'Centro Histórico': { crowd: 1, night: 0.22, echo: 0.5, posts: 0.9, shots: ['bell', 'bell', 'dog'] },
  Chinatown: { market: 1, neon: 0.6, city: 0.3, echo: 0.62, posts: 1, shots: ['talk', 'talk', 'steam', 'siren'] },
  'Zona Industrial': { machine: 0.55, echo: 0.48, posts: 0.8, shots: ['clank', 'steam', 'dog'] },
  Autódromo: { night: 0.7, leaves: 0.4, rush: 0.2, echo: 0.2, posts: 0.4, shots: ['owl', 'dog'] },
  'Via Expressa': { rush: 1, echo: 0.16, posts: 0.7, shots: [] },
};
// Cada fundo: [arquivo, volume]. Cada som solto: [arquivos, volume, eco da rua]
const SOUND = { city: ['cidade', 0.4], neon: ['neon', 0.15], machine: ['fabrica', 0.5], night: ['grilos', 0.28], leaves: ['folhas', 0.2], crowd: ['gente', 0.36], market: ['feira', 0.36], rush: ['rodovia', 0.65], sea: ['mar', 0.95], rain: ['chuva', 0.32], roof: ['teto', 0.29] };
const SHOTS = { siren: [['longe-sirene1', 'longe-sirene2'], 0.09, 0.5], bell: [['sino'], 0.22, 0.35], ship: [['navio1', 'navio2'], 0.22, 0.5], owl: [['coruja1', 'coruja2'], 0.12, 0.6], birds: [['passaros1', 'passaros2', 'passaros3'], 0.16, 0.3], clank: [['metal1', 'metal2', 'metal3'], 0.24, 0.8], steam: [['vapor1', 'vapor2', 'vapor3'], 0.16, 0.4], dog: [['cao1', 'cao2', 'cao3'], 0.12, 0.8], gull: [['gaivota1', 'gaivota2'], 0.1, 0.3], talk: [['conversa1', 'conversa2'], 0.14, 0.4] };
const NAMES = Object.keys(SOUND), CHURCH = [-343, 250], DRY = ['dog', 'gull', 'talk']; // com chuva, bicho e gente se abrigam
// O mar e os grilos chegam aos poucos: dependem da distância, não só do nome do bairro
// Chuva cala os grilos e quase esvazia a calçada; debaixo de teto ela fica lá fora, abafada
export function mixAt(where, x, z, { rain = 0, roof = '', late = 0, dawn = 0 } = {}) {
  const b = BEDS[where], m = Object.fromEntries(NAMES.map(n => [n, b[n] ?? 0]));
  m.sea = clamp((-260 - z) / 260, 0, 1); m.night = Math.max(m.night, clamp((z - 560) / 200, 0, 1) * (where === 'Via Expressa' ? 0.5 : 1));
  m.night = Math.max(m.night, 0.3 * late); m.city *= 1 - 0.55 * late; m.crowd *= 1 - 0.9 * late; m.market *= 1 - 0.9 * late; m.rush *= 1 - 0.5 * late; // madrugada: a cidade dorme
  const over = { 'túnel': 0.12, viaduto: 0.5 }[roof] ?? 1; m.night *= 1 - Math.min(1, rain * 2); m.crowd *= 1 - 0.7 * rain; m.market *= 1 - 0.7 * rain; m.rain = rain * over; m.roof = rain * (roof ? 0 : 1);
  const shots = b.shots.filter(s => rain < 0.3 && late < 0.8 || !DRY.includes(s) || s === 'dog' && rain < 0.3);
  return { ...m, muffled: over < 1, tunnel: roof === 'túnel', echo: roof === 'túnel' ? 0.75 : b.echo, posts: b.posts, shots: dawn > 0.4 && rain < 0.15 && roof !== 'túnel' ? [...shots, 'birds', 'birds'] : shots };
}
// De que lado se ouve algo que está em (dx, dz) para quem olha na direção h: -1 esquerda, 1 direita
export const panTo = (dx, dz, h) => -(dx * Math.cos(h) - dz * Math.sin(h)) / (Math.hypot(dx, dz) || 1);

export function createAmbience(ctx, out, echo, bank) {
  const t0 = () => ctx.currentTime, all = ctx.createGain(); all.connect(out);
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  const low = (f, to) => { const b = ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = f; b.Q.value = 0.4; b.connect(to); return b; };
  const pan = (v, to) => { const p = ctx.createStereoPanner(); p.pan.value = v; p.connect(to); return p; };
  const veil = low(16000, all), sea = pan(0, all), bed = Object.fromEntries(NAMES.map(n => [n, { g: gain(0, n === 'rain' ? veil : n === 'sea' ? sea : all), loop: null, quiet: 0 }]));
  // Só fica aberto o que se ouve: 30 s calado e a gravação sai da memória
  function level(n, v, t, ease) {
    const b = bed[n]; b.g.gain.setTargetAtTime(v * SOUND[n][1], t, ease);
    if (v > 0.004) { b.quiet = t; b.loop ??= bank.loop(SOUND[n][0], b.g); } else if (b.loop && t > b.quiet + 30) { b.loop.stop(); b.loop = null; }
  }
  // Som solto, com direção e o eco da rua
  function shot(name, p, near = 1) { const [files, v, wet] = SHOTS[name], g = gain(near, pan(clamp(p, -0.9, 0.9), all)); g.connect(gain(wet, echo)); bank.shot(files, g, { gain: v * (0.75 + 0.5 * Math.random()), rate: name === 'bell' ? 1 : 0.94 + 0.12 * Math.random(), keep: false }); }
  let next = t0() + 5, here = null;
  return {
    shot,
    // Trovão: um raio perto estala; longe, só rola
    thunder(near) {
      if (!here) return; const g = pan(Math.random() * 1.2 - 0.6, low(here.muffled ? 500 : 1200 + 14000 * near, all)); g.connect(gain(0.5, echo));
      bank.shot(near > 0.5 ? ['trovao-perto1', 'trovao-perto2'] : ['trovao-longe1', 'trovao-longe2'], g, { gain: (0.4 + 0.4 * near) * (here.muffled ? 0.55 : 1), rate: 0.9 + 0.2 * Math.random(), keep: false });
    },
    // place = { where, x, z, h } ou null (garagem e pausa: silêncio). Correndo, o vento e o motor cobrem parte do lugar
    update(place, speed) {
      const m = here = place && mixAt(place.where, place.x, place.z, place), t = t0(), slow = m ? 1 / (1 + (speed / 38) ** 2) : 0;
      for (const n of NAMES) level(n, m ? m[n] * (n === 'rain' ? 0.65 + 0.35 * slow : 0.3 + 0.7 * slow) : 0, t, !m ? 0.08 : n === 'rain' || n === 'roof' ? 0.12 : 0.9); // sair do túnel na chuva se ouve na hora
      veil.frequency.setTargetAtTime(m?.muffled ? 1100 : 16000, t, 0.12); all.gain.setTargetAtTime(m ? 1 : 0, t, 0.08);
      if (!m) { next = Math.max(next, t + 4); return here; }
      sea.pan.setTargetAtTime(0.75 * panTo(0, -1, place.h), t, 0.2); // o mar fica ao sul
      if (t > next && m.shots.length) {
        const name = m.shots[Math.floor(Math.random() * m.shots.length)], dx = CHURCH[0] - place.x, dz = CHURCH[1] - place.z;
        name === 'bell' ? shot('bell', panTo(dx, dz, place.h), 1 / (1 + (Math.hypot(dx, dz) / 130) ** 2)) : shot(name, Math.random() * 1.6 - 0.8);
        next = t + 12 + 18 * Math.random();
      }
      return here;
    },
  };
}
