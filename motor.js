// Som de motor: tudo gravação real (sons/motor-<id>.wav), nada sintetizado. Roda no AudioWorklet do navegador; motor.test.mjs usa a mesma classe no Node.

// Ordem de ignição: [momento no ciclo (0..1), banco de cilindros]; aqui só importa quantos cilindros são
const even = (n, banks = 1) => Array.from({ length: n }, (_, i) => [i / n, i % banks]);
const V8 = [0, 1, 1, 0, 1, 0, 0, 1].map((b, i) => [i / 8, b]);
// red = giro máximo. rec = laços da gravação, em ordem de giro: [amostras por ciclo do motor, ciclos]. Todos começam no mesmo ponto do ciclo, por isso se misturam sem bater
const REC_SR = 44100;
export const ENGINES = {
  e34: { fire: even(6), red: 7000,
    rec: [[7056, 9], [4071, 7], [2714, 7], [2160, 43], [1857, 52], [1512, 19], [1275, 21], [1103, 39], [998, 69], [905, 100], [833, 108], [767, 89], [715, 89]] },
  r34: { fire: even(6), red: 8000,
    rec: [[5571, 18], [3308, 18], [1604, 48], [1487, 52], [1245, 45], [1018, 34], [840, 28], [715, 42], [645, 65]] },
  dodge: { fire: V8, red: 6300,
    rec: [[6924, 12], [4009, 12], [3308, 12], [2714, 12], [2252, 15], [1960, 17], [1707, 19], [1487, 22], [1291, 26], [1126, 29], [980, 34], [854, 39]] },
  phoenix: { fire: V8, red: 5600,
    rec: [[4701, 30], [3024, 23], [2581, 28], [2205, 34], [1890, 35], [1680, 23], [1357, 23], [1126, 23], [912, 23]] },
  porsche: { fire: even(6, 2), red: 7000,
    rec: [[7560, 19], [3528, 6], [2520, 6], [1960, 13], [1654, 31], [1450, 23], [1307, 34], [1080, 34], [897, 34], [745, 34]] },
  zx: { fire: even(6), red: 6400,
    rec: [[7899, 18], [4234, 8], [2785, 8], [2557, 11], [1997, 11], [1604, 48], [1487, 52], [1245, 45], [1018, 34], [840, 28], [715, 42]] },
  z280: { fire: even(6), red: 7600,
    rec: [[7899, 18], [4234, 8], [2785, 8], [2557, 11], [2160, 43], [1857, 52], [1512, 19], [1275, 21], [1103, 39], [998, 69], [905, 100], [833, 108], [767, 89], [715, 89]] },
  kiri: { fire: even(6), red: 7400,
    rec: [[5456, 14], [3308, 18], [1604, 48], [1487, 52], [1245, 45], [1018, 34], [840, 28], [715, 42], [645, 65]] },
  nfr: { fire: even(4, 2), red: 8800,
    rec: [[5040, 21], [2800, 21], [2205, 8], [1857, 17], [1556, 30], [1340, 39], [1150, 39], [980, 61], [840, 73], [740, 90], [662, 90], [595, 90]] },
  cheetah84: { fire: even(10, 2), red: 8500,
    rec: [[6226, 20], [3528, 10], [2785, 28], [2301, 19], [1890, 39], [1604, 46], [1297, 106], [1018, 106], [840, 106], [715, 106], [615, 106]] },
  saba: { fire: even(10, 2), red: 8700,
    rec: [[6615, 21], [3528, 10], [2785, 28], [2301, 10], [1890, 39], [1604, 46], [1297, 106], [1018, 106], [840, 106], [715, 106], [608, 106]] },
  goblin: { fire: even(12, 2), red: 8700,
    rec: [[4900, 31], [3920, 20], [3414, 28], [2252, 33], [1946, 39], [1556, 38], [1281, 71], [1018, 71], [840, 71], [706, 71], [601, 71]] },
  azura: { fire: even(4), red: 7400,
    rec: [[5880, 21], [3920, 21], [2800, 21], [2205, 8], [1857, 17], [1556, 30], [1340, 39], [1150, 39], [980, 61], [840, 73], [740, 90]] },
  toyama: { fire: [[0, 0], [0.22, 1], [0.5, 0], [0.72, 1]], red: 7300,
    rec: [[7103, 20], [3780, 9], [2830, 10], [2461, 19], [2205, 8], [1857, 17], [1556, 30], [1340, 39], [1150, 39], [980, 61], [840, 73], [740, 90]] },
  rd00: { fire: even(4), red: 7800,
    rec: [[4992, 15], [4251, 10], [3528, 14], [2861, 16], [2352, 14], [1997, 36], [1850, 23], [1556, 23], [1303, 86], [1103, 86], [928, 86], [778, 86], [662, 86]] },
  brisa: { fire: even(4), red: 7000,
    rec: [[7289, 7], [5040, 13], [3920, 17], [3024, 18], [2461, 23], [2035, 31], [1764, 35], [1580, 39], [1393, 58], [1176, 58], [998, 58], [854, 58], [735, 58]] },
  vortex: { fire: even(8, 2), red: 8900,
    rec: [[5040, 37], [4040, 37], [3113, 18], [2352, 18], [1960, 14], [1707, 18], [1491, 24], [1307, 24], [1163, 17], [1038, 23], [854, 23], [715, 23], [588, 23]] },
  vette: { fire: V8, red: 6700,
    rec: [[5345, 20], [4071, 20], [3207, 8], [2496, 40], [1997, 40], [1604, 28], [1323, 35], [1114, 37], [962, 43], [847, 47], [756, 47]] },
};
// Mesmo tipo de motor, mesma gravação, com o giro de cada um. Os três últimos são só do trânsito
for (const [id, tape, red] of [['cheetah', 'goblin', 8000], ['asti', 'toyama', 6800], ['suzume', 'azura', 7300], ['kaze7', 'z280', 7000], ['ferrao', 'vette', 7100], ['thunder', 'r34', 7800], ['sport', 'porsche', 7600], ['sedan', 'e34', 7000], ['punto', 'azura', 6800]]) ENGINES[id] = { ...ENGINES[tape], tape, red };

export class Engine {
  constructor(sr, spec, pcm) { // pcm = amostras da gravação
    Object.assign(this, { sr, p: spec, revs: 0, load: 0, R: 0, L: 0, phase: 0, lp: 0, gain: 1, pcm, i: 0 });
    let at = 0; this.rec = spec.rec.map(([P, n]) => { const l = { P, len: P * n, n, rpm: REC_SR * 120 / P, at }; at += l.len; return l; });
    // Volume igual para todos: mede o próprio som a meio giro antes de tocar
    this.revs = this.R = 0.55; this.load = this.L = 1;
    const t = new Float32Array(sr >> 2); this.render(t); this.render(t);
    this.gain = 0.2 / Math.sqrt(t.reduce((s, v) => s + v * v, 0) / t.length);
    this.revs = this.R = this.load = this.L = 0;
  }
  // revs 0..1 do giro máximo, load 0..1 acelerador
  set(m) { this.revs = m.revs; this.load = m.load; }
  // Gravação: mistura os dois laços vizinhos do giro atual, no mesmo ponto do ciclo
  render(out) {
    const { sr, p, rec, pcm } = this, idle = rec[0].rpm;
    const read = (l, c) => { const u = (c % l.n) * l.P, k = Math.floor(u), a = pcm[l.at + k % l.len]; return a + (pcm[l.at + (k + 1) % l.len] - a) * (u - k); };
    for (let n = 0; n < out.length; n++) {
      this.R += (this.revs - this.R) * 0.0012; this.L += (this.load - this.L) * 0.0015;
      const rpm = idle + this.R * (p.red - idle), L = this.L; this.phase += rpm / 120 / sr;
      while (this.i < rec.length - 2 && rpm > rec[this.i + 1].rpm) this.i++;
      while (this.i > 0 && rpm < rec[this.i].rpm) this.i--;
      const a = rec[this.i], b = rec[this.i + 1], w = Math.min(1, Math.max(0, (rpm - a.rpm) / (b.rpm - a.rpm)));
      const x = (read(a, this.phase) * (1 - w) + read(b, this.phase) * w) / 32768 / Math.sqrt(1 - w + w * w);
      const y = x * (0.16 + 0.24 * L + 0.12 * this.R + 0.3 * L * this.R);
      this.lp += (y - this.lp) * Math.min(1, 6.2832 * (1800 + 2500 * this.R + 9000 * L) / sr); // tirar o pé abafa
      out[n] = Math.tanh(this.lp * this.gain);
    }
  }
}

if (typeof registerProcessor === 'function') registerProcessor('motor', class extends AudioWorkletProcessor {
  constructor(o) {
    super(); this.on = true; this.engine = new Engine(sampleRate, ENGINES[o.processorOptions.id], o.processorOptions.pcm);
    this.port.onmessage = e => { if (e.data === 'stop') this.on = false; else this.engine.set(e.data); };
  }
  process(_, [[out]]) { this.engine.render(out); return this.on; }
});
