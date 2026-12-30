// Motores (motor.js), carro, rua e avisos (sons.js): tudo gravação de verdade, e a música da garagem (musica.js) também.
import { ENGINES } from './motor.js';
import { createMusic } from './musica.js';
import { createAmbience } from './ambiente.js';
import { createBank } from './sons.js';

export function createAudio() {
  const ctx = new AudioContext(), t0 = () => ctx.currentTime;
  const master = ctx.createDynamicsCompressor(), out = ctx.createGain(); master.connect(out); out.connect(ctx.destination);
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  const filter = (type, f, q, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
  const bank = createBank(ctx), loop = bank.loop, shot = bank.shot;
  for (const n of ['batida1', 'batida2', 'marcha', 'foto', 'fogos1', 'fogos2', 'chave1', 'chave2', 'chave3', 'caixa', 'clique', 'bipe', 'corneta', 'campainha', 'torcida', 'vapor2']) bank.get(n); // estes têm de sair na hora

  // Eco dos prédios e do túnel: a resposta gravada de uma rua e de um túnel de concreto. Tudo que o carro faz volta um pouco por ali
  const echo = ctx.createConvolver(), tube = ctx.createConvolver(); echo.connect(gain(0.5, master)); tube.connect(gain(0.8, master));
  bank.get('eco-rua').then(b => { if (b) echo.buffer = b; }); bank.get('eco-tunel').then(b => { if (b) tube.buffer = b; });
  const fx = gain(1, master), street = gain(0.35, echo), hall = gain(0, tube); fx.connect(street); fx.connect(hall);
  const world = createAmbience(ctx, master, echo, bank);

  // Motores: um por carro que se ouve. O primeiro é o do jogador; os outros vêm da direção e da distância de cada rival
  const ready = ctx.audioWorklet.addModule('motor.js'), voices = [], tapes = {};
  // Gravação do motor (WAV 16 bits mono, cabeçalho de 44 bytes). Sem ela, o carro fica mudo
  const tape = id => (tapes[id] ??= fetch(`sons/motor-${ENGINES[id].tape ?? id}.wav`).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then(b => new Int16Array(b, 44)).catch(e => { console.error('sem a gravação de ' + id, e); delete tapes[id]; }));
  function setCars(ids) {
    const stop = v => { v.gone = true; v.node?.port.postMessage('stop'); v.node?.disconnect(); v.pan.disconnect(); }; voices.splice(ids.length).forEach(stop);
    ids.forEach((id, i) => {
      if (voices[i]?.id === id) return; if (voices[i]) stop(voices[i]); // quem já está tocando continua
      const pan = ctx.createStereoPanner(), g = gain(0, pan), v = { id, pan, g }; pan.connect(fx); voices[i] = v;
      Promise.all([tape(id), ready]).then(([pcm]) => { if (v.gone || !pcm) return; v.node = new AudioWorkletNode(ctx, 'motor', { numberOfInputs: 0, outputChannelCount: [1], processorOptions: { id, pcm } }); v.node.connect(g); }).catch(e => console.error('motor sem som', e));
    });
  }
  // Pneu: pouco escorregão só arrasta, abafado; muito, canta aberto
  const sqG = gain(0, fx), sqF = filter('lowpass', 1200, 0.5, sqG), squeal = loop('pneu', sqF);
  const windG = gain(0, master), windF = filter('lowpass', 500, 0.5, windG), hissG = gain(0, master); { const w = gain(1, windF); w.connect(filter('highpass', 1400, 0.5, hissG)); loop('vento', w); } let trip = 0, heard = t0(); // o agudo do vento, só em alta
  // O carro mais perto passando, do lado em que ele está
  const passP = ctx.createStereoPanner(), passG = gain(0, passP), passF = filter('lowpass', 900, 0.5, passG); passP.connect(fx); loop('passa', passF);
  const roadG = gain(0, master), roadF = filter('lowpass', 160, 1, roadG), road = loop('asfalto', roadF);
  const wetG = gain(0, fx), wet = loop('agua', wetG); // pneu na água
  const nosG = gain(0, fx); loop('nitro', nosG);
  const hornG = gain(0, fx), horn = loop('buzina', hornG);
  // Sirene de quem está em atendimento: a de cada veículo; longe chega abafada
  const alarmP = ctx.createStereoPanner(), alarmG = gain(0, alarmP), alarmF = filter('lowpass', 1500, 0.8, alarmG); alarmP.connect(fx); let alarm = null, calling = null;
  let boosting = false, fitting = null;

  // Música
  const mix = ctx.createDynamicsCompressor(); mix.connect(ctx.destination); // fora do volume do carro: cada um tem o seu
  const music = createMusic(ctx, mix);

  const set = (p, v) => p.setTargetAtTime(v, t0(), 0.04);
  return {
    volume(v) { set(out.gain, v); },
    setMusic(v) { music.level(v * 0.7); },
    get track() { return music.track; }, skip() { music.pick(music.track + 1); },
    pause(p) { p ? ctx.suspend() : ctx.resume(); },
    thunder(near) { world.thunder(near); },
    beep() { shot('bipe', master, { gain: 0.3 }); }, // contagem da largada
    go() { shot('corneta', fx, { gain: 0.2 }); },
    ding() { shot('campainha', master, { gain: 0.25 }); }, // meta batida, destino marcado
    pay() { shot('caixa', master, { gain: 0.5 }); },
    tick() { shot('clique', master, { gain: 0.12 }); },
    setCars,
    fit() { fitting?.gain.setTargetAtTime(0, t0(), 0.01); fitting = shot(['chave1', 'chave2', 'chave3'], master, { gain: 0.45 }); }, // recomeça a cada troca, sem empilhar
    crash(force) { const k = Math.min(1, force * 0.09); shot(['batida1', 'batida2'], filter('lowpass', 900 + 14000 * k, 0.5, fx), { gain: k * (0.35 + 0.25 * k), rate: 1.15 - 0.25 * k + 0.1 * Math.random() }); },
    horn(on, pitch) { hornG.gain.setTargetAtTime(on ? 1 : 0, t0(), 0.012); if (on && horn.rate !== pitch) horn.speed(pitch); },
    // s = { id do veículo, rate do efeito Doppler, gain, pan } ou null
    siren(s) {
      set(alarmG.gain, (s?.gain ?? 0) * 2.3); if (!s) { if (alarm && alarmG.gain.value < 0.002) { alarm.stop(); alarm = calling = null; } return; }
      if (calling !== s.id) { alarm?.stop(); alarm = loop('sirene-' + s.id, alarmF); calling = s.id; }
      alarm.speed(s.rate); set(alarmP.pan, s.pan); set(alarmF.frequency, 900 + 14000 * s.gain);
    },
    backfire() { shot(['fogos1', 'fogos2'], filter('lowpass', 2600, 0.7, fx), { gain: 0.55, rate: 0.8 + 0.15 * Math.random() }); }, // o estouro no escapamento: estalo gravado, abafado pelo cano
    snap() { shot('foto', fx, { gain: 0.25 }); }, // câmera do radar
    shift() { shot('marcha', fx, { gain: 0.18, rate: 0.95 + 0.1 * Math.random() }); },
    win() { shot('torcida', master, { gain: 0.3 }); }, // vitória: a rua comemora
    pop() { shot(['fogos1', 'fogos2'], fx, { gain: 0.6, rate: 0.9 + 0.2 * Math.random() }); }, // fogo de artifício
    // cars: um { revs, load, speed, gain, pan } para cada motor pedido em setCars
    // place: onde o carro está (ambiente.js); near: o carro mais perto { gain, pan, rush }
    update({ cars = [], slip, speed, boost, place = null, near = null }) {
      const here = world.update(place, speed); set(street.gain, here?.tunnel ? 0.2 : here?.echo ?? 0.35); hall.gain.setTargetAtTime(here?.tunnel ? 0.75 : 0, t0(), 0.09);
      trip += speed * Math.min(0.1, t0() - heard); heard = t0(); const beat = 1 + (here?.posts ?? 0) * 0.45 * Math.min(1, speed / 45) * Math.cos(trip * 6.2832 / 26); // postes e fachadas cortam o vento a cada 26 m
      set(passG.gain, near ? Math.min(0.56, near.gain * near.rush * 0.042) : 0); if (near) { set(passP.pan, near.pan); set(passF.frequency, 900 + near.rush * 90); }
      cars.forEach((c, i) => { const v = voices[i]; if (!v?.node) return; v.node.port.postMessage({ revs: c.revs, load: c.load, speed: c.speed }); set(v.g.gain, c.gain); set(v.pan.pan, c.pan ?? 0); });
      set(sqG.gain, slip * 0.13 + slip ** 1.4 * 0.4); set(sqF.frequency, 700 + 9000 * slip ** 1.3); squeal.speed(0.86 + slip * 0.14 + speed * 0.0015);
      set(windG.gain, Math.min(0.3, (speed / 80) ** 1.7 * 0.3) * beat); set(windF.frequency, 320 + speed * 15); set(hissG.gain, Math.max(0, speed - 28) ** 1.5 * 0.0004 * beat);
      set(roadG.gain, Math.min(0.22, speed * 0.0043)); set(roadF.frequency, 150 + speed * 18); road.speed(0.75 + speed * 0.006);
      set(wetG.gain, (place?.wet ?? 0) * Math.min(0.28, speed * 0.0092)); wet.speed(0.8 + speed * 0.005);
      set(nosG.gain, boost * 0.5);
      if (boost && !boosting) { shot('vapor2', fx, { gain: 0.55, rate: 1.1 }); this.backfire(); }
      boosting = boost;
    },
  };
}
