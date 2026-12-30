// A cor de cada região, aplicada na imagem pronta, como filtro de cinema.
// dark = cor somada só no escuro; light = cor que multiplica só o claro; sat = saturação; punch = contraste
export const GRADES = {
  'Bairro do Neon': { dark: [0.045, 0, 0.08], light: [1.05, 0.95, 1.08], sat: 1.22, punch: 0.1 },
  Centro: { dark: [0, 0.022, 0.06], light: [0.94, 1, 1.07], sat: 0.95, punch: 0.1 },
  Porto: { dark: [0, 0.045, 0.045], light: [1.07, 1.01, 0.9], sat: 1.05, punch: 0.06 },
  Orla: { dark: [0.012, 0.012, 0.085], light: [1.1, 0.99, 0.92], sat: 1.15, punch: 0.05 },
  Serra: { dark: [0, 0.042, 0.045], light: [0.92, 1.04, 1.02], sat: 0.95, punch: 0 },
  'Centro Histórico': { dark: [0.05, 0.022, 0.01], light: [1.08, 1.01, 0.86], sat: 1.06, punch: 0.08 },
  Chinatown: { dark: [0.028, 0.03, 0.012], light: [1.09, 1.02, 0.84], sat: 1.1, punch: 0.08 }, // sépia da foto de referência
  'Zona Industrial': { dark: [0.032, 0.036, 0], light: [1.06, 1.04, 0.84], sat: 0.88, punch: 0.06 },
  Autódromo: { dark: [0.01, 0.022, 0.05], light: [1.02, 1.02, 1], sat: 1.08, punch: 0.08 },
  'Via Expressa': { dark: [0, 0.022, 0.075], light: [1.13, 1, 0.84], sat: 1.12, punch: 0.06 },
};
const NONE = { dark: [0, 0, 0], light: [1, 1, 1], sat: 1, punch: 0 }; // garagem: a imagem sai como entrou
const flat = g => [...g.dark, ...g.light, g.sat, g.punch];
// output = passo final do desenho. Devolve quem leva a cor aos poucos até a da região; dt infinito troca na hora
export function createGrade(output) {
  const u = Object.assign(output.uniforms, { uDark: { value: [0, 0, 0] }, uLight: { value: [1, 1, 1] }, uTone: { value: [1, 0] } }), now = flat(NONE), m = output.material, end = m.fragmentShader.lastIndexOf('}');
  m.fragmentShader = m.fragmentShader.slice(0, end).replace('void main()', 'uniform vec3 uDark, uLight; uniform vec2 uTone;\nvoid main()') + `
    vec3 c = clamp(gl_FragColor.rgb, 0.0, 1.0); float l = dot(c, vec3(0.299, 0.587, 0.114));
    c = max(mix(vec3(l), c, uTone.x), 0.0) * mix(vec3(1.0), uLight, smoothstep(0.05, 0.6, l));
    c = mix(c, c * c * (3.0 - 2.0 * c), uTone.y) + uDark * pow(1.0 - l, 4.0);
    gl_FragColor = vec4(c, 1.0);
  }`;
  return (where, dt = Infinity) => {
    const k = 1 - Math.exp(-dt * 1.2); flat(GRADES[where] ?? NONE).forEach((v, i) => { now[i] += (v - now[i]) * k; });
    u.uDark.value = now.slice(0, 3); u.uLight.value = now.slice(3, 6); u.uTone.value = now.slice(6);
  };
}
