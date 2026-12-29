// O que a lataria reflete. Na garagem, a garagem; na rua, o céu, as luzes e os prédios em volta, fotografados de tempos em tempos
import * as THREE from 'three';
import { SHEEN } from './relevo.js';

const SIZE = 128, EVERY = 45, UP = 1.3; // pixels de cada face, metros entre uma foto e outra e altura dela
// Troca o reflexo de um carro. As tintas são compartilhadas entre carros iguais: a força original fica guardada nelas
export function wear(root, env, gain = 1) {
  root.traverse(o => { for (const m of [o.material].flat()) if (m?.envMap) { m.envMap = env; m.envMapIntensity = (m.userData.shine ??= m.envMapIntensity) * gain; } });
}
// hidden = o que não entra na foto (os carros, senão cada um refletiria a si mesmo)
export function createReflection(renderer, scene, hidden) {
  const cube = new THREE.WebGLCubeRenderTarget(SIZE, { type: THREE.HalfFloatType, stencilBuffer: true }), eye = new THREE.CubeCamera(0.5, 600, cube), pmrem = new THREE.PMREMGenerator(renderer);
  const out = pmrem.fromCubemap(cube.texture), at = new THREE.Vector3(Infinity, 0, 0); let face = 6, shot = 0; // 6 = parado
  function shoot(draw) { // sem refazer sombras nem recontar o que está perto: a câmera do jogo já cuida disso
    const list = hidden().filter(o => o.visible), hook = scene.onBeforeRender, before = renderer.getRenderTarget(), force = SHEEN.force.value;
    for (const o of list) o.visible = false; scene.onBeforeRender = () => {}; renderer.shadowMap.autoUpdate = false; SHEEN.force.value = 0; // parede não reflete reflexo
    draw();
    for (const o of list) o.visible = true; scene.onBeforeRender = hook; renderer.shadowMap.autoUpdate = true; SHEEN.force.value = force; renderer.setRenderTarget(before);
  }
  const develop = () => { pmrem.fromCubemap(cube.texture, out); face = 6; }, aim = (x, z, y) => { eye.position.copy(at.set(x, UP + y, z)); eye.updateMatrixWorld(); };
  return {
    env: out.texture,
    full(x, z, y = 0) { aim(x, z, y); scene.onBeforeRender(renderer, scene, eye); shoot(() => eye.update(renderer, scene)); develop(); }, // de uma vez, com a tela escura
    step(x, z, y = 0) { // uma face por quadro, para não engasgar
      if (face === 6) { if (Math.hypot(x - at.x, z - at.z) < EVERY && performance.now() - shot < 15000) return; aim(x, z, y); face = 0; shot = performance.now(); /* parado, o céu também muda */ }
      shoot(() => { renderer.setRenderTarget(cube, face); scene.userData.look?.(eye.children[face]); renderer.render(scene, eye.children[face]); });
      if (++face === 6) develop();
    },
  };
}
