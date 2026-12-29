// Sombra do sol e da lua: nítida onde o objeto encosta no chão e cada vez mais macia quanto mais longe ele está, como a de verdade.
// Primeiro procura quem tapa a luz em volta do ponto; a distância até ele diz a largura da borda. Vale para a luz com shadow.radius = SOFT; as outras seguem com a borda fixa do Three.js
import { ShaderChunk } from 'three';

export const SOFT = 99, WIDTH = 110, DEPTH = 259; // metros que o mapa de sombra cobre de lado e de fundo (cenario.js)
const swap = (a, b) => { const c = ShaderChunk.shadowmap_pars_fragment; if (c.split(a).length !== 2) console.error('sombras: falta', a); ShaderChunk.shadowmap_pars_fragment = c.replace(a, b); };
swap('float getShadow( sampler2D', `float penumbra(sampler2D map, vec3 c, vec3 dx, vec3 dy) {
    // o chão é inclinado em relação à luz: sem descontar isso, ele faria sombra em si mesmo
    float det = dx.x * dy.y - dx.y * dy.x; vec2 tilt = abs(det) > 1e-14 ? clamp(vec2(dy.y * dx.z - dx.y * dy.z, dx.x * dy.z - dy.x * dx.z) / det, -1.3, 1.3) : vec2(0.0);
    float turn = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), gap = 0.0, n = 0.0;
    for (int i = 0; i < 10; i++) { float k = float(i), a = k * 2.39996 + turn; vec2 o = vec2(cos(a), sin(a)) * sqrt((k + 0.5) / 10.0) * ${(0.5 / WIDTH).toFixed(6)}; float d = c.z + dot(o, tilt) - unpackRGBAToDepth(textureLod(map, c.xy + o, 0.0)); if (d > 0.0006) { gap += d; n++; } }
    if (n == 0.0) return 1.0;
    float wide = clamp(gap / n * ${(DEPTH * 0.022).toFixed(2)}, 0.06, 0.34) / ${WIDTH.toFixed(1)}, lit = 0.0; // metros de borda por metro de distância
    for (int i = 0; i < 20; i++) { float k = float(i), a = k * 2.39996 + turn; vec2 o = vec2(cos(a), sin(a)) * sqrt((k + 0.5) / 20.0) * wide; lit += step(c.z + dot(o, tilt), unpackRGBAToDepth(textureLod(map, c.xy + o, 0.0))); }
    return lit / 20.0;
  }
  float getShadow( sampler2D`);
swap('shadowCoord.z += shadowBias;', 'shadowCoord.z += shadowBias; vec3 alongX = dFdx(shadowCoord.xyz), alongY = dFdy(shadowCoord.xyz);');
swap('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )', `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )\nif (shadowRadius > ${(SOFT / 2).toFixed(1)}) shadow = penumbra(shadowMap, shadowCoord.xyz, alongX, alongY); else {`);
swap('#elif defined( SHADOWMAP_TYPE_VSM )', '}\n#elif defined( SHADOWMAP_TYPE_VSM )');
