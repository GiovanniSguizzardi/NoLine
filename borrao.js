// Borrão de movimento: cada ponto é misturado na direção em que a cena passou por ele desde o quadro anterior. Os carros ficam nítidos, só o mundo corre
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { AT, aim, eyes, vertexShader } from './cantos.js';

const SHUTTER = 1 / 110, CARS = 8; // segundos de "filme aberto": o borrão tem o mesmo tamanho a 30 ou 144 quadros por segundo
const openFor = dt => Math.min(1, SHUTTER / dt);
export class BlurPass extends Pass {
  constructor(camera, cars) {
    super(); Object.assign(this, { push: 0, /* 0 a 1: no nitro o mundo estica mais */ camera, cars, last: new THREE.Matrix4(), from: new THREE.Vector3(Infinity, 0, 0), now: new THREE.Matrix4() });
    const u = this.uniforms = Object.assign(eyes(camera), { tColor: { value: null }, uWorld: { value: camera.matrixWorld }, uBack: { value: new THREE.Matrix4() }, uGain: { value: 0 }, uCount: { value: 0 }, uCars: { value: Array.from({ length: CARS }, () => new THREE.Vector4()) } });
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: u, vertexShader, depthTest: false, depthWrite: false, fragmentShader: `${AT} uniform sampler2D tColor; uniform mat4 uWorld, uBack; uniform float uGain; uniform int uCount; uniform vec4 uCars[${CARS}];
      bool car(vec3 p) { vec3 w = (uWorld * vec4(p, 1.0)).xyz; if (w.y < 0.06 || w.y > 1.9) return false;
        for (int i = 0; i < uCount; i++) { vec4 c = uCars[i]; vec2 d = w.xz - c.xy; if (abs(d.x * c.z + d.y * c.w) < 2.7 && abs(d.x * c.w - d.y * c.z) < 1.15) return true; } return false; }
      void main() {
        vec4 c = textureLod(tColor, vUv, 0.0); gl_FragColor = c; vec3 p = at(vUv); vec4 q = uBack * vec4(p, 1.0); if (uGain == 0.0 || q.w <= 0.0 || car(p)) return;
        vec2 v = (vUv - (q.xy / q.w * 0.5 + 0.5)) * uGain; float l = length(v); v *= min(1.0, 0.045 / max(l, 1e-6)); if (length(v / uPixel) < 0.8) return;
        float k = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), n = 1.0;
        for (int i = 0; i < 8; i++) { vec2 s = vUv + v * ((float(i) + k) / 8.0 - 0.5); if (s != clamp(s, 0.0, 1.0) || car(at(s))) continue; c += textureLod(tColor, s, 0.0); n++; }
        gl_FragColor = c / n;
      }` }));
  }
  setSize(w, h) { this.uniforms.uPixel.value.set(1 / w, 1 / h); }
  render(renderer, out, buffer, dt) {
    const { camera, uniforms: u, now, last, from } = this; let n = 0;
    if (dt > 0) { // no jogo pausado a imagem fica como estava
      now.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); u.uBack.value.multiplyMatrices(last, camera.matrixWorld); last.copy(now);
      u.uGain.value = from.distanceTo(camera.position) < 12 ? openFor(dt) * (1 + 0.8 * this.push) : 0; from.copy(camera.position); // mudou de lugar de uma vez: sem borrão
    }
    for (const { root } of this.cars()) if (n < CARS && root.visible && root.position.distanceTo(from) < 70) u.uCars.value[n++].set(root.position.x, root.position.z, Math.sin(root.rotation.y), Math.cos(root.rotation.y));
    u.uCount.value = n; u.tColor.value = buffer.texture; aim(u, camera, buffer); renderer.setRenderTarget(this.renderToScreen ? null : out); this.quad.render(renderer);
  }
}
