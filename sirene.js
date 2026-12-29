// Luzes do trânsito: faróis e lanternas que se veem de longe, e o giroflex, o clarão e o som de viatura, ambulância e bombeiros. Quem decide quando a sirene toca é o trânsito (cidade.js)

const BAR = { police: [1.68, -0.5, 0.5], ambulance: [2.74, 0.5, 0.42], fire: [3.12, 2.5, 0.52] }; // altura, posição e meia largura do giroflex de cada modelo
// Duas piscadas curtas de um lado, duas do outro
export const blink = (t, side) => { const f = t * 1.7 % 1, g = (side > 0 ? f : (f + 0.5) % 1) * 2; return g < 1 && g % 0.5 < 0.28 ? 1 : 0; };

// Faróis e lanternas de cada carro como pontos de luz: de longe a rodovia vira duas fileiras, uma branca e uma vermelha. Só acende o lado que aponta para a câmera
export function createLights(THREE, scene, glow, most) {
  const geo = new THREE.BufferGeometry(), at = new Float32Array(most * 6), tint = new Float32Array(most * 6), size = new Float32Array(most * 2);
  geo.setAttribute('position', new THREE.BufferAttribute(at, 3)); geo.setAttribute('tint', new THREE.BufferAttribute(tint, 3)); geo.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { map: { value: glow }, high: { value: 900 } },
    vertexShader: 'attribute vec3 tint; attribute float size; uniform float high; varying vec3 vT; void main() { vT = tint; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = size * high / max(1.0, -p.z); }',
    fragmentShader: 'uniform sampler2D map; varying vec3 vT; void main() { gl_FragColor = vec4(vT * texture2D(map, gl_PointCoord).rgb * texture2D(map, gl_PointCoord).a, 1.0); }' });
  const dots = new THREE.Points(geo, mat); dots.frustumCulled = false; dots.renderOrder = 7; scene.add(dots);
  return function update(cars, eye, high) { // cars = atores do trânsito, já posicionados
    dots.visible = !!cars?.length; if (!dots.visible) return; mat.uniforms.high.value = high; geo.setDrawRange(0, cars.length * 2);
    cars.forEach((a, i) => {
      const p = a.root.position, h = a.root.rotation.y, s = Math.sin(h), c = Math.cos(h), dx = eye.x - p.x, dz = eye.z - p.z, d = Math.hypot(dx, dz) || 1, face = (dx * s + dz * c) / d, far = Math.min(1, Math.max(0, (d - 25) / 70)) * Math.min(1, Math.max(0, (430 - d) / 60)); // de perto quem aparece é o próprio carro
      for (const k of [0, 1]) { const z = k ? a.box.min.z - 0.1 : a.box.max.z + 0.1, v = Math.max(0, k ? -face : face) ** 0.7 * far, j = (i * 2 + k) * 3; at[j] = p.x + s * z; at[j + 1] = p.y + 0.75; at[j + 2] = p.z + c * z; tint[j] = (k ? 1.5 : 1.7) * v; tint[j + 1] = (k ? 0.07 : 1.6) * v; tint[j + 2] = (k ? 0.04 : 1.35) * v; size[i * 2 + k] = 2.2 + d * 0.006; }
    });
    for (const n of ['position', 'tint', 'size']) geo.attributes[n].needsUpdate = true;
  };
}
export function createSirens(THREE, actors, glow) { // THREE vem de fora para o teste rodar sem navegador
  const kits = [1, -1].map(s => ({ lamp: new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })), color: new THREE.Color(...(s > 0 ? [5, 0.35, 0.3] : [0.4, 0.9, 6])) }));
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(15, 15).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glow, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); pool.renderOrder = 3.3; pool.position.y = 0.05;
  const kit = new THREE.Group(); kit.add(pool, ...kits.map(k => k.lamp)); kit.visible = false;
  // Só uma sirene toca por vez: um conjunto de luzes basta, e ele troca de carro
  return function update(traffic) {
    const i = traffic ? traffic.findIndex(c => c.siren > 0 && BAR[c.id]) : -1, a = i < 0 ? null : actors[4 + i]; kit.visible = !!a?.root.visible; if (!kit.visible) return a ? { a, c: traffic[i] } : null;
    const c = traffic[i], [y, z, half] = BAR[c.id]; if (kit.parent !== a.root) a.root.add(kit);
    const on = kits.map((k, n) => { const v = blink(c.siren, n ? -1 : 1); k.lamp.position.set(n ? -half : half, y, z); k.lamp.scale.setScalar(v ? 1.7 : 0.4); k.lamp.material.color.copy(k.color).multiplyScalar(v ? 1 : 0.12); return v; });
    pool.material.color.copy(kits[on[1] ? 1 : 0].color).multiplyScalar(on[0] || on[1] ? 0.16 : 0); pool.position.z = z;
    return { a, c };
  };
}
