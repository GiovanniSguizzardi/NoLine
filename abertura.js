// Abertura e chegada das corridas: a câmera passeia pelos carros, com o nome de cada um. Só imagem e som; a corrida fica parada na abertura e não sente nada na chegada.
const mix = (a, b, k) => a + (b - a) * k, all = (a, b, k) => a.map((v, i) => mix(v, b[i], k)), soft = k => k * k * (3 - 2 * k), rush = n => k => 1 - (1 - k) ** n;
// Volta em torno do carro, em graus (0 = de frente, 90 = de lado, 180 = de trás), distância e altura em metros
const orbit = (a0, a1, r0, r1, y0, y1) => k => { const a = mix(a0, a1, k) * Math.PI / 180, r = mix(r0, r1, k); return { eye: [Math.sin(a) * r, mix(y0, y1, k), Math.cos(a) * r], at: [0, 0.65, 0] }; };
const line = (e0, e1, a0 = [0, 0.65, 0], a1 = a0) => k => ({ eye: all(e0, e1, k), at: all(a0, a1, k) });
const HITS = [{ eye: [2.3, 0.45, 2.2], at: [0.6, 0.4, 1.2] }, { eye: [0.3, 0.6, 4.6], at: [0, 0.6, 1.5] }, { eye: [3.4, 0.9, 5.4], at: [0, 0.6, 0.3] }];
// go: 0..1 → olho e alvo no eixo do carro [para fora da fila, altura, para a frente]; pace = como o tempo corre; cues = [momento, o quê]
export const MOVES = {
  rival: { go: orbit(24, 46, 7, 5.6, 0.75, 0.95) },
  you: { go: orbit(55, 180, 5.2, 6.6, 0.8, 2.2) },
  lane: { go: orbit(8, 30, 7, 6, 0.7, 0.9) }, // arrancada: carros lado a lado, muros perto
  over: { go: k => ({ eye: [1.6 * (1 - k), 0.8 + 1.4 * k + 1.9 * Math.sin(Math.PI * k), mix(6, -6.6, k)], at: [0, 0.65, 0] }) },
  finish: { go: orbit(14, 62, 8.5, 5.8, 0.6, 1.2) },
  // Encerramento: o carro passeia
  tour: { go: orbit(28, 62, 7, 6, 0.9, 1.5) },
  wake: { go: orbit(165, 205, 7.5, 8.5, 1.4, 3) },
  crane: { go: line([2, 6, 11], [2.6, 1, 6]) },
  finale: { go: orbit(20, -28, 6.4, 7.6, 0.7, 1.6) },
  // Uma entrada para cada chefe, do jeito que ele corre
  porto: { go: orbit(140, 32, 4.4, 6.4, 0.4, 1), smoke: true },                                        // queima pneu no cais
  c122: { go: orbit(85, -30, 5.6, 5.8, 0.6, 1.1), cues: [[0.3, 'photo'], [0.72, 'photo']] },              // fotógrafos em volta
  historico: { go: line([2.7, 0.55, -3.2], [2.9, 0.7, 5.2], [0, 0.6, -1.8], [0, 0.6, 1]) },            // passeio lento pela lataria
  chinatown: { go: orbit(6, 22, 7.6, 5.6, 0.5, 0.7), dark: 0.42, cues: [[0.42, 'light']] },            // no escuro, até acender os faróis
  orla: { go: line([1, 17, -3], [2.5, 0.8, 6]), pace: rush(3) },                                       // desce do alto, como uma gaivota
  industrial: { go: k => HITS[Math.min(2, Math.floor(k * 4))], cut: true, cues: [[0.01, 'thud'], [0.25, 'thud'], [0.5, 'thud']] }, // três marteladas
  serra: { go: k => ({ eye: [mix(0, 2.5, k), 0.9 + 8 * (1 - k) ** 1.2, mix(-14, 6, k)], at: [0, 0.65, 0] }) }, // passa por cima, como quem desce a serra
  via: { go: line([0.6, 0.7, 75], [2.2, 0.75, 5.4]), pace: rush(5) },                                  // chega voando na frente do carro
  anel: { go: orbit(150, -30, 5.8, 5.8, 1, 1), pace: k => k, cues: [0.1, 0.3, 0.5, 0.7, 0.9].map(k => [k, 'tick']) }, // volta exata, no compasso
};
export const pathOf = (name, k) => { const m = MOVES[name]; return m.go((m.pace ?? soft)(k)); };

export function createCine($, camera, effects, audio) {
  let list = [], i = 0, t = 0, done = null, flash = 0, jolt = 0, still = false; const veil = $('veil');
  const lights = (a, on) => { for (const m of [a.beam, a.under]) { if (m.shown === undefined) m.shown = m.visible; m.visible = on && m.shown; if (on) delete m.shown; } };
  const CUES = { photo: () => { flash = 0.45; audio()?.snap(); }, tick: () => audio()?.tick(), light: a => { lights(a, true); audio()?.shift(); }, thud: () => { jolt = 0.12; audio()?.crash(6); } };
  function card() {
    const s = list[i]; t = i ? 0 : -0.25; s.begin?.(); if (MOVES[s.move].dark) lights(s.who, false); // no primeiro, a tela ainda está clareando
    for (const [id, text] of [['vtag', s.tag], ['vname', s.name], ['vtext', s.text], ['vsub', s.sub]]) $(id).textContent = text ?? '';
    $('vface').hidden = !s.face; if (s.face) $('vface').src = `retratos/${s.face}.webp`;
    const box = $('vs'); box.style.setProperty('--c', s.color); box.classList.toggle('end', s.move === 'finish'); box.classList.remove('in'); void box.offsetWidth; box.classList.add('in'); // recomeça a entrada do texto
  }
  function stop() { if (!list.length) return; for (const s of list) lights(s.who, true); list = []; flash = jolt = 0; document.body.classList.remove('cine'); veil.style.background = ''; const f = done; done = null; f?.(); }
  return {
    // shots: [{ who: ator, move, secs, tag, name, color, text, sub, face, side: -1 | 1 }]
    start(shots, { calm = false, then } = {}) { stop(); for (const s of shots) if (s.face) new Image().src = `retratos/${s.face}.webp`; list = shots; i = 0; still = calm; done = then; document.body.classList.add('cine'); card(); },
    stop, // também serve para pular
    get on() { return list.length > 0; }, get shot() { return list[i] ?? null; }, get time() { return t; }, get dim() { const s = list[i], d = s && MOVES[s.move].dark; return !!d && t / s.secs < d; },
    // Giro do motor de quem está em cena: duas aceleradas
    get rev() { const k = Math.max(0, t / (list[i]?.secs ?? 1)); return 0.12 + 0.75 * Math.max(0, Math.sin(k * Math.PI * 3)) ** 2; },
    // Um quadro, com os carros já no lugar. false = a câmera é da corrida
    step(dt) {
      if (!list.length) return false; const was = t; t += dt; let s = list[i];
      if (t >= s.secs) { if (++i >= list.length) { stop(); return false; } card(); s = list[i]; }
      const m = MOVES[s.move], k = Math.min(1, Math.max(0, t / s.secs)), { eye, at } = pathOf(s.move, still && !m.cut ? 0.7 : k), p = s.who.root.position, h = s.who.root.rotation.y, sn = Math.sin(h), cs = Math.cos(h), long = Math.max(0, s.who.box.max.z - 2.2);
      const put = ([x, y, z]) => { x *= s.side ?? 1; z += Math.sign(z) * long; return [p.x + x * cs + z * sn, p.y + y, p.z - x * sn + z * cs]; };
      for (const [at, what] of m.cues ?? []) if (was / s.secs < at && k >= at) CUES[what](s.who);
      if (m.smoke && k < 0.8) for (const q of s.who.pair[0].wheels) if (!q.front && Math.random() < dt * 90) { const w = q.pivot.position; effects.puff(p.x + w.x * cs + w.z * sn, p.z - w.x * sn + w.z * cs, { vx: 0, h }, 1, p.y); }
      flash *= Math.exp(-dt * 7); jolt *= Math.exp(-dt * 9); const dark = m.dark && k < m.dark ? 0.86 : 0;
      veil.style.background = dark ? `rgb(3 4 9 / ${dark})` : flash > 0.01 ? `rgb(255 255 255 / ${flash.toFixed(3)})` : '';
      camera.position.set(...put(eye)); if (!still) camera.position.y += jolt * Math.sin(t * 90); camera.lookAt(...put(at)); if (camera.fov !== 46) { camera.fov = 46; camera.updateProjectionMatrix(); }
      return true;
    },
  };
}
