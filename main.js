import { diz, LOCALE, COMMA, nth, lang } from './idioma.js';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createWorld, step, autopilot, clamp, carStats, TUNES, FLEET, NPC, styleOf, upgrade, STAGES, DT, place, skid } from './sim.js';
import { createEffects } from './efeitos.js';
import { createAirborne } from './voando.js';
import { HAZE, createSkyLight } from './ceu.js';
import { record, ghostAt, validPath } from './fantasma.js';
import { pack, unpack, restore } from './copia.js';
import { tree, route, ahead, lane } from './rota.js';
import { SLOTS, ACTIVE, slot, local, slotBox, summary, createKeeper } from './perfis.js';
import { createPad, label } from './controle.js';
import { GROUPS, CROWNS, beaten, nextMission, how, why, lock, path as career, tierOf, toNext } from './missoes.js';
import { LESSON, lesson } from './aula.js';
import { createStory, PEOPLE } from './historia.js';
import { lettersOf } from './letreiro.js';
import { pull, shift, hint } from './cambio.js';
import { createNitro } from './nitro.js';
import { createPhone } from './celular.js';
import { createAudio } from './audio.js';
import { panTo } from './ambiente.js';
import { GEARS, QUALITY, TAKEOFF, createDrag, stepDrag } from './arrancada.js';
import { createGauge } from './medidor.js';
import { createReflection, wear } from './reflexo.js';
import { createSirens, createLights } from './sirene.js';
import { ShaftPass } from './fachos.js';
import { BlurPass } from './borrao.js';
import { SHEEN } from './relevo.js';
import { CornerPass } from './cantos.js';
import { createGrade } from './cores.js';
import { RADARS, createRadars, crossed, levelOf } from './radares.js';
import { SKIES, HOURS, createForecast, shelter } from './tempo.js';
import { ground, slant } from './morro.js';
import { createWeather } from './clima.js';
import { createChase } from './camera.js';
import { createCine } from './abertura.js';
import { TRACKS } from './musica.js';
import { createGarage } from './garagem.js';
import { CARS, stock, loadCar } from './carros.js';
import { NEWS } from './novidades.js';
import { createRace, stepRace, ranking, gap, level as settle, trackOf, pickRivals, BOSSES, TIERS, cocky } from './corrida.js';
import { chasePath, createRival, stepRival, startDuel, stepDuel, offer, trail, LINES, PURSE, LIMIT, GAP } from './rivais.js';
import { ESCAPES, HIDE, HOLD, NEED, WARM, hide, top, createEscapes, createHunt, stepHunt, squad, spotted, reckless, medalOf, purse, ticket } from './policia.js';
import { createShop, cash, pay, START } from './loja.js';
import * as numeros from './numeros.js';
import { ROUGH, fitted } from './acerto.js';
import { createScenery, additive, district } from './cenario.js';
import { HIGH, STREETS, ALLEYS, HIGHWAYS, SLOPES, TUNNELS, tilt, nearest, STRIPS, venue, RAMPS, EVENTS, TYPES, typeOf, region, MEDALS, CIRCUITS, EXIT, trackBy, park, createTraffic, stepTraffic, demand, medal, goals, average, stars, isOpen } from './cidade.js';

const $ = id => document.getElementById(id);
const world = createWorld(trackBy('c122'));
const demo = new URLSearchParams(location.search).has('demo'); // ?demo = piloto automático no traçado ideal

// ---------- Cena ----------
const renderer = new THREE.WebGLRenderer({ powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(HAZE, 70, 560);
const camera = new THREE.PerspectiveCamera(65, 1, 0.3, 1300);
// a profundidade serve aos cantos (cantos.js); o estêncil fica sem resolver: ninguém o lê e isso custava 11 ms por quadro no Windows
const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, stencilBuffer: true, resolveStencilBuffer: false, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedInt248Type, undefined, undefined, undefined, undefined, undefined, undefined, THREE.DepthStencilFormat) });
const composer = new EffectComposer(renderer, target);
const view = new RenderPass(scene, camera); composer.addPass(view); // a cena muda entre garagem e corrida
const corners = new CornerPass(camera); composer.addPass(corners); // fachos e borrão entram depois dele, quando os carros existem
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.5, 0.8); composer.addPass(bloom);
const output = new OutputPass(), grade = createGrade(output); composer.addPass(output);
function resize() {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', resize); resize();
let begin; const town = createScenery(scene, new Promise(r => { begin = r; })), { spots, gates, lamps, air } = town; let weather = null, skylight = null, airborne = null; // a cidade é montada por trás da garagem: town.ready avisa quando dá para sair
const effects = createEffects(scene, renderer);
let course = null;

// ---------- Carros ----------
const flat = (to, w, l, mat, y, order) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2), mat); m.position.y = y; m.renderOrder = order; to.add(m); return m; };
// Cada carro em cena: modelo, sombra no asfalto e neon. O primeiro é o do jogador, três são rivais e o resto é trânsito
const TRAFFIC = 36, COP0 = 4 + TRAFFIC, COPS = 7; /* quatro viaturas e três carros de bloqueio, depois do trânsito */  // as rodovias usam todos; as ruas, cerca de metade
const shade = (() => { // mancha escura de contato: escura no miolo do carro, some na borda
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'); g.filter = 'blur(7px)'; g.fillRect(13, 15, 38, 98);
  return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.9, depthWrite: false });
})();
const actors = Array.from({ length: COP0 + COPS }, () => {
  const root = new THREE.Group(); scene.add(root); root.visible = false; root.updateMatrixWorld = function (force) { if (this.visible) THREE.Group.prototype.updateMatrixWorld.call(this, force); }; /* carro escondido não gasta conta */ flat(root, 2.9, 5.8, shade, 0.04, 4.5);
  return { root, pair: [], spin: 0, gear: 1, revs: 0, cut: 0, top: 1, prev: { x: 0, y: 0, z: 0, h: 0 }, tip: 0, deck: 0, under: flat(root, 3.6, 6.2, additive(0x7a2cff, 0.75), 0.05, 5),
    beam: flat(root, 7, 15, additive(0xbccbff, 0.3), 0.05, 3.2), brake: flat(root, 4.6, 5, additive(0xff1a10), 0.05, 3.2) }; // luz do farol e do freio no chão; o jogador tem farol de verdade
});
const nitro = createNitro(renderer), nitroGlow = flat(actors[0].root, 3.4, 4.2, additive(0x2f7dff), 0.06, 5.2), HOT = new THREE.Color(0xff8a30), COLD = new THREE.Color(0x2f7dff); nitroGlow.visible = false; // a luz do fogo no asfalto
const car = actors[0], SHINE = 4; car.root.visible = true; // na garagem também: o farol dele entra na conta de luzes de cada material da cidade. SHINE = força do reflexo da rua na lataria: a noite é bem mais escura que a garagem
const sirens = createSirens(THREE, actors, additive(0).map), beacons = createLights(THREE, scene, additive(0).map, TRAFFIC + 1 + COPS), flashers = Array.from({ length: COPS }, (_, i) => createSirens(THREE, [0, 0, 0, 0, actors[COP0 + i]], additive(0).map));
const street = createReflection(renderer, scene, () => actors.flatMap(a => a.pair.map(p => p.root))); SHEEN.env.value = street.env;
const shafts = new ShaftPass(camera, lamps, () => live), blur = new BlurPass(camera, () => live); [shafts, blur].forEach((p, i) => composer.insertPass(p, 2 + i));
const forecast = createForecast(); let inside = 0, shone = 1; // shone = força do reflexo na lataria já aplicada; inside = 0..1, dentro de túnel
function dress(a, loaded, pair, setup) {
  for (const p of a.pair) p.root.removeFromParent();
  a.top = carStats(upgrade(TUNES[loaded.spec.id] ?? FLEET[loaded.spec.id], setup)).top / 283; a.id = loaded.spec.id; a.tail = loaded.tail; a.box = loaded.box; a.pair = [pair[0]]; a.under.visible = !!setup.neon; if (setup.neon) a.under.material.color.set(setup.neon);
  a.beam.visible = a !== car; a.beam.position.z = a.box.max.z + 6.4; a.brake.position.z = a.box.min.z - 1.1;
  wear(pair[0].root, street.env, SHINE); pair[0].body.position.y = -pair[0].drop; a.root.add(pair[0].root); a.simple = false; if (a !== car) pair[0].lod(false); // o segundo do par é o reflexo, só da garagem
}
// Fantasma: o seu carro, transparente, na sua melhor volta. Some de perto para não tapar a pista
const ghost = new THREE.Group(), ghostMat = new THREE.MeshBasicMaterial({ color: 0x7fd8ff, transparent: true }); ghost.visible = false; scene.add(ghost);
let path = [], lastLap = Infinity, ghostSpot = null;
const mark = a => { a.prev.x = a.w.x; a.prev.y = a.w.y; a.prev.z = a.w.z; a.prev.h = a.w.h; };
function pose(a, f, dt) {
  const { w, prev } = a, x = prev.x + (w.x - prev.x) * f, z = prev.z + (w.z - prev.z) * f, y = prev.y + (w.y - prev.y) * f + ground(x, z), h = prev.h + (w.h - prev.h) * f, [gx, gz] = slant(x, z), sn = Math.sin(h), cs = Math.cos(h), lean = 0.4 + (w.track.car.lean ?? 1);
  const burn = w.burn ?? 0; a.spin += w.vx * dt; a.free = (a.free ?? 0) + (a.input.throttle > 0.5 ? burn * 24 * dt : 0); // no cavalinho as rodas de trás giram em falso
  a.deck += (tilt(w) - a.deck) * Math.min(1, dt * 12); a.tip = a.deck + Math.atan(gx * sn + gz * cs); a.root.position.set(x, y, z); a.root.rotation.set(-a.tip, h, Math.atan(gx * cs - gz * sn), 'YXZ'); // na rampa e no morro o carro inclina junto
  for (const p of a.pair) {
    p.body.rotation.set(-w.ax * 0.0032 * lean, 0, clamp(w.vx * w.r * 0.0029 * lean, -0.09, 0.09) + burn * clamp(w.r, -2, 2) * 0.016 * lean + burn * 0.004 * Math.sin(a.free * 1.9)); // inclina para fora e treme com o motor
    for (const k of p.wheels) { k.spin.rotation.x = (a.spin + (k.front ? 0 : a.free)) / k.radius; if (k.front) k.pivot.rotation.y = w.steer; }
  }
  const braking = a.input.brake > 0.05; if (a.tail) a.tail.emissiveIntensity = braking ? 4.5 : 1; a.brake.material.opacity = braking ? 0.5 : 0.1;
  return [x, z, h, y];
}
// O visual de cada rival e de cada chefe
const LOOKS = {
  Navalha: { color: '#ff2e93', setup: { paint: { color: '#0b0c10', finish: 'pearl' }, wheels: 'aro_renda', rim: '#ff2e93', wing: 'gt', hood: 'scoop', kit: 'race', drop: 'slam', neon: '#ff2e93' } },
  Neblina: { color: '#35d0ff', setup: { paint: { color: '#5b16c9', finish: 'gloss' }, wheels: 'aro_duplos', rim: '#f2f3f5', wing: 'rally', hood: 'twin', kit: 'street', drop: 'low', neon: '#00d5ff' } },
  Faísca: { color: '#7be000', setup: { paint: { color: '#7be000', finish: 'gloss' }, wheels: 'aro_flor', rim: '#f2f3f5', wing: 'lip', hood: 'none', kit: 'street', drop: 'low', neon: '#19ff5a' } },
  Estivador: { color: '#ff7a1a', setup: { paint: { color: '#c2410c', finish: 'gloss' }, wheels: 'aro_turbina', rim: '#15161a', wing: 'none', hood: 'scoop', kit: 'none', drop: 'low', neon: '#ff7a1a' } },
  Vitrine: { color: '#ff5fc4', setup: { paint: { color: '#f2f3f5', finish: 'pearl' }, wheels: 'aro_oito', rim: '#ff5fc4', wing: 'gt', hood: 'none', kit: 'none', drop: 'slam', neon: '#ff5fc4' } },
  Relíquia: { color: '#e2c08d', setup: { paint: { color: '#4a1118', finish: 'gloss' }, wheels: 'aro_ovais', rim: '#e2c08d', wing: 'none', hood: 'none', kit: 'none', drop: 'low', neon: '#e2c08d' } },
  Maresia: { color: '#3fe0d0', setup: { paint: { color: '#0e6f73', finish: 'pearl' }, wheels: 'aro_renda', rim: '#f2f3f5', wing: 'none', hood: 'none', kit: 'none', drop: 'low', neon: '#3fe0d0' } },
  Martelo: { color: '#ff5b4d', setup: { paint: { color: '#2a2d33', finish: 'matte' }, wheels: 'aro_seis', rim: '#ff5b4d', wing: 'gt', hood: 'scoop', kit: 'none', drop: 'low', neon: '#ff3b30' } },
  Serrano: { color: '#8fd16a', setup: { paint: { color: '#17402a', finish: 'gloss' }, wheels: 'aro_duplos', rim: '#e2c08d', wing: 'rally', hood: 'none', kit: 'none', drop: 'low', neon: '#8fd16a' } },
  Vácuo: { color: '#a78bff', setup: { paint: { color: '#101116', finish: 'pearl' }, wheels: 'aro_oito', rim: '#a78bff', wing: 'gt', hood: 'none', kit: 'none', drop: 'slam', neon: '#7a2cff' } },
  Lanterna: { color: '#ff4a26', setup: { paint: { color: '#b3161c', finish: 'pearl' }, wheels: 'aro_vazada', rim: '#e2b23a', wing: 'gt', hood: 'none', kit: 'none', drop: 'slam', neon: '#ff3b1a' } },
  Compasso: { color: '#f2f3f5', setup: { paint: { color: '#d8dade', finish: 'gloss' }, wheels: 'aro_turbina', rim: '#101116', wing: 'none', hood: 'none', kit: 'none', drop: 'low', neon: '#f2f3f5' } },
};
let carBox = null, race = null, mine = null;
let mode = 'garage', event = null, live = [], traffic = null, goal = null; // live = carros em cena agora
const store = { get(k) { try { return JSON.parse(local.getItem(k)); } catch { return null; } }, set(k, v) { try { local.setItem(k, JSON.stringify(v)); return true; } catch { return false; /* sem armazenamento: vale só nesta sessão */ } } };
const config = { sound: 1, music: 0.7, quality: 1, auto: true, guide: true, ghost: true, rumble: true, motion: true, blur: true, manual: false, stats: numeros.usual, weather: 'auto', hour: 'auto', lang }; // configurações do menu de pausa
{ const raw = store.get('ucg-config'); for (const k in config) if (k !== 'lang' && typeof raw?.[k] === typeof config[k] && (k === 'weather' || k === 'hour' ? raw[k] === 'auto' || Object.hasOwn(k === 'hour' ? HOURS : SKIES, raw[k]) : raw[k] >= 0 && raw[k] <= 1)) config[k] = raw[k]; if (config.quality < 0.5) config.quality = 1; }
const done = {}; // carreira: evento → medalha (1 a 3)
{ const raw = store.get('ucg-carreira'); for (const e of EVENTS) if ([1, 2, 3].includes(raw?.[e.id])) done[e.id] = raw[e.id]; }
const crowns = new Set(demo ? [] : [store.get('ucg-coroas') ?? []].flat().filter(id => CROWNS.some(e => e.id === id))); // revanches vencidas depois da final
// Números da carreira, para o resumo do fim. km = metros por carro
const tally = { time: 0, meters: 0, races: 0, wins: 0, duels: 0, escapes: 0, top: 0, lost: 0, by: {} }; // lost = vezes que perdeu a Última Volta (a história comenta)
{ const raw = demo ? null : store.get('ucg-numeros'), ok = v => Number.isFinite(v) && v >= 0; for (const k in tally) if (ok(raw?.[k])) tally[k] = raw[k]; for (const c of CARS) if (ok(raw?.by?.[c.id])) tally.by[c.id] = raw.by[c.id]; tally.since = typeof raw?.since === 'string' ? raw.since.slice(0, 10) : !raw && Object.keys(done).length ? new Date().toLocaleDateString(LOCALE) : ''; } // quem já jogava começa a contar hoje
// ?demo joga com uma carteira à parte, que não fica salva
const shop = createShop(demo ? { get: () => null, set() {} } : store, Object.fromEntries(CARS.filter(c => !NPC.includes(c.id)).map(c => [c.id, stock(c)])), done); shop.legend = crowns.size === CROWNS.length;
// Salvar: sozinho depois de cada prova, desafio, radar, fuga ou compra, e quando o jogador pede. note = o aviso no canto da tela; vazio, só avisa se der errado
const keeper = createKeeper(store, tally, () => [shop.entry, ['ucg-carreira', done], ['ucg-coroas', [...crowns]]]), unsaved = () => !demo && keeper.time > 1; let noteTimer = 0;
const savedAt = at => at ? new Date(at).toLocaleString(LOCALE, { dateStyle: 'short', timeStyle: 'short' }) : '';
function saveGame(note = diz('Progresso salvo')) {
  if (demo) return true; const ok = keeper.save(), el = $('saved'), text = ok ? note : diz('Não consegui salvar: o navegador recusou. Libere espaço ou saia da janela anônima');
  if (text) { el.textContent = text; el.classList.toggle('bad', !ok); el.classList.add('on'); clearTimeout(noteTimer); noteTimer = setTimeout(() => el.classList.remove('on'), ok ? 2600 : 9000); }
  return ok;
}
// Radares: guardam a maior velocidade e pagam cada meta uma vez. Não contam estrelas: a carreira segue igual
const radars = createRadars(demo ? { get: () => null, set() {} } : store), nextMark = r => r.goals[levelOf(r, radars.best(r))];
let shotTimer = 0;
function radarShot(r) {
  const s = radars.pass(r, Math.abs(world.vx) * 3.6), goal = nextMark(r), name = [diz('o bronze'), diz('a prata'), diz('o ouro')][s.level], left = goal ? diz`Faltam ${goal - radars.best(r)} km/h para ${name}.` : '';
  if (s.paid) shop.earn(s.paid); if (s.record) gates[r.id].draw(s.kmh, goal); gates[r.id].flash(); audio?.snap(); if (s.up) audio?.ding();
  notice(`${s.kmh} km/h`, s.up ? '#5dffa0' : s.record ? '#ffc53d' : '#fff', s.up ? diz`${MEDALS[s.level]}! Você ganhou ${cash(s.paid)}` : s.record ? diz('Novo recorde neste radar') : diz`Seu recorde: ${s.old} km/h`, `${r.name}. ${left || diz('Todas as metas cumpridas.')}`);
  saveGame(); if (s.kmh >= r.goals[0] && lawful() && canHunt()) pursue({ quiet: true }); // o radar também chama a polícia
}
function notice(title, color, bold, text, ms = 3200) { // aviso grande no meio da tela: radar e desafio na rua
  const el = $('shot'), h = el.querySelector('h2'); h.textContent = title; h.style.color = color; el.querySelector('b').textContent = bold; el.querySelector('p').textContent = text;
  el.classList.add('on'); clearTimeout(shotTimer); shotTimer = setTimeout(() => el.classList.remove('on'), ms);
}
// A garagem avisa qual carro está em exposição: física, ficha e recorde acompanham
function onSelect(spec) {
  actors[0].id = spec.id; world.track = trackOf(trackBy('c122'), spec.id); loadBest(spec.id, 'c122'); voices();
  $('carname').textContent = spec.name;
}
// Ficha do carro com as melhorias à mostra; em verde o que a peça em prova mudaria
function onSetup(spec, setup, kept, where) { // where = pista na aba Acerto ('' = todas); null nas outras abas
  $('tip').textContent = advice(spec, kept);
  const rows = s => { const st = carStats(upgrade(TUNES[spec.id], fitted(s, where ?? ''))); return [[clamp((6 - st.t100) / 3.2, 0, 1), `${st.t100.toFixed(1).replace('.', COMMA)} s`], [clamp((st.top - 200) / 175, 0, 1), `${Math.round(st.top)} km/h`], [clamp((26 - st.stop) / 9, 0, 1), `${st.stop.toFixed(1).replace('.', COMMA)} m`],
    [clamp((st.grip - 1.25) / 0.8, 0, 1), `${st.grip.toFixed(2).replace('.', COMMA)} g`], [st.mass / 2200, `${Math.round(st.mass).toLocaleString(LOCALE)} kg`],
    [clamp((st.exit - 1.1) / 0.8, 0, 1), `${st.exit.toFixed(2).replace('.', COMMA)} g`], [clamp(st.tank / 7, 0, 1), `${st.tank.toFixed(1).replace('.', COMMA)} s`]]; };
  const now = rows(kept);
  rows(setup).forEach(([f, txt], k) => { const row = $('specs').children[k]; row.querySelector('i').style.transform = `scaleX(${f})`; row.querySelector('b').textContent = txt; row.classList.toggle('try', txt !== now[k][1]); });
  let text = spec.blurb;
  if (where === '') text = diz('Vale na cidade, na arrancada e em toda pista sem acerto próprio. Câmbio curto arranca mais e perde velocidade final; asa segura nas curvas rápidas e freia a reta.');
  else if (where) {
    const lap = s => trackOf(trackBy(where), spec.id, s).ideal.lap, now = lap(fitted(setup, where)), gain = lap({ ...setup, trim: [0, 0, 0] }) - now, r = ROUGH[where];
    text = diz`${r > 0.55 ? diz('Piso irregular: suspensão macia segura mais') : r < 0.45 ? diz('Piso liso: suspensão firme segura mais') : diz('Piso comum')}. Volta ideal calculada: ${fmt(now)}${Math.abs(gain) < 0.005 ? diz(', a mesma do acerto de fábrica') : diz`, ${Math.abs(gain).toFixed(2).replace('.', COMMA)} s mais ${gain > 0 ? diz('rápida') : diz('lenta')} que a de fábrica`}.`;
  }
  $('blurb').textContent = text;
}
// Quanto da cidade já está pronto: montagem, carros e envio para a placa de vídeo. Aparece na tela escura de quem sai antes da hora
const load = { build: 0, cars: 0, send: 0 }, WEIGHT = { build: 0.6, cars: 0.25, send: 0.15 }, STEPS = 60; let waiting = false;
function progress(part, f) { load[part] = Math.max(load[part], Math.min(1, f)); if (waiting) document.body.dataset.wait = diz`Carregando ${Math.floor(100 * Object.keys(load).reduce((s, k) => s + load[k] * WEIGHT[k], 0))}%`; }
// Prepara o carro do jogador ao sair da garagem
async function leaveGarage({ spec, loaded, setup }) {
  town.rush(); waiting = true; progress('build', 0); await prep; waiting = false; document.body.dataset.wait = diz('Carregando'); // saiu antes de a cidade ficar pronta: o resto dela é feito sem pausas
  const pair = await loaded.pair(setup); mine = { spec, setup, wear: loaded.wear }; mine.wear.clean();
  carBox = loaded.box; spot.position.z = carBox.max.z + 0.1;
  nitro.fit(spec.id, pair[0].body, carBox); { const p = nitro.pipes, x = p.reduce((k, q) => k + q[0], 0) / p.length; nitroGlow.position.set(x, 0.06, p[0][2] - 0.9); }
  dress(car, loaded, pair, setup); await garage.warm(pair, scene);
  pair[1].root.traverse(m => { if (m.isMesh) Object.assign(m, { material: ghostMat, castShadow: false, renderOrder: 6 }); }); pair[1].body.position.y = -pair[1].drop; ghost.clear(); ghost.add(pair[1].root); // o reflexo da garagem não faz falta na rua
}
// A primeira vez na rua desenha o mapa inteiro uma vez, com a tela ainda escura: formas, texturas e materiais vão para a placa de vídeo agora, e nenhuma região engasga na primeira visita
let heated = false;
function heat() {
  if (heated) return; heated = true; const back = [], hook = scene.onBeforeRender; // nenhuma luz fica escondida: mostrar tudo não muda a conta de luzes, que refaria os materiais
  scene.traverse(o => { back.push([o, o.visible, o.frustumCulled, o.layers.mask]); o.visible = true; o.frustumCulled = false; o.layers.mask = 1; });
  scene.onBeforeRender = () => {}; renderer.setRenderTarget(composer.renderTarget1); renderer.render(scene, camera); renderer.setRenderTarget(null); scene.onBeforeRender = hook; // o gancho esconderia de novo o que está longe
  for (const [o, seen, cull, mask] of back) { o.visible = seen; o.frustumCulled = cull; o.layers.mask = mask; }
}
function enter(to, list) { // troca de modo: quem aparece, qual cenário e quais motores se ouvem
  if (to === 'city') cine.stop(); endHunt(); mode = to; ghost.visible = false; path = []; syncMusic(); live = list; actors.forEach(a => { a.root.visible = live.includes(a); }); live.forEach(mark);
  Object.assign(input, { steer: 0, throttle: 0, brake: 0, nitro: false, handbrake: false, pull: 1 }); world.frail = !(to === 'race' && learning()); world.pilot = true; world.daze = 0; /* na primeira corrida bater ainda sai barato */ acc = 0; keys.clear(); snap(); voices();
  for (const a of live) Object.assign(a, { gear: 1, revs: 0, cut: 0, spin: 0 });
  car.top = carStats(car.w.track.car).top / 283; // o acerto da pista muda a final, e o motor soa conforme ela
  nitroGlow.visible = false; camera.clearViewOffset(); camera.fov = 60; view.scene = scene; bloom.strength = 0.55;
  document.body.classList.remove('menu'); document.body.classList.toggle('city', to === 'city'); document.body.classList.toggle('drag', to === 'race' && !!race.drag); document.body.classList.toggle('span', to === 'race' && !!event.span); $('shift').textContent = ''; document.activeElement?.blur();
  $('corner').classList.remove('on'); $('shot').classList.remove('on'); $('result').hidden = $('talk').hidden = true; $('count').textContent = ''; $('prompt').hidden = true;
  for (const a of live) for (const p of a.pair) wear(p.root, street.env, SHINE * shone); // a garagem usa as mesmas tintas, com o reflexo dela
  heat(); street.full(world.x, world.z, world.y + ground(world.x, world.z)); grade(district(world.x, world.z, world.y)); polish();
}
// Os cantos escuros são só da rua, nas qualidades alta e média
function polish() { corners.enabled = shafts.enabled = mode !== 'garage' && config.quality > 0.5; blur.enabled = corners.enabled && config.blur; bloom.enabled = mode === 'garage' || config.quality > 0.4; for (const t of [composer.renderTarget1, composer.renderTarget2]) t.resolveDepthBuffer = corners.enabled; for (const a of actors) a.under.material.opacity = corners.enabled ? 1 : 0.75; } // o neon do chão compensa o escuro embaixo do carro
const SKYWAYS = [...Object.values(HIGHWAYS).map(h => [...h.track.pts, h.track.pts[0]].map((p, i) => [...p, h.track.y[i % h.track.N]])), ...SLOPES.map(r => r.pts.map((p, i) => [...p, r.y[i]]))]; // com a altura no terceiro número
const ROADS = [...ALLEYS, ...STREETS.map(s => [[s[0], s[1]], [s[2], s[3]]]), ...['c122', 'serra', 'orla', 'historico', 'industrial', 'chinatown', 'autodromo', 'via'].map(id => [...trackBy(id).pts, trackBy(id).pts[0]]), ...RAMPS, ...SKYWAYS], LANES = new Set(ALLEYS), HIGHS = new Set(SKYWAYS), SKY = '#ffb27a'; // os becos vêm primeiro: as ruas passam por cima, e eles são mais finos no radar e no mapa
const crowd = () => config.quality > 0.75 ? TRAFFIC : config.quality > 0.5 ? 26 : config.quality > 0.4 ? 16 : 9; // carros na rua, pela qualidade
async function hire(many) { // veste os carros do trânsito
  // o trânsito não usa o seu modelo: a tinta é compartilhada
  const models = ['taxi', 'sedan', 'bus', 'punto', 'police', 'post', 'sport', 'ambulance', 'garbage', 'fire', 'school', 'tow', 'road', 'nfr', 'kiri', 'e34'].filter(id => id !== actors[0].id).slice(0, many); // os leves primeiro: na qualidade baixa, menos carros
  if (traffic?.length !== many || traffic.some(c => !models.includes(c.id))) traffic = createTraffic(models, many);
  const paints = ['#8d9299', '#e4e6e8', '#15171b', '#3b4048', '#7a1f24', '#d8dade', '#1f3b57', '#8d9299', '#50584a', '#b9a88a', '#e4e6e8', '#5a1a1e', '#26282d', '#2c5a86'];
  const list = traffic; let dressed = 0; await Promise.all(list.map(async (c, i) => {
    const spec = CARS.find(s => s.id === c.id), look = { ...stock(spec), wheels: { sport: 'police', sedan: 'taxi' }[c.id] ?? spec.wheel /* as rodas antigas dos dois têm pneu careca */, paint: { color: paints[i % paints.length], finish: i % 3 ? 'gloss' : 'metallic' }, neon: '' }, l = await loadCar(spec, garage.env, i), pair = await l.pair(look);
    if (traffic !== list) return; dress(actors[4 + i], l, pair, look); await garage.warm(pair, scene); /* com a tela ainda escura: sem isto o jogo engasgava quando cada modelo aparecia */ Object.assign(actors[4 + i], { w: c.w, input: c.input }); progress('cars', ++dressed / list.length);
  }));
}
town.onstep = n => progress('build', n / STEPS);
const ready = town.ready.then(() => { progress('build', 1); // o que depende da cidade pronta
  weather = createWeather(scene, camera, renderer, { air, lamps, shafts }); skylight = createSkyLight(renderer, scene, air); airborne = createAirborne(scene, weather, town.shedding); town.detail(config.quality);
  for (const r of RADARS) gates[r.id].draw(radars.best(r), nextMark(r));
  for (const m of [spots[1].light, spots[1].floor]) { const c = m.clone(); c.material = m.material.clone(); c.material.color.set(FLAG); flagPole.add(c); if (m === spots[1].light) flag.light = c; }
  flagPole.visible = false; spots[1].light.parent.parent.add(flagPole); // some nas corridas, junto com os outros pontos
});
// Com a garagem na tela, a cidade vai ficando pronta por trás: carros do trânsito, texturas e materiais. Sair dela fica rápido
async function getReady() {
  await ready; if (heated || mode !== 'garage') return; await hire(crowd()).catch(console.error); if (mode !== 'garage') return; const compiled = garage.compile(scene, scene);
  const maps = new Set(); scene.traverse(o => { for (const m of [o.material].flat()) if (m) for (const v of Object.values(m)) if (v?.isTexture && v !== street.env && (v.image || v.isDataTexture)) maps.add(v); });
  await garage.upload(maps, f => progress('send', f)); await compiled; hopefuls().forEach(([spec, look]) => loadCar(spec, garage.env).then(l => l.pair(look)).then(p => garage.warm(p, scene)).catch(() => {})); // os rivais da rua também, já que logo aparecem
}
async function toCity(at) { // at = evento de onde você volta; sem ele, sai da garagem, de frente para a rua
  numeros.step('cidade'); $('avisa').hidden = true;
  const many = crowd(); await hire(many);
  Object.assign(world, createWorld(trackOf(trackBy('c122'), mine.spec.id, fitted(mine.setup, '')))); park(world, ...(at ?? EXIT)); if (!at) [world.x, world.z, world.h] = EXIT;
  for (const c of traffic) if (Math.hypot(c.w.x - world.x, c.w.z - world.z) < 25) place(c.w, (c.w.idx + 60) % c.w.track.N, c.offsets[0]), c.w.y = c.w.track.y?.[c.w.idx] ?? 0;
  parade = null; const raced = event; race = event = null; course = town.show(null); Object.assign(car, { w: world, input });
  for (const s of spots) { const open = s.flee ? lawful() : !s.event || isOpen(s.event, done); s.open = open; for (const m of [s.light, s.floor]) m.material.color.set(open ? s.color : '#59607a'); }
  if (!goal || goal.home && !at || goal.event && (!goal.open || done[goal.event.id] && goal.event === raced)) goal = suggest();
  drawMap(ROADS, 0.17);
  foe = duel = null; $('duel').hidden = true; rest = 12; calm = 15; marks.length = 0; enter('city', [car, ...actors.slice(4, 4 + many)]); technique(); scout();
}
// ---------- Rivais soltos pela cidade: um por vez (rivais.js). Os três ficam vestidos, à espera, e se revezam ----------
let foe = null, duel = null, rest = 12, turnOf = Math.floor(Math.random() * 3), blinkFor = 0, met = 0, scouted = 0, crew = []; const marks = []; // rest = segundos até o próximo aparecer; marks = seu rastro; blinkFor = farol piscando
const cast = () => { live = [car, ...(foe ? [foe.a] : []), ...actors.slice(4, 4 + traffic.length), ...(hunt ? squad(hunt).map(u => actors[COP0 + u.slot]) : [])]; };
const hopefuls = () => pickRivals(trackBy('c122'), actors[0].id).map((id, i) => { const spec = CARS.find(s => s.id === id); return [spec, { ...stock(spec), ...LOOKS[Object.keys(LINES)[i]].setup }]; }); // quem são os três, já vestidos
async function scout() { // sem travar a saída: carrega com o jogo já rodando
  const mark = ++scouted, list = hopefuls(); crew = [];
  for (let i = 0; i < 3; i++) {
    const [spec, look] = list[i], l = await loadCar(spec, garage.env); if (mark !== scouted || mode !== 'city') return;
    const pair = await l.pair(look); await garage.warm(pair, scene); if (mark !== scouted || mode !== 'city') return;
    dress(actors[i + 1], l, pair, look); wear(pair[0].root, street.env, SHINE * shone); crew[i] = spec.id;
  }
}
function comeOut() {
  rest = 3; if (hunt) return; const i = turnOf % 3; if (!crew[i] || !done[LESSON] && !demo) return; const r = createRival(i, crew[i], tierOf(done), world); if (!r) return;
  turnOf++; foe = Object.assign(r, { a: actors[i + 1], hold: 0 }); Object.assign(foe.a, { w: r.w, input: r.input, gear: 1, revs: 0, cut: 0, spin: 0 }); mark(foe.a); cast(); voices();
}
function goAway(seconds) { foe.a.root.visible = false; foe = duel = null; $('duel').hidden = true; rest = seconds; cast(); voices(); }
function streetRival() { // um passo da física, na cidade
  trail(marks, world); if (!foe) { if ((rest -= DT) <= 0) comeOut(); return; }
  stepRival(foe, traffic, world, marks, !!duel?.mine); trail(foe.trail, foe.w); const d = Math.hypot(foe.w.x - world.x, foe.w.z - world.z);
  if (duel) { if (stepDuel(duel, world).over) settleDuel(); return; }
  foe.hold = d > 420 ? foe.hold + DT : 0; if (foe.hold > 5) goAway(6); // ficou para trás: outro aparece mais à frente
}
function flashLights() { // F: pisca o farol. Colado em um rival, é um desafio
  if (mode === 'garage' || cine.on) return; blinkFor = 0.5; audio?.tick();
  if (!foe || duel || hunt || offer(foe, world) !== '') return;
  duel = startDuel(foe, world); say([[foe, `“${LINES[foe.name].yes}”`]], 3.5); foe.answer = 1.2; audio?.beep(); rumble(0.2, 0.2, 0.5);
}
function settleDuel() {
  const { over, gap, clock } = duel, { name } = foe, prize = PURSE[foe.tier - 1], how = clock >= LIMIT ? diz`Acabou o tempo, ${over === 'win' ? diz('com você') : diz`com ${name}`} na frente.` : over === 'win' ? diz`Você abriu ${GAP} metros.` : diz`${name} abriu ${GAP} metros.`;
  if (over === 'win') { shop.earn(prize); tally.duels++; audio?.win(); rumble(0.4, 0.5, 0.8); } else audio?.beep(); saveGame(); numeros.note('duelo', name, over === 'win');
  notice(over === 'win' ? diz('Deixou para trás!') : diz`${name} sumiu na frente`, over === 'win' ? '#ffc53d' : '#ff6b6b', over === 'win' ? diz`Você ganhou ${cash(prize)}` : diz('Não custou nada. Encontre outro rival e tente de novo'), `${how} ${name}: “${LINES[name][over]}”`, 5200); goAway(40);
}
function duelHud() {
  if (hunt) return huntHud();
  const near = foe && !duel ? offer(foe, world) : null; $('dflash').hidden = near !== ''; if (foe && !met && !duel && Math.hypot(foe.w.x - world.x, foe.w.z - world.z) < 160) { met = 1; say([[foe, diz('está por perto, no radar. Cole nele e pisque o farol para desafiar')]], 6); }
  $('duel').hidden = !duel; if (!duel) return near;
  const m = Math.round(duel.gap), wait = duel.clock < 0, left = clamp(Math.ceil(LIMIT - duel.clock), 0, LIMIT); $('duel').style.setProperty('--c', LOOKS[foe.name].color);
  $('dname').textContent = diz`Desafio: ${foe.name}`; $('dgap').textContent = wait ? diz('Prepare-se') : duel.clock < 1 ? diz('Valendo!') : `${m} m ${duel.mine ? diz('na frente') : diz('atrás')}`; $('dgap').style.color = wait ? '#fff' : duel.mine ? '#5dffa0' : '#ff8a7a';
  $('dbar').style.transform = `translateX(${duel.mine || wait ? 0 : -100}%) scaleX(${wait ? 0 : Math.min(1, duel.gap / GAP)})`; $('dbar').style.transformOrigin = duel.mine ? 'left' : 'right'; $('dbar').style.background = duel.mine ? '#5dffa0' : '#ff8a7a'; $('dtime').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; $('drule').textContent = duel.mine ? diz`Você escolhe o caminho: ${foe.name} vem atrás. Abra ${GAP} m e ganhe ${cash(PURSE[foe.tier - 1])}` : diz`Siga ${config.guide ? diz('a faixa no chão') : diz('a rota no radar')} e passe ${foe.name}. Quem abrir ${GAP} m, ou estiver na frente no fim, vence. Vale ${cash(PURSE[foe.tier - 1])}`;
  return null;
}
// No desafio, com o rival na frente, a rota é a dele: vai no radar e na faixa do chão. Com você na frente, não há rota
let chaseWay = null, chaseIn = 0; const shownWay = () => duel ? chaseWay : way;
function findFoe() {
  if (!duel || duel.mine) { if (chaseWay) { chaseWay = null; stripKey = ''; } chaseIn = 0; return; }
  if (--chaseIn <= 0) { chaseWay = chasePath(foe, world); chaseIn = chaseWay.known ? 6 : 30; } // fora do rastro a conta é pesada
}
// Nome e distância em cima do rival; no desafio, se ele sai da tela, uma seta na borda diz para que lado
const tagAt = new THREE.Vector3();
function foeTag() {
  const el = $('foetag'), d = foe ? Math.hypot(foe.w.x - world.x, foe.w.z - world.z) : Infinity; if (el.hidden = !foe || !!hunt || cine.on || !!parade || !duel && (d > 160 || Math.abs(foe.w.y - world.y) > 3)) return;
  camera.updateMatrixWorld(); const v = tagAt.copy(foe.a.root.position).setY(foe.a.root.position.y + 2).applyMatrix4(camera.matrixWorldInverse), W = innerWidth, H = innerHeight, P = camera.projectionMatrix.elements, deep = Math.max(1, -v.z);
  let x = W / 2 * (1 + v.x * P[0] / deep), y = H / 2 * (1 - v.y * P[5] / deep); const seen = v.z < -1 && x > 70 && x < W - 70 && y > 60 && y < H - 60, a = seen ? Math.PI : Math.atan2(v.x, -v.z); if (el.hidden = !seen && !duel) return;
  if (!seen) { x = W / 2 + Math.sin(a) * W * 0.36; y = Math.max(190, H / 2 - Math.cos(a) * H * 0.43); } else if (duel) y = Math.max(y, 190); // abaixo do placar
  el.style.setProperty('--c', LOOKS[foe.name].color); el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; el.classList.toggle('off', !seen); el.firstElementChild.style.rotate = `${a}rad`; el.children[1].textContent = foe.name; el.lastElementChild.textContent = `${Math.round(d)} m`;
}
// ---------- Polícia (policia.js): correr demais num radar ou perto de uma viatura, ou dirigir com perigo perto dela, faz de você um procurado. Só na cidade. Quem bate ou raspa em viatura é perseguido sempre; por velocidade, só depois das primeiras medalhas (lawful) ----------
const escapes = createEscapes(demo ? { get: () => null, set() {} } : store), clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, COP = '#4d9dff';
let hunt = null, calm = 15, force = null, copKey = ''; // calm = segundos de sossego; force = as viaturas, carregadas uma vez; copKey = quem está na rua
const lawful = () => demo || !novice(), canHunt = (most = 0) => mode === 'city' && force === true && !hunt && !duel && !fading && calm <= most;
const patrols = () => hunt ? squad(hunt) : mode === 'city' ? traffic.filter(c => c.id === 'police') : [], copShade = () => hunt && performance.now() % 500 < 250 ? '#ff4d5e' : COP;
async function enlist() { // veste as viaturas da perseguição
  if (force) return; force = 'indo'; const spec = CARS.find(c => c.id === 'police');
  try { for (let i = 0; i < COPS; i++) { const look = stock(spec), l = await loadCar(spec, garage.env, i), pair = await l.pair(look); await garage.warm(pair, scene); dress(actors[COP0 + i], l, pair, look); wear(pair[0].root, street.env, SHINE * shone); } force = true; } catch (e) { force = null; console.error(e); }
}
// task = missão de fuga; from = a viatura do trânsito que viu você; quiet = o aviso do radar já está na tela
const WHY = { bump: diz('Você bateu na viatura'), crash: diz('A polícia viu você bater'), scrape: diz('Você passou raspando na viatura') };
const seat = units => { for (const u of units) { const a = actors[COP0 + u.slot]; if (a.w !== u.w || Math.hypot(a.prev.x - u.w.x, a.prev.z - u.w.z) > 6) { Object.assign(a, { w: u.w, input: u.input, gear: 1, revs: 0, cut: 0, spin: 0 }); mark(a); } } }; // põe cada viatura no carro que a mostra
function pursue({ task = null, from = null, why = '', quiet = false } = {}) {
  if (hunt || force !== true) return;
  hunt = Object.assign(createHunt(world, { tier: tierOf(done), level: task?.level ?? 1, fixed: !!task, from: from?.w, marks }), { task }); copKey = ''; seat(squad(hunt)); // já: a sirene toca no quadro seguinte, antes do próximo passo da física
  if (from) { const { w } = from; place(w, (w.idx + (w.track.N >> 1)) % w.track.N, from.offsets[0]); w.y = w.track.y?.[w.idx] ?? 0; } // ela saiu do trânsito: a do trânsito vai para longe
  $('prompt').hidden = true; rumble(0.3, 0.3, 0.6); if (!quiet) notice(task ? diz('Fuja!') : diz('Procurado!'), COP, task ? task.name : WHY[why] ?? diz('A polícia viu você correndo'), diz`A central rastreia você por ${WARM * hunt.level} segundos. Depois, fique ${HIDE[hunt.level]} fora da vista`);
}
function endHunt() { if (!hunt) return; for (const a of actors.slice(COP0)) a.root.visible = false; hunt = null; copKey = ''; calm = 60; $('duel').hidden = true; if (mode === 'city') cast(); }
function police() { // um passo da física, na cidade
  if (!hunt) { if (!force) enlist(); calm -= DT; const act = canHunt(50) && reckless(traffic, world, world.events), from = !act && lawful() && canHunt() && spotted(traffic, world); if (act) pursue(act); else if (from) pursue({ from }); return; } // direção perigosa quase não respeita o sossego
  stepHunt(hunt, traffic, world); const now = squad(hunt), key = now.map(u => u.slot).join();
  seat(now);
  if (key !== copKey) { copKey = key; const old = live; cast(); for (const a of old) if (!live.includes(a)) a.root.visible = false; }
  for (const n of hunt.news.splice(0)) {
    if (n === 'level') { notice(diz`Procurado, nível ${hunt.level}`, '#ff8a7a', hunt.level > 2 ? diz('Agora há bloqueios nas ruas') : diz('Chegou reforço'), diz`Fique ${HIDE[hunt.level]} segundos fora da vista para escapar`); audio?.beep(); }
    if (n === 'block') { notice(diz('Bloqueio à frente'), '#ff8a7a', diz('Freie cedo e escolha o lado aberto'), diz('Passar sem tocar nas viaturas vale um bônus')); audio?.beep(); }
    if (n === 'clean') { notice(diz('Passou limpo!'), '#5dffa0', hunt.extra >= 50 ? diz`Mais ${cash(Math.round(hunt.extra))} no prêmio` : diz('O prêmio já está no máximo'), diz('Você só recebe se escapar')); audio?.ding(); }
  }
  if (hunt.over && !hunt.told) { hunt.told = true; settleHunt(); }
}
function settleHunt() {
  const { task, over, clock: time } = hunt; numeros.note('fuga', task?.id ?? 'livre', over === 'free');
  if (over === 'free') {
    const won = purse(hunt), s = task && escapes.done(task, time), prize = won + (s?.paid ?? 0); shop.earn(prize); tally.escapes++; saveGame(); audio?.ding(); rumble(0.4, 0.5, 0.8);
    notice(diz('Você escapou!'), '#5dffa0', diz`Você ganhou ${cash(prize)}`, s ? `${task.name}: ${clock(time)}, ${s.now ? MEDALS[s.now] : diz('fora do tempo')}.${s.now < 3 ? diz` Para ${[diz('o bronze'), diz('a prata'), diz('o ouro')][s.now]}, escape em até ${clock(task.times[s.now])}.` : ''}` : diz`${clock(time)} de fuga, até o nível ${hunt.level}.`, 5200); return endHunt();
  }
  const cost = task || !lawful() ? 0 : ticket(hunt, shop.money); if (cost) shop.earn(-cost); saveGame(); audio?.beep(); calm = 60;
  notice(diz('Pegaram você'), '#ff6b6b', cost ? diz`Multa de ${cash(cost)}` : diz('Não custou nada'), task ? diz('Volte ao ponto da missão e tente de novo') : diz('O prêmio da fuga se perdeu. Seu carro e suas peças continuam com você'), 5200);
  fade(async () => { endHunt(); park(world, world.x, world.z, world.h, world.y); mark(car); snap(); });
}
function huntHud() {
  const h = hunt, near = Math.min(...squad(h).map(u => Math.hypot(u.w.x - world.x, u.w.z - world.z))), left = hide(h) - h.hidden, warm = Math.ceil(WARM * h.level - h.clock), held = h.held > 0.4, bar = held ? h.held / HOLD : h.seen ? 0 : h.hidden / hide(h), shade = held ? '#ff6b6b' : h.seen ? '#fff' : '#5dffa0', b = $('dbar').style;
  $('dflash').hidden = true; $('duel').hidden = !!h.over; $('duel').style.setProperty('--c', COP); $('dname').textContent = h.task ? diz`${h.task.name}, nível ${h.level}` : diz`Procurado, nível ${h.level} de 3`;
  $('dgap').textContent = held ? diz('Cercado! Acelere') : h.seen ? diz`Viatura a ${Math.round(near)} m` : warm > 0 ? diz('Fora da vista') : diz`Escondido, faltam ${Math.ceil(left)} s`; $('dgap').style.color = shade; $('dtime').textContent = clock(h.clock);
  b.transform = `translateX(${held ? -100 : 0}%) scaleX(${Math.min(1, bar)})`; b.transformOrigin = held ? 'right' : 'left'; b.background = shade;
  const goal = h.task && [...h.task.times].reverse().find(t => t >= h.clock); $('drule').textContent = diz`${h.task ? goal ? diz`${MEDALS[medalOf(h.task, h.clock)]} até ${clock(goal)}. ` : diz('Fora do tempo das medalhas. ') : ''}${warm > 0 ? diz`A central rastreia você por mais ${warm} s` : diz`Suma da vista por ${Math.round(hide(h))} s`}. Prêmio: ${cash(purse(h))}${h.bounty >= top(h) ? diz(' (máximo)') : ''}`; return null;
}
const outline = id => { const s = STRIPS[id]; if (s) return [s.from, s.from.map((v, i) => v + s.dir[i] * s.length)]; const { pts } = trackBy(id); return [...pts, pts[0]]; };
const stretch = e => { if (!e.span) return outline(e.track); const { pts, N } = trackBy(e.track), n = (e.span[1] - e.span[0] + N) % N; return Array.from({ length: n + 1 }, (_, i) => pts[(e.span[0] + i) % N]); }; // o que a prova usa do circuito
const QUICK = { type: 'race', track: 'c122', laps: 3, ease: 0 }; // corrida rápida da garagem: fora da carreira
const TEST = { type: 'test', track: 'c122', laps: Infinity }; // test-drive: pista livre, sem fim, sem prêmio e sem recorde
const rematch = e => !!(e.boss && done.final); // depois da carreira os chefes voltam mais fortes
const falls = new Map(); // derrotas seguidas para cada chefe, só enquanto o jogo está aberto
const build = (e, player) => e.type === 'drag' ? createDrag(STRIPS[e.track], player, mine.spec.id, { mods: fitted(mine.setup, ''), ease: e.ease, tier: tierOf(done) }) : createRace(trackBy(e.track), player, mine.spec.id, { ...e, ease: (e.ease ?? 0) - (rematch(e) ? e.id === 'final' ? 0.01 : 0.02 : 0) + (e.boss ? cocky(falls.get(e.id) ?? 0) : 0), solo: e.type !== 'race', mods: fitted(mine.setup, e.track), tier: tierOf(done) });
async function toRace(e) {
  const { cars } = build(e, {}); // só para saber os rivais: a corrida de verdade nasce em grid(), com tudo carregado
  await Promise.all(cars.slice(0, -1).map(async (c, i) => {
    const rival = CARS.find(s => s.id === c.id), look = { ...stock(rival), ...LOOKS[c.name].setup }, l = await loadCar(rival, garage.env), pair = await l.pair(look);
    dress(actors[i + 1], l, pair, look); await garage.warm(pair, scene);
  }));
  event = e; course = town.show(e.track, e.span); drawMap([stretch(e)]); loadBest(mine.spec.id, e.track + (e.rain ? '~chuva' : '')); if (e === TEST) { best = null; $('best').textContent = '–'; }
  grid(); if (e !== TEST) opening();
}
// Alinha todo mundo e recomeça a contagem
function grid() {
  cine.stop(); flagged = false;
  race = build(event, world); race.rematch = rematch(event);
  [race.player, ...race.cars.slice(0, -1)].forEach((c, i) => Object.assign(actors[i], { w: c.w, input: c.input }));
  enter('race', actors.slice(0, race.cars.length)); if (learning()) say([], 0); else { introduce(); if (!race.drag) technique(); } if (event.rain) { soak(); forecast.rain = 0.9; forecast.wet = forecast.cover = 1; } beeped = 4; boardIn = 0; awarded = false;
  if (event === TEST) race.clock = beeped = 0; numeros.note('inicio', event === TEST ? 'teste' : event.id ?? 'rapida', 0, mine.spec.id); if (event !== TEST) numeros.step('largou');
  $('last').textContent = $('delta').textContent = '–'; $('delta').className = '';
}
// Abertura: a câmera sobe o grid e apresenta cada rival, do último ao primeiro, e termina atrás do seu carro. "Correr de novo" vai direto para a contagem
const rideOf = c => CARS.find(s => s.id === c.id).name;
function opening() {
  const sideOf = a => { const o = live.filter(b => b !== a), h = a.w.h; return o.reduce((m, b) => m + (b.w.x - a.w.x) * Math.cos(h) - (b.w.z - a.w.z) * Math.sin(h), 0) > 0 ? -1 : 1; }; // o lado de fora da fila
  // na arrancada o muro fica do lado de fora: a câmera vem por dentro
  const chiefs = event.boss && [event.boss].flat(), foes = race.cars.slice(0, -1).map((c, i) => ({ who: actors[i + 1], name: c.name, color: LOOKS[c.name].color, face: PEOPLE[c.name]?.face, sub: rideOf(c),
    ...(chiefs ? { move: chiefs[i], secs: chiefs.length > 1 ? 2.5 : 3.8, tag: `${race.rematch ? diz('Revanche') : chiefs.length > 1 ? diz('A Última Volta') : diz('Chefe do circuito')}: ${chiefs.length > 1 ? venue(chiefs[i]).name : placeOf(event)}`, text: `“${BOSSES[chiefs[i]][chiefs.length > 1 ? 'back' : race.rematch ? 'again' : 'hi']}”` } : { move: race.drag ? 'lane' : 'rival', secs: 1.6, tag: c.level, text: c.bio }) })).reverse();
  const aims = goals(event, race), gold = event.type === 'time' ? fmt(aims[2]) : diz`nota ${Math.round(aims[2])}`;
  const me = { who: car, move: race.drag ? 'over' : 'you', secs: foes.length ? 1.5 : 2.6, tag: placeOf(event), name: typeOf(event).name, color: typeOf(event).color, text: foes.length ? how(event) : `${how(event)}. Ouro: ${gold}`, sub: rideOf(race.player) };
  cine.start([...foes, me].map(s => ({ ...s, side: sideOf(s.who) * (race.drag ? -1 : 1) })), { calm: !config.motion, then: snap }); introAt = race.clock;
}
// Chegada: câmera lenta de frente para o seu carro, com o lugar e a diferença. Depois vem o resultado
const headline = (pos, got) => event.id === 'final' ? pos ? diz('Ainda não foi dessa vez') : diz('A cidade é sua!') : event.boss ? pos ? diz('O chefe venceu') : diz('Chefe derrotado!') : race.player.out ? diz('Motor quebrado') : ['race', 'drag'].includes(event.type) ? pos ? diz`${nth(pos + 1)} lugar` : diz('Vitória!') : got ? diz`Medalha de ${MEDALS[got].toLowerCase()}!` : diz('Sem medalha');
function finish() {
  flagged = true; const me = race.player; if (me.out) return;
  const versus = ['race', 'drag'].includes(event.type), order = ranking(race), pos = order.indexOf(me), got = medal(event, race), win = versus ? !pos : got === 3, sec = s => `${s.toFixed(2).replace('.', COMMA)} s`; let text = '';
  if (versus) { const o = order[pos ? 0 : 1], d = pos ? me.time - o.time : o && (race.drag ? (me.s - o.s) / Math.max(o.v, 20) : gap(race, me, o)); if (o && d > 0) text = `${d < 0.5 ? diz('Por um fio! ') : ''}${pos ? diz`${o.name} chegou ${sec(d)} antes` : diz`${o.name} vem ${sec(d)} atrás`}`; }
  else text = event.type === 'time' ? race.best ? diz`Melhor volta: ${fmt(race.best)}` : '' : diz`Nota ${Math.round(average(race))}`;
  cine.start([{ who: car, move: 'finish', secs: win ? 3 : 2, side: 1, name: headline(pos, got), color: win ? '#ffc53d' : '#f2f3f5', text }], { calm: !config.motion, then() { boardIn = 0; snap(); } });
  rockets = win ? event.boss ? 9 : 5 : 0; rocketIn = 0; if (win) { audio?.win(); rumble(0.4, 0.5, 0.8); }
}
// Na abertura e na chegada o farol do jogador vira a luz do fotógrafo: vem de cima da câmera e ilumina quem está em cena. Uma luz a mais refaria todos os materiais
let filming = false, lit = false;
function aimLight() { lit = true; const { who } = cine.shot, { x, y, z } = who.root.position; car.root.worldToLocal(spot.position.copy(camera.position).setY(camera.position.y + 1.4)); car.root.worldToLocal(spot.target.position.set(x, y + 1, z)); spot.intensity = cine.dim ? 0 : 42 * clamp(camera.position.distanceTo(who.root.position) / 6, 0.6, 3); }
let flagged = false, introAt = 0, rockets = 0, rocketIn = 0;
const FIRE = [[6, 3.4, 0.7], [6, 0.8, 3.2], [0.8, 3.6, 6], [1.2, 6, 2.4]];
function fireworks(dt) { // estouram à frente do carro, no alto, para os dois lados da pista
  if (rockets <= 0 || (rocketIn -= dt) > 0) return; rocketIn = 0.28 + Math.random() * 0.15; rockets--;
  const { x, y, z } = car.root.position, h = car.root.rotation.y, back = -14 - Math.random() * 16, side = (rockets % 2 ? 1 : -1) * (3 + Math.random() * 9); // atrás do carro: a câmera olha para trás
  effects.burst(x + Math.sin(h) * back + Math.cos(h) * side, y + 7 + Math.random() * 6, z + Math.cos(h) * back - Math.sin(h) * side, FIRE[rockets % FIRE.length]); audio?.pop();
}
let fading = false;
function fade(fn) { // escurece, troca de lugar e clareia
  if (fading) return; fading = true; document.body.classList.add('fade');
  setTimeout(async () => { try { await fn(); } catch (err) { console.error(err); openGarage(); } document.body.classList.remove('fade'); fading = false; }, 350);
}
function openGarage() { nitro.reset(); nitroGlow.visible = false; parade = null; cine.stop(); if (unsaved()) saveGame(); mode = 'garage'; car.root.visible = true; audio?.siren(null); endHunt(); mine?.wear.clean(); $('result').hidden = $('prompt').hidden = $('duel').hidden = true; foe = duel = null; view.scene = garage.scene; document.body.classList.remove('city', 'drag', 'span'); document.body.classList.add('menu'); syncMusic(); garage.enter(mine && firstBuy(mine.spec, mine.setup) ? 'tires' : null); grade('garagem'); polish(); }
const exitRace = () => fade(() => event.id ? toCity(event.at) : openGarage()); // corrida rápida volta para a garagem

const spot = new THREE.SpotLight(0xdfe8ff, 900, 90, 0.6, 0.8, 1.4);
spot.position.set(0, 0.9, 2); spot.target.position.set(0, -0.6, 18); car.root.add(spot, spot.target);
const fill = new THREE.PointLight(0xffb070, 5, 12); fill.position.set(0, 4, -4); car.root.add(fill);

// ---------- Controles ----------
const keys = new Set(), input = { steer: 0, throttle: 0, brake: 0, handbrake: false, nitro: false, pull: 1 };
// Câmbio manual: E sobe, Q reduz. Fica de fora a arrancada, que tem o seu, e tudo o que o carro faz sozinho
const manual = () => config.manual && !race?.drag && !parade && !(demo && race) && !(race && (race.clock < 0 || race.player.time !== null));
function stick(d) { if (!manual()) return; const to = shift(car.gear, d, world.vx, car.top); if (to === car.gear) return; car.gear = to; car.cut = d > 0 ? 0.13 : 0.06; if (d > 0) audio?.shift(); }
let audio = null;
// o navegador só libera som depois do primeiro toque ou tecla
let music = true, fresh = false; // fresh = este toque acabou de ligar o som
const syncMusic = () => { audio?.setMusic(music && mode === 'garage' ? config.music : 0); $('radio').classList.toggle('on', music && !!audio); }; // música só na garagem
const toggleMusic = () => { if (!fresh || !music) music = !music; syncMusic(); }; // o primeiro toque já liga a música: não desliga de novo
const nextTrack = () => { audio?.skip(); music = true; syncMusic(); };
const wake = () => { fresh = !audio; if (!audio) { audio = createAudio(); audio.volume(config.sound); audio.pause(false); syncMusic(); voices(); } };
function voices() { audio?.setCars(mode === 'race' ? live.map(a => a.id) : foe ? [car.id, foe.id] : [car.id]); }
addEventListener('pointerdown', () => { usePad(false); wake(); if (!paused) cine.stop(); }); $('tplay').addEventListener('click', e => { toggleMusic(); e.currentTarget.blur(); }); $('tnext').addEventListener('click', e => { nextTrack(); e.currentTarget.blur(); });
const reset = () => { if (race?.drag) return; if (mode === 'city') park(world, world.x, world.z, world.h, world.y); else if (race.clock < 0 || race.player.time !== null) return; else place(world, world.idx); mark(car); snap(); };
addEventListener('keydown', e => {
  usePad(false); wake();
  if (paused) return pauseKey(e);
  if (cine.on && ['KeyR', 'KeyT'].includes(e.code)) return;
  if (cine.on && ['Enter', 'Space'].includes(e.code)) { e.preventDefault(); if (!e.repeat) cine.stop(); return; }
  if (!e.repeat && mode === 'garage') {
    if (e.code === 'KeyM') toggleMusic(); if (e.code === 'KeyN') nextTrack();
  }
  if (mode === 'garage') { if (e.code === 'Escape') { e.preventDefault(); if (!e.repeat) openTitle(); } else if (e.code === 'KeyJ') { if (!e.repeat) garagePage('tasks'); } else garage.key(e); return; }
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (!e.repeat) {
    if (e.code === 'KeyR') reset(); if (e.code === 'KeyF') flashLights(); if (race?.drag && ['Space', 'KeyE'].includes(e.code)) race.shift = true; if (e.code === 'KeyE') stick(1); if (e.code === 'KeyQ') stick(-1);
    if (e.code === 'Escape') { e.preventDefault(); return pause(); } if (e.code === 'KeyM') return pause('map'); if (e.code === 'KeyJ') return pause('tasks'); if (e.code === 'KeyP') return pause('phone');
    if (e.code === 'Enter' && !$('result').hidden && e.target.tagName !== 'BUTTON') onward().click();
    if (e.code === 'Enter' && mode === 'city') accept();
    if (e.code === 'KeyT' && mode === 'city') nextGoal();
    if (e.code === 'KeyL') saveConfig({ guide: !config.guide });
  }
  keys.add(e.code);
});
$('again').addEventListener('click', e => { e.currentTarget.blur(); grid(); }); let shown = 0; // hora em que o resultado apareceu
const onward = () => $($('result').classList.contains('shop') ? 'leave' : 'again'); // depois da primeira vitória, o botão principal leva à garagem
$('leave').addEventListener('click', () => fade(openGarage)); $('tocity').addEventListener('click', () => fade(() => toCity(event.at)));
const suggest = () => { const e = nextMission(done, crowns); return spots.find(s => e && s.event === e) ?? spots[1]; };
// Marcador: um destino livre, posto no mapa em cima da rua mais próxima do clique. Só existe enquanto é o destino
const FLAG = '#c8ff4d', flag = { name: diz('Marcador'), at: [0, 0], color: FLAG, open: true, mark: true, back: null }, flagPole = new THREE.Group();
function flagAt(x, z) { const [px, pz, py = 0] = snapRoad(x, z); if (goal !== flag) flag.back = goal; flag.at = [px, pz]; flag.y = py; flagPole.position.set(px, py + ground(px, pz), pz); goal = flag; }
const unmark = () => { goal = flag.back && flag.back.open !== false && !(flag.back.event && done[flag.back.event.id]) ? flag.back : suggest(); };
const nextGoal = () => { const list = spots.filter(s => s.open); goal = list[(list.indexOf(goal) + 1) % list.length]; };
// Ponto de evento sob o carro
const here = () => duel || hunt ? undefined : spots.find(s => Math.abs(world.y - (s.at[3] ?? 0)) < 3 && Math.hypot(s.at[0] - world.x, s.at[1] - world.z) < 12);
function accept() { const s = here(); if (!s || !s.open) return; goal = s; if (s.flee) return pursue({ task: s }); fade(s.home ? openGarage : () => toRace(s.event)); }
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
document.addEventListener('visibilitychange', () => { audio?.pause(document.hidden); });
let padOn = false, buzz = 0; const pad = createPad(); // padOn = o último comando veio do controle; buzz = segundos até a próxima vibração
const gamepad = () => navigator.getGamepads().find(p => p?.connected && p.mapping === 'standard');
function rumble(seconds, strong, weak) {
  if (!config.rumble || !padOn || buzz > 0) return;
  buzz = seconds; gamepad()?.vibrationActuator?.playEffect?.('dual-rumble', { duration: seconds * 1000 + 40, strongMagnitude: clamp(strong, 0, 1), weakMagnitude: clamp(weak, 0, 1) })?.catch(() => {});
}
// Controle, teclado e mouse valem sempre, ao mesmo tempo. O último usado decide só o nome dos botões nos avisos
function usePad(on) {
  if (on === padOn) return; padOn = on; document.body.classList.toggle('pad', on); document.body.classList.toggle('mudo', on && !audio);
  for (const k of document.querySelectorAll('[data-pad]')) { k.dataset.key ??= k.textContent; k.textContent = on ? label(k.dataset.pad, gamepad()?.id) : k.dataset.key; }
}
const press = code => pauseKey({ code, repeat: false, preventDefault() {} }), visible = q => [...q].filter(e => !e.disabled && e.checkVisibility());
// Leva o foco ao vizinho mais próximo naquela direção
function roamFocus(list, dir) {
  const mid = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width / 2, r.height / 2]; }, now = list.includes(document.activeElement) ? document.activeElement : null; if (!now) return list[0]?.focus();
  const [x, y, w, h] = mid(now), side = dir === 'Left' || dir === 'Right', sign = dir === 'Left' || dir === 'Up' ? -1 : 1; let best = null, least = Infinity;
  for (const e of list) { const [a, b, c, d] = mid(e), along = sign * (side ? a - x : b - y), off = side ? Math.max(0, Math.abs(b - y) - (h + d) * 0.5) : Math.max(0, Math.abs(a - x) - w - c); if (e !== now && along > 4 && along + off * 4 < least) { least = along + off * 4; best = e; } }
  if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); }
}
function padMenu({ hits, move }, dt) {
  const page = panels.find(p => !p.hidden), on = document.activeElement, big = page.classList.contains('root');
  if (hits.includes('Menu')) return resume(); if (hits.includes('B')) return press('Escape');
  if (big) { if (move === 'Up' || move === 'Down') press('Arrow' + move); if (hits.includes('A') && page.contains(on)) on.click(); return; }
  const turn = hits.includes('RB') - hits.includes('LB'); if (turn) { const tabs = visible(page.querySelectorAll('.tabs button')), i = tabs.findIndex(b => b.hasAttribute('aria-current')); return tabs[(i + turn + tabs.length) % tabs.length].click(); }
  if (page.dataset.panel === 'map') return padMap(hits, dt);
  if (pad.ry) page.querySelector('.body').scrollTop += pad.ry * 1100 * dt;
  if (move) { const d = { Left: -1, Right: 1 }[move], tell = (...t) => t.forEach(n => on.dispatchEvent(new Event(n, { bubbles: true })));
    if (d && on.type === 'range') { d > 0 ? on.stepUp() : on.stepDown(); tell('input', 'change'); } else if (d && on.tagName === 'SELECT') { on.selectedIndex = clamp(on.selectedIndex + d, 0, on.length - 1); tell('change'); }
    else roamFocus(visible(page.querySelectorAll('button, input, select, summary')), move); }
  if (hits.includes('A') && page.contains(on)) { if (on.tagName === 'SELECT') { on.selectedIndex = (on.selectedIndex + 1) % on.length; on.dispatchEvent(new Event('change', { bubbles: true })); } else on.click(); }
}
// No mapa o analógico leva uma mira; perto da beirada é o mapa que anda. Os gatilhos aproximam onde ela está
function padMap(hits, dt) {
  const c = $('big'), w = c.clientWidth, h = c.clientHeight, z = pad.rt - pad.lt, go = (k, a, b) => pad[k] || pad.held.has(b) - pad.held.has(a), dx = go('x', 'Left', 'Right'), dy = go('y', 'Up', 'Down'); aim ??= [w / 2, h / 2];
  if (dx || dy) { const speed = 620 * dt, edge = 70, was = [eye.x, eye.z]; aim = [aim[0] + dx * speed, aim[1] + dy * speed]; const out = [aim[0] - clamp(aim[0], edge, w - edge), aim[1] - clamp(aim[1], edge, h - edge)];
    eye.x -= out[0] / eye.k; eye.z -= out[1] / eye.k; bigMap(); aim = [clamp(aim[0] - (was[0] - eye.x) * eye.k, 0, w), clamp(aim[1] - (was[1] - eye.z) * eye.k, 0, h)]; bigMap(); }
  if (Math.abs(z) > 0.1) zoomMap(Math.exp(z * 2 * dt), ...aim);
  if (hits.includes('X')) press('KeyT');
  if (hits.includes('A')) { const r = c.getBoundingClientRect(); grab = null; c.dispatchEvent(new MouseEvent('click', { clientX: r.left + aim[0], clientY: r.top + aim[1] })); }
}
let lookUp = false;
function padFrame(dt) {
  const p = gamepad(), got = pad.read(p, dt), { hits, move } = got; if (!p) return;
  if (got.used) { usePad(true); if (navigator.userActivation?.hasBeenActive) wake(); document.body.classList.toggle('mudo', !audio); } // botão de controle não conta como toque para o navegador soltar o som
  const has = b => hits.includes(b); if (fading || document.body.classList.contains('fade')) return pad.swallow();
  if (paused) { padMenu(got, dt); return pad.swallow(); }
  if (mode === 'garage') {
    garage.look(pad.rx * dt * 2.4, pad.ry * dt * 1.2); if (move) garage.pad(move); for (const b of ['LB', 'RB', 'A', 'B']) if (has(b)) garage.pad(b);
    if (has('X')) $('test').click(); if (has('Y')) garagePage('tasks'); if (has('View') && !$('quick').hidden) $('quick').click(); if (has('Menu')) openTitle(); if (has('RT')) $('rev').click(); if (has('L3')) toggleMusic(); if (has('R3')) nextTrack();
    return pad.swallow();
  }
  if (has('Menu')) return pause(); if (has('View')) return pause('map');
  if (cine.on) { if (has('A') || has('B')) { cine.stop(); pad.swallow(); } return; }
  if (!$('result').hidden) { // meio segundo de folga: quem cruza a linha apertando o nitro não recomeça sem querer
    const list = visible($('result').querySelectorAll('button')); if (move === 'Left' || move === 'Right') roamFocus(list, move);
    if (performance.now() - shown > 700) { if (has('A')) (list.includes(document.activeElement) ? document.activeElement : onward()).click(); else if (has('B')) ($('tocity').hidden ? $('leave') : $('tocity')).click(); }
    return pad.swallow();
  }
  if (has('Up')) return pause('map'); if (has('Down')) return pause('tasks'); if (has('R3')) return pause('phone'); if (has('Left')) saveConfig({ guide: !config.guide });
  if (has('Y')) reset(); if (race?.drag && (has('X') || has('RB'))) race.shift = true;
  const up = pad.ry < -0.6; if (manual()) { if (has('RB')) stick(1); if (has('LB')) stick(-1); if (up && !lookUp) flashLights(); } else if (has('RB') && !race?.drag) flashLights(); lookUp = up; // no manual, RB e LB trocam de marcha, e o analógico direito fica com o farol (cima) e com olhar para trás (baixo)
  if (mode === 'city') { if (has('X')) accept(); if (has('Right')) nextGoal(); }
}
function readInput() {
  if (parade) return Object.assign(input, autopilot(world, world.track.line, parade.v), { nitro: false, handbrake: false });
  if (demo && mode === 'race' && !race.drag) return Object.assign(input, autopilot(world, world.track.line, world.track.ideal.v));
  const k = (...c) => c.some(x => keys.has(x)) ? 1 : 0;
  const ramp = (cur, goal, up, down) => cur + clamp(goal - cur, -(Math.abs(goal) < Math.abs(cur) || goal * cur < 0 ? down : up) * DT, (Math.abs(goal) < Math.abs(cur) || goal * cur < 0 ? down : up) * DT);
  let steer = k('KeyA', 'ArrowLeft') - k('KeyD', 'ArrowRight'), thr = k('KeyW', 'ArrowUp'), brk = k('KeyS', 'ArrowDown');
  input.handbrake = !!k('Space'); input.nitro = !!k('ShiftLeft', 'ShiftRight');
  const p = gamepad();
  let analog = false;
  if (p) {
    const x = p.axes[0], b = p.buttons;
    if (Math.abs(x) > 0.1 || b[7].value > 0.02 || b[6].value > 0.02) {
      analog = true; if (Math.abs(x) > 0.1) steer = -Math.sign(x) * ((Math.abs(x) - 0.1) / 0.9) ** 1.5; thr = Math.max(thr, b[7].value); brk = Math.max(brk, b[6].value);
    }
    input.nitro ||= pad.down('A'); input.handbrake ||= pad.down('B');
  }
  input.steer = ramp(input.steer, steer, analog ? 14 : 6, analog ? 14 : 12);
  input.throttle = analog ? thr : ramp(input.throttle, thr, 8, 14);
  input.brake = analog ? brk : ramp(input.brake, brk, 12, 14);
}

// ---------- Painel ----------
const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
let best = null, bestKey = '';
function loadBest(id, track) { // um recorde por carro e circuito; o do E34 no 122 segue na chave antiga, a do Cupê, que tinha o mesmo acerto
  bestKey = (id === 'e34' ? 'ucg-best-v2' : `ucg-best-v2-${id}`) + (track === 'c122' ? '' : '@' + track); best = null;
  try { best = JSON.parse(local.getItem(bestKey)); } catch { /* recorde ilegível: começa do zero */ }
  if (!(best?.time > 0 && Array.isArray(best.times))) best = null; else if (!validPath(best.path)) delete best.path;
  $('best').textContent = best ? fmt(best.time) : '–';
  $('record').textContent = best ? diz`Seu recorde: ${fmt(best.time)}` : diz('Sem recorde ainda');
}
let cornerTimer = 0;
const cornerRows = [...$('corner').querySelectorAll('div')];
const SHADE = { perfect: '#5dffa0', good: '#ffc53d', late: '#ff6b6b', early: '#ff9a4d', low: '#ff9a4d', spin: '#ff6b6b' }; let shiftTimer = 0;
function flashShift(text, color) { const el = $('shift'); el.textContent = text; el.style.color = color; clearTimeout(shiftTimer); shiftTimer = setTimeout(() => { el.textContent = ''; }, 1100); }
// Onde a batida pega na lataria: n aponta para o que foi atingido. Raspando de lado, quem encosta primeiro é a ponta que vai na frente
function scrape({ n: [nx, nz], force }) {
  const s = Math.sin(world.h), c = Math.cos(world.h), lx = nx * c - nz * s, lz = nx * s + nz * c, half = carBox.max.x * 0.98, end = lz > 0 ? carBox.max.z : -carBox.min.z, t = Math.min(half / Math.max(Math.abs(lx), 1e-3), end / Math.max(Math.abs(lz), 1e-3));
  const z = lz * t + (Math.abs(lx) > 0.6 ? Math.sign(world.vx) * 1.1 : 0); mine.wear.hit(lx * t, 0.52, clamp(z, carBox.min.z, carBox.max.z), 0.3 + force * 0.07);
}
function onEvent(e) {
  if (e.type === 'shift') { audio?.shift(); flashShift(QUALITY[e.quality], SHADE[e.quality]); rumble(0.1, e.quality === 'perfect' ? 0.3 : 0.7, 0.4); }
  if (e.type === 'launch') { flashShift(TAKEOFF[e.quality], SHADE[e.quality]); $('talk').hidden = true; }
  if (e.type === 'broke') { audio?.crash(9); flashShift(diz('Motor quebrado'), '#ff6b6b'); }
  if (e.type === 'hit') { scrape(e); audio?.crash(e.force); chase.hit(e.force); buzz = 0; rumble(e.daze ? 0.5 : 0.2, e.force * 0.12, e.force * 0.2); if (e.daze) flashShift(diz('Batida forte: motor falhando'), '#ff6b6b'); }
  if (e.type === 'lap') {
    $('last').textContent = fmt(e.time);
    if (!best || e.time < best.time) {
      best = { time: e.time, times: Array.from(e.times, t => t === undefined ? null : +t.toFixed(3)), path };
      $('best').textContent = fmt(best.time);
      if (event !== TEST && !demo) try { local.setItem(bestKey, JSON.stringify(best)); } catch { /* sem armazenamento: vale só nesta sessão */ }
    }
  }
  if (e.type === 'corner' && race?.player.time === null) {
    const [word, color] = e.total >= 95 ? [diz('PERFEITA'), '#5dffa0'] : e.total >= 85 ? [diz('ÓTIMA'), '#5dffa0'] : e.total >= 70 ? [diz('BOA'), '#ffc53d'] : e.total >= 50 ? [diz('REGULAR'), '#ffc53d'] : learning() ? [diz('QUASE'), '#ffc53d'] : [diz('RUIM'), '#ff6b6b'];
    const h = $('corner').querySelector('h2'); h.textContent = `${word} +${e.points}`; h.style.color = color;
    [e.entry, e.apex, e.exit].forEach((v, i) => { cornerRows[i].querySelector('i').style.transform = `scaleX(${v / 100})`; cornerRows[i].querySelector('b').textContent = Math.round(v); });
    cornerRows[1].firstElementChild.textContent = e.glided ? diz('De lado') : diz('Ápice'); $('corner').querySelector('p').textContent = e.tip;
    $('corner').classList.add('on'); clearTimeout(cornerTimer); cornerTimer = setTimeout(() => $('corner').classList.remove('on'), 2600);
  }
}
// Mapa: o circuito inteiro ajustado ao quadro ou, com zoom (pixels por metro), um radar redondo com a cidade em volta do carro
const RADAR = 230, ROUTE = '#ffc53d';
const map = $('map').getContext('2d'); let mp = null, mapPath = null, lanePath = null, skyPath = null, follow = false;
function drawMap(lines, zoom) {
  follow = !!zoom;
  const xs = lines.flat().map(p => p[0]), zs = lines.flat().map(p => p[1]), [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)], k = Math.min((RADAR - 20) / (x1 - x0), (RADAR - 20) / (z1 - z0));
  mp = zoom ? (x, z) => [-x * zoom, -z * zoom] : (x, z) => [10 + (x1 - x) * k, 10 + (z1 - z) * k]; mapPath = new Path2D(); lanePath = new Path2D(); skyPath = new Path2D(); // +x é esquerda
  for (const l of lines) l.forEach((p, i) => (LANES.has(l) ? lanePath : HIGHS.has(l) ? skyPath : mapPath)[i ? 'lineTo' : 'moveTo'](...mp(...p)));
}
// Casinha amarela: a garagem, no radar e no mapa grande
const house = (g, x, y, k) => { g.beginPath(); for (const [a, b] of [[0, -9], [9, -1], [6, -1], [6, 7], [-6, 7], [-6, -1], [-9, -1]]) g.lineTo(x + a * k, y + b * k); g.closePath(); g.stroke(); g.fillStyle = '#ffc53d'; g.fill(); };
const diamond = (g, x, y, r) => { g.beginPath(); for (const [a, b] of [[0, -r], [r, 0], [0, r], [-r, 0]]) g.lineTo(x + a, y + b); g.closePath(); }; // radar de velocidade
const chevron = (g, x, y, h, k, color) => { g.save(); g.translate(x, y); g.rotate(-h); g.beginPath(); for (const [a, b] of [[0, -10], [7, 8], [0, 4], [-7, 8]]) g.lineTo(a * k, b * k); g.closePath(); g.lineWidth = 4; g.strokeStyle = '#05060c'; g.stroke(); g.lineWidth = 1.5; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = color; g.fill(); g.restore(); }; // rival solto
let radarOff = false;
function hud(rpm, gear) {
  $('speed').textContent = Math.round(Math.abs(world.vx) * 3.6);
  $('gear').textContent = world.vx < -0.5 ? 'R' : gear; $('gear').className = manual() ? hint(gear, world.vx, car.top) : '';
  $('rpm').firstChild.style.transform = `scaleX(${rpm / 8000})`;
  $('rpm').firstChild.style.background = rpm > 7000 ? '#ff4d5e' : '';
  $('nitro').firstChild.style.transform = `scaleX(${world.nitro})`; $('nitro').firstChild.style.opacity = world.dry || world.daze > 0 ? 0.4 : 1; // apagado: secou e ainda não dá para usar
  $('lap').textContent = world.lapOn ? fmt(world.lapT) : '0:00.00';
  $('points').textContent = world.score.toLocaleString(LOCALE);
  $('streak').textContent = world.streak > 1 ? diz`${world.streak} curvas seguidas, x${Math.min(5, world.streak)}` : '';
  const ref = best?.times[world.idx], now = world.times[world.idx], d = $('delta');
  if (world.lapOn && ref != null && now !== undefined) { const v = now - ref; d.textContent = (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2); d.className = v <= 0 ? 'up' : 'down'; }
  if (config.quality <= 0.5 && (radarOff = !radarOff)) return; // máquina fraca: o radar se redesenha quadro sim, quadro não
  const C = RADAR / 2, rim = C - 4, [mx, my] = mp(world.x, world.z), [ox, oy] = follow ? [C - mx, C - my] : [0, 0];
  map.setTransform(2, 0, 0, 2, 0, 0); map.clearRect(0, 0, RADAR, RADAR); map.save(); // o dobro de pontos, para ficar nítido
  if (follow) { map.beginPath(); map.arc(C, C, rim, 0, 7); map.fillStyle = '#080a14d9'; map.fill(); map.clip(); }
  map.save(); map.translate(ox, oy); map.lineWidth = 1.4; map.strokeStyle = '#8b93ad'; map.stroke(lanePath); map.lineWidth = 6; map.strokeStyle = '#000a'; map.stroke(mapPath); map.lineWidth = 2.5; map.strokeStyle = '#cfd6ea'; map.stroke(mapPath); map.lineWidth = 6; map.strokeStyle = '#000a'; map.stroke(skyPath); map.lineWidth = 2.5; map.strokeStyle = SKY; map.stroke(skyPath);
  const path = race ? null : shownWay()?.pts; if (path) { map.beginPath(); map.moveTo(mx, my); for (let i = 1; i < path.length; i++) map.lineTo(...mp(path[i][0], path[i][1])); map.lineJoin = 'round'; map.lineWidth = 8; map.strokeStyle = '#05060c'; map.stroke(); map.lineWidth = 4.5; map.strokeStyle = duel ? LOOKS[foe.name].color : ROUTE; map.stroke(); }
  map.restore();
  const dot = (w, color, r) => { map.fillStyle = color; map.beginPath(); const [px, py] = mp(w.x, w.z); map.arc(px + ox, py + oy, r, 0, 7); map.fill(); };
  if (race && ghostSpot) dot({ x: ghostSpot[0], z: ghostSpot[1] }, '#7fd8ff80', 4);
  if (race) race.cars.forEach(c => dot(c.w, c.player ? '#ffc53d' : LOOKS[c.name].color, c.player ? 5 : 4));
  else for (const s of spots) if (s !== goal && !s.home) dot({ x: s.at[0], z: s.at[1] }, s.open ? s.color : '#59607a', 4.5);
  if (!race) for (const r of RADARS) if (r !== goal) { const [px, py] = mp(...r.at); diamond(map, px + ox, py + oy, 6); map.fillStyle = r.color; map.fill(); }
  if (!race && foe) { const [px, py] = mp(foe.w.x, foe.w.z), dx = px - mx, dy = py - my, f = duel && follow ? Math.min(1, (rim - 9) / Math.hypot(dx, dy)) : 1; chevron(map, mx + dx * f + ox, my + dy * f + oy, foe.w.h, duel ? 1.1 : 0.8, LOOKS[foe.name].color); } // no desafio ele nunca sai do radar
  if (!race) for (const c of patrols()) { const [px, py] = mp(c.w.x, c.w.z); if (c.block) { map.fillStyle = '#ff4d5e'; map.fillRect(px + ox - 3.5, py + oy - 3.5, 7, 7); } else chevron(map, px + ox, py + oy, c.w.h, hunt ? 0.8 : 0.6, copShade()); }
  map.restore(); if (!follow) return;
  map.beginPath(); map.arc(C, C, rim, 0, 7); map.lineWidth = 7; map.strokeStyle = '#05060c'; map.stroke(); map.lineWidth = 3; map.strokeStyle = '#cfd6ea'; map.stroke();
  if (!duel) for (const s of new Set([spots.find(s => s.home), goal])) { // garagem e destino: fora do alcance, ficam na borda, do lado certo
    const [px, py] = mp(...s.at), dx = px - mx, dy = py - my, f = Math.min(1, rim / Math.hypot(dx, dy)), x = C + dx * f, y = C + dy * f; map.lineWidth = 2.5; map.strokeStyle = s === goal ? '#fff' : '#05060c';
    if (s.home) house(map, x, y, 1); else { if (s.goals) diamond(map, x, y, 9); else { map.beginPath(); map.arc(x, y, 7, 0, 7); } map.fillStyle = s.color; map.fill(); map.stroke(); } }
  map.save(); map.translate(C, C); map.rotate(-world.h); map.beginPath(); for (const p of [[0, -10], [7, 8], [0, 4], [-7, 8]]) map.lineTo(...p); map.closePath(); map.lineWidth = 3; map.strokeStyle = '#05060c'; map.stroke(); map.fillStyle = '#fff'; map.fill(); map.restore();
}
const chiefsOf = e => new Intl.ListFormat(LOCALE).format([e.boss].flat().map(b => BOSSES[b].name));
// [título, explicação] de um ponto da cidade, para o aviso na rua e para o mapa
const placeName = (x, z, y = 0) => y > 0.5 && nearest(x, z, false, y).s?.[8] || diz(district(x, z, y)); // as rodovias suspensas têm nome próprio
const climb = s => (s.at[3] ?? s.y ?? 0) > 3 && world.y < 3 ? diz(' Fica no viaduto: suba por uma das rampas, em laranja no mapa.') : '';
const placeOf = e => e.title ?? venue(e.track).name;
const describe = s => { const e = s.event; if (s.flee) { const b = escapes.best(s); return [s.name, s.open ? diz`Suma da vista da polícia, no nível ${s.level}. Bronze até ${clock(s.times[0])}, prata ${clock(s.times[1])} e ouro ${clock(s.times[2])}.${b ? diz` Seu tempo: ${clock(b)}` : ''}` : diz`Abre com ${NEED} medalhas`]; } if (s.mark) return [diz`Marcador: ${placeName(...s.at, s.y)}`, diz('Um lugar escolhido por você. Some quando você chega.')]; if (s.goals) { const b = radars.best(s), n = levelOf(s, b); return [diz`Radar: ${s.name}`, diz`Passe o mais rápido que puder, em qualquer sentido. Bronze ${s.goals[0]}, prata ${s.goals[1]} e ouro ${s.goals[2]} km/h. ${b ? diz`Seu recorde: ${b} km/h, ${n ? MEDALS[n].toLowerCase() : diz('ainda sem medalha')}` : diz('Você ainda não passou por aqui')}. ${n < 3 ? diz`As três metas pagam ${cash(2500)} no total` : diz('Todas as metas cumpridas')}`]; } return s.home ? ['Boxe 9', diz('Trocar de carro ou modificar')] : [`${s.name}: ${placeOf(e)}`, s.open ? diz`${e.type === 'drag' ? diz`${STRIPS[e.track].length} metros`  : e.span ? e.tip : diz`${e.laps} volta${e.laps > 1 ? 's' : ''}`}. ${e.id === 'final' ? diz`Contra ${chiefsOf(e)}, os três melhores chefes` : e.boss ? `${BOSSES[e.boss].name}: ${BOSSES[e.boss].bio}` : { race: diz('Três rivais: Navalha, Neblina e Faísca'), time: diz('Vale a sua melhor volta'), line: diz('Vale a média das notas nas curvas'), curve: diz('Largada em movimento. Vale a nota da freada, do traçado e da saída de cada curva'), drag: diz('Três rivais e marcha na mão: troque na faixa verde') }[e.type]}. ${['race', 'drag'].includes(e.type) ? diz`Rivais no nível ${tierOf(done)} de ${TIERS}. ` : ''}${e.rain ? diz('Pista molhada: menos aderência para todos, então freie mais cedo. ') : ''}${e.boss ? done[e.id] ? diz('Você já venceu. Vencer de novo') : diz('Só a vitória vale: ela') : diz`Sua medalha: ${done[e.id] ? MEDALS[done[e.id]] : diz('nenhuma')}. O ouro`} paga ${cash(pay(e, done[e.id] ?? 0, 3))}` : e.id === 'final' ? diz`Fechado: vença todos os chefes. ${region(e).some(o => done[o.id]) ? diz`Ainda faltam ${chiefsOf({ boss: region(e).filter(o => !done[o.id]).map(o => o.boss) })}` : diz('São nove, um por circuito')}` : e.boss ? diz`Fechado: falta medalha neste circuito em ${new Intl.ListFormat(LOCALE).format(region(e).filter(o => !done[o.id]).map(o => typeOf(o).name.toLowerCase()))}` : diz`Fechado: precisa de ${e.need} estrelas, você tem ${stars(done)}`]; };
// Caminho pelas ruas até o destino. A conta pesada só é refeita quando o destino muda; com o carro andando, basta seguir a árvore
const level = s => s.at[3] ?? s.y ?? 0; let way = null, wayTree = null, wayKey = '', wayIn = 0, reach = null;
function findWay(now) {
  const key = [...goal.at, level(goal)].join(); if (key !== wayKey) { wayKey = key; wayTree = tree(goal.at[0], goal.at[1], level(goal)); now = true; }
  if (now || --wayIn <= 0) { wayIn = 6; way = route(wayTree, world.x, world.z, world.y); }
}
// Metros pelas ruas até um lugar. Com o jogo parado, uma conta só, a partir do carro, serve para todos
function far(s) {
  let m; if (s === goal && !paused) m = way?.meters; else { if (reach?.at[0] !== world.x || reach.at[1] !== world.z) reach = tree(world.x, world.z, world.y); m = route(reach, s.at[0], s.at[1], level(s))?.meters; }
  return `${Math.round((m ?? Math.hypot(s.at[0] - world.x, s.at[1] - world.z)) / 10) * 10} m`;
}
function cityHud(dt) {
  if (goal === flag && Math.abs(flag.y - world.y) < 3 && Math.hypot(flag.at[0] - world.x, flag.at[1] - world.z) < 14) { unmark(); audio?.ding(); }
  flagPole.visible = goal === flag; if (goal === flag) flag.light.material.opacity = 0.7 * clamp((Math.hypot(flag.at[0] - world.x, flag.at[1] - world.z) - 14) / 40, 0, 1);
  const s = here(), p = $('prompt'), left = (dx, dz, h) => Math.atan2(dx * Math.cos(h) - dz * Math.sin(h), dx * Math.sin(h) + dz * Math.cos(h));
  findWay(); const to = way ? ahead(way.pts, 45) : goal.at, [dx, dz] = [to[0] - world.x, to[1] - world.z]; // a seta aponta para o caminho, não para o destino em linha reta
  findFoe(); foeTag(); const near = duelHud(); if (talkFor > 0 && (talkFor -= dt) <= 0) $('talk').hidden = true; p.hidden = !s;
  if (near !== null && !s) {
    p.hidden = false; $('talk').hidden = true; $('pkey').hidden = true; $('pname').textContent = diz`${foe.name}, de ${rideOf(foe)}`; $('pinfo').textContent = near ? diz`${near} para desafiar` : diz`Quem abrir ${GAP} metros vence. Vale ${cash(PURSE[foe.tier - 1])}`;
  } else if (s) {
    const text = describe(s);
    $('pname').textContent = text[0]; $('pinfo').textContent = s.event?.id === LESSON && !done[LESSON] ? diz`Duas voltas contra três rivais. Chegue entre os três primeiros e ganhe até ${cash(s.event.prize)}` : text[1]; $('pkey').hidden = !s.open; $('pkey').lastChild.textContent = s.flee ? diz(' para começar a fuga') : diz(' para entrar');
  } else if (!hunt && !duel && !stars(done) && goal.event?.id === LESSON) { // primeira saída: como chegar à primeira corrida
    p.hidden = false; $('pkey').hidden = true; $('pname').textContent = diz('Sua primeira corrida'); $('pinfo').textContent = way?.meters < 60 ? diz`É logo ali: pare dentro do círculo e aperte ${padOn ? 'X' : 'Enter'}` : diz`Siga a ${config.guide ? diz('faixa amarela no chão') : diz('seta amarela no alto da tela')}, por ${far(goal)}. ${padOn ? diz('Gatilho direito acelera, esquerdo freia') : diz('W acelera, S freia, A e D viram')}`;
  }
  $('where').textContent = placeName(world.x, world.z, world.y); $('stars').textContent = diz`${stars(done)} de ${EVENTS.length * 3} estrelas, ${cash(shop.money)}`;
  $('target').textContent = goal.name + (goal.event ? `, ${placeOf(goal.event)}` : ''); $('dist').textContent = far(goal);
  $('aim').textContent = goal.event ? how(goal.event) : goal.flee ? diz('Suma da vista da polícia') : goal.goals && nextMark(goal) ? diz`Passe a ${nextMark(goal)} km/h ou mais` : '';
  $('arrow').style.rotate = `${-left(dx, dz, camH)}rad`;
  for (const q of spots) q.light.material.opacity = (q === goal ? 0.7 : q.open ? 0.35 : 0.12) * clamp((Math.hypot(q.at[0] - world.x, q.at[1] - world.z) - 14) / 40, 0, 1); // some de perto, para não cegar
}

// ---------- Contagem, posição e resultado ----------
let beeped = 4, boardIn = 0, awarded = false;
// Recados sobre os rivais: quem são, na largada, e quando erram
const SLIPS = { over: diz('passou do giro'), soon: diz('trocou cedo demais'), late: diz('freou tarde demais'), early: diz('freou cedo demais'), exit: diz('perdeu a saída') }; let talkFor = 0, finale = 0; // finale = segundos até a tela de encerramento
function say(lines, seconds) {
  $('talk').replaceChildren(...lines.map(([c, text]) => { const p = document.createElement('p'), b = document.createElement('b'); b.textContent = c.name; b.style.color = LOOKS[c.name].color; p.append(b, ' ' + text); return p; }));
  $('talk').hidden = !lines.length; talkFor = seconds;
}
// ---------- Os primeiros minutos ----------
// Até a terceira medalha, uma faixa no chão da cidade leva ao destino, e a garagem diz o que fazer
const novice = () => EVENTS.filter(e => done[e.id]).length < 3;
const firstBuy = (spec, setup) => novice() && done[LESSON] && Object.keys(STAGES).every(k => setup[k] === stock(spec)[k]) && shop.money >= (shop.missing(spec.id, { ...stock(spec), tires: 's1' })?.price ?? Infinity);
function advice(spec, setup) {
  if (shop.lacks(spec.id)) return diz`${spec.name} abre com ${shop.opensAt(spec.id)} estrelas e custa ${cash(shop.carPrice(spec.id))}. Você tem ${stars(done)}. Ganhe medalhas na cidade.`;
  if (!novice() || !shop.hasCar(spec.id)) return ''; if (!done[LESSON]) return diz`Sua primeira corrida fica aqui perto. Saia para a cidade e siga a ${config.guide ? diz('faixa amarela no chão') : diz('seta amarela')}.`;
  if (firstBuy(spec, setup)) return diz('Boa primeira compra: pneus de Rua. Com mais aderência, você sai mais rápido de cada curva.');
  const e = nextMission(done, crowns); return diz`Próxima missão: ${typeOf(e).name}, ${placeOf(e)}. ${how(e)}.`;
}
const STRIP = 50, stripColor = new THREE.Color(), strip = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })); let stripWay = null, stripKey = '', stripPath = [];
{ const g = strip.geometry, ix = []; for (let i = 0; i < STRIP - 1; i++) ix.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2); g.setIndex(ix); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(STRIP * 6), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(STRIP * 8), 4)); strip.frustumCulled = false; strip.renderOrder = 4; strip.visible = false; scene.add(strip); }
// A faixa fica parada no asfalto e só é refeita quando o destino muda ou o carro sai do caminho
function paintStrip() {
  const way = shownWay(), key = duel ? 'duel' : wayKey, long = duel ? STRIP : 30; // no desafio, 150 m na cor do rival, para qualquer piloto; no passeio, 90 m até a terceira medalha
  strip.visible = !race && !parade && !hunt && !cine.on && config.guide && (!!duel || novice()) && !!way; if (!strip.visible || stripWay === way) return; stripWay = way;
  const near = () => stripPath.reduce((m, [x, z, y], i) => { const d = Math.hypot(x - world.x, z - world.z) + Math.abs(y - world.y) * 3; return d < m[0] ? [d, i] : m; }, [Infinity, 0]);
  let [off, at] = stripKey === key ? near() : [Infinity]; if (off > 18 || duel && at + long >= stripPath.length) { stripKey = key; stripPath = duel ? lane(way.pts.slice(1), 1e4).slice(3) : lane(way.pts, 1e4); [off, at] = near(); } // no desafio ela já nasce na mão da direita, sem o cotovelo da saída
  const { position: p, color: c } = strip.geometry.attributes, pts = stripPath.slice(at, at + long); stripColor.setRGB(1, 0.56, 0.05); if (duel) stripColor.set(LOOKS[foe.name].color); strip.geometry.setDrawRange(0, Math.max(0, pts.length - 1) * 6);
  pts.forEach(([x, z, y, u, v], i) => { const a = (duel ? 0.62 : 0.8) * clamp((i - 1) / 3, 0, 1) * clamp((pts.length - 1 - i) / 8, 0, 1); for (const s of [0, 1]) { const w = s ? -0.45 : 0.45; p.setXYZ(2 * i + s, x - v * w, y + 0.05 + ground(x - v * w, z + u * w), z + u * w); c.setXYZW(2 * i + s, stripColor.r, stripColor.g, stripColor.b, a); } }); p.needsUpdate = c.needsUpdate = true;
}
// Na primeira prova de cada tipo, uma frase diz o que vale
const BRIEF = { line: diz('Sem rivais. Cada curva vale nota pela freada, pelo traçado e pela saída: siga a faixa e freie quando ela ficar vermelha.'), time: diz('Sem rivais. Vale a sua melhor volta: freie com o carro reto e saia forte das curvas.'), curve: diz('O carro já larga andando. Cada curva vale nota pela freada, pelo traçado e pela saída.') };
// Uma vez por sessão, em cada carro que rende de lado, como usar a técnica dele
const taughtCars = new Set();
function technique() {
  const style = styleOf(car.id); if (!style || taughtCars.has(car.id)) return; taughtCars.add(car.id); const key = padOn ? 'B' : diz('Espaço');
  $('talk').textContent = style === 'rali' ? diz`Carro de rali: vire, toque no freio de mão (${key}) e pise fundo. De lado ele anda mais e enche o nitro` : diz`Traseira solta: vire e toque no freio de mão (${key}). De lado ele abre mais, mas enche o nitro`; $('talk').hidden = false; talkFor = 7;
}
const firstOf = type => !EVENTS.some(e => e.type === type && done[e.id]);
// Primeira corrida: no lugar dos recados, a aula. Cada frase fica pelo menos meio segundo, menos a de frear, que entra na hora
const learning = () => event.id === LESSON && !done[LESSON]; let taught = 0;
function teach(dt) {
  const me = race.player, ahead = Math.min(...race.cars.map(c => c !== me && c.dist > me.dist ? (c.dist - me.dist) * race.ds : Infinity)), text = me.time === null ? lesson(world, { clock: race.clock, n: race.notes.length, ahead, pad: padOn }) ?? '' : '', el = $('talk');
  if ((taught += dt) < 0.5 && !text.startsWith(diz('Freie')) || text === el.textContent) return;
  taught = 0; el.textContent = text; el.hidden = !text; el.classList.toggle('stop', !!text && text.startsWith(diz('Freie')));
}
const introduce = () => event.id && BRIEF[event.type] && firstOf(event.type) ? ($('talk').textContent = BRIEF[event.type], $('talk').hidden = false, talkFor = 9) : race.drag && firstOf('drag') ? ($('talk').textContent = padOn ? diz('Segure o ponteiro na faixa verde com o gatilho até o sinal abrir. RB troca de marcha: aperte quando acender verde.') : diz('Use W para manter o ponteiro na faixa verde até o sinal abrir. Espaço troca de marcha: aperte quando acender verde.'), $('talk').hidden = false, talkFor = 9) : say(race.cars.filter(c => !c.player).map(c => [c, c.bio]), 5);
// Aviso da pista molhada, na contagem, em cima dos recados dos rivais
function soak() { const p = document.createElement('p'), b = document.createElement('b'); b.textContent = diz('Pista molhada.'); b.style.color = typeOf(event).color; p.append(b, diz(' Menos aderência: freie mais cedo e acelere com calma')); $('talk').prepend(p); $('talk').hidden = false; talkFor = 6; }
const row = (tag, cells) => { const tr = document.createElement('tr'); cells.forEach(c => { const td = document.createElement(tag); td.textContent = c; tr.append(td); }); return tr; };
function raceHud(dt) {
  if (race.player.time !== null && !flagged) finish();
  const { clock, player } = race, n = Math.ceil(-clock), { type } = event;
  if (clock < 0 && n < beeped) { beeped = n; $('count').textContent = n; audio?.beep(); }
  if (clock >= 0 && beeped > 0) { beeped = 0; $('count').textContent = diz('JÁ!'); audio?.go(); }
  if (clock > 1) $('count').textContent = '';
  if (learning()) { teach(dt); race.slips.length = 0; }
  if (talkFor > 0 && (talkFor -= dt) <= 0) $('talk').hidden = true;
  for (const { car: c, by, slip } of race.slips.splice(0)) if (clock > 2 && player.time === null && (by === player || Math.hypot(c.w.x - world.x, c.w.z - world.z) < 60)) say([[c, `${SLIPS[slip ?? c.slip]}${by === player ? diz(' com você colado') : ''}`]], 2.4);
  if ((boardIn -= dt) > 0) return; // quatro vezes por segundo basta para ler
  boardIn = 0.25;
  if (event === TEST) { $('raim').textContent = ''; $('pos').textContent = diz('Test-drive'); $('lapn').textContent = diz`Volta ${Math.max(0, Math.floor(player.dist / race.N)) + 1}. Esc abre o menu`; $('board').replaceChildren(); return; }
  const order = ranking(race), pos = order.indexOf(player), goal3 = goals(event, race), show = v => type === 'time' ? fmt(v) : Math.round(v);
  $('lapn').textContent = race.drag ? diz`${Math.max(0, Math.ceil((race.length - player.s) / 10) * 10)} m para a chegada` : event.span ? diz`Curva ${Math.min(race.curves, race.notes.length + 1)} de ${race.curves}` : diz`Volta ${clamp(Math.floor(player.dist / race.N) + 1, 1, race.laps)} de ${race.laps}`;
  const versus = type === 'race' || type === 'drag'; $('raim').textContent = versus && event.id ? how(event) : '';
  if (versus) {
    $('pos').textContent = nth(pos + 1);
    $('board').replaceChildren(...order.map((c, i) => {
      if (race.drag) { const m = Math.round(c.s - player.s), tr = row('td', [i + 1, c.name, c.player || clock < 0 || c.time !== null ? '' : `${m < 0 ? '−' : '+'}${Math.abs(m)} m`]); tr.style.color = c.player ? '#ffc53d' : LOOKS[c.name].color; return tr; }
      const g = c.player ? 0 : gap(race, player, c);
      const tr = row('td', [i + 1, c.name, c.player || clock < 0 || c.time !== null ? '' : `${g < 0 ? '−' : '+'}${Math.abs(g).toFixed(1)}`]);
      tr.style.color = c.player ? '#ffc53d' : LOOKS[c.name].color; return tr;
    }));
  } else {
    const has = medal(event, race);
    $('pos').textContent = type === 'time' ? race.best ? fmt(race.best) : '–' : race.notes.length ? Math.round(average(race)) : '–';
    $('board').replaceChildren(...[3, 2, 1].map(m => { const tr = row('td', [MEDALS[m], show(goal3[m - 1])]); tr.style.color = has >= m ? '#5dffa0' : '#cfd6ea'; return tr; }));
  }
  if (player.time === null || cine.on) return;
  const got = medal(event, race);
  $('place').textContent = headline(pos, got);
  $('rstars').replaceChildren(...(event.id ? [make('b', '★'.repeat(got)), '★'.repeat(3 - got)] : []));
  $('table').replaceChildren(...(versus ? [row('th', ['', diz('Piloto'), diz('Carro'), diz('Tempo')]), ...order.map((c, i) => {
    const tr = row('td', [nth(i + 1), c.player ? diz('Você') : `${c.name} (${c.level})`, CARS.find(s => s.id === c.id).name, c.time === null ? diz('na pista') : c.out ? diz('quebrou') : i === 0 ? fmt(c.time) : `+${(c.time - order[0].time).toFixed(2)} s`]);
    if (c.player) tr.className = 'me'; return tr;
  })] : [row('th', ['', type === 'time' ? diz('Melhor volta') : diz('Nota média')]), ...[3, 2, 1].map(m => row('td', [MEDALS[m], show(goal3[m - 1])])), ...(event.span ? [diz('Freada'), diz('Traçado'), diz('Saída')].map((n, k) => row('td', [n, Math.round(race.parts.reduce((s, p) => s + p[k], 0) / Math.max(1, race.parts.length))])) : []), Object.assign(row('td', [diz('Você'), type === 'time' ? race.best ? fmt(race.best) : '–' : Math.round(average(race))]), { className: 'me' })]));
  if (awarded) return;
  awarded = true; shown = performance.now(); $('result').hidden = false; $('talk').hidden = true; $('tocity').hidden = !event.id; $('corner').classList.remove('on');
  const before = EVENTS.filter(e => isOpen(e, done)).length, was = tierOf(done), shut = CARS.filter(c => !NPC.includes(c.id) && shop.lacks(c.id)), old = done[event.id] ?? 0; let chief = null, won = 0, note = diz('Corrida rápida não paga prêmio. Os eventos da cidade pagam.');
  if (event.id) {
    won = pay(event, old, got); if (won) shop.earn(won);
    if (got > old) { done[event.id] = got; if (!demo) store.set('ucg-carreira', done); }
    const more = EVENTS.filter(e => isOpen(e, done)).length - before, next = EVENTS.filter(e => !e.boss && !isOpen(e, done)).sort((a, b) => a.need - b.need)[0]; chief = !event.boss && got && !old && EVENTS.find(e => e.boss === event.track && isOpen(e, done) && !done[e.id]);
    note = `${won ? diz`Você ganhou ${cash(won)}. ` : ''}${got > old ? `+${got - old} ${got - old > 1 ? diz('estrelas') : diz('estrela')}. ` : ''}${more ? diz`${more > 1 ? diz`${more} eventos novos abertos` : diz('Evento novo aberto')} na cidade!` : next ? diz`${next.need - stars(done) > 1 ? diz`Faltam ${next.need - stars(done)} estrelas` : diz('Falta 1 estrela')} para o próximo evento.` : ''}`;
  }
  if (race.rematch && got && !crowns.has(event.id)) { crowns.add(event.id); shop.earn(event.prize); if (!demo) store.set('ucg-coroas', [...crowns]); shop.legend = crowns.size === CROWNS.length; note = diz`Coroa ${crowns.size} de ${CROWNS.length}! Você ganhou ${cash(won + event.prize)}. ${shop.legend ? diz('A cidade tem uma lenda: a pintura Ouro da Lenda está na garagem, na aba Pintura.') : ''}`; }
  tally.races++; if (event.id === 'final' && pos && !old) tally.lost++; if (['race', 'drag'].includes(type) && !pos) tally.wins++; saveGame(); numeros.note('fim', event.id ?? 'rapida', got, mine.spec.id); numeros.step('terminou'); if (got && event.id) numeros.step(event.boss ? 'chefe' : 'medalha');
  if (event.span && race.parts.length) { const mean = [0, 1, 2].map(k => race.parts.reduce((s, p) => s + p[k], 0)), k = mean.indexOf(Math.min(...mean)); if (got < 3) note += diz` ${[diz('Sua freada pode melhorar: freie mais tarde, forte e reto'), diz('Chegue mais perto da faixa por dentro da curva'), diz('Segure um pouco a entrada e acelere mais cedo na saída')][k]}. Enter repete.`; }
  if (race.drag) note += ` ${player.out ? diz('O motor não aguentou: troque antes de o ponteiro chegar ao vermelho.') : diz`${TAKEOFF[player.launch]}. Trocas perfeitas: ${player.shifts.filter(q => q === 'perfect').length} de ${player.shifts.length}.`}`;
  if (tierOf(done) > was) note += diz` Os rivais melhoraram: agora correm no nível ${tierOf(done)} de ${TIERS}, então cuide do seu carro.`;
  if (event.boss) { const n = got ? 0 : (falls.get(event.id) ?? 0) + 1; falls.set(event.id, n); if (n > 1) note += event.id === 'final' ? diz(' Eles já acham que ganharam: na próxima vão correr um pouco mais devagar.') : diz` ${BOSSES[event.boss].name} já acha que ganhou: na próxima vai correr um pouco mais devagar.`; }
  const freed = shut.filter(c => !shop.lacks(c.id)).map(c => c.name); if (freed.length) note += diz` ${freed.length > 1 ? diz('Carros liberados') : diz('Carro liberado')} na garagem: ${freed.join(diz(' e '))}.`;
  if (chief) note += diz` ${BOSSES[chief.boss].name}, chefe do circuito, quer um duelo com você.`;
  const then = got && !old && !chief && nextMission(done, crowns); if (then) note += diz` Próxima missão: ${typeOf(then).name}, ${placeOf(then)}.`;
  const reward = event.id === LESSON && got > 0 && !old; $('result').classList.toggle('shop', reward); if (reward) note = diz`Você ganhou ${cash(won)}: passe na garagem e compre a primeira peça.${got < 3 ? diz(' Pódio melhor paga a diferença.') : ''}`;
  if (event.id === LESSON && !got) note = diz('Chegue entre os três primeiros para ganhar o prêmio. Olhe a cor da faixa e tente de novo.');
  const talker = event.boss && BOSSES[event.id === 'final' ? 'anel' : event.boss]; if (talker) note = `${talker.name}: “${event.id === 'final' ? pos ? diz('Os chefes ainda mandam aqui.') : diz('Os chefes agora respondem a você.') : talker[pos ? 'lose' : 'win']}” ${note}`;
  if (!demo && event.id !== 'final' && !old && got && isOpen(EVENTS.at(-1), done) && !done.final) note += diz(' A Última Volta está aberta.');
  if (event.id === 'final' && got && !old) finale = 3.5;
  $('news').textContent = note;
}

// ---------- Pausa: menu, mapa e configurações ----------
const menu = $('pause'), panels = [...menu.querySelectorAll('section')]; let paused = false, seen = null, direct = false; // direct = o mapa foi aberto no M: fechar volta para a rua, não para o menu
const root = () => mode === 'garage' ? 'title' : 'main'; // na garagem o menu é a tela de abertura
function panel(name) {
  if (name === 'main') { if (direct) return resume(); name = root(); }
  for (const p of panels) p.hidden = p.dataset.panel !== name;
  if (name === root()) homeInfo(); if (name === 'leave') leaveInfo(); if (name === 'end') fillEnd(); $('tend').hidden = !done.final;
  if (name === 'map') { aim = null; seen = goal; eye.zoom = 1; bigMap(); }
  if (name === 'config') { $('clang').disabled = mode !== 'garage'; $('lnote').textContent = mode === 'garage' ? diz('O jogo reabre no idioma escolhido, sem perder nada.') : diz('Para trocar o idioma, volte ao menu principal.'); }
  if (name === 'saves') return saves(); if (name === 'phone') return phone.show(); phone.hide();
  if (name === 'tasks') { tasks(); if (!$('kgo').hidden) return $('kgo').focus(); }
  panels.find(p => !p.hidden).querySelector('button, input').focus();
}
function pause(name = 'main') {
  if (mode === 'garage' || paused || fading) return;
  paused = true; keys.clear();
  audio?.update({ cars: live.map(() => ({ revs: 0, load: 0, speed: 0, gain: 0 })), slip: 0, speed: 0, boost: 0 });
  $('pwhere').textContent = mode === 'city' ? placeName(world.x, world.z, world.y) : event === TEST ? diz('Test-drive') : `${typeOf(event).name}: ${placeOf(event)}`;
  $('quit').firstChild.textContent = mode === 'city' ? diz('Menu principal') : event === TEST ? diz('Voltar para a garagem') : diz('Sair da corrida');
  menu.showModal(); direct = false; panel(name); direct = name !== 'main';
}
// O que cada opção traz, embaixo do nome dela, e a carreira em números no canto
const total = EVENTS.length * 3, meter = f => { const i = make('i', '', { className: 'meter' }); i.style.setProperty('--f', `${f * 100}%`); return i; };
function homeInfo() {
  const next = nextMission(done, crowns), town = mode === 'city', hints = { play: diz('Escolha o carro e saia para a cidade'), tasks: next ? diz`Próxima: ${typeOf(next).name}, ${placeOf(next)}` : diz('Ouro em todos os eventos'), config: diz('Imagem, som, horário e clima'), phone: town && phone.coming ? diz`Mensagem nova: ${phone.coming.from}` : diz('As conversas da história'), saves: diz`Perfil ${slot} em uso`, news: NEWS[0][1], credits: diz('Quem fez os carros, os sons e a cidade'), end: diz('Seus números e o que falta conquistar'),
    resume: town ? diz('Voltar para a rua') : diz('Voltar para a pista'), map: town && goal ? diz`Seu destino está a ${far(goal)}` : diz('Ver o circuito'), save: demo ? diz('Na demonstração nada fica salvo') : keeper.at ? diz`Último salvamento: ${savedAt(keeper.at)}` : diz('Grava o progresso deste perfil'), quit: town ? diz('Volta para a garagem') : event === TEST ? diz('O teste acaba aqui') : diz('Esta prova não vai contar') };
  for (const s of menu.querySelectorAll('[data-hint]')) s.textContent = hints[s.dataset.hint] ?? '';
  const facts = [[diz('Estrelas'), diz`${stars(done)} de ${total}`, stars(done) / total], [diz('Chefes'), diz`${beaten(done)} de ${9}`, beaten(done) / 9], ...(done.final ? [[diz('Coroas'), diz`${crowns.size} de ${CROWNS.length}`, crowns.size / CROWNS.length]] : []), [diz('Dinheiro'), cash(shop.money)], [diz('Carro'), CARS.find(c => c.id === car.id)?.name]];
  for (const ul of menu.querySelectorAll('.facts')) ul.replaceChildren(...facts.filter(f => f[1]).map(([n, v, f]) => { const li = make('li', ''); li.append(make('small', n), make('b', v)); if (f !== undefined) li.append(meter(f)); return li; }));
}
// Sair da cidade com algo por salvar: diz o que se perde e deixa escolher
function leaveInfo() {
  const min = Math.floor(keeper.time / 60), when = keeper.at ? diz`Desde o último salvamento (${savedAt(keeper.at)})` : diz('Desde que você começou'), km = (keeper.meters / 1000).toFixed(1).replace('.', COMMA);
  $('lwhat').textContent = diz`${when}, você dirigiu ${min ? `${min} min` : diz('menos de 1 min')} e andou ${km} km. Se sair sem salvar, esses dados serão perdidos.${hunt ? diz(' A fuga em andamento termina sem prêmio.') : duel ? diz(' O desafio em andamento termina sem prêmio.') : ''}`;
}
const goHome = () => { resume(); fade(() => { openGarage(); showTitle(); }); };
$('lsave').addEventListener('click', () => { if (saveGame()) goHome(); else $('lwhat').textContent = diz('Não consegui salvar: o navegador recusou. Libere espaço ou saia da janela anônima. Seu progresso de agora continua valendo enquanto o jogo estiver aberto.'); });
$('lquit').addEventListener('click', () => { keeper.undo(); goHome(); });
$('save').addEventListener('click', () => { const ok = saveGame(''); homeInfo(); if (!ok) $('save').lastChild.textContent = diz('Não consegui salvar: o navegador recusou'); });
// Missões: a próxima, o caminho da carreira e tudo o que há para fazer. Escolher uma marca o destino e volta para a rua
const onTasks = () => paused && !$('klist').closest('section').hidden, make = (tag, text, more) => Object.assign(document.createElement(tag), { textContent: text }, more);
$('nlist').append(...NEWS.map(([day, name, list], i) => {
  const d = make('details', '', { open: !i }), top = make('summary', name), ul = make('ul', ''); top.append(make('time', new Date(`${day}T12:00`).toLocaleDateString(LOCALE, { dateStyle: 'long' }), { dateTime: day })); ul.append(...list.map(t => make('li', t))); d.append(top, ul); return d;
}));
function garagePage(name) { if (paused || fading || document.body.classList.contains('fade')) return; paused = true; menu.showModal(); direct = false; panel(name); direct = true; }
// O celular: as conversas da história. O que já foi lido fica no perfil
const onPhone = () => paused && !$('plog').closest('section').hidden, story = createStory(demo ? null : store.get('ucg-historia'), picks => { if (!demo) store.set('ucg-historia', picks); });
const phone = createPhone({ story, now: () => ({ street: mode === 'city', raced: Object.keys(done).length > 0, done, crowns: crowns.size, lost: tally.lost }), ring: () => audio?.ding(), open: () => pause('phone'), close: () => resume() });
function pick(s) { goal = s; resume(); if (mode === 'city') audio?.ding(); }
function tasks() {
  const next = nextMission(done, crowns), now = race && event.id ? event : next, spot = e => spots.find(s => s.event === e), busy = !!race;
  const steps = career(done, crowns), at = steps.findIndex(p => !p[2]);
  $('kpath').replaceChildren(...steps.map(([name, how, ok], i) => { const li = make('li', `${name}${how ? `, ${how}` : ok ? diz(', feita') : ''}`, { className: ok ? 'ok' : '' }); if (i === at) li.setAttribute('aria-current', 'step'); return li; }));
  $('ktag').textContent = race && event.id ? diz('Você está nesta prova') : diz('Próxima missão'); $('kname').textContent = now ? `${typeOf(now).name}: ${placeOf(now)}` : diz('Tudo feito'); $('know').style.setProperty('--c', now ? typeOf(now).color : '#ffc53d');
  $('kwhy').textContent = now ? `${how(now)}. ${why(now, done)}${mode === 'city' ? diz` Fica a ${far(spot(now))}.${climb(spot(now))}` : ''}` : diz('Você tem ouro em todos os eventos da cidade.'); $('kgo').hidden = !next || busy; $('kgo').onclick = () => pick(spot(next));
  $('kstars').replaceChildren(make('b', diz`${stars(done)} de ${total} estrelas`), meter(stars(done) / total), `${busy ? diz('Termine ou saia da prova para escolher outra missão.') : diz('Escolha qualquer missão aberta para marcar o destino.')}`, make('small', diz`Rivais no nível ${tierOf(done)} de ${TIERS}. ${toNext(done) ? diz`Com mais ${toNext(done)} medalha${toNext(done) > 1 ? 's' : ''} em provas novas, eles melhoram.` : diz('É o nível mais alto.')}`));
  const item = (s, name, state, sub, pay, off) => { const b = make('button', '', { disabled: off || busy, onclick: () => pick(s) }); b.classList.toggle('shut', !!off); b.style.setProperty('--c', s.color); const l = make('span', name), r = make('span', state), m = MEDALS.indexOf(state); if (m > 0) r.prepend(make('b', `${'★'.repeat(m)} `, { className: 'medal' })); l.append(make('small', sub)); r.append(make('small', pay)); b.append(make('i', ''), l, r); if (s === goal) b.setAttribute('aria-current', 'true'); return b; };
  const box = (name, full, of, rows, open) => { const d = make('details', '', { open, className: full === of ? 'ok' : '' }), top = make('summary', name); top.append(make('span', diz`${full} de ${of}`), meter(full / of)); d.append(top, ...rows); return d; };
  $('klist').replaceChildren(...GROUPS.map(g => box(g.name, g.events.filter(e => done[e.id]).length, g.events.length, g.events.map(e => { const no = lock(e, done), same = g.main && !e.span;
    return item(spot(e), same ? typeOf(e).name : e.title ?? `${placeOf(e)}: ${TYPES[e.type].name.toLowerCase()}`, no || (e.boss ? crowns.has(e.id) ? diz('Coroa') : done[e.id] ? done.final ? diz('Revanche') : diz('Vencido') : diz('Aberto') : done[e.id] ? MEDALS[done[e.id]] : diz('Aberto')), how(e) + (e.laps > 1 ? diz`, ${e.laps} voltas` : ''), mode === 'city' && !no ? far(spot(e)) : cash(e.prize), !!no); }), g.events.includes(now))),
    box(diz('Radares de velocidade'), RADARS.filter(r => levelOf(r, radars.best(r))).length, RADARS.length, RADARS.map(r => item(r, r.name, MEDALS[levelOf(r, radars.best(r))], nextMark(r) ? diz`Passe a ${nextMark(r)} km/h ou mais` : diz('Todas as metas cumpridas'), mode === 'city' ? far(r) : '', false)), false),
    box(diz('Fugas da polícia'), ESCAPES.filter(s => escapes.best(s)).length, ESCAPES.length, ESCAPES.map(s => { const n = medalOf(s, escapes.best(s)), next = s.times[n]; return item(s, s.name, lawful() ? MEDALS[n] : diz`${NEED} medalhas`, next ? diz`Escape do nível ${s.level} em até ${clock(next)}` : diz('Todas as metas cumpridas'), mode === 'city' && lawful() ? far(s) : '', !lawful()); }), false));
}
// Fim da carreira: o carro passeia sozinho pelos nove circuitos, ao amanhecer, com o que cada chefe disse ao perder. Depois vem o resumo
let parade = null; // { v } = o carro anda sozinho pela linha ideal, sem trânsito
const TOUR = [['porto', 0.3], ['c122', 0.55], ['historico', 0.35], ['chinatown', 0.3], ['orla', 0.4], ['industrial', 0.45], ['serra', 0.5], ['via', 0.2], ['anel', 0.6]];
function cruise(id, f) {
  const track = trackOf(trackBy(id), mine.spec.id, fitted(mine.setup, id)), i = Math.round(f * track.N) % track.N; Object.assign(world, createWorld(track)); place(world, i, track.line[i]); spots[1].light.parent.parent.visible = false;
  parade = { v: track.ideal.v.map(v => Math.min(v * 0.6, 34)) }; world.vx = parade.v[i]; settle(world); mark(car); acc = 0; street.full(world.x, world.z, world.y + ground(world.x, world.z)); snap();
}
function ending() {
  if (paused || fading || race && !awarded) return void (finale = 1); // no meio de outra coisa: espera
  fade(async () => {
    await toCity(); live = [car]; for (const a of actors.slice(1)) a.root.visible = false; flagged = false;
    for (let i = 0; i < 80; i++) forecast.step(0.1, 'limpo', 'Centro', 'manha');
    const hours = tally.time >= 3600 ? diz`${Math.round(tally.time / 3600)} h ao volante` : tally.time >= 120 ? diz`${Math.round(tally.time / 60)} min ao volante` : diz('uma cidade inteira');
    cine.start([...TOUR.map(([id, f], i) => ({ who: car, move: ['tour', 'wake', 'crane'][i % 3], secs: 2.4, side: i % 2 ? 1 : -1, tag: venue(id).name, name: BOSSES[id].name, color: LOOKS[BOSSES[id].name].color, face: PEOPLE[BOSSES[id].name].face, text: `“${BOSSES[id].win}”`, begin: () => cruise(id, f) })),
      { who: car, move: 'finale', secs: 5, side: 1, tag: 'NoLine', name: diz('A cidade é sua'), color: '#ffc53d', text: diz`Nove chefes, a Última Volta e ${hours}`, sub: CARS.find(c => c.id === car.id).name, begin() { cruise('c122', 0.94); rockets = 14; rocketIn = 0.5; audio?.win(); } }],
    { calm: !config.motion, then() { if (parade) fade(async () => { await toCity(); endPanel(); }); } });
  });
}
const endPanel = () => { paused = true; keys.clear(); menu.showModal(); panel('end'); };
// Resumo da carreira e o que ainda dá para conquistar
function fillEnd() {
  const mineAll = CARS.filter(c => !NPC.includes(c.id)), owned = mineAll.filter(c => shop.hasCar(c.id)).length, golds = EVENTS.filter(e => done[e.id] === 3).length, marks = RADARS.filter(r => levelOf(r, radars.best(r)) === 3).length, all = crowns.size === CROWNS.length;
  const fav = Object.entries(tally.by).sort((a, b) => b[1] - a[1])[0], km = m => `${(m / 1000).toLocaleString(LOCALE, { maximumFractionDigits: m < 1e5 ? 1 : 0 })} km`, h = Math.floor(tally.time / 3600), m = Math.round(tally.time % 3600 / 60);
  $('etitle').textContent = all ? diz('Lenda da cidade') : diz('A cidade é sua');
  $('ewhy').textContent = all ? diz('Você venceu todos os chefes duas vezes. A pintura Ouro da Lenda está na garagem.') : diz`Os nove chefes voltaram mais fortes e querem revanche. Cada vitória vale uma coroa e ${cash(8000)} ou mais; com as dez, você ganha a pintura Ouro da Lenda.`;
  $('estats').replaceChildren(...[[diz('Ao volante'), tally.time >= 60 && `${h ? `${h} h ` : ''}${m} min`], [diz('Distância'), tally.meters >= 1000 && km(tally.meters)], [diz('Provas'), tally.races && diz`${tally.races}, com ${tally.wins} ${tally.wins === 1 ? diz('vitória') : diz('vitórias')}`], [diz('Desafios na rua'), tally.duels && `${tally.duels} ${tally.duels === 1 ? diz('vencido') : diz('vencidos')}`], [diz('Fugas da polícia'), tally.escapes], [diz('Velocidade máxima'), tally.top > 1 && `${Math.round(tally.top * 3.6)} km/h`], [diz('Carro mais usado'), fav && `${CARS.find(c => c.id === fav[0]).name}, ${km(fav[1])}`], [diz('Dinheiro'), cash(shop.money)]].filter(q => q[1]).map(q => row('td', q)));
  $('esince').textContent = tally.since ? diz`Tempo, distância e provas contam desde ${tally.since}.` : '';
  $('eleft').replaceChildren(...[[diz('Coroas'), crowns.size, CROWNS.length], [diz('Eventos com ouro'), golds, EVENTS.length], [diz('Radares com ouro'), marks, RADARS.length], [diz('Carros na garagem'), owned, mineAll.length]].map(([n, a, b]) => { const li = make('li', '', { className: a === b ? 'ok' : '' }); li.append(make('small', n), make('b', diz`${a} de ${b}`), meter(a / b)); return li; }));
  const next = CROWNS.find(e => !crowns.has(e.id)), s = next && spots.find(q => q.event === next); $('ecrown').hidden = !s; if (s) { $('ecrown').firstChild.textContent = diz`Revanche com ${next.id === 'final' ? diz('os três últimos') : BOSSES[next.boss].name}`; $('ecrown').lastChild.textContent = diz`Marca ${next.id === 'final' ? diz('a Última Volta') : placeOf(next)} no mapa`; $('ecrown').onclick = () => pick(s); }
}
// Perfis: três progressos separados. Trocar ou apagar o que está em uso recarrega o jogo, que lê tudo ao abrir. asking = perfil à espera da confirmação
function saves(asking = 0, focus = slot, failed = false) {
  $('slots').replaceChildren(...SLOTS.map(n => {
    const s = summary(slotBox(localStorage, n)), now = n === slot, card = make('article', '', { className: now ? 'slot now' : 'slot' }), row = make('div', '', { className: 'row' }), h = Math.floor(s.time / 3600), min = Math.floor(s.time / 60) % 60;
    const act = (text, click, key) => { const b = make('button', text); b.type = 'button'; b.addEventListener('click', click); if (key) b.dataset.key = key; row.append(b); return b; };
    card.append(make('small', now ? diz('Em uso') : s.used ? diz('Guardado') : diz('Vazio')), make('h3', diz`Perfil ${n}`));
    if (s.used || now) { const list = make('dl', ''); for (const [k, v] of [[diz('Estrelas'), diz`${s.stars} de ${total}`], [diz('Dinheiro'), cash(now ? shop.money : s.money)], [diz('Carros'), s.cars], [diz('Último carro'), CARS.find(c => c.id === s.car)?.name ?? CARS[0].name], [diz('Ao volante'), `${h ? `${h} h ` : ''}${min} min`], ...(s.saved ? [[diz('Último salvamento'), savedAt(s.saved)]] : [])]) list.append(make('dt', k), make('dd', v)); card.append(list); }
    else card.append(make('p', diz`Começa do zero, com ${cash(START)} e o ${CARS[0].name}.`));
    if (failed && now) card.append(make('p', diz('Não consegui salvar: o navegador recusou'), { className: 'ask' }));
    if (asking === n) {
      card.append(make('p', diz`Apagar todo o progresso do Perfil ${n}? Não dá para desfazer.`, { className: 'ask' }));
      act(diz('Cancelar'), () => saves(0, n), 'focus'); act(diz('Apagar de vez'), () => { slotBox(localStorage, n).wipe(); if (now) location.reload(); else saves(0, n); }).className = 'danger';
    } else {
      act(now ? diz('Jogar') : s.used ? diz('Usar este') : diz('Começar aqui'), () => { if (now) return resume(); localStorage.setItem(ACTIVE, n); location.reload(); }, 'focus'); if (now) act(diz('Salvar agora'), () => saves(0, slot, !saveGame(''))); if (s.used || now) act(diz('Apagar'), () => saves(n, n));
    }
    card.append(row); return card;
  }));
  $('slots').children[SLOTS.indexOf(asking || focus)].querySelector('[data-key]').focus();
}
$('tsaves').hidden = demo || !local; // sem onde guardar, não há perfis
function openTitle() {
  if (paused || fading || document.body.classList.contains('fade')) return; // o carro já está saindo
  showTitle();
}
function showTitle() { paused = true; document.body.classList.add('title'); menu.showModal(); panel('title'); }
function resume() { phone.hide(); paused = direct = false; aim = null; document.body.classList.remove('title'); menu.close(); document.activeElement?.blur(); }
menu.addEventListener('close', () => { if (!menu.open) resume(); });
$('play').addEventListener('click', resume); $('tomenu').addEventListener('click', openTitle);
$('resume').addEventListener('click', resume); $('eplay').addEventListener('click', resume); $('quit').addEventListener('click', () => { if (mode === 'city') return unsaved() || hunt || duel ? panel('leave') : goHome(); resume(); exitRace(); });
for (const p of menu.querySelectorAll('.page')) { // de uma página para a outra sem voltar ao menu
  const tabs = make('nav', '', { className: 'tabs' }); tabs.setAttribute('aria-label', diz('Páginas do menu'));
  for (const [id, name, k] of [['tasks', diz('Missões'), 'J'], ['map', diz('Mapa'), 'M'], ['phone', diz('Mensagens'), 'P'], ['config', diz('Configurações')]]) {  const b = make('button', `${name} `); b.dataset.open = id; if (k) { const q = make('kbd', k); q.dataset.pad = ''; b.append(q); } if (id === p.dataset.panel) b.setAttribute('aria-current', 'page'); tabs.append(b); }
  for (const [side, b] of [['prepend', 'LB'], ['append', 'RB']]) { const q = make('kbd', ''); q.dataset.pad = b; tabs[side](q); }
  p.firstChild.append(tabs);
}
menu.addEventListener('pointerover', e => e.target.closest('.root button')?.focus({ preventScroll: true })); // mouse e setas acendem a mesma opção
menu.addEventListener('focusin', e => { if (e.target.tagName === 'BUTTON') audio?.tick(); });
$('totasks').addEventListener('click', () => garagePage('tasks'));
for (const b of menu.querySelectorAll('[data-open]')) b.addEventListener('click', () => panel(b.dataset.open));
function pauseKey(e) {
  const open = panels.find(p => !p.hidden), end = panels.find(p => p.dataset.panel === 'end'), main = open.classList.contains('root'), dir = { ArrowDown: 1, ArrowUp: -1 }[e.code];
  if (e.code === 'Escape') { e.preventDefault(); if (!e.repeat) main && open.dataset.panel !== 'leave' ? resume() : panel('main'); }
  else if (main && dir) { e.preventDefault(); const list = [...open.querySelectorAll('button:not([hidden])')]; list[(list.indexOf(document.activeElement) + dir + list.length) % list.length].focus(); }
  else if (onPhone() && dir) { e.preventDefault(); phone.move(dir); }
  else if (e.code === 'KeyJ' && !e.repeat && end.hidden) onTasks() ? resume() : panel('tasks');
  else if (e.code === 'KeyP' && !e.repeat && mode !== 'garage' && end.hidden) onPhone() ? resume() : panel('phone');
  else if (e.code === 'KeyM' && !e.repeat && mode !== 'garage' && end.hidden) onScreen() ? resume() : panel('map');
  else if (onScreen()) {
    const go = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.code];
    if (go) { e.preventDefault(); eye.x += go[0] * 60 / eye.k; eye.z += go[1] * 60 / eye.k; bigMap(); }
    if (['Equal', 'NumpadAdd'].includes(e.code)) zoomMap(1.4); if (['Minus', 'NumpadSubtract'].includes(e.code)) zoomMap(1 / 1.4);
    if (e.code === 'KeyT' && !e.repeat && mode === 'city') { nextGoal(); seen = goal; bigMap(); }
  }
}
// O mapa inteiro: norte para cima, como no minimapa
const PLACES = [['Serra', 350, 920], ['Via Expressa', -400, -900], ['Orla', 290, -640], ['Centro Histórico', -470, 715], ['Bairro do Neon', 330, 145], ['Centro', 660, 345], ['Porto', 165, -375], ['Zona Industrial', 1130, -345], ['Chinatown', -470, -345], ['Rodovia Leste', -1620, 420], ['Rodovia Oeste', 2350, 860], ['Autódromo', 2230, 60]];
let onMap = null; // metros → pixels do mapa grande
const eye = { zoom: 1, k: 1, x: 0, z: 0 }; // aproximação, pixels por metro e o ponto da cidade no meio do mapa
const onScreen = () => paused && !$('big').closest('section').hidden;
const TOWN = (() => { const all = ROADS.flat(), xs = all.map(p => p[0]), zs = all.map(p => p[1]); return [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]; })();
// Ponto do asfalto mais perto de um lugar qualquer
function snapRoad(x, z) {
  let best = [x, z], d = Infinity;
  for (const r of ROADS) for (let i = 1; i < r.length; i++) { const [a, b, y0 = 0] = r[i - 1], y1 = r[i][2] ?? 0, u = r[i][0] - a, v = r[i][1] - b, t = clamp(((x - a) * u + (z - b) * v) / (u * u + v * v || 1), 0, 1), q = Math.hypot(a + u * t - x, b + v * t - z); if (q < d) { d = q; best = [a + u * t, b + v * t, y0 + (y1 - y0) * t]; } }
  return best;
}
// Aproxima ou afasta sem tirar do lugar o ponto que está sob o cursor (sem cursor, o meio)
function zoomMap(f, px = $('big').clientWidth / 2, py = $('big').clientHeight / 2) {
  const w = $('big').clientWidth / 2, h = $('big').clientHeight / 2, x = eye.x - (px - w) / eye.k, z = eye.z - (py - h) / eye.k, to = clamp(eye.zoom * f, 1, 18);
  eye.k *= to / eye.zoom; eye.zoom = to; eye.x = x + (px - w) / eye.k; eye.z = z + (py - h) / eye.k; bigMap();
}
function bigMap() {
  const c = $('big'), g = c.getContext('2d'), R = devicePixelRatio, w = c.clientWidth, h = c.clientHeight, [x0, x1, z0, z1] = TOWN;
  const k = eye.k = Math.min((w - 36) / (x1 - x0), (h - 36) / (z1 - z0)) * eye.zoom, hold = (v, a, b, size) => { const m = (a + b) / 2, r = Math.max(0, (b - a) / 2 + 18 / k - size / 2 / k); return clamp(v, m - r, m + r); }; // o mapa não foge da tela
  eye.x = hold(eye.x, x0, x1, w); eye.z = hold(eye.z, z0, z1, h); onMap = (x, z) => [w / 2 + (eye.x - x) * k, h / 2 + (eye.z - z) * k];
  c.width = w * R; c.height = h * R; g.scale(R, R); g.lineJoin = g.lineCap = 'round';
  const line = pts => { g.beginPath(); for (const p of pts) g.lineTo(...onMap(...p)); }, road = (pts, wide, color) => { line(pts); g.lineWidth = wide; g.strokeStyle = color; g.stroke(); };
  g.fillStyle = '#151826'; g.fillRect(0, 0, w, h); const sea = onMap(0, -500)[1], hills = onMap(0, 662)[1];
  g.fillStyle = '#0d2b3f'; g.fillRect(0, sea, w, h - sea); g.fillStyle = '#15291f'; g.fillRect(0, 0, w, hills); g.fillStyle = '#151826'; line(trackBy('orla').pts); g.fill();
  const via = trackBy('via').pts; for (const high of [false, true]) for (const [grow, dark] of [[2.5, 1], [0, 0]]) for (const r of ROADS) { if (HIGHS.has(r) !== high) continue; const big = r[0] === via[0], thin = LANES.has(r); if (!thin || !dark) road(r, Math.max(big ? 5 : thin ? 1.5 : 3, (big ? 29 : thin ? 7.6 : 17) * k) + grow, dark ? '#05060c' : big ? '#8f9bbd' : thin ? '#8b93ad' : high ? SKY : '#cfd6ea'); } // os viadutos passam por cima de tudo
  g.setLineDash([Math.max(3, 14 * k), Math.max(3, 12 * k)]); g.lineCap = 'butt'; for (const t of TUNNELS) road(Array.from({ length: t.n + 1 }, (_, i) => t.track.pts[(t.from + i) % t.track.N]), Math.max(3, 17 * k), '#0b0d16'); g.setLineDash([]); g.lineCap = 'round'; // túneis tracejados
  if (race) road(stretch(event), Math.max(4.5, 9 * k), '#ffc53d'); else { findWay(true); const to = shownWay(); if (to) for (const [wide, color] of [[Math.max(8, 9 * k + 5), '#05060c'], [Math.max(4.5, 9 * k), duel ? LOOKS[foe.name].color : ROUTE]]) road(to.pts, wide, color); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `italic bold ${clamp(h / 42, 12, 19)}px Bahnschrift, Arial`; g.lineWidth = 5; g.strokeStyle = '#05060c';
  for (const [place, x, z] of PLACES) { const p = onMap(x, z), name = diz(place); g.strokeText(name, ...p); g.fillStyle = '#fff'; g.fillText(name, ...p); }
  const dot = (p, r, color, rim) => { g.beginPath(); g.arc(...onMap(...p), r, 0, 7); g.fillStyle = color; g.fill(); g.lineWidth = rim ? 3 : 2; g.strokeStyle = rim ?? '#05060c'; g.stroke(); };
  if (!race) for (const s of [...spots.filter(s => s !== goal), goal]) if (s.goals) continue; else if (s.mark) pin(g, ...onMap(...s.at)); else if (s.home) { g.lineWidth = 4; g.strokeStyle = s === goal ? '#fff' : '#05060c'; house(g, ...onMap(...s.at), 1.1); } else dot(s.at, s === goal ? 9 : 6.5, s.open ? s.color : '#59607a', s === goal ? '#fff' : s === seen ? '#ffc53d' : null);
  if (!race) for (const r of RADARS) { diamond(g, ...onMap(...r.at), r === goal ? 12 : 9); g.fillStyle = r.color; g.fill(); g.lineWidth = r === goal || r === seen ? 3 : 2; g.strokeStyle = r === goal ? '#fff' : r === seen ? '#ffc53d' : '#05060c'; g.stroke(); }
  if (!race) for (const c of patrols()) chevron(g, ...onMap(c.w.x, c.w.z), c.w.h, 0.9, copShade());
  if (!race && foe) chevron(g, ...onMap(foe.w.x, foe.w.z), foe.w.h, 1.1, LOOKS[foe.name].color);
  g.save(); g.translate(...onMap(world.x, world.z)); g.rotate(-world.h); g.beginPath(); for (const p of [[0, -13], [9, 10], [0, 5], [-9, 10]]) g.lineTo(...p); g.closePath(); g.fillStyle = '#fff'; g.lineWidth = 4; g.strokeStyle = '#05060c'; g.stroke(); g.fill(); g.restore();
  if (padOn) { const [x, y] = aim ??= [w / 2, h / 2]; for (const [wide, color] of [[6, '#05060c'], [2.5, '#fff']]) { g.lineWidth = wide; g.strokeStyle = color; g.beginPath(); g.arc(x, y, 13, 0, 7); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(x + a * 8, y + b * 8); g.lineTo(x + a * 21, y + b * 21); } g.stroke(); } }
  const text = race ? [$('pwhere').textContent, diz('O circuito está em amarelo.')] : describe(seen); $('mname').textContent = text[0]; const up = race ? '' : climb(seen); $('minfo').textContent = (up ? text[1].replace(/\.?$/, '.') : text[1]) + up;
  $('mgoal').textContent = race ? '' : seen === goal ? diz`Seu destino, a ${far(goal)}` : diz`A ${far(seen)}. Só dá para marcar evento aberto`; $('zoomout').disabled = eye.zoom <= 1; $('zoomin').disabled = eye.zoom >= 18; $('mkey').hidden = $('mkey').nextElementSibling.hidden = !!race;
}
const pin = (g, x, y) => { g.beginPath(); g.arc(x, y - 17, 9, Math.PI * 0.85, Math.PI * 0.15); g.lineTo(x, y); g.closePath(); g.lineWidth = 3; g.strokeStyle = '#05060c'; g.stroke(); g.fillStyle = FLAG; g.fill(); g.beginPath(); g.arc(x, y - 17, 3.2, 0, 7); g.fillStyle = '#05060c'; g.fill(); };
$('zoomin').addEventListener('click', () => zoomMap(1.6)); $('zoomout').addEventListener('click', () => zoomMap(1 / 1.6));
$('big').addEventListener('wheel', e => { e.preventDefault(); zoomMap(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 33 : 1), -240, 240) * 0.002), e.offsetX, e.offsetY); }, { passive: false });
let aim = null; // mira do controle, em pixels do mapa
let grab = null; // arrastando: [x, y] do último ponto e quanto já andou
$('big').addEventListener('pointerdown', e => { grab = { x: e.clientX, y: e.clientY, far: 0 }; $('big').setPointerCapture(e.pointerId); });
$('big').addEventListener('pointermove', e => {
  if (!grab || !e.buttons) return; const dx = e.clientX - grab.x, dy = e.clientY - grab.y; grab.far += Math.hypot(dx, dy); Object.assign(grab, { x: e.clientX, y: e.clientY });
  if (grab.far > 5) { eye.x += dx / eye.k; eye.z += dy / eye.k; bigMap(); }
});
$('big').addEventListener('click', e => {
  if (race || grab?.far > 5) return; const near = s => { const [x, y] = onMap(...s.at); return Math.hypot(x - e.offsetX, y - e.offsetY); }, s = [...spots, ...RADARS].reduce((a, b) => near(b) < near(a) ? b : a);
  if (goal === flag && near(flag) < 22) unmark(), seen = goal;
  else if (near(s) < 18) { seen = s; if (s.open) goal = s; }
  else { flagAt(eye.x - (e.offsetX - $('big').clientWidth / 2) / eye.k, eye.z - (e.offsetY - $('big').clientHeight / 2) / eye.k); seen = goal; }
  bigMap();
});
addEventListener('resize', () => { if (paused && !$('big').closest('section').hidden) bigMap(); });
// Configurações: valem na hora e ficam salvas
function applyConfig() {
  const smooth = config.quality < 0.5 ? 0 : config.quality < 0.75 ? 2 : 4; for (const t of [composer.renderTarget1, composer.renderTarget2]) if (t.samples !== smooth) { t.samples = smooth; t.dispose(); }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5) * config.quality); resize(); town.detail?.(config.quality); polish(); effects.rich = config.quality; audio?.volume(config.sound); syncMusic();
  for (const id of ['sound', 'music']) { const i = $('c' + id), v = `${Math.round(config[id] * 100)}%`; i.value = config[id]; i.style.setProperty('--v', v); i.nextElementSibling.textContent = v; } $('cguide').checked = config.guide; $('crumble').checked = config.rumble; $('cghost').checked = config.ghost; $('cstats').checked = config.stats; $('cmotion').checked = config.motion; $('cblur').checked = config.blur; $('cgear').value = config.manual ? 'm' : 'a'; { const k = $('dflash').firstElementChild; k.dataset.pad = config.manual ? 'R ↑' : 'RB'; if (padOn) k.textContent = label(k.dataset.pad, gamepad()?.id); } $('cweather').value = config.weather; $('chour').value = config.hour; for (const b of $('cquality').children) b.setAttribute('aria-pressed', b.value ? !config.auto && +b.value === config.quality : config.auto);
  if (mode === 'city' && traffic.length > crowd()) { traffic.length = crowd(); for (const a of actors.slice(4 + traffic.length)) a.root.visible = false; cast(); } // baixou no meio da rua: o trânsito já diminui
  $('cauto').textContent = config.auto ? diz`Automática (${{ 1: diz('alta'), 0.75: diz('média'), 0.5: diz('baixa') }[config.quality] ?? diz('mínima')})` : diz('Automática');
}
// Idioma: vale para todos os perfis. O jogo reabre no idioma novo; só na garagem, onde tudo já está salvo. Sem onde guardar, vai no endereço
function setLang(to) {
  if (to === lang || mode !== 'garage') return; const q = new URLSearchParams(location.search), was = q.toString(); q.delete('lang');
  if (demo || !store.set('ucg-config', { ...config, lang: to })) q.set('lang', to); if (q.toString() === was) location.reload(); else location.search = q;
}
for (const b of $('langs').children) { b.setAttribute('aria-pressed', b.value === lang); b.addEventListener('click', () => setLang(b.value)); }
$('clang').value = lang; $('clang').addEventListener('change', e => setLang(e.target.value));
if (!demo && store.get('ucg-config')?.lang !== lang) store.set('ucg-config', { ...config, lang }); // a escolha do navegador fica guardada
const saveConfig = change => { Object.assign(config, change); applyConfig(); if (!demo) store.set('ucg-config', config); };
$('csound').addEventListener('input', e => saveConfig({ sound: +e.target.value })); $('csound').addEventListener('change', () => audio?.beep()); // um toque para ouvir o volume novo
$('chour').addEventListener('change', e => saveConfig({ hour: e.target.value })); $('cweather').addEventListener('change', e => saveConfig({ weather: e.target.value })); $('cmusic').addEventListener('input', e => saveConfig({ music: +e.target.value })); $('cgear').addEventListener('change', e => saveConfig({ manual: e.target.value === 'm' })); $('cguide').addEventListener('change', e => saveConfig({ guide: e.target.checked })); $('cghost').addEventListener('change', e => saveConfig({ ghost: e.target.checked })); $('cmotion').addEventListener('change', e => saveConfig({ motion: e.target.checked })); $('cblur').addEventListener('change', e => saveConfig({ blur: e.target.checked })); $('crumble').addEventListener('change', e => saveConfig({ rumble: e.target.checked }));
$('cstats').addEventListener('change', e => { saveConfig({ stats: e.target.checked }); numeros.allow(e.target.checked); $('avisa').hidden = true; }); $('avisa').hidden = !numeros.firstTime;
for (const b of $('cquality').children) b.addEventListener('click', () => saveConfig(b.value ? { quality: +b.value, auto: false } : { quality: 1, auto: true }));
// Qualidade automática: três segundos seguidos abaixo de 45 quadros por segundo baixam um nível. Só desce; escolher Automática de novo recomeça da alta
let slow = 0, pace = 1 / 60;
function keepPace(dt) {
  if (!config.auto || !document.hasFocus()) return; pace += (dt - pace) * 0.05; slow = pace > 1 / 45 ? slow + dt : 0;
  const less = [0.75, 0.5, 0.35].find(q => q < config.quality); if (slow > 3 && less) { slow = 0; pace = 1 / 60; saveConfig({ quality: less }); }
}
// Cópia de segurança do progresso: um arquivo para guardar ou levar para outro computador
let copy = null; const tell = (text, swap = false) => { $('ctext').textContent = text; $('cswap').hidden = !swap; };
$('csave').addEventListener('click', () => {
  if (demo) return tell(diz('Na demonstração nada fica salvo, então não há o que copiar.'));
  if (unsaved()) saveGame(''); navigator.storage?.persist?.().catch(() => {}); // pede para o navegador não apagar o progresso quando faltar espaço
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([pack(local)], { type: 'application/json' })); a.href = url; a.download = `noline-perfil-${slot}-${new Date().toLocaleDateString('sv')}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
  tell(diz`Cópia feita: ${a.download}, na pasta de downloads. Guarde em outro lugar também, como um pendrive ou a nuvem.`);
});
$('copen').addEventListener('click', () => demo ? tell(diz('Na demonstração nada fica salvo. Abra o jogo normal para usar uma cópia.')) : $('cfile').click());
$('cfile').addEventListener('change', async e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return; copy = file.size < 2e7 ? unpack(await file.text().catch(() => '')) : null;
  if (copy) { tell(diz`Cópia de ${copy.day.toLocaleDateString(LOCALE)}: ${cash(copy.money)}, ${copy.cars} ${copy.cars === 1 ? diz('carro') : diz('carros')} e ${copy.stars} estrelas. Ela substitui todo o progresso do Perfil ${slot}, sem volta. Para não perder o de agora, salve uma cópia dele antes.`, true); $('cswap').focus(); }
  else tell(diz('Esse arquivo não é uma cópia deste jogo, ou está estragado. Nada mudou.'));
});
$('cswap').addEventListener('click', () => { if (restore(local, copy.data)) location.reload(); else tell(diz('Não coube no navegador. Seu progresso continua como estava.')); });
// Em tela cheia o navegador guarda o Esc para si; o teclado travado devolve a tecla ao menu (Chrome e Edge)
$('cfull').addEventListener('change', e => { (e.target.checked ? document.documentElement.requestFullscreen().then(() => navigator.keyboard?.lock?.(['Escape'])) : document.exitFullscreen()).catch(err => { console.warn('tela cheia', err); e.target.checked = !!document.fullscreenElement; }); });
document.addEventListener('fullscreenchange', () => { $('cfull').checked = !!document.fullscreenElement; if (paused) { menu.close(); menu.showModal(); $('cfull').focus(); } }); // reabre para o menu ficar por cima da tela cheia
{ const keysList = document.querySelector('#foot dl').cloneNode(true); keysList.lastElementChild.remove(); keysList.lastElementChild.remove(); for (const dd of [...keysList.querySelectorAll('dd')]) if (dd.dataset.only === 'garage') { dd.previousElementSibling.remove(); dd.remove(); }
  for (const dt of [...keysList.querySelectorAll('dt')]) { const d = make('div', ''), dd = dt.nextElementSibling; dt.before(d); d.append(dt, dd); dt.replaceChildren(...dt.textContent.split(' ').flatMap(w => [/^[a-zà-ÿ]/.test(w) ? w : make('kbd', w), ' '])); }
  $('ckeys').append(keysList); for (const dt of document.querySelectorAll('#cpad dt')) dt.replaceChildren(...dt.textContent.split(' ').flatMap(w => [/^[a-zà-ÿ]/.test(w) ? w : make('kbd', w.replace('_', ' ')), ' '])); }
applyConfig();

// ---------- Laço principal ----------
const gauge = createGauge($('tach')), chase = createChase(); let camH = world.h, acc = 0, last = 0, ear = null, earIn = 0;
const cine = createCine($, camera, effects, () => audio);
function snap() { nitro.reset(); if (camera.fov < 60) camera.fov = 60; camH = world.h; earIn = 0; chase.snap(world.vx); }
function tick() {
  live.forEach(mark); readInput(); input.pull = manual() ? pull(car.gear, world.vx, car.top) : 1;
  const x0 = world.x, z0 = world.z;
  if (mode === 'race') race.drag ? stepDrag(race, input) : stepRace(race, input); else if (parade) { step(world, input); settle(world); } else { step(world, input); stepTraffic(traffic, world, Math.random, demand(traffic, forecast.late), [...(foe ? [foe] : []), ...(hunt ? squad(hunt) : [])]); streetRival(); police(); for (const r of RADARS) if (Math.abs(world.y - r.y) < 3 && crossed(r, x0, z0, world.x, world.z)) radarShot(r); }
  world.events.splice(0).forEach(onEvent);
  if (mode === 'race' && world.lapOn) { if (world.lapT < lastLap) path = []; record(path, world); } lastLap = world.lapOn ? world.lapT : Infinity;
}
// Marcha e giro de um carro (0..1 do giro máximo). Trocar de marcha corta a aceleração por um instante
function gearbox(a, sp, dt, free = null) {
  if (race?.drag) { const c = race.cars.find(c => c.w === a.w); a.gear = c.gear; a.revs = Math.min(1, c.rev); a.cut = c.cut; return; } // na arrancada quem manda na marcha é o piloto
  const TOP = GEARS.map(g => g * a.top), burn = a.input.throttle > 0.5 ? a.w.burn ?? 0 : 0;
  if (burn > 0.05) { free = sp / TOP[a.gear - 1] * (1 - burn) + burn * (0.93 + 0.06 * Math.sin(a.w.beat ?? 0)); if (a.revs > 0.95 && a.cut <= 0) a.cut = 0.07; if (a.cut > 0) free -= 0.12; } // cavalinho de pau: a roda patina e o motor grita, batendo no corte
  if (a === car && manual()) { if (sp < 2) a.gear = 1; } // parou: volta para a primeira
  else if (a.gear < 6 && sp > TOP[a.gear - 1] * 0.97) { a.gear++; a.cut = 0.13; if (a === car) audio?.shift(); }
  else if (a.gear > 1 && sp < TOP[a.gear - 2] * 0.8) { a.gear--; a.cut = 0.06; }
  a.cut -= dt; a.revs += (clamp(free ?? sp / TOP[a.gear - 1], 0, 1) - a.revs) * Math.min(1, dt * 14);
}
let rev = -1; // segundos desde "Ouvir motor"; -1 = calado
$('rev').addEventListener('click', e => { rev = 0; e.currentTarget.blur(); });
const REV = [[0, 0], [0.5, 0], [0.9, 0.6], [1.3, 0.15], [1.7, 0.75], [2.1, 0.2], [2.5, 0.35], [4, 1], [4.4, 0.95], [5.6, 0], [6.4, 0]];
function idleSound(dt) {
  if (rev >= 0 && (rev += dt) > 6.4) rev = -1;
  const i = Math.max(1, REV.findIndex(p => p[0] > rev)), [a, b] = [REV[i - 1], REV[i]], v = rev < 0 ? 0 : a[1] + (b[1] - a[1]) * (rev - a[0]) / (b[0] - a[0]);
  audio?.update({ cars: [{ revs: v, load: b[1] > a[1] ? 1 : 0, speed: v * 60, gain: rev < 0 ? 0 : 0.6 }], slip: 0, speed: 0, boost: false });
}
// O que se ouve de cada carro: volume pela distância, lado pela posição e o tom que muda quando ele passa
function hear(a) {
  const load = a.cut > 0 || a.w.daze % 0.3 > 0.17 ? 0 : a.input.throttle * (1 - a.input.brake), speed = Math.abs(a.w.vx);
  if (a === car) return { revs: a.revs, load: world.boosting ? 1 : load, speed, gain: 0.6 + 0.5 * a.input.throttle * (a.w.burn ?? 0) + 0.22 * nitro.state.power };
  const { dx, dz, d, gain, pan } = from(a), along = w => (w.vx * Math.sin(w.h) * dx + w.vx * Math.cos(w.h) * dz) / d;
  return { revs: a.revs * (1 - clamp(along(a.w) - along(world), -60, 60) / 340), load, speed, gain, pan };
}
function from(a) { const dx = a.w.x - world.x, dz = a.w.z - world.z, d = Math.max(2, Math.hypot(dx, dz)); return { dx, dz, d, gain: 0.6 / (1 + (d / 8) ** 2), pan: clamp(panTo(dx, dz, camH), -0.85, 0.85) }; }
// O carro mais perto e a diferença de velocidade para ele: é o ar que se ouve na ultrapassagem
function passing() {
  let best = null; for (const a of live) if (a !== car) { const f = from(a); if (f.d < 45 && !(best?.d < f.d)) best = Object.assign(f, { w: a.w }); }
  return best && { gain: best.gain, pan: best.pan, rush: Math.hypot(best.w.vx * Math.sin(best.w.h) - world.vx * Math.sin(world.h), best.w.vx * Math.cos(best.w.h) - world.vx * Math.cos(world.h)) };
}
const DUSTY = { 'Zona Industrial': 1, Serra: 0.85, Orla: 0.8, Porto: 0.75, Chinatown: 0.6, Autódromo: 0.5 }; // terra, areia e obra soltam mais poeira
function frame(ms) {
  requestAnimationFrame(frame);
  const real = Math.min(0.1, (ms - last) / 1000 || 0); last = ms;
  padFrame(real); const slow = flagged && cine.on && !parade ? 0.3 : 1, dt = real * slow; // câmera lenta na chegada
  audio?.horn(mode !== 'garage' && (keys.has('KeyH') || pad.down('L3')), clamp(Math.sqrt(1250 / TUNES[car.id].mass), 0.85, 1.2)); // carro leve buzina mais fino
  if (mode === 'city' && !fading) town.sign?.light(lettersOf(beaten(done), !!done.final), paused ? 0 : dt); // o letreiro do morro
  if (!paused) phone.tick(dt, !fading && mode === 'city' && !hunt && !duel && !parade && !cine.on);
  if (mode === 'garage') {
    keepPace(dt); bloom.strength = 0.22; garage.update(dt, ms); camera.updateProjectionMatrix();
    idleSound(dt); const song = TRACKS[audio?.track ?? 0].name; if ($('tname').textContent !== song) $('tname').textContent = song;
    composer.render(dt); return;
  }
  if (paused) { composer.render(0); return; } // tudo parado: carros, relógio e trânsito
  keepPace(real); numeros.driving(real, Math.abs(world.vx) > 2); if (cine.on && !flagged && race?.clock > introAt) cine.stop();
  const parked = cine.on && !flagged && !parade; if (parked) acc = 0; else acc += dt; // na abertura o relógio da corrida não anda
  while (acc >= DT) { acc -= DT; tick(); }
  const [x, z, h, y] = live.map(a => pose(a, acc / DT, dt))[0];
  const v = world.vx, sp = Math.abs(v);
  if (!parade && (mode === 'city' || !flagged)) { const v = Math.hypot(world.vx, world.vy); tally.time += dt; tally.meters += v * dt; tally.by[car.id] = (tally.by[car.id] ?? 0) + v * dt; tally.top = Math.max(tally.top, v); }
  if (!race) for (const a of live) a.root.visible = Math.hypot(a.w.x - x, a.w.z - z) < (config.quality > 0.5 ? 300 : 200); // trânsito que já sumiu na neblina
  { const zoom = Math.tan(camera.fov * Math.PI / 360) / 0.577, near = config.quality > 0.5 ? 45 : 30; for (const a of live) if (a !== car && a.root.visible && a.pair[0]) { const on = Math.hypot(a.root.position.x - camera.position.x, a.root.position.z - camera.position.z) * zoom > (a.simple ? near - 6 : near); if (on !== a.simple) a.pair[0].lod(a.simple = on); } } // de longe, o carro simples

  for (const a of live) if (a === car || race || a === foe?.a) gearbox(a, Math.abs(a.w.vx), dt, parked ? cine.shot.who === a ? cine.rev : 0.1 : race?.clock < 0 ? a.input.throttle * 0.75 : null);

  const cops = hunt ? squad(hunt) : [], calls = flashers.map((f, i) => { const u = cops.find(u => u.slot === i); return f(u ? [u] : null); }).filter(Boolean).sort((p, q) => from(p.a).d - from(q.a).d), call = calls[0] ?? sirens(race || parade ? null : traffic); if (calls[0]) sirens(null); { const f = call && from(call.a), w = call?.c.w, along = v => (v.vx * Math.sin(v.h) * f.dx + v.vx * Math.cos(v.h) * f.dz) / f.d; audio?.siren(call && f.d < 420 ? { id: call.c.id, rate: 1 - clamp(along(w) - along(world), -60, 60) / 340, gain: 0.16 / (1 + (f.d / 45) ** 2), pan: f.pan } : null); }
  effects.update(dt, live, race ? live : foe ? [car, foe.a] : [car], forecast.wet * (1 - inside), inside > 0.5 ? 0 : (DUSTY[ear?.where] ?? 0.45) * (1 - forecast.wet));
  mine.wear.dust(sp * dt / 11000 - (forecast.rain > 0.3 && inside < 0.5 ? dt * 0.012 : 0)); // 8 km deixam o carro empoeirado, e a chuva lava
  buzz -= dt; const [front, rear] = skid(world, input); if (Math.max(front, rear, +world.boosting) > 0.1) rumble(0.08, rear * 0.4, Math.max(front * 0.45, rear * 0.6, world.boosting ? 0.2 : 0)); // freio no limite treme fino; traseira solta treme grosso
  { const now = nitro.update(dt, world.boosting, world.r), { power, kick, time } = nitro.state; if (now === 'start') effects.purge = 0.22; if (now === 'stop' && power > 0.5) audio?.backfire();
    nitroGlow.visible = nitro.dots.visible; nitroGlow.material.opacity = Math.min(1, power * (0.42 + 0.16 * Math.sin(time * 71) + 0.1 * Math.sin(time * 173)) + kick * 0.8); nitroGlow.material.color.lerpColors(COLD, HOT, Math.min(1, kick * 1.3));
    if (nitro.dots.visible) effects.vapor(dt, car, nitro.pipes, power, kick); blur.push = power; }

  const at = race && config.ghost && world.lapOn && race.player.time === null ? ghostAt(best, world.lapT - DT + acc) : null; ghost.visible = !!at; ghostSpot = at;
  if (at) { const [gx, gz] = slant(at[0], at[1]); ghost.position.set(at[0], (world.track.y ? HIGH(at[0]) : 0) + ground(at[0], at[1]), at[1]); ghost.rotation.set(-Math.atan(gx * Math.sin(at[2]) + gz * Math.cos(at[2])), at[2], 0, 'YXZ'); ghostMat.opacity = 0.42 * clamp((Math.hypot(at[0] - x, at[1] - z) - 2.5) / 6, 0, 1); }

  const push = +world.boosting; // o nitro soa; a câmera sente em camera.js
  // Câmera acompanha a direção do movimento, para dar leitura do traçado
  const want = h + (v > 4 ? Math.atan2(world.vy, v) * (0.3 + 0.35 * world.slide) : 0); // de lado, a câmera olha mais para onde o carro vai do que para onde aponta
  camH += Math.atan2(Math.sin(want - camH), Math.cos(want - camH)) * (1 - Math.exp(-dt * (10 - 7.2 * world.burn))); // no cavalinho a câmera fica para trás e o carro roda na frente dela
  const feel = chase.update(dt, v, world.r, world.boosting, config.motion);
  const back = keys.has('KeyC') || (manual() ? pad.ry > 0.6 : pad.down('LB')), look = back ? camH + Math.PI : camH, over = carBox ? back ? carBox.max.z : -carBox.min.z : 0; // C: a câmera passa para a frente do carro e olha para trás
  const dist = 5.6 + world.burn * 1.3 + sp * 0.012 + feel.back * (back ? -1 : 1) + (carBox ? Math.max(0, over - 2.2) + Math.max(0, carBox.max.y - 1.4) * 1.5 : 0), high = carBox ? Math.max(0, carBox.max.y - 1.4) * 0.9 : 0;
  const [hx, hz] = slant(x, z), rise = Math.tan(car.deck) * (back ? -1 : 1) + hx * Math.sin(look) + hz * Math.cos(look); // a câmera sobe a rampa atrás do carro
  camera.position.set(x - Math.sin(look) * dist + feel.x, y - rise * dist * 0.75 + 2.15 + high + feel.up + feel.y, z - Math.cos(look) * dist + feel.z);
  camera.lookAt(x + Math.sin(look) * 8, y + rise * 8 + 0.75 + feel.aim, z + Math.cos(look) * 8); camera.rotateZ(back ? -feel.roll : feel.roll);
  if (cine.on) { cine.step(real); if (flagged || parade) fireworks(real); }
  filming = cine.on;
  beacons(race ? null : live.slice(1), camera.position, renderer.domElement.height * 0.9);
  { let gap = 30; for (const a of live) if (a !== car) { const dx = a.root.position.x - x, dz = a.root.position.z - z, d = dx * Math.sin(h) + dz * Math.cos(h) + a.box.min.z - 2.2; if (d > -2 && d < gap && Math.abs(dx * Math.cos(h) - dz * Math.sin(h)) < 3.5) gap = d; } spot.intensity = 900 * clamp((gap + 1.5) / 13, 0.12, 1) ** 2 * (blinkFor > 0 ? blinkFor % 0.25 > 0.12 ? 2.6 : 0.05 : 1); blinkFor -= dt; } // colado na traseira de alguém, o farol baixa em vez de estourar
  if (foe?.answer > 0) { foe.answer -= dt; foe.a.beam.material.opacity = foe.answer % 0.3 > 0.15 ? 1 : 0; if (foe.answer <= 0) foe.a.beam.material.opacity = 0.3; }
  if (filming) aimLight(); else if (lit) { lit = false; spot.position.set(0, 0.9, carBox.max.z + 0.1); spot.target.position.set(0, -0.6, 18); }
  if (!cine.on) { camera.fov += (feel.fov - camera.fov) * (1 - Math.exp(-dt * 5)); camera.updateProjectionMatrix(); }

  if (race || parade) strip.visible = false; if (course && (course.guide.visible = config.guide && !cine.on)) course.paint(world); if (race?.drag) { course.lights(race.clock); gauge(race, c => LOOKS[c.name].color, dt); }
  hud(900 + 6900 * car.revs, car.gear); if (parade) ; else if (!race) { cityHud(dt); paintStrip(); } else if (!parked || !cine.on) raceHud(dt); if (finale > 0 && (finale -= dt) <= 0) ending();
  if ((earIn -= dt) < 0) { earIn = 0.25; ear = { where: district(x, z, world.y), x, z }; } ear.h = camH; grade(ear.where, dt);
  for (const near of forecast.step(dt, race && event.rain ? 'temporal' : parade ? 'limpo' : config.weather, ear.where, parade ? 'manha' : config.hour)) audio?.thunder(near);
  Object.assign(ear, { rain: forecast.rain, late: forecast.late, dawn: forecast.dawn, wet: forecast.wet * (1 - inside), roof: shelter(x, z, world.y, weather.roofs) });
  audio?.update({ place: ear, near: passing(), cars: (race ? live : foe ? [car, foe.a] : [car]).map(a => parked && cine.on ? { ...hear(a), gain: a === cine.shot.who ? 0.5 : 0.05, pan: 0 } : hear(a)), speed: sp, boost: push,
    slip: Math.max(sp > 6 ? clamp((Math.max(Math.abs(world.slipF), Math.abs(world.slipR)) - 0.11) * 8, 0, 1) : 0, (0.62 + 0.14 * Math.sin(world.beat)) * world.burn * (Math.abs(world.r) > 0.5)) });
  const roof = shelter(x, z, world.y, weather.roofs); inside += ((roof === 'túnel') - inside) * (1 - Math.exp(-dt * 3)); // o temporal corre igual na cidade e nas corridas
  weather.update(dt, forecast, [x, z, h, y], car.tip, inside, config.quality); const dusty = DUSTY[ear?.where] ?? 0.45; airborne.step(dt, forecast, camera, { dusty, speed: sp, sky: air.hemi, detail: config.quality, under: inside }); skylight.step(dt);
  if (Math.abs(weather.shine - shone) > 0.02) { shone = weather.shine; for (const a of live) for (const p of a.pair) wear(p.root, street.env, SHINE * shone); }
  town.people?.step(real, camera, forecast, config.quality); town.shadow(x, z, look, y); if (config.quality > 0.5) street.step(x, z, y);
  composer.render(dt);
}
if (demo) window.jogo = { nitro, get skylight() { return skylight; }, get airborne() { return airborne; }, renderer, cine, ending, crowns, tally, get yards() { return town.yards; }, get people() { return town.people; }, get sign() { return town.sign; }, story, phone, camera, scene, forecast, get weather() { return weather; }, composer, corners, shafts, blur, grade, street, wear, actors, effects, shop, radars, RADARS, radarShot, world, spots, done, comeOut, flashLights, pursue, escapes, get hunt() { return hunt; }, get force() { return force; }, get foe() { return foe; }, get duel() { return duel; }, get crew() { return crew; }, toRace: e => fade(() => toRace(e)), accept, config, get paused() { return paused; }, get goal() { return goal; }, get best() { return best; }, get ghost() { return { on: ghost.visible, at: ghostSpot, opacity: ghostMat.opacity }; }, get race() { return race; }, get traffic() { return traffic; }, get mode() { return mode; } };
if (demo) window.skip = s => { const every = Math.round(1 / 60 / DT); for (let i = 1; i <= s / DT; i++) { tick(); if (i % every === 0) { live.forEach(a => pose(a, 1, 1 / 60)); effects.update(1 / 60, live, race ? live : [car]); } } snap(); return !race ? { x: world.x, z: world.z } : { clock: race.clock, order: ranking(race).map(c => `${c.name} ${(c.dist / race.N).toFixed(2)} ${c.time?.toFixed(1) ?? ''}`) }; };
const garage = createGarage({ renderer, camera, additive, buffer: composer.renderTarget1, onShown: () => begin(), onSelect, onSetup, shop, onBuy: what => { audio?.pay(); saveGame(''); numeros.note('compra', what, 0, car.id); numeros.step('comprou'); }, onFit: () => audio?.fit(), onCity: async c => { await leaveGarage(c); await toCity(); }, onRace: async c => { await leaveGarage(c); await toRace(QUICK); }, onTest: async c => { await leaveGarage(c); await toRace(TEST); } }); view.scene = garage.scene;
requestAnimationFrame(frame); document.body.classList.remove('boot'); numeros.loaded(() => ({ stars: stars(done), car: car.id, quality: config.quality, pad: padOn || undefined }));
if (!demo) openTitle();
const prep = getReady();
