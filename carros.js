// Carrega o pacote de carros e monta cada um no padrão do jogo: frente em +z, chão em y=0, metros.
// Modelos: "Generic passenger car pack", de Comrade1280 (CC BY 4.0), e os de carros/jogo/ (créditos no index.html).
import { diz } from './idioma.js';
import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { probe, makePart, carbonMaterial, DROP } from './pecas.js';
import { cluster } from './malha.js';
import { FLEET } from './sim.js';

const DIR = 'carros/jogo/pacote/';
// Nomes inventados: marca e modelo de verdade só aparecem nos créditos, no título que o autor deu. Os ids ficaram, por causa do que já está salvo
// mesh da carroceria, textura de cor, prefixo dos mapas, roda de fábrica
export const CARS = [
  // camber: rodas inclinadas para dentro, em graus
  { id: 'e34', glb: true, factory: '#8c9096', finish: 'metallic', rim: '#2b2d33', camber: 5.75, name: "Barão '91", wheel: 'e34', blurb: diz('Equilibrado. A referência para aprender a pista.') },
  { id: 'sport', factory: '#fe0000', name: 'Esportivo', mesh: 'Sport_body', color: 'SportRed', maps: 'Sport', wheel: 'wheel_H', blurb: diz('O mais rápido e o mais preciso. Perdoa pouco quem erra a entrada.') },
  { id: 'sedan', factory: '#9f872b', name: 'Sedã', mesh: 'Sedan_Body', color: 'SedanYellow', maps: 'Sedan', wheel: 'Wheel_A', blurb: diz('Forte na reta e estável. Pede entrada mais cedo.') },
  // carros/jogo/<glb>.glb: já convertidos, com cada malha marcada pelo tipo de material (userData.cls)
  { id: 'r34', glb: true, factory: '#0a2f8f', finish: 'metallic', rim: '#8f949b', name: "Raijin '99", wheel: 'r34', blurb: diz('Gruda na saída de curva. Acelere cedo e deixe a tração trabalhar.') },
  { id: 'dodge', glb: true, factory: '#101114', rim: '#b9bcc2', name: 'Bandido V8', wheel: 'dodge', blurb: diz('Força de sobra, frente pesada e traseira solta. Entre devagar, ou deixe a traseira correr com um toque no freio de mão.') },
  // skin: a lataria tem textura própria (sombras, frestas) e máscara de onde vai tinta
  { id: 'punto', glb: true, skin: true, factory: '#e0a01e', rim: '#d5d8dd', name: 'Turbinho', wheel: 'punto', blurb: diz('Pequeno e valente. Entre rápido e deixe o turbo encher na saída.') },
  { id: 'phoenix', glb: true, factory: '#a3341f', rim: '#c4c8ce', name: 'Phoenix 455', wheel: 'phoenix', blurb: diz('Muscle dos anos 70. Freie cedo e espere apontar, ou jogue a traseira com um toque no freio de mão.') },
  { id: 'porsche', glb: true, factory: '#1c1e22', rim: '#c9ccd1', name: "Kessel Turbo '75", wheel: 'porsche', blurb: diz('Motor atrás, tração de sobra. Acelere cedo e a saída é sua.') },
  { id: 'zx', glb: true, factory: '#7d1620', rim: '#c9a24a', name: "Kaze '79", wheel: 'zx', blurb: diz('Cupê de viagem dos anos 80. Macio e honesto: ótimo para aprender o ponto de freada.') },
  { id: 'z280', glb: true, factory: '#c8500e', rim: '#6f757e', name: 'Kaze S', wheel: 'z280', blurb: diz('Versão preparada do Kaze: leve e de paralama largo. Carregue velocidade no meio da curva.') },
  { id: 'vette', glb: true, factory: '#a30f16', rim: '#54585f', name: 'Arraia V8', wheel: 'vette', blurb: diz('V8 na frente, peso atrás. Aponta rápido e sai forte: a força chega toda de uma vez.') },
  // modelos de marcas inventadas, sem nenhum triângulo a menos que o original. skin nos do mk2design e no Goblin: frestas e sombras vêm da textura
  { id: 'azura', glb: true, skin: true, factory: '#e2c80c', rim: '#c9ccd1', name: 'Azura', wheel: 'azura', blurb: diz('Cupê turbo de rua. Leve de frente: freie cedo, aponte e deixe o turbo encher.') },
  { id: 'kiri', glb: true, factory: '#a3121c', rim: '#c4c8ce', name: "Kiri '86", wheel: 'kiri', blurb: diz('Sedã japonês com alma de esportivo. Suave na entrada, forte na saída.') },
  { id: 'nfr', glb: true, factory: '#c0121a', rim: '#2b2d33', name: "NFR '90", wheel: 'nfr', blurb: diz('Leve e equilibrado. Premia quem leva velocidade para dentro da curva.') },
  { id: 'thunder', glb: true, factory: '#e8b008', rim: '#54585f', name: "Thunderbolt '96", wheel: 'thunder', blurb: diz('Sedã de rali com tração nas quatro. Com um toque no freio de mão ele entra de lado e sai puxando.') },
  { id: 'toyama', glb: true, skin: true, factory: '#1d3fb0', finish: 'metallic', rim: '#c9a24a', name: 'Toyama XR', wheel: 'toyama', blurb: diz('Tração nas quatro e motor boxer. Freie reto, ou jogue de lado com o freio de mão e acelere antes de todo mundo.') },
  { id: 'cheetah84', glb: true, factory: '#b80f14', rim: '#c4c8ce', name: "Cheetah '84", wheel: 'cheetah84', blurb: diz('Rápido e estável. Aceita correção no meio da curva.') },
  { id: 'cheetah', glb: true, skin: true, factory: '#2d5f8c', finish: 'metallic', rim: '#d5d8dd', name: 'Cheetah GT', wheel: 'cheetah', blurb: diz('Uma cunha com motor V12. Largo e baixo: escolha bem o ponto de entrada.') },
  { id: 'saba', glb: true, factory: '#e0a008', rim: '#3a3d43', name: "Saba V12", wheel: 'saba', blurb: diz('Chega rápido demais em toda curva. Freie reto e no ponto.') },
  { id: 'goblin', glb: true, skin: true, factory: '#1c7a30', finish: 'metallic', rim: '#3a3d43', name: 'V12 Goblin', wheel: 'goblin', blurb: diz('A volta mais rápida da garagem, para quem freia no ponto. Quem freia tarde vira passageiro.') },
  { id: 'brisa', glb: true, factory: '#6fa9bf', rim: '#c4c8ce', name: "Brisa '91", wheel: 'brisa', blurb: diz('Pequeno, leve e com pouco motor. Quase não freie: o tempo está em não perder velocidade na curva.') },
  { id: 'asti', glb: true, factory: '#9c1218', rim: '#e6e6e2', name: "Asti Stradale '89", wheel: 'asti', blurb: diz('Hatch de rali: arranca mais que todos e anda melhor de lado. Um toque no freio de mão virando, e saia da curva com o pé embaixo.') },
  { id: 'rd00', glb: true, factory: '#1b2fa8', finish: 'metallic', rim: '#a9adb4', name: "Roadster '00", wheel: 'rd00', blurb: diz('O mais leve da garagem. Muda de direção num piscar: mire o ápice e confie.') },
  { id: 'suzume', glb: true, factory: '#e4e7ea', rim: '#c4c8ce', name: "Suzume '00", wheel: 'suzume', blurb: diz('Cupê turbo leve e bem equilibrado. Freie no ponto, aponte cedo e segure o turbo cheio até a saída.') },
  { id: 'kaze7', glb: true, factory: '#138a93', finish: 'metallic', rim: '#c4c8ce', name: "Kaze '07", wheel: 'kaze7', blurb: diz('O neto do Kaze. Curto, firme e forte em baixa: acelere cedo e deixe o motor puxar.') },
  { id: 'ferrao', glb: true, factory: '#a3b20c', finish: 'metallic', rim: '#26282d', name: "Ferrão '13", wheel: 'ferrao', blurb: diz('O Arraia feito para a pista: mais leve, mais largo e muito mais bravo. Só acelere tudo com o volante reto.') },
  // reduzido de 1,25 milhão de triângulos, com o brilho copiado da malha cheia
  { id: 'vortex', glb: true, factory: '#a00d14', finish: 'metallic', rim: '#2b2d33', name: 'Vortex', wheel: 'vortex', blurb: diz('Asa grande e muita força. Quanto mais limpo o traçado, mais ele entrega.') },
  // veículos de serviço, só do trânsito: já saem do conversor com pintura e adesivos numa textura só
  ...Object.keys(FLEET).map(id => ({ id, glb: true, factory: '#ffffff', wheel: id })),
];

// Toda roda serve em qualquer carro: a geometria vem do carro de origem ou, se ele não existe mais, só das rodas no pacote
export const WHEELS = [['e34', 'Barão'], ['r34', 'Raijin'], ['dodge', 'Bandido'], ['phoenix', 'Phoenix'], ['porsche', 'Kessel'], ['zx', 'Kaze'], ['z280', 'Kaze S'], ['vette', 'Arraia'],
  ['azura', 'Azura'], ['kiri', 'Kiri'], ['nfr', 'NFR'], ['thunder', 'Thunderbolt'], ['toyama', 'Toyama'], ['cheetah84', "Cheetah '84"], ['cheetah', 'Cheetah GT'], ['saba', 'Saba'], ['goblin', 'Goblin'], ['vortex', 'Vortex'], ['brisa', 'Brisa'], ['asti', 'Asti'], ['rd00', 'Roadster'], ['suzume', 'Suzume'], ['kaze7', "Kaze '07"], ['ferrao', 'Ferrão'],
  // só o aro (carros/jogo/aro_<nome>.glb): o pneu vem de pneus.glb e muda com a melhoria de pneus
  ...Object.entries({ duplos: diz('Raios gêmeos'), oito: diz('Oito raios'), seis: diz('Seis fundos'), seis2: diz('Seis rasos'), vazada: diz('Estrela vazada'), renda: diz('Renda'), flor: diz('Pétalas'), turbina: diz('Turbina'), turbo: diz('Turbo'), ovais: diz('Oito ovais'), fendas: diz('Fendas'), furos: diz('Aço raso'), furos2: diz('Aço fundo') }).map(([id, n]) => ['aro_' + id, n])];
const TREAD = { none: ['semi', 'fabrica'], s1: ['rua', 'prata'], s2: ['esporte', 'branco'], s3: ['semi', 'ouro'] }; // por opção: modelo em pneus.glb e lateral em pneu_<nome>.webp. Nenhum careca: o slick do pacote ficou de fora
// Carros cujo pneu de fábrica não tem sulco: já saem com o primeiro modelo. Os outros guardam o deles até a primeira melhoria
const BALD = ['r34', 'punto', 'phoenix', 'porsche', 'zx', 'z280', 'azura', 'kiri', 'nfr', 'thunder', 'toyama', 'cheetah84', 'cheetah', 'saba', 'goblin', 'vortex', 'brisa', 'asti', 'rd00', 'suzume', 'kaze7', 'ferrao'];
export const stock = spec => ({ paint: null, wheels: spec.wheel, rim: '', wing: 'none', hood: 'none', kit: 'none', drop: 'none', neon: '#7a2cff', engine: 'none', gearbox: 'none', diff: 'none', tires: 'none', weight: 'none', aero: 'none', nitro: 'none', brakes: 'none', trim: {} });

let pack;
function loadPack() {
  // As texturas citadas dentro do FBX têm caminhos do PC do autor; ligamos as certas à mão
  const manager = new THREE.LoadingManager();
  manager.setURLModifier(u => /\.fbx\b/i.test(u) ? u : 'data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=');
  return pack ??= new FBXLoader(manager).loadAsync(DIR + 'source/fab.fbx?v=2').then(o => { o.updateMatrixWorld(true); return o; });
}

const loader = new THREE.TextureLoader(), cache = new Map();
function tex(file, srgb, dir = DIR + 'textures/') {
  if (!cache.has(file)) cache.set(file, loader.loadAsync(dir + file).then(t => {
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
  }));
  return cache.get(file);
}
// Acabamentos: metal, aspereza e quanto a cor vira com o ângulo
export const FINISHES = {
  gloss: { name: diz('Brilhante'), metal: 0.1, rough: 0.14, pearl: 0 },
  metallic: { name: diz('Metálico'), metal: 0.65, rough: 0.27, pearl: 0 },
  pearl: { name: diz('Perolado'), metal: 0.45, rough: 0.2, pearl: 1 },
  matte: { name: diz('Fosco'), metal: 0.05, rough: 0.62, pearl: 0 },
  gold: { name: diz('Ouro da Lenda'), metal: 0.8, rough: 0.2, pearl: 0, color: '#ffb62e', crown: true }, // só para quem tem as dez coroas
};

const packMaps = (color, maps) => Promise.all([tex(color + '.png', true), tex(maps + '_Glossiness.png'), tex(maps + '_Metallic.png')]);
// Lataria sem textura: um pixel de cada mapa, com o brilho 228 que marca pintura
const solidMaps = () => [255, 228, 0].map(v => { const t = new THREE.DataTexture(new Uint8Array([v, v, v, 255]), 1, 1); t.needsUpdate = true; return t; });
const skinMaps = id => Promise.all([[`${id}_paint`, true], [`${id}_paint_mask`], [`${id}_paint_mask`]].map(([f, srgb]) => tex(f + '.webp', srgb, 'carros/jogo/')));
// Poeira e arranhões na tinta, na posição do próprio carro. uHits = [x, y, z, força] de cada batida; uDirt = 0 desliga a conta inteira
const HITS = 8, WEAR = `float grain(vec2 p) { return fract(sin(dot(floor(p), vec2(12.9898, 78.233))) * 43758.5453); }
float soft(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); return mix(mix(grain(i), grain(i + vec2(1.0, 0.0)), f.x), mix(grain(i + vec2(0.0, 1.0)), grain(i + 1.0), f.x), f.y); }
vec2 wearAt(vec3 p) {
  float run = p.z + p.x, cloud = soft(vec2(run * 5.0, p.y * 9.0)) * 0.6 + soft(vec2(run * 19.0, p.y * 31.0)) * 0.4, low = 1.0 - smoothstep(0.18, 0.95, p.y);
  float dust = clamp(uDirt * (0.16 + low * 1.15 + 0.35 * smoothstep(1.6, 2.4, -p.z)) * (0.35 + cloud), 0.0, 0.82), cut = 0.0;
  for (int i = 0; i < ${HITS}; i++) if (uHits[i].w > 0.0) {
    vec3 d = (p - uHits[i].xyz) / vec3(0.55, 0.3, 0.75); float near = uHits[i].w * (1.0 - smoothstep(0.25, 1.0, length(d)));
    if (near > 0.0) { float w = p.y + 0.04 * soft(vec2(run * 3.0, float(i))); // riscos deitados, compridos, e uma área raspada no meio
      cut = max(cut, max(smoothstep(1.0 - near * 0.42, 1.04 - near * 0.42, soft(vec2(run * 2.2 + float(i) * 7.0, w * 150.0))), smoothstep(1.02 - near * 0.5, 1.12 - near * 0.5, cloud * 0.6 + 0.4 * soft(vec2(run * 6.0, w * 60.0))))); }
  }
  return vec2(dust, clamp(cut, 0.0, 0.9));
}`;
function surface([map, gloss, metal], env) {
  const m = new THREE.MeshStandardMaterial({ map, roughnessMap: gloss, roughness: 1, metalnessMap: metal, metalness: 1, envMap: env, envMapIntensity: 0.6, side: THREE.DoubleSide });
  const u = m.userData.paint = { uPaint: { value: 0 }, uRef: { value: 1 }, uColor: { value: new THREE.Color() }, uFlip: { value: new THREE.Color() }, uFinish: { value: new THREE.Vector3() }, uRim: { value: 0 }, uDirt: { value: 0 }, uHits: { value: Array.from({ length: HITS }, () => new THREE.Vector4()) } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vCar;\nvoid main() { vCar = position;');
    const swap = (a, b) => { if (!s.fragmentShader.includes(a)) throw new Error('shader mudou: ' + a); s.fragmentShader = s.fragmentShader.replace(a, b); };
    swap('void main() {', `uniform float uPaint, uRef, uRim, uDirt; uniform vec3 uColor, uFlip, uFinish; uniform vec4 uHits[${HITS}]; varying vec3 vCar;\n${WEAR}\nvoid main() {`);
    // No pacote, brilho 228/255 marca só a lataria. A textura vira sombra e a cor nova entra por cima.
    swap('#include <map_fragment>', `#include <map_fragment>
      float glossTexel = texture2D(roughnessMap, vRoughnessMapUv).g;
      float hi = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), lo = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
      float paintMask = smoothstep(0.86, 0.885, glossTexel) * (1.0 - smoothstep(0.905, 0.93, glossTexel));
      // plástico, vidro e cromado são cinza: cor fora da máscara é tinta antiga vazando na borda
      paintMask = uPaint * max(paintMask, smoothstep(0.25, 0.5, (hi - lo) / max(hi, 0.0001)) * smoothstep(0.0005, 0.003, hi));
      // nas rodas, o que marca o aro é o mapa de metal
      paintMask = mix(paintMask, uPaint * smoothstep(0.86, 0.93, texture2D(metalnessMap, vMetalnessMapUv).b), uRim);
      float shade = pow(clamp(hi / uRef, 0.0, 1.0), 0.85);
      diffuseColor.rgb = mix(diffuseColor.rgb, uColor * shade, paintMask);
      vec2 used = uDirt > 0.0 ? wearAt(vCar) : vec2(0.0); // poeira e arranhão
      diffuseColor.rgb = mix(mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.34)) > 0.24 ? 0.045 : 0.32), used.y), vec3(0.085, 0.07, 0.052), used.x);`);
    // o pacote traz brilho (glossiness), o Three.js espera o inverso (roughness)
    swap('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(clamp(1.0 - glossTexel, 0.12, 1.0), uFinish.y, paintMask); roughnessFactor = mix(roughnessFactor, 0.85, max(used.x, used.y * 0.6));');
    swap('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, uFinish.x, paintMask);');
    swap('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      float edge = 1.0 - abs(dot(normal, normalize(vViewPosition)));
      diffuseColor.rgb = mix(diffuseColor.rgb, uFlip * shade, paintMask * uFinish.z * smoothstep(0.2, 0.8, edge));`);
  };
  return m;
}

// paint = null volta para a pintura de fábrica
function applyPaint(material, spec, paint) {
  const u = material.userData.paint;
  if (spec.glb) paint ??= { color: spec.factory, finish: spec.finish };
  u.uPaint.value = paint ? 1 : 0;
  if (!paint) return;
  const f = FINISHES[paint.finish] ?? FINISHES.gloss, base = new THREE.Color(spec.factory), hsl = {};
  u.uRef.value = spec.glb ? 1 : Math.max(base.r, base.g, base.b);
  u.uColor.value.set(f.color ?? paint.color).getHSL(hsl);
  // cor de borda do perolado: um terço de volta no círculo cromático; em cinzas, puxa para o violeta
  u.uFlip.value.setHSL(hsl.s < 0.08 ? 0.75 : (hsl.h + 0.3) % 1, Math.max(0.6, hsl.s), Math.min(0.6, Math.max(0.35, hsl.l)));
  u.uFinish.value.set(f.metal, f.rough, f.pearl);
}

// Copia os triângulos de um material (e, se pedido, só os da frente ou de trás)
function extract(geo, matIndex, keep = () => true) {
  const src = ['position', 'normal', 'uv'].map(n => geo.attributes[n]), out = [[], [], []], z = src[0];
  const groups = geo.groups.length ? geo.groups : [{ start: 0, count: z.count, materialIndex: 0 }];
  for (const g of groups) if (matIndex === null || g.materialIndex === matIndex)
    for (let i = g.start; i < g.start + g.count; i += 3) if (keep((z.getZ(i) + z.getZ(i + 1) + z.getZ(i + 2)) / 3))
      for (let v = i; v < i + 3; v++) src.forEach((a, k) => { for (let c = 0; c < a.itemSize; c++) out[k].push(a.getComponent(v, c)); });
  const r = new THREE.BufferGeometry();
  ['position', 'normal', 'uv'].forEach((n, k) => r.setAttribute(n, new THREE.Float32BufferAttribute(out[k], src[k].itemSize)));
  return r;
}

// Geometria de um carro no padrão do jogo (feita uma vez por carro).
// body e wheels[].geos são listas de { geo, cls, tex }; stockWing sai quando entra um aerofólio do jogo
const geos = new Map(), glbs = new GLTFLoader();
function geometry(spec) {
  if (!geos.has(spec.id)) geos.set(spec.id, (spec.id.startsWith('aro_') ? rimGeometry(spec.id) : spec.glb ? glbs.loadAsync(`carros/jogo/${spec.id}.glb`).then(g => glbGeometry(g.scene)).then(car => mend(spec.id, car)).then(car => FLEET[spec.id] ? car : retread(car, BALD.includes(spec.id))) : loadPack().then(root => packGeometry(root, spec))).catch(e => { geos.delete(spec.id); throw e; }));
  return geos.get(spec.id);
}
// Consertos de roda: peças que vieram rasgadas do modelo original. drop tira triângulos soltos (x para fora, r = distância do eixo); turned põe no lugar uma peça torneada, no perfil [x, r]
const MEND = {
  zx: { patch: [[[0, 0.737, 1.839], [-0.022, 0.74, 1.831], [0, 0.613, 2.083], [0.022, 0.74, 1.831]], [[0, 0.597, -2.142], [0.27, 0.717, -2.125], [0.17, 0.753, -2.12], [0.18, 0.761, -2.119], [0.186, 0.785, -2.116], [-0.186, 0.785, -2.116], [-0.18, 0.761, -2.119], [-0.17, 0.753, -2.12], [-0.27, 0.717, -2.125]]] }, // furos na lataria: capô e atrás da placa
  phoenix: { drop: (cls, x, r) => cls === 'rim' && x < 0.049 && r > 0.075, turned: [['rim', [[-0.145, 0.198], [0.03, 0.169], [0.076, 0.1665], [0.0785, 0.1785]]], ['chrome', [[-0.02, 0.02], [-0.02, 0.155], [0.002, 0.155], [0.002, 0.02]]]] },
  z280: { turned: [['rim', [[-0.165, 0.2215], [0.155, 0.2215]]]] },
  vette: { drop: (cls, x, r) => cls !== 'rim' && r < 0.045, turned: [['rim', [[-0.137, 0.267], [0.118, 0.267]]], ['chrome', [[0.115, 0.041], [0.131, 0.04], [0.137, 0.032], [0.139, 0]]]] }, // sem o emblema da marca
  r34: { drop: (cls, x, r) => cls === 'chrome' && r > 0.2 || cls === 'rim' && (r > 0.275 || x < -0.1 && r < 0.21), turned: [['rim', [[-0.09, 0.2265], [0.108, 0.2265]]], ['rim', [[0.13, 0.035], [0.141, 0.032], [0.1435, 0]]]] },
  dodge: { drop: (cls, x, r) => cls === 'chrome' && r > 0.175 && r < 0.23 && x > 0.002 },
};
function turnedPart(cls, profile, side) {
  const g = new THREE.LatheGeometry(profile.map(([x, r]) => new THREE.Vector2(r, x)), 56).rotateZ(-Math.PI / 2); if (side < 0) g.rotateY(Math.PI);
  return { geo: shade(g, cls === 'chrome' ? 78 : 255), cls };
}
function mend(id, car) {
  const m = MEND[id], { wheels } = car; if (!m) return car;
  const cut = (g, side) => { const p = g.geo.attributes.position, ix = g.geo.index?.array ?? Uint32Array.from({ length: p.count }, (_, i) => i), keep = [], bad = i => m.drop(g.cls, p.getX(i) * side, Math.hypot(p.getY(i), p.getZ(i))); for (let i = 0; i < ix.length; i += 3) if (!(bad(ix[i]) && bad(ix[i + 1]) && bad(ix[i + 2]))) keep.push(ix[i], ix[i + 1], ix[i + 2]); g.geo.setIndex(keep); };
  for (const w of wheels) if (m.drop) for (const g of w.geos) cut(g, Math.sign(w.p.x));
  for (const P of m.patch ?? []) { const g = new THREE.BufferGeometry(), up = P[0][2] > 0; g.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.flatMap(() => up ? [0, 0.89, 0.46] : [0, 0.12, -0.99]), 3)); g.setIndex(P.slice(2).flatMap((_, i) => up ? [0, i + 1, i + 2] : [0, i + 2, i + 1])); car.body.push({ geo: shade(g, 255), cls: 'paint' }); }
  if (m.turned) for (const w of wheels) w.geos.push(...m.turned.map(([cls, profile]) => turnedPart(cls, profile, Math.sign(w.p.x))));
  return car;
}
function glbGeometry(scene) {
  const body = [], wheels = {}, box = new THREE.Box3(); let shell;
  scene.traverse(({ isMesh, geometry: geo, userData: { cls, tex, wing, wheel, p, r, rgb, caliper } }) => {
    if (!isMesh) return;
    if (cls === 'probe') return void (shell = geo);
    if (!geo.attributes.color) geo.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(geo.attributes.position.count * 4).fill(255).map((_, i) => i % 4 < 3 ? rgb?.[i % 4] ?? 255 : 255), 4, true));
    if (wheel) return void (wheels[wheel] ??= { p: new THREE.Vector3(...p), radius: r, geos: [] }).geos.push({ geo, cls, tex });
    geo.computeBoundingBox(); box.union(geo.boundingBox); body.push({ geo, cls, tex, stockWing: !!wing, caliper });
  });
  const { fl, rl } = wheels; shell.computeBoundingBox();
  return { body, wheels: Object.values(wheels), box, probe: probe(shell, shell.boundingBox, { front: fl.p.z, rear: rl.p.z, radius: fl.radius }), parts: new Map() };
}
let treads;
const BEAD = 0.762; // raio da borda de dentro do pneu, igual nos quatro modelos
const loadTreads = () => treads ??= glbs.loadAsync('carros/jogo/pneus.glb').then(g => { const l = {}; g.scene.traverse(o => { if (o.isMesh) l[o.userData.tyre] = shade(o.geometry, 255); }); return l; }).catch(e => { treads = null; throw e; });
const shade = (g, v) => g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(g.attributes.position.count * 4).fill(255).map((x, i) => i % 4 < 3 ? v : x), 4, true));
const reach = g => { const p = g.attributes.position; let r = 0; for (let i = 0; i < p.count; i++) r = Math.max(r, Math.hypot(p.getY(i), p.getZ(i))); return r; };
async function retread(car, bald) {
  const packs = await loadTreads();
  for (const w of car.wheels) {
    const own = w.geos, old = own.find(g => g.cls === 'tyre').geo, rest = w.geos.filter(g => g.cls !== 'tyre'), R = reach(old), made = {}; old.computeBoundingBox();
    const { min, max } = old.boundingBox, lip = Math.max(...rest.map(g => reach(g.geo)).filter(r => r < R * 0.9)); // até onde vai o aro
    const fit = src => {
      const g = src.clone(), p = g.attributes.position, side = Math.sign(w.p.x); let half = 0; for (let i = 0; i < p.count; i++) half = Math.max(half, Math.abs(p.getX(i)));
      for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i), r = Math.hypot(y, z), k = (lip * 0.97 + (r - BEAD) / (1 - BEAD) * (R - lip * 0.97)) / r; p.setXYZ(i, (min.x + max.x) / 2 + side * p.getX(i) / half * (max.x - min.x) / 2, y * k, side * z * k); }
      if (side < 0) { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), n.getY(i), -n.getZ(i)); }
      g.boundingBox = g.boundingSphere = null; return g; // a cópia trouxe as medidas do pneu original
    };
    w.geos = tires => { if (!bald && tires === 'none') return own; const [t, skin] = TREAD[tires] ?? TREAD.none; return [...rest, { geo: made[t] ??= fit(packs[t]), cls: 'tyre', tex: 'pneu_' + skin }]; };
  }
  return car;
}
// Aro avulso: raio 1, face para +x. O disco escuro atrás tapa o vão, e do lado direito a roda gira meia volta
async function rimGeometry(id) {
  const meshes = async file => { const l = []; (await glbs.loadAsync(`carros/jogo/${file}.glb`)).scene.traverse(o => o.isMesh && l.push(o)); return l; };
  const [[rim], tyres] = await Promise.all([meshes(id), loadTreads()]), disc = new THREE.CylinderGeometry(0.6, 0.6, 0.05, 40).rotateZ(Math.PI / 2).translate(-0.12, 0, 0), hub = new THREE.CylinderGeometry(0.075, 0.075, 0.04, 20).rotateZ(Math.PI / 2);
  rim.geometry.computeBoundingBox(); const pos = rim.geometry.attributes.position; let face = -1; // a tampa do cubo fica rente ao miolo
  for (let i = 0; i < pos.count; i++) if (Math.hypot(pos.getY(i), pos.getZ(i)) < 0.1) face = Math.max(face, pos.getX(i));
  hub.translate(face - 0.02, 0, 0);
  shade(disc, 40); shade(hub, 12);
  return { wheels: [1, -1].flatMap(side => {
    const turn = g => side > 0 ? g : g.clone().rotateY(Math.PI), fixed = [{ geo: turn(rim.geometry), cls: 'rim' }, { geo: turn(disc), cls: 'chrome' }, { geo: turn(hub), cls: 'trim' }], tread = Object.fromEntries(Object.entries(tyres).map(([t, g]) => [t, turn(g)]));
    return [1, -1].map(z => ({ p: new THREE.Vector3(side, 0, z), radius: 1, geos: tires => { const [t, skin] = TREAD[tires] ?? TREAD.none; return [...fixed, { geo: tread[t], cls: 'tyre', tex: 'pneu_' + skin }]; } }));
  }) };
}
function packGeometry(root, spec) {
  const box = new THREE.Box3(), center = m => box.setFromObject(m).getCenter(new THREE.Vector3());
  const type = 'Wheel_' + (spec.wheel === 'wheel_1' ? 'F' : spec.wheel.at(-1)); // na malha, a roda Estrela é a F
  const wheels = root.children.filter(m => m.isMesh && m.name.startsWith(type)).map(m => ({ m, p: center(m) }));

  // Da primeira roda, a 2ª mais distante é a do mesmo lado: dá a direção do entre-eixos
  const w0 = wheels[0].p, pair = wheels.slice(1).sort((a, b) => a.p.distanceTo(w0) - b.p.distanceTo(w0))[1].p;
  const mid = wheels.reduce((s, w) => s.add(w.p), new THREE.Vector3()).multiplyScalar(0.25);
  let yaw = Math.atan2(pair.x - w0.x, pair.z - w0.z);
  // no pacote os carros formam uma roda, todos de frente para o centro
  if (mid.x * Math.sin(yaw) + mid.z * Math.cos(yaw) > 0) yaw += Math.PI;
  const toCar = new THREE.Matrix4().makeScale(0.001, 0.001, 0.001).multiply(new THREE.Matrix4().makeRotationY(-yaw)).multiply(new THREE.Matrix4().makeTranslation(-mid.x, 0, -mid.z));
  const bake = m => m.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(toCar, m.matrixWorld));

  const wheelParts = wheels.map(w => {
    const g = extract(bake(w.m), null); g.computeBoundingBox();
    const p = g.boundingBox.getCenter(new THREE.Vector3()), radius = (g.boundingBox.max.y - g.boundingBox.min.y) / 2;
    return { geos: [{ geo: g.translate(-p.x, -p.y, -p.z), cls: 'packWheel' }], p, radius };
  });
  if (!spec.mesh) return { wheels: wheelParts };
  const geo = bake(root.getObjectByName(spec.mesh)); geo.computeBoundingBox();
  const front = wheelParts.find(w => w.p.z > 0), body = extract(geo, 0);
  return {
    body: [[body, 'paint'], [extract(geo, 1, z => z > 0), 'head'], [extract(geo, 1, z => z <= 0), 'tail'], [extract(geo, 2), 'glass'], [extract(geo, 3), 'spare']].filter(([g]) => g.attributes.position.count).map(([geo, cls]) => ({ geo, cls })),
    wheels: wheelParts, box: geo.boundingBox, probe: probe(body, geo.boundingBox, { front: front.p.z, rear: -front.p.z, radius: front.radius }), parts: new Map(),
  };
}

// Carro visto de longe: a mesma lataria com menos triângulos e as quatro rodas numa peça só. SIMPLE = quanto a forma pode mudar, em metros
const SIMPLE = 0.05, slim = new WeakMap();
function simple(geo) {
  if (slim.has(geo)) return slim.get(geo);
  const { position: p, normal: n, uv } = geo.attributes, { from, place, index } = cluster((v, c) => p.getComponent(v, c), (v, c) => n.getComponent(v, c), uv && ((v, c) => uv.getComponent(v, c)), p.count, geo.index?.array, SIMPLE), g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(geo.attributes)) { const list = name === 'position' ? place : from, k = a.itemSize, out = new Float32Array(list.length * k); list.forEach((v, i) => { for (let c = 0; c < k; c++) out[i * k + c] = a.getComponent(v, c); }); g.setAttribute(name, new THREE.BufferAttribute(out, k)); }
  g.setIndex(index); slim.set(geo, g); return g;
}
const farWheel = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.2, side: THREE.DoubleSide });
function simpleWheels(wheels, rim) { // pneu preto e o disco do aro
  const pos = [], tint = [], index = [], N = 16, metal = new THREE.Color(rim).multiplyScalar(0.22), dark = new THREE.Color(0x0b0b0c), box = new THREE.Box3();
  for (const { pivot, spin, radius } of wheels) {
    box.makeEmpty(); for (const m of spin.children) { const b = m.geometry.boundingBox ?? (m.geometry.computeBoundingBox(), m.geometry.boundingBox); if (box.isEmpty() || b.max.y > box.max.y + 1e-3) box.copy(b); } // o que chega mais longe do centro é o pneu: ele dá a largura, não o eixo
    const k = spin.scale.x, side = Math.sign(pivot.position.x), { x, y, z } = pivot.position;
    const out = side > 0 ? box.max.x * k : box.min.x * k, into = side > 0 ? box.min.x * k : box.max.x * k, rings = [[into, 0.7, dark], [into, 1, dark], [out, 1, dark], [out, 0.72, dark], [out, 0.7, metal], [out - side * 0.03, 0.12, metal]], first = pos.length / 3;
    for (const [w, q, c] of rings) for (let i = 0; i < N; i++) { const a = i / N * 6.2832; pos.push(x + w, y + Math.cos(a) * radius * q, z + Math.sin(a) * radius * q); tint.push(c.r, c.g, c.b); }
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < N; i++) { const a = first + j * N + i, b = first + j * N + (i + 1) % N; index.push(a, b, a + N, b, b + N, a + N); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
}

const cars = new Map();
// copy: carros do mesmo modelo com tinta e luz de freio próprias (o trânsito); a malha e as texturas continuam uma só
export function loadCar(spec, env, copy = '') {
  const key = spec.id + copy;
  if (!cars.has(key)) cars.set(key, assemble(spec, env).catch(e => { cars.delete(key); throw e; }));
  return cars.get(key);
}
// Lâmpadas: o refletor claro brilha e o fundo escuro não; na traseira só o vermelho e o âmbar acendem
const BULB = { head: 'float bulb = dot(totalEmissiveRadiance, vec3(0.3, 0.6, 0.1)) / max(emissive.r, 1e-3); totalEmissiveRadiance *= 0.3 + 1.0 * bulb * bulb;', tail: 'vec3 lit = totalEmissiveRadiance; float top = max(lit.r, max(lit.g, lit.b)); totalEmissiveRadiance *= vec3(1.0, 0.5, 0.45) * mix(0.12, 1.2, smoothstep(0.25, 0.7, (top - min(lit.r, min(lit.g, lit.b))) / max(top, 1e-4)));' };
// Materiais dos carros convertidos. A cor vem do vértice ou, se houver, da textura
const LOOK = { trim: [0, 0.5], coat: [0.1, 0.32], chrome: [0.9, 0.24], tyre: [0, 0.9], rim: [0.75, 0.3], head: [0, 0.25, 1.6], tail: [0, 0.25, 0.7] };
async function glbMaterial(cls, file, env) {
  const [metalness, roughness, glow] = LOOK[cls], map = file ? await tex(file + '.webp', true, 'carros/jogo/') : null;
  const m = new THREE.MeshStandardMaterial({ map, metalness, roughness, vertexColors: cls !== 'rim', alphaTest: map ? 0.5 : 0, envMap: env, envMapIntensity: glow ? 1.2 : 0.6, side: THREE.DoubleSide });
  if (glow) {
    m.emissive.set(0xffffff); m.emissiveMap = map; m.emissiveIntensity = glow;
    m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb;\n${BULB[cls]}`); };
    m.customProgramCacheKey = () => 'luz ' + cls; // o texto da função é igual nos dois: sem isto a lanterna usaria o programa do farol
  }
  return m;
}
async function assemble(spec, env) {
  const [geo, maps, lights] = await Promise.all([geometry(spec), spec.skin ? skinMaps(spec.id) : spec.glb ? solidMaps() : packMaps(spec.color, spec.maps), spec.glb ? null : tex('lights.jpg', true)]);
  const paint = surface(maps, env), wheelMats = new Map(), glbMats = new Map(), tails = [];
  const lamp = i => new THREE.MeshStandardMaterial({ map: lights, emissiveMap: lights, emissive: 0xffffff, emissiveIntensity: i, roughness: 0.25, envMap: env, envMapIntensity: 0.4, side: THREE.DoubleSide });
  const partMats = { paint: new THREE.MeshStandardMaterial({ envMap: env, envMapIntensity: 0.6, side: THREE.DoubleSide }), carbon: carbonMaterial(env), dark: new THREE.MeshStandardMaterial({ color: 0x08090b, roughness: 0.6, envMap: env, side: THREE.DoubleSide }) };
  const own = { paint, carbon: partMats.carbon, glass: new THREE.MeshStandardMaterial({ color: 0x07090e, metalness: 0.5, roughness: 0.08, envMap: env, envMapIntensity: 0.8, side: THREE.DoubleSide }) };
  if (!spec.glb) { own.head = lamp(3); tails.push(own.tail = lamp(0.5)); }
  // as quatro rodas pedem o material ao mesmo tempo: só vale o primeiro que ficar pronto
  const packWheel = async type => { const maps = await packMaps(type + '_Diffuse', type); if (!wheelMats.has(type)) wheelMats.set(type, surface(maps, env)); return wheelMats.get(type); };
  async function material({ cls, tex }, wheel) {
    if (cls === 'packWheel' || cls === 'spare') return packWheel(wheel);
    if (own[cls]) return own[cls];
    const key = cls + (tex ?? '') + (cls === 'rim' ? wheel : '');
    const m = glbMats.get(key) ?? await glbMaterial(cls, tex, env);
    if (!glbMats.has(key)) {
      glbMats.set(key, m);
      if (cls === 'tail') tails.push(m);
      if (cls === 'rim') m.userData.rim = CARS.find(c => c.wheel === wheel)?.rim ?? '#c4c8ce';
    }
    return glbMats.get(key);
  }

  function colors(setup) { // pintura, aro e cor das peças: não precisa remontar o carro
    applyPaint(paint, spec, setup.paint);
    const f = FINISHES[setup.paint?.finish] ?? { metal: 0.05, rough: 0.2 };
    partMats.paint.color.set(setup.paint?.color ?? spec.factory); partMats.paint.metalness = f.metal; partMats.paint.roughness = f.rough;
    for (const m of wheelMats.values()) {
      const u = m.userData.paint; u.uRim.value = 1; u.uPaint.value = setup.rim ? 1 : 0; u.uRef.value = 0.33;
      if (setup.rim) { u.uColor.value.set(setup.rim); u.uFinish.value.set(0.55, 0.25, 0); }
    }
    for (const m of glbMats.values()) if (m.userData.rim) m.color.set(setup.rim || m.userData.rim);
  }
  // Duas cópias iguais: o carro e o reflexo dele no chão
  async function pair(setup) {
    const donor = await geometry(CARS.find(c => c.wheel === setup.wheels) ?? { id: setup.wheels, wheel: setup.wheels }), dressed = (list, wheel) => Promise.all(list.map(async g => [g.geo, await material(g, wheel)]));
    const shell = await dressed(geo.body.filter(g => (!g.stockWing || setup.wing === 'none') && (!g.caliper || setup.wheels === spec.wheel)), spec.wheel);
    const rims = await Promise.all(geo.wheels.map(({ p }) => { const from = donor.wheels.find(d => d.p.x * p.x > 0 && d.p.z * p.z > 0); return dressed(from.geos.call ? from.geos(setup.tires) : from.geos, setup.wheels).then(meshes => ({ meshes, radius: from.radius })); })); // mesma posição no carro doador
    colors(setup);
    const pieces = ['wing', 'hood', 'kit'].flatMap(kind => {
      const key = kind + setup[kind];
      if (!geo.parts.has(key)) geo.parts.set(key, makePart(kind, setup[kind], geo.probe));
      return geo.parts.get(key);
    });
    return [0, 1].map(() => {
      const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
      const add = (g, m, to) => { const o = new THREE.Mesh(g, m); o.castShadow = true; to.add(o); return o; };
      for (const [g, m] of shell) add(g, m, body);
      for (const [g, m] of pieces) add(g, partMats[m], body);
      const wheels = geo.wheels.map(({ p, radius }, i) => {
        const pivot = new THREE.Group(), spin = new THREE.Group(); pivot.add(spin); spin.scale.setScalar(radius / rims[i].radius);
        for (const [g, m] of rims[i].meshes) add(g, m, spin); pivot.position.copy(p); pivot.rotation.z = Math.sign(p.x) * (spec.camber ?? 0) * Math.PI / 180; root.add(pivot);
        return { pivot, spin, radius, front: p.z > 0 };
      });
      let far = null; // lod(true) troca pela versão simples; a primeira chamada só a prepara
      const lod = on => {
        if (!far) { far = new THREE.Group(); const shape = new THREE.Group(); shape.position.y = -DROP[setup.drop]; far.add(shape); for (const [g, m] of shell) add(simple(g), m, shape); for (const [g, m] of pieces) add(simple(g), partMats[m], shape); add(simpleWheels(wheels, setup.rim || CARS.find(c => c.wheel === setup.wheels)?.rim || '#c4c8ce'), farWheel, far); root.add(far); }
        far.visible = on; body.visible = !on; for (const w of wheels) w.pivot.visible = !on;
      };
      return { root, body, wheels, lod, drop: DROP[setup.drop] };
    });
  }
  // Marcas de uso: hit = batida em [x, y, z] do carro; dirt = poeira de 0 a 1; clean lava e conserta
  const { uDirt, uHits } = paint.userData.paint, marks = uHits.value; let next = 0;
  const wear = {
    clean() { uDirt.value = 0; for (const v of marks) v.set(0, 0, 0, 0); },
    dust(v) { uDirt.value = Math.max(0.02, Math.min(0.75, uDirt.value + v)); },
    hit(x, y, z, force) { const v = marks.find(v => v.w && Math.hypot(v.x - x, v.z - z) < 0.6) ?? marks[next++ % HITS]; if (v.w) v.w = Math.min(1, v.w + force); else v.set(x, y, z, Math.min(1, force)); wear.dust(0); },
  };
  return { spec, pair, colors, wear, tail: { set emissiveIntensity(v) { for (const m of tails) m.emissiveIntensity = v; } }, box: geo.box };
}
