// Escurece quinas, frestas e o encontro das paredes com o chão, medindo o relevo pela profundidade da cena já desenhada
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export const vertexShader = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
// Ruas e chão não gravam profundidade (ver roadMat em cenario.js), mas são planos: o que estiver abaixo de y = 0 é trazido pelo raio até o chão
export const AT = `varying vec2 vUv; uniform sampler2D tDepth; uniform mat4 uInv; uniform vec4 uGround; uniform vec2 uPixel;
  vec3 at(vec2 uv) { uv = (floor(uv / uPixel) + 0.5) * uPixel; vec4 q = uInv * vec4(vec3(uv, textureLod(tDepth, uv, 0.0).x) * 2.0 - 1.0, 1.0); vec3 p = q.xyz / q.w; float d = dot(uGround.xyz, p); return d < -uGround.w ? p * (-uGround.w / d) : p; }`;
// O que todo passo que lê a profundidade precisa saber da câmera
export const eyes = camera => ({ tDepth: { value: null }, uInv: { value: camera.projectionMatrixInverse }, uGround: { value: new THREE.Vector4() }, uPixel: { value: new THREE.Vector2() } });
export function aim(u, camera, buffer) { const e = camera.matrixWorldInverse.elements; u.tDepth.value = buffer.depthTexture; u.uGround.value.set(e[4], e[5], e[6], camera.position.y); }
const R = 3, FAR = 110; // alcance do escuro e distância em que ele some, em metros

export class CornerPass extends Pass {
  constructor(camera) {
    super(); this.camera = camera; this.needsSwap = false;
    this.half = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, format: THREE.RGFormat, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const u = this.uniforms = Object.assign(eyes(camera), { tColor: { value: null }, tHalf: { value: this.half.texture }, uScale: { value: new THREE.Vector2() }, uForce: { value: 9 } });
    const quad = (fragmentShader, more) => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: u, vertexShader, fragmentShader: AT + fragmentShader, depthTest: false, depthWrite: false, ...more }));
    this.measure = quad(`uniform vec2 uScale; uniform float uForce;
      void main() { // o meio pixel tira a leitura da divisa entre pontos da profundidade: ali os planos se escureciam sozinhos
        vec2 uv = vUv + 0.5 * uPixel; vec3 c = at(uv); float z = -c.z, sum = 0.0; if (z > ${FAR}.0) { gl_FragColor = vec4(1.0, z, 0.0, 1.0); return; }
        vec2 px = vec2(uPixel.x, 0.0), py = vec2(0.0, uPixel.y); vec3 r = at(uv + px) - c, l = c - at(uv - px), t = at(uv + py) - c, b = c - at(uv - py);
        vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(t.z) < abs(b.z) ? t : b));
        vec2 cell = mod(floor(gl_FragCoord.xy), 4.0), reach = min(uScale * ${R}.0 / z, vec2(0.2)); float turn = mod(cell.x * 4.0 + cell.y * 5.0, 16.0) * 0.3927; // toda linha e toda coluna olha para os quatro lados
        for (int i = 0; i < 12; i++) {
          float k = (float(i) + 0.5) / 12.0, a = float(i) * 2.399 + turn; vec3 v = at(uv + vec2(cos(a), sin(a)) * k * reach) - c; float d = length(v) + 0.001;
          sum += max(dot(v, n) / d - 0.08 - 0.002 * z, 0.0) * max(1.0 - d / ${R}.0, 0.0);
        }
        gl_FragColor = vec4(1.0 - min(sum / 12.0 * uForce, 0.8) * (1.0 - smoothstep(${FAR / 2}.0, ${FAR}.0, z)), z, 0.0, 1.0);
      }`);
    // Junta 4 x 4 pontos vizinhos da mesma superfície. O que brilha, como vitrine e letreiro, não escurece
    this.apply = quad(`uniform sampler2D tHalf, tColor;
      float near(vec2 o) { return -1.0 / at(vUv + o * uPixel).z; }
      void main() {
        float z = -at(vUv).z, k = 1.0 / z, sum = 0.0001, all = 0.0001; // num plano, 1/z muda por igual na tela: dá para prever a distância do vizinho
        float r = near(vec2(1.0, 0.0)) - k, l = k - near(vec2(-1.0, 0.0)), t = near(vec2(0.0, 1.0)) - k, b = k - near(vec2(0.0, -1.0)); vec2 slope = vec2(abs(r) < abs(l) ? r : l, abs(t) < abs(b) ? t : b);
        for (int x = 0; x < 4; x++) for (int y = 0; y < 4; y++) { vec2 o = (vec2(x, y) - 1.5) * 2.0, s = textureLod(tHalf, vUv + o * uPixel, 0.0).xy; float w = max(1.0 - abs(s.y - 1.0 / max(k + dot(slope, o), 0.001)) / (0.15 + 0.04 * z), 0.0); sum += s.x * w; all += w; }
        vec3 c = texture2D(tColor, vUv).rgb; gl_FragColor = vec4(vec3(mix(sum / all, 1.0, smoothstep(0.5, 1.1, max(c.r, max(c.g, c.b))))), 1.0);
      }`, { blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  }
  setSize(w, h) { this.half.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); this.uniforms.uPixel.value.set(1 / w, 1 / h); }
  render(renderer, _, buffer) {
    const u = this.uniforms, p = this.camera.projectionMatrix.elements, clear = renderer.autoClear;
    aim(u, this.camera, buffer); u.tColor.value = buffer.texture; u.uScale.value.set(p[0] / 2, p[5] / 2);
    renderer.autoClear = false; renderer.setRenderTarget(this.half); this.measure.render(renderer); renderer.setRenderTarget(buffer); this.apply.render(renderer); renderer.autoClear = clear;
  }
}
