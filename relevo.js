// Relevo das superfícies: a própria imagem diz o que é fundo (escuro: rejunte, fresta, rachadura) e o que é alto (claro: tijolo, pedra, moldura), e a luz passa a bater torta em cada quina.
// Só parede ganha brilho, cada uma na sua medida (rough): vidro reflete a rua, chapa reflete de leve. Calçada e asfalto continuam foscos
import { ShaderChunk } from 'three';
// Um único ponto com conta inválida (superfície sem direção) o brilho espalhava num quadrado preto na tela: aqui ele vira só um ponto escuro, em qualquer material
ShaderChunk.opaque_fragment = 'if (any(isnan(outgoingLight)) || any(isinf(outgoingLight))) outgoingLight = vec3(0.0);\n' + ShaderChunk.opaque_fragment;
ShaderChunk.lights_fragment_end += '\nreflectedLight.directSpecular *= 1.3 / max(1.3, max(reflectedLight.directSpecular.r, max(reflectedLight.directSpecular.g, reflectedLight.directSpecular.b)));'; // sol baixo batendo na lataria brilha, mas não vira um clarão
export const RELIEF = { value: 1 }; // 0 desliga na hora, sem refazer shader (qualidade baixa)
export const CARVE = `uniform float uRelief;
  vec3 carve(vec3 n, vec2 rise) { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), a = cross(sy, n), b = cross(n, sx); float d = dot(sx, a); return normalize(abs(d) * n - sign(d) * (rise.x * a + rise.y * b)); }
  // quanto a quina recebe a mais ou a menos de uma lâmpada na rua; tilt > 0: a luz vem de cima; < 0: de baixo
  float lean(vec3 n, vec3 flat0, float tilt) { vec3 l = normalize(flat0 + tilt * viewMatrix[1].xyz); return clamp(dot(n, l) / max(dot(flat0, l), 0.2), 0.3, 1.9); }
`;
// O reflexo é a mesma foto da rua que a lataria usa (reflexo.js, faces de 128); force 0 desliga
export const SHEEN = { env: { value: null }, force: { value: 0 } };
export const GLOSS = `#define ENVMAP_TYPE_CUBE_UV
  #define CUBEUV_TEXEL_WIDTH ${1 / 384}
  #define CUBEUV_TEXEL_HEIGHT ${1 / 512}
  #define CUBEUV_MAX_MIP 7.0
  #include <cube_uv_reflection_fragment>
  uniform sampler2D uEnv; uniform float uSheen;
  float pane(vec3 c) { return smoothstep(0.45, 0.58, (c.b - c.r) / max(c.b, 0.001)) * (1.0 - smoothstep(0.2, 0.35, c.b)); } // vidro apagado é o azul-escuro da imagem
  vec3 sheen(vec3 n, float rough) { if (uSheen == 0.0 || rough > 0.95) return vec3(0.0); vec3 v = normalize(vViewPosition); float f = 0.06 + 0.5 * pow(1.0 - saturate(dot(n, v)), 4.0);
    return textureCubeUV(uEnv, inverseTransformDirection(reflect(-v, n), viewMatrix), rough).rgb * f * (1.0 - rough) * uSheen; }
`;
// Folha: parte da luz que bate por trás atravessa, mais forte olhando contra a luz, e sai esverdeada
export function thin(mat, k = 1) {
  const before = mat.onBeforeCompile, key = mat.customProgramCacheKey() + 'folha' + k; mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = (q, r) => {
    before.call(mat, q, r); const line = 'vec3 irradiance = dotNL * directLight.color;', chunk = ShaderChunk.lights_lambert_pars_fragment; if (!chunk.includes(line)) console.error('folha: falta a luz');
    swap(q, '#include <lights_lambert_pars_fragment>', chunk.replace(line, `float through = 0.45 * saturate(-dot(geometryNormal, directLight.direction)) + 1.6 * pow(saturate(dot(geometryViewDir, -directLight.direction)), 4.0);
      vec3 irradiance = (dotNL + vec3(0.85, 1.1, 0.4) * through * ${k.toFixed(2)}) * directLight.color;`));
  };
  return mat;
}
export function swap(q, a, b) { if (!q.fragmentShader.includes(a)) console.error('relevo: falta', a); q.fragmentShader = q.fragmentShader.replace(a, b); }
// Chão molhado: escurece e junta poças foscas nos baixos. Sem espelho: a poça só pega de leve a cor da neblina, olhada de longe. DAMP 0 = seco; deep = poças
export const DAMP = { value: 0 };
export function damp(mat, deep = 1, dark = 0.66) {
  const before = mat.onBeforeCompile, key = mat.customProgramCacheKey() + ['molhado', deep, dark]; mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = (q, r) => {
    before.call(mat, q, r); q.uniforms.uDamp = DAMP;
    swap(q, 'void main() {', `uniform float uDamp;
      float dip(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec4 h = fract(sin(mod(i.x + vec4(0.0, 1.0, 0.0, 1.0), 97.0) * 12.9898 + mod(i.y + vec4(0.0, 0.0, 1.0, 1.0), 89.0) * 78.233) * 437.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
      void main() { float pool = 0.0;`);
    swap(q, '#include <map_fragment>', `#include <map_fragment>
      if (uDamp > 0.0) { ${deep ? `vec2 at = (cameraPosition - vViewPosition * mat3(viewMatrix)).xz; pool = smoothstep(0.62, 0.7, dip(at * 0.21) * 0.68 + dip(at * 0.83) * 0.32) * smoothstep(0.35, 1.0, uDamp) * ${deep.toFixed(2)};` : ''} diffuseColor.rgb *= 1.0 - uDamp * (${(1 - dark).toFixed(3)} + 0.24 * pool); }`);
    swap(q, '#include <opaque_fragment>', `outgoingLight += fogColor * pool * 0.55 * pow(1.0 - saturate(dot(nonPerturbedNormal, normalize(vViewPosition))), 3.0);\n#include <opaque_fragment>`);
  };
  return mat;
}
// Cartões planos (árvore de longe, capim): os dois lados recebem a mesma luz. Com turn, a foto gira para a câmera: a cruz de dois cartões virava um canto, e cantos.js riscava a copa de escuro
export function card(mat, turn = false) {
  const before = mat.onBeforeCompile, key = mat.customProgramCacheKey() + 'cartao' + turn; mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = (q, r) => {
    before.call(mat, q, r); swap(q, '#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
    // fica um cartão por árvore (frente ou lado, às vezes espelhado, conforme o lugar); a sombra ainda usa a cruz inteira
    if (turn) q.vertexShader = q.vertexShader.replace('#include <begin_vertex>', `vec3 root = instanceMatrix[3].xyz; float lot = fract(root.x * 0.137 + root.z * 0.291); vec2 eye = normalize(cameraPosition.xz - root.xz);
      vec3 across = normalize(transpose(mat3(instanceMatrix)) * vec3(eye.y, 0.0, -eye.x)); float side = (position.x + position.z) * (fract(lot * 2.0) < 0.5 ? 1.0 : -1.0);
      vec3 transformed = (abs(position.z) > 0.001) == (lot < 0.5) ? vec3(across.x * side, position.y, across.z * side) : vec3(0.0);`);
  };
  return mat;
}
// Grão visto de perto: a imagem da rua é grande demais e vira borrão ao lado do carro; aqui a brita entra em metros de verdade, em dois tamanhos. mean = claridade média da imagem
export function grain(mat, map, k = 0.8, mean = 0.36) {
  const before = mat.onBeforeCompile, key = mat.customProgramCacheKey() + ['grao', k, mean]; mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = (q, r) => {
    before.call(mat, q, r); q.uniforms.uGrain = { value: map }; swap(q, 'void main() {', 'uniform sampler2D uGrain;\nvoid main() {');
    swap(q, '#include <map_fragment>', `#include <map_fragment>\n{ vec2 g = (cameraPosition - vViewPosition * mat3(viewMatrix)).xz; float d = texture2D(uGrain, g * 0.97).r * 0.6 + texture2D(uGrain, g.yx * 0.37).r * 0.4; diffuseColor.rgb *= max(0.2, 1.0 + ${k.toFixed(2)} * (d / ${mean.toFixed(3)} - 1.0)); }`);
  };
  return mat;
}
// Morro: a mesma imagem vista de cima e dos dois lados, para não esticar na ladeira, com uma segunda camada maior que quebra a repetição
export function slope(mat, size = 5) {
  mat.customProgramCacheKey = () => 'morro' + size; const n = size.toFixed(1);
  mat.onBeforeCompile = q => swap(q, '#include <map_fragment>', `vec3 wp = cameraPosition - vViewPosition * mat3(viewMatrix), wn = pow(abs(inverseTransformDirection(normalize(vNormal), viewMatrix)), vec3(3.0)); wn /= wn.x + wn.y + wn.z;
    vec3 turf = texture2D(map, wp.xz / ${n}).rgb * wn.y + texture2D(map, wp.zy / ${n}).rgb * wn.x + texture2D(map, wp.xy / ${n}).rgb * wn.z; diffuseColor.rgb *= turf * (0.45 + 1.0 * texture2D(map, wp.zx / 43.0).rgb);`);
  return mat;
}
// depth = metros entre o preto e o branco da imagem; top = claridade a partir da qual tudo é plano (tinta no asfalto não vira degrau); tilt = de onde vem a luz já pintada na imagem que brilha
export function relief(mat, depth, { top = 1, tilt = 0, rough = 1 } = {}) {
  const before = mat.onBeforeCompile, key = mat.customProgramCacheKey() + ['relevo', depth, top, tilt, rough];
  mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = (q, r) => {
    before.call(mat, q, r); q.uniforms.uRelief = RELIEF; const n = v => Number(v).toFixed(4);
    swap(q, 'void main() {', `${CARVE}  float high(vec2 uv, vec2 x, vec2 y) { return min(dot(textureGrad(map, uv, x, y).rgb, vec3(0.3333)), ${n(top)}) * ${n(depth)} * uRelief; }\nvoid main() {`);
    swap(q, '#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec2 ux = dFdx(vMapUv), uy = dFdy(vMapUv); if (uRelief > 0.0) { float h = high(vMapUv, ux, uy); normal = carve(normal, vec2(high(vMapUv + ux, ux, uy), high(vMapUv + uy, ux, uy)) - h); } }`);
    if (rough < 1) { q.uniforms.uEnv = SHEEN.env; q.uniforms.uSheen = SHEEN.force; swap(q, 'void main() {', `${GLOSS}void main() {`); swap(q, '#include <opaque_fragment>', `{ float glass = pane(texture2D(map, vMapUv).rgb); outgoingLight += sheen(normalize(mix(normal, nonPerturbedNormal, glass)), mix(${n(rough)}, 0.08, glass)); }\n#include <opaque_fragment>`); }
    if (tilt) swap(q, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance *= lean(normal, nonPerturbedNormal, ${n(tilt)});`);
  };
  return mat;
}
