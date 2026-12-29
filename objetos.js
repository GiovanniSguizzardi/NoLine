// Peças soltas que enchem a cidade: lixeiras, sacos, gradis, tambores, pneus, contêineres e pedras. Modelos em cenario/jogo/pecas.glb (autores e licenças em cenario/LEIA-ME.md)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { floodlit } from './industria.js';
let seed = 4242; // sorteio só daqui: o da cidade (cenario.js) não pode andar, senão os prédios mudam de lugar
export const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
export const pick = a => a[Math.floor(rnd(0, a.length))];
const DRUMS = ['tambor_azul', 'tambor_azul', 'tambor_cinza', 'tambor_vermelho', 'tambor_amarelo', 'tambor_torto'];
export const drum = () => pick(DRUMS);

export function createPieces(copies) {
  let room = () => true; // na calçada, a peça só entra com folga do meio-fio (nas curvas o arranjo comprido invadiria a pista)
  const bits = {}, piece = (name, x, y, z, turn = 0, k = 1) => { if (room(x, z)) (bits[name] ??= []).push([x, y, z, turn, k]); };
  // Arrumações de calçada. P(ao longo da rua, para longe da rua) → [x, z]; h = direção da rua; o = meio da calçada
  const SETS = {
    lixeira: (P, y, h, o) => { piece('lixeira', ...at(P, 0, o + 0.6, y), h); if (rnd() < 0.4) piece(pick(['saco', 'saco2']), ...at(P, 0.75, o + 0.6, y), rnd(0, 6)); },
    hidrante: (P, y, h, o) => piece('hidrante', ...at(P, 0, Math.min(o, 0.5), y), h),
    lixo: (P, y, h, o) => { for (let i = 0, n = 2 + Math.floor(rnd(0, 4)); i < n; i++) piece(pick(['saco', 'saco2', 'saco', 'caixa', 'caixa2']), ...at(P, (i - n / 2) * 0.66 + rnd(-0.1, 0.1), o + rnd(0.3, 0.6), y), rnd(0, 6), rnd(0.85, 1.1)); },
    caixas: (P, y, h, o) => { for (let i = 0; i < 3; i++) piece(i % 2 ? 'caixa' : 'caixa2', ...at(P, i * 0.8, o + 0.5, y), h + rnd(-0.4, 0.4)); piece('caixa', ...at(P, 0.05, o + 0.5, y + 0.49), h + 0.3); },
    obra: (P, y, h, o) => { piece('gradil2', ...at(P, 0, o - 0.5, y), h + rnd(-0.05, 0.05)); piece('gradil', ...at(P, 2.8, o - 0.45, y), h + rnd(-0.12, 0.12)); piece('barril_obra', ...at(P, -2.3, o - 0.3, y), 0); for (const u of [-1.2, 0.6, 2]) piece('cone', ...at(P, u, o + rnd(0.2, 0.5), y), rnd(0, 6)); if (rnd() < 0.5) piece('barreira_vermelha', ...at(P, 4.9, o, y), h); },
    concreto: (P, y, h, o) => { for (let i = 0; i < 3; i++) piece('barreira', ...at(P, i * 1.95, o, y), h + rnd(-0.03, 0.03)); },
    tambores: (P, y, h, o) => { for (let i = 0, n = 2 + Math.floor(rnd(0, 3)); i < n; i++) piece(drum(), ...at(P, i * 0.66, o + rnd(-0.1, 0.15), y), rnd(0, 6)); },
    pneus: (P, y, h, o) => { piece('pneus3', ...at(P, 0, o, y), rnd(0, 6)); piece(pick(['pneus2', 'pneus3', 'pneu']), ...at(P, 1, o + 0.1, y), rnd(0, 6)); },
    canos: (P, y, h, o) => { piece('bloco_ferro', ...at(P, 0, o, y), h); piece('bloco', ...at(P, 2.6, o, y), h); },
  }, at = (P, u, e, y) => { const [x, z] = P(u, e); return [x, y, z]; };
  const POOL = { 'Bairro do Neon': ['lixeira', 'hidrante', 'lixo', 'lixo', 'obra', 'caixas'], Centro: ['lixeira', 'lixeira', 'hidrante', 'lixo', 'obra'], Porto: ['tambores', 'lixo', 'caixas', 'concreto', 'pneus', 'hidrante'], Orla: ['lixeira', 'lixeira', 'hidrante'], 'Centro Histórico': ['lixeira', 'caixas'], Chinatown: ['caixas', 'lixo', 'lixo', 'obra', 'caixas'], 'Zona Industrial': ['tambores', 'pneus', 'concreto', 'canos', 'obra', 'tambores'], beco: ['lixo', 'lixo', 'caixas', 'tambores', 'pneus'] };
  function street({ chains, off, free, spare, clear, blocked, district, W, LANE, DEEP, taken }) {
    room = (x, z) => spare(x, z) > 0.45;
    for (const c of chains) { const half = c.b ?? W, alley = half === LANE; if (half > W) continue;
      for (let i = 2 + Math.floor(rnd(0, 4)), s = 1; i < c.n - 3; i += alley ? 5 : 3, s = -s) {
        const o = alley ? 0.5 : DEEP / 2, [x, z] = off(c, i, s * (half + o)), where = district(x, z), sets = POOL[alley && where !== 'Serra' && where !== 'Centro Histórico' ? 'beco' : where];
        if (!sets || rnd() < 0.12 || !clear(x, z, 3.5) || blocked(x, z) || ![0, 1, 2].every(k => free(...off(c, Math.min(c.n, i + k), s * (half + 0.2))))) continue;
        const t = c.tan(i), n = c.nor(i), p = c.pts[i], P = (u, e) => [p[0] + t[0] * u + n[0] * s * (half + e), p[1] + t[1] * u + n[1] * s * (half + e)];
        SETS[pick(sets)](P, where === 'Serra' ? 0 : 0.26, Math.atan2(t[0], t[1]), o); taken.push([x, z, 0]);
      } }
    room = () => true;
  }
  const FAR = { cont_azul: 420, cont_vermelho: 420, cont_amarelo: 420, rochas: 330, rochas2: 330, pedra: 240, pedra_lisa: 240, grade: 220, grade_furada: 220 };
  const load = hold => new GLTFLoader().loadAsync('cenario/jogo/pecas.glb').then(hold).then(({ scene: pack }) => {
    const mats = new Map(), skin = (m, wild) => { const key = m.name + wild; if (!mats.has(key)) { const wire = m.name === 'tela', o = new THREE.MeshLambertMaterial({ map: m.map, normalMap: m.normalMap, side: wire ? THREE.DoubleSide : THREE.FrontSide, alphaTest: wire ? 0.4 : 0 }); mats.set(key, wild ? o : floodlit(o, 0.26, 0.23, 0.21)); } return mats.get(key); };
    for (const node of pack.children) if (bits[node.name]) node.traverse(m => { if (m.isMesh) copies(m.geometry, skin(m.material, /^(pedra|rochas)/.test(node.name)), bits[node.name], FAR[node.name] ?? 150); });
  }).catch(err => console.error('peças', err));
  return { piece, street, load };
}
