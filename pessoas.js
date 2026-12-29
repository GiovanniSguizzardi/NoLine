// Gente nas calçadas: 12 pessoas da biblioteca Microsoft Rocketbox (MIT), reduzidas, em cenario/jogo/pessoas.*. Os caminhos vêm de calcadas.js.
// Cada pessoa é um lote de cópias. O movimento já vem gravado: a placa de vídeo lê a posição de cada osso numa textura, uma linha por quadro.
import * as THREE from 'three';
import { createWalks, spotOn, crowdLevel, BUSY } from './calcadas.js';
import { damp } from './relevo.js';
const REACH = 105, SHADE = 45, STEP = 32; // metros: até onde aparecem, até onde fazem sombra, e um andando a cada tantos metros de calçada
let seed = 909; const rnd = (a = 0, b = 1) => { seed = seed * 16807 % 2147483647; return a + (b - a) * seed / 2147483647; }; // sorteio só daqui

const POSE = `attribute vec4 skinB; attribute vec4 skinW; attribute float frame; uniform highp sampler2D uBones;
  mat4 bone(int row, int b) { return transpose(mat4(texelFetch(uBones, ivec2(b, row), 0), texelFetch(uBones, ivec2(b + 1, row), 0), texelFetch(uBones, ivec2(b + 2, row), 0), vec4(0.0, 0.0, 0.0, 1.0))); }
  mat4 pose() { int row = int(frame); float f = fract(frame); mat4 m = mat4(0.0); for (int i = 0; i < 4; i++) if (skinW[i] > 0.0) { int b = int(skinB[i] + 0.5) * 3; m += skinW[i] * (bone(row, b) * (1.0 - f) + bone(row + 1, b) * f); } return m; }
  void main() { mat4 body = pose();`;
const SOFT = 'float bright = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)); outgoingLight *= min(1.0, (0.75 + 0.15 * (1.0 - exp(-max(bright - 0.75, 0.0)))) / max(bright, 0.001));\n#include <opaque_fragment>'; // o farol clareia a roupa, mas ninguém vira lâmpada
function moving(mat, bones) {
  const before = mat.onBeforeCompile, key = mat.customProgramCacheKey() + 'pessoa'; mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = (q, r) => { before.call(mat, q, r); q.uniforms.uBones = { value: bones }; if (!mat.isMeshDepthMaterial) q.fragmentShader = q.fragmentShader.replace('#include <opaque_fragment>', SOFT);
    q.vertexShader = q.vertexShader.replace('void main() {', POSE).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = mat3(body) * normal;').replace('#include <begin_vertex>', 'vec3 transformed = (body * vec4(position * 2.0, 1.0)).xyz;'); };
  return mat;
}

// placed = [geometria, lugares] de tudo que foi copiado pela cidade; when = quando o resto da cidade terminou de carregar
export function createPeople(scene, rings, hard, placed, district, breathe, when) {
  const folk = [], walks = createWalks(hard, district, rnd); let kinds = null, phones = null, clock = 0;
  const ready = (async () => {
    await when; for (const r of rings) { walks.ring(r); await breathe(); }
    for (const [g, list] of placed) { walks.copies(g.attributes.position.array, g.index?.array, list); await breathe(); }
    for (const m of scene.children) if (m.isMesh && !m.isInstancedMesh && m.visible && m.material.isMeshLambertMaterial && !m.position.lengthSq()) { const g = m.geometry, n = (g.index ?? g.attributes.position).count; for (let i = 0; i < n; i += 9000) { walks.mesh(g.attributes.position.array, g.index?.array, undefined, undefined, undefined, i, i + 9000); await breathe(); } }
    while (walks.solve()) await breathe();
    const [info, bin, map] = await Promise.all([fetch('cenario/jogo/pessoas.json').then(r => r.json()), fetch('cenario/jogo/pessoas.bin').then(r => r.arrayBuffer()), new THREE.TextureLoader().loadAsync('cenario/jogo/pessoas.webp')]);
    map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 4;
    const { at, w, h } = info.bones, half = new Uint16Array(bin, at, w * h * 4), bones = new THREE.DataTexture(half, w, h, THREE.RGBAFormat, THREE.HalfFloatType); bones.needsUpdate = true;
    const mat = moving(damp(new THREE.MeshLambertMaterial({ map, emissiveMap: map, emissive: 0x8c827c, alphaTest: 0.45, side: THREE.DoubleSide }), 0, 0.85), bones), dark = moving(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.45, side: THREE.DoubleSide }), bones);
    const list = [...walks.stands.map(([x, z, turn, clip, where]) => ({ x, z, turn, clip, where }))];
    for (const loop of walks.loops) { const n = Math.max(1, Math.round(loop.long * BUSY[loop.where] / STEP)), v = rnd(0.95, 1.3); for (let i = 0; i < n; i++) list.push({ loop, v, from: (i + rnd(0.1, 0.8)) / n * loop.long, clip: rnd() < 0.6 ? 'anda' : 'passeia', where: loop.where }); } // na mesma volta todos vão no mesmo passo: ninguém atravessa ninguém
    list.forEach((p, i) => { p.who = Math.floor(rnd(0, info.people.length)); if (p.clip === 'ouve' && p.who === list[i - 1].who) p.who = (p.who + 5) % info.people.length;
      const c = info.people[p.who].clips[p.clip]; Object.assign(p, { row: info.people[p.who].row + c[0], n: c[1], rate: p.loop ? p.v / (c[3] / c[2]) / c[2] : rnd(0.85, 1.1) / c[2], phase: rnd(), rank: p.clip === 'ouve' ? list[i - 1].rank : rnd(), size: rnd(0.95, 1.05), on: null }); folk.push(p); }); // rate: a passada acompanha a velocidade, senão o pé desliza
    kinds = info.people.map((q, k) => {
      const most = folk.filter(p => p.who === k).length, g = new THREE.BufferGeometry(), set = (name, T, off, size, norm) => g.setAttribute(name, new THREE.BufferAttribute(new T(bin, off, q.verts * size), size, norm));
      set('position', Int16Array, q.p, 4, true); set('normal', Int8Array, q.n, 4, true); set('uv', Uint16Array, q.u, 2, true); set('skinB', Uint8Array, q.b, 4, false); set('skinW', Uint8Array, q.w, 4, true); g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, q.i, q.index), 1));
      const frame = new THREE.InstancedBufferAttribute(new Float32Array(most), 1); frame.setUsage(THREE.DynamicDrawUsage); g.setAttribute('frame', frame);
      const m = new THREE.InstancedMesh(g, mat, most); m.customDepthMaterial = dark; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.count = 0;
      const kind = { m, frame, near: 0, far: 0 }; m.onBeforeShadow = () => { m.count = kind.near; }; m.onAfterShadow = () => { m.count = kind.far; }; scene.add(m);
      const mid = f => { const s = [0, 0, 0]; let n = 0; for (let i = 0; i < q.verts; i++) if (f(g.attributes.skinB.array[i * 4])) { n++; for (let c = 0; c < 3; c++) s[c] += g.attributes.position.array[i * 4 + c] / 32767 * 2; } return s.map(v => v / n); };
      kind.hand = mid(b => b === 22); kind.head = mid(b => b === 5); return kind;
    });
    // O celular aceso na mão direita: a posição sai da mesma textura de ossos
    const read = (row, b, p, out) => { const c = i => THREE.DataUtils.fromHalfFloat(half[(row * w + b * 3) * 4 + i]), r = i => c(i) * p[0] + c(i + 1) * p[1] + c(i + 2) * p[2] + c(i + 3); return out.set(r(0), r(4), r(8)); };
    phones = new THREE.InstancedMesh(new THREE.BoxGeometry(0.072, 0.145, 0.009), [0, 0, 0, 0, 1, 0].map(lit => new THREE.MeshBasicMaterial({ color: lit ? new THREE.Color(0.75, 0.95, 1.3) : 0x0b0c10 })), 64); phones.frustumCulled = false; phones.count = 0; phones.read = read; scene.add(phones);
  })().catch(e => console.error('pessoas', e));

  const o = new THREE.Object3D(), hand = new THREE.Vector3(), head = new THREE.Vector3(), fwd = new THREE.Vector3(), shown = []; let last = -1;
  // sky = { late, rain }. Só entra e sai de cena quem está longe ou atrás da câmera
  function step(dt, camera, sky, quality) {
    clock += dt; if (!kinds) return; const { x: cx, z: cz } = camera.position; camera.getWorldDirection(fwd); const level = crowdLevel({ ...sky, quality }), reach = REACH * (quality > 0.75 ? 1 : quality > 0.5 ? 0.85 : 0.65), jump = last < 0 || dt > 0.5; last = level; shown.length = 0;
    for (const p of folk) {
      if (p.loop) { const [a, b] = p.loop.pts[0]; if (Math.hypot(a - cx, b - cz) > p.loop.long / 2 + reach) { p.on = null; continue; } [p.x, p.z, p.turn] = spotOn(p.loop, p.from + p.v * clock); } // a volta inteira está longe
      const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz); if (d > reach) { p.on = null; continue; }
      const front = dx * fwd.x + dz * fwd.z, seen = front > d * 0.35; if (p.on === null || jump || !seen && d > 8) p.on = p.rank < level; if (!p.on || !seen && d > 14) continue;
      p.d = d; shown.push(p);
    }
    for (const k of kinds) k.near = k.far = 0; phones.count = 0;
    for (const close of [true, false]) { for (const p of shown) if (p.d < SHADE === close) {
      const k = kinds[p.who], i = k.far++, turn = (p.phase + clock * p.rate) % 1, frame = p.row + turn * p.n; o.position.set(p.x, 0.26, p.z); o.rotation.set(0, p.turn, 0); o.scale.setScalar(p.size); o.updateMatrix(); k.m.setMatrixAt(i, o.matrix); k.frame.array[i] = frame; if (close) k.near = k.far;
      if (p.clip === 'celular' && close && phones.count < 64) { phones.read(Math.floor(frame), 22, k.hand, hand).applyMatrix4(o.matrix); phones.read(Math.floor(frame), 5, k.head, head).applyMatrix4(o.matrix); o.position.copy(hand); o.scale.setScalar(1); o.lookAt(head); o.updateMatrix(); phones.setMatrixAt(phones.count++, o.matrix); }
    } }
    for (const k of kinds) { k.m.count = k.far; k.m.visible = k.far > 0; if (k.far) { k.m.instanceMatrix.clearUpdateRanges(); k.m.instanceMatrix.addUpdateRange(0, k.far * 16); k.m.instanceMatrix.needsUpdate = true; k.frame.clearUpdateRanges(); k.frame.addUpdateRange(0, k.far); k.frame.needsUpdate = true; } }
    phones.visible = phones.count > 0; phones.instanceMatrix.needsUpdate = true;
  }
  return { step, ready, folk, shown, get kinds() { return kinds; } };
}
