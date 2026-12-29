// Luz no ar: o cone dos postes e dos faróis, somado ao longo do olhar e cortado no que estiver na frente, pela profundidade da cena
import * as THREE from 'three';
import { Pass } from 'three/addons/postprocessing/Pass.js';
import { AT, aim, eyes } from './cantos.js';

const REACH = 170, LAMPS = 72, STEPS = 12; // metros até onde o cone do poste aparece, quantos cabem na tela e leituras por raio
// Cone deitado no eixo y: nasce em 0 com raio a, abre b por metro e vai até l
function cones(count, { a, b, l, force, fade }, uniforms) {
  const end = a + b * l, n = v => v.toFixed(4), geo = new THREE.CylinderGeometry(end * 1.06, a * 1.06, l, 14).translate(0, l / 2, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 vEye, vEnd, vTint; varying float vZ;
      void main() { mat4 m = modelViewMatrix * instanceMatrix; vec4 p = m * vec4(position, 1.0); vEnd = position; vEye = (inverse(m) * vec4(0.0, 0.0, 0.0, 1.0)).xyz; vZ = p.z;
        vTint = instanceColor * (1.0 - smoothstep(${n(REACH * 0.6)}, ${n(REACH)}, length(m[3].xyz))); gl_Position = projectionMatrix * p; }`,
    fragmentShader: `${AT} uniform float uThick; varying vec3 vEye, vEnd, vTint; varying float vZ;
      void main() {
        vec3 d = vEnd - vEye; float t0 = 0.0, t1 = min(1.0, at(gl_FragCoord.xy * uPixel).z / vZ); // de quem olha até o fundo do cone, ou até a parede
        float dy = abs(d.y) < 1e-4 ? 1e-4 : d.y, y0 = -vEye.y / dy, y1 = (${n(l)} - vEye.y) / dy; t0 = max(t0, min(y0, y1)); t1 = min(t1, max(y0, y1));
        float A = dot(d.xz, d.xz) + 1e-6, B = dot(vEye.xz, d.xz), D = B * B - A * (dot(vEye.xz, vEye.xz) - ${n(end * end)}); if (D <= 0.0) discard; D = sqrt(D);
        t0 = max(t0, (-B - D) / A); t1 = min(t1, (-B + D) / A); if (t1 <= t0) discard;
        float jump = (t1 - t0) / ${STEPS}.0, k = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), sum = 0.0;
        for (int i = 0; i < ${STEPS}; i++) { vec3 q = vEye + d * (t0 + (float(i) + k) * jump); float w = ${n(a)} + ${n(b)} * q.y, r = max(1.0 - dot(q.xz, q.xz) / (w * w), 0.0), e = 1.0 - q.y / ${n(l)}; sum += r * r * e * pow(${n(a + fade)} / (w + ${n(fade)}), 1.5); }
        gl_FragColor = vec4(vTint * (1.0 - exp(-sum * jump * length(d) * uThick * ${n(force)})), 1.0);
      }`,
  });
  const m = new THREE.InstancedMesh(geo, mat, count); m.frustumCulled = false; m.count = 0; m.setColorAt(0, new THREE.Color(1, 1, 1)); return m;
}
// lamps = [x, altura, z, cor, tamanho]; cars = quem está em cena agora, com o farol aceso
export class ShaftPass extends Pass {
  constructor(camera, lamps, cars) {
    super(); Object.assign(this, { camera, lamps, cars, needsSwap: false, x: Infinity, z: 0 }); this.scene = new THREE.Scene(); this.uniforms = { ...eyes(camera), uThick: { value: 1 } }; // uThick: neblina e chuva deixam o facho mais cheio
   
    this.posts = cones(LAMPS, { a: 0.22, b: 0.42, l: 7.4, force: 0.5, fade: 1.1 }, this.uniforms); this.beams = cones(36, { a: 0.1, b: 0.17, l: 17, force: 0.4, fade: 0.35 }, this.uniforms);
    this.scene.add(this.posts, this.beams); this.o = new THREE.Object3D();
  }
  setSize(w, h) { this.uniforms.uPixel.value.set(1 / w, 1 / h); }
  render(renderer, _, buffer) {
    const { camera, o, posts, beams } = this, { x, z } = camera.position, clear = renderer.autoClear; let n = 0;
    if (Math.hypot(x - this.x, z - this.z) > 5) { // os postes mais próximos; só refaz quando a câmera anda
      this.x = x; this.z = z; o.rotation.set(Math.PI, 0, 0);
      const near = this.lamps.map(l => [Math.hypot(l[0] - x, l[2] - z), l]).filter(([d]) => d < REACH).sort((a, b) => a[0] - b[0]).slice(0, LAMPS);
      near.forEach(([, [px, y, pz, tint, k]], i) => { o.position.set(px, y, pz); o.scale.setScalar(k); o.updateMatrix(); posts.setMatrixAt(i, o.matrix); posts.setColorAt(i, tint); });
      posts.count = near.length; posts.instanceMatrix.needsUpdate = posts.instanceColor.needsUpdate = true; o.scale.setScalar(1);
    }
    for (const a of this.cars()) if (a.root.visible && a.box && Math.hypot(a.root.position.x - x, a.root.position.z - z) < REACH) for (const s of [1, -1]) {
      if (n === 36) break; const h = a.root.rotation.y, side = s * (a.box.max.x - 0.32), front = a.box.max.z - 0.15, S = Math.sin(h), C = Math.cos(h);
      o.position.set(a.root.position.x + side * C + front * S, a.root.position.y + 0.66, a.root.position.z - side * S + front * C); o.rotation.set(Math.PI / 2 + 0.03 + a.root.rotation.x, h, 0, 'YXZ'); o.updateMatrix(); beams.setMatrixAt(n, o.matrix); beams.setColorAt(n++, HEAD);
    }
    beams.count = n; beams.instanceMatrix.needsUpdate = beams.instanceColor.needsUpdate = true;
    aim(this.uniforms, camera, buffer); renderer.autoClear = false; renderer.setRenderTarget(buffer); renderer.render(this.scene, camera); renderer.autoClear = clear;
  }
}
const HEAD = new THREE.Color(0.62, 0.72, 1);
