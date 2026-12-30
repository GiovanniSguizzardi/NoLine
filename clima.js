// O tempo na tela: gotas acesas por postes e faróis, respingos no asfalto, neblina, céu fechado e relâmpago. Quem decide o tempo é tempo.js
import * as THREE from 'three';
import { HAZE } from './ceu.js';
import { DAMP, SHEEN } from './relevo.js';
import { LATE } from './predios.js';
import { SUNS, roofsNear } from './tempo.js';
import { ground } from './morro.js';

const DROPS = 13000, SPLASHES = 2600, BOX = new THREE.Vector3(46, 20, 46), ROOFN = 16, LAMPN = 8;
const WHITE = new THREE.Color(1, 1, 1), FALL = new THREE.Vector3(1.6, -11, 0.7); // m/s, com um pouco de vento
const now = { air: new THREE.Color(), mist: new THREE.Color() }, BOLT = new THREE.Color(0x6a70a0);
// Cada hora: cor do ar, do céu e do chão na luz geral, e a luz que vem de um lado só
const hue = (air, mist, sky, ground, fill, sun, power) => ({ air: new THREE.Color(air), mist: new THREE.Color(mist), sky: new THREE.Color(sky), ground: new THREE.Color(ground), fill, sun: new THREE.Color(sun), power });
const NIGHT = hue(HAZE, 0x4c4e6c, 0xb4b8dc, 0x30203a, 0.6, 0xc4cff2, 1.25), DUSK = hue(0x6e4656, 0x85667a, 0xd0a4bc, 0x5c3a3c, 1.5, 0xff8f4a, 1.8), DAWN = hue(0x646084, 0x8286a4, 0xa9b8e6, 0x4c4056, 1.6, 0xffb48e, 1.7), SEA = [new THREE.Color(1, 1, 1), new THREE.Color(7, 1.7, 1.2), new THREE.Color(4.2, 2, 1.7)];
export const RAIN_LAYER = 1; // a foto da rua que a lataria reflete não enxerga esta camada

// Luz que chega numa gota, e se há teto em cima dela
const COMMON = `
  uniform vec3 uBox, uAt, uRoll; uniform vec4 uRoof[${ROOFN}]; uniform vec3 uTop[${ROOFN}]; uniform int uRoofs; uniform vec4 uLamp[${LAMPN}]; uniform vec3 uTint[${LAMPN}]; uniform int uLamps; uniform vec4 uCar; uniform vec2 uGrade; uniform float uFlash, uForce;
  varying vec2 vAt; varying vec3 vGlow; varying float vA;
  vec3 wrap(vec3 p) { return mod(p - uAt + uBox * 0.5, uBox) - uBox * 0.5 + uAt; }
  float away(vec4 r, vec2 p) { vec2 d = r.zw - r.xy; return length(r.xy + d * clamp(dot(p - r.xy, d) / max(dot(d, d), 1e-4), 0.0, 1.0) - p); }
  bool dry(vec3 p) { for (int i = 0; i < ${ROOFN}; i++) { if (i >= uRoofs) break; if (p.y < uTop[i].y - 0.4 && away(uRoof[i], p.xz) < uTop[i].x) return true; } return false; }
  vec3 lit(vec3 p) {
    vec3 L = vec3(0.2, 0.22, 0.3) + uFlash * vec3(0.5, 0.55, 0.8);
    for (int i = 0; i < ${LAMPN}; i++) { if (i >= uLamps) break; vec3 d = uLamp[i].xyz - p; float h = d.y / uLamp[i].w; if (h > 0.0 && h < 9.0) L += uTint[i] * (1.0 - smoothstep(0.25, 1.15, length(d.xz) / uLamp[i].w / (0.3 + 0.42 * h))) * 1.5 / (1.0 + 0.22 * h); }
    vec3 r = p - uCar.xyz; float s = sin(uCar.w), c = cos(uCar.w), f = r.x * s + r.z * c, k = r.x * c - r.z * s;
    if (f > 1.8 && f < 32.0) L += vec3(0.85, 0.95, 1.15) * (1.0 - smoothstep(0.45, 1.0, abs(k) / (1.0 + 0.27 * f))) * (1.0 - smoothstep(0.5, 1.0, abs(r.y - 0.7 - f * uGrade.y) / (0.5 + 0.09 * f))) * (1.0 - smoothstep(18.0, 32.0, f)) * 1.1 / (1.0 + 0.05 * f);
    return L;
  }`;
export const HIDE = 'gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vA = 0.0; vGlow = vec3(0.0); return;';

export function createWeather(scene, camera, renderer, { air, lamps, shafts }) {
  const pad = (n, v) => Array.from({ length: n }, () => new v()), at = new THREE.Vector3(), was = new THREE.Vector3(), roll = new THREE.Vector3(), look = new THREE.Vector3(), move = new THREE.Vector3();
  const u = { uBox: { value: BOX }, uAt: { value: at }, uRoll: { value: roll }, uStreak: { value: new THREE.Vector3() }, uPx: { value: 0.002 }, uTime: { value: 0 }, uRoof: { value: pad(ROOFN, THREE.Vector4) }, uTop: { value: pad(ROOFN, THREE.Vector3) }, uRoofs: { value: 0 },
    uLamp: { value: pad(LAMPN, THREE.Vector4) }, uTint: { value: pad(LAMPN, THREE.Vector3) }, uLamps: { value: 0 }, uCar: { value: new THREE.Vector4() }, uGrade: { value: new THREE.Vector2() }, uFlash: { value: 0 }, uForce: { value: 0 } };
  const cloud = (count, corners, vertexShader, fragmentShader, { uniforms, blending = THREE.AdditiveBlending } = {}) => {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 3 }, Math.random), 3));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...u, ...uniforms }, vertexShader: COMMON + vertexShader, fragmentShader: 'varying vec2 vAt; varying vec3 vGlow; varying float vA;\n' + fragmentShader, transparent: true, depthWrite: false, blending, side: THREE.DoubleSide }));
    m.frustumCulled = false; m.renderOrder = 7; m.visible = false; m.layers.set(RAIN_LAYER); scene.add(m); return m;
  };
  // A gota é um risco: de onde ela está até onde estava um instante atrás, visto de um carro em movimento
  const drops = cloud(DROPS, [-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], `
    attribute vec3 seed; uniform vec3 uStreak; uniform float uPx;
    void main() {
      vec3 p = wrap(seed * uBox + uRoll); vAt = position.xy; if (p.y < 0.0 || dry(p)) { ${HIDE} }
      vec4 a = viewMatrix * vec4(p, 1.0), b = viewMatrix * vec4(p - uStreak, 1.0); if (a.z > -0.7 || b.z > -0.7) { ${HIDE} }
      vec2 way = b.xy / -b.z - a.xy / -a.z; float l = length(way); way = l > 1e-5 ? way / l : vec2(0.0, 1.0);
      vec4 c = position.y < 0.5 ? a : b; float w = max(0.013, 1.5 * uPx * -c.z); c.xy += vec2(-way.y, way.x) * position.x * w * 0.5;
      vA = uForce * clamp(0.022 / w, 0.4, 1.0) * (1.0 - smoothstep(0.62, 1.0, length(p.xz - uAt.xz) / (uBox.x * 0.5))) * smoothstep(0.7, 3.0, -a.z); vGlow = lit(p); gl_Position = projectionMatrix * c;
    }`, 'void main() { float a = vA * (1.0 - abs(vAt.x)) * sin(3.1416 * clamp(vAt.y, 0.0, 1.0)); gl_FragColor = vec4(vGlow * a, 1.0); }');
  // O respingo é um anel deitado que abre e some; cada um renasce em outro lugar
  const splashes = cloud(SPLASHES, [-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1], `
    attribute vec3 seed; uniform float uTime;
    void main() {
      float t = uTime * 3.2 + seed.z * 7.0, n = floor(t), f = fract(t); vec3 p = wrap(vec3(fract(seed.x + n * 0.6180), 0.5, fract(seed.y + n * 0.7549)) * uBox); vec2 r = p.xz - uCar.xz;
      p.y = uCar.y + 0.05 + uGrade.y * (r.x * sin(uCar.w) + r.y * cos(uCar.w)); vAt = position.xz; bool on = uGrade.x < 1.0; if (!on) for (int i = 0; i < ${ROOFN}; i++) { if (i >= uRoofs) break; if (abs(uTop[i].y - p.y) < 2.5 && away(uRoof[i], p.xz) < uTop[i].x - 0.6) on = true; }
      if (!on || dry(p)) { ${HIDE} }
      vA = uForce * (1.0 - f) * (1.0 - smoothstep(0.55, 1.0, length(p.xz - uAt.xz) / (uBox.x * 0.5))); vGlow = lit(p); p += position * (0.01 + 0.04 * f); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }`, 'void main() { float d = length(vAt); gl_FragColor = vec4(vGlow * vA * 1.1 * (0.25 + 0.75 * smoothstep(0.3, 0.75, d)) * (1.0 - smoothstep(0.7, 1.0, d)), 1.0); }');
  camera.layers.enable(RAIN_LAYER);

  let far = Infinity, roofs = [];
  const moon = air.moon.opacity, trail = air.trail.opacity, blend = (to, k, f) => to.copy(NIGHT[k]).lerp(DUSK[k], f.dusk).lerp(DAWN[k], f.dawn);
  return {
    drops, splashes, cloud, u, get roofs() { return roofs; },
    // f = tempo.js; car = [x, z, h, y] de quem dirige; tip = inclinação dele; under = 0..1, dentro de túnel; detail = qualidade da imagem
    update(dt, f, [x, z, h, y], tip, under, detail) {
      const open = 1 - under, thick = f.mist * (1 - 0.45 * under);
      scene.fog.near = 70 + (2 - 70) * Math.min(1, thick * 1.25); scene.fog.far = 560 * (135 / 560) ** thick * (detail > 0.5 ? 1 : detail > 0.4 ? 0.85 : 0.62); scene.fog.color.lerpColors(blend(now.air, 'air', f), blend(now.mist, 'mist', f), Math.min(1, f.mist * 1.1)).lerp(BOLT, 0.22 * f.flash * open);
      const s = air.sky; s.haze.value.copy(scene.fog.color); s.cover.value = f.cover; s.mist.value = f.mist; s.flash.value = f.flash; s.bolt.value = f.bolt; s.dusk.value = f.dusk; s.dawn.value = f.dawn; s.late.value = f.late; LATE.value = f.late;
      const day = Math.min(1, f.dusk + f.dawn), who = f.dusk > 0.5 ? DUSK : f.dawn > 0.5 ? DAWN : NIGHT, side = who === DUSK ? SUNS.dusk : SUNS.dawn, k = Math.abs(Math.max(f.dusk, f.dawn) - 0.5) * 2; // a luz se apaga antes de trocar de lado
      if (who !== this.who) { this.who = who; who === NIGHT ? air.turn(0.45, 0.75, -0.6) : air.turn(side[0], 0.42, side[1]); air.way = who === DUSK ? side : null; air.moonlight.color.copy(who.sun); air.trail.color.copy(WHITE); if (who === DUSK) air.trail.color.copy(who.sun).multiplyScalar(5); }
      air.moonlight.intensity = who.power * k * (1 - (who === NIGHT ? 0.35 : 0.8) * f.cover); air.hemi.intensity = NIGHT.fill + (DUSK.fill - NIGHT.fill) * f.dusk + (DAWN.fill - NIGHT.fill) * f.dawn - 0.4 * day * f.cover + 1.1 * f.flash * open; blend(air.hemi.color, 'sky', f); blend(air.hemi.groundColor, 'ground', f);
      air.moon.opacity = moon * (1 - f.cover) ** 2 * (1 - day) ** 2; air.trail.opacity = trail * (1 - f.cover) ** 2 * (who === DAWN ? 0 : k); air.sea.color.copy(SEA[0]).lerp(SEA[1], f.dusk).lerp(SEA[2], f.dawn).multiplyScalar(1 - 0.35 * day * f.cover);
      air.ground.color.setHex(0x3a3b43).multiplyScalar(1 + 2.2 * day); // o chão de base é quase preto: de noite some, com o céu claro pareceria um buraco
      this.shine = 1 / (1 + 2.4 * day); SHEEN.force.value = detail > 0.5 ? 3 * this.shine : 0; // o céu claro já reflete sozinho
      shafts.uniforms.uThick.value = 1 + 1.3 * thick; DAMP.value = f.wet * open;

      camera.getWorldDirection(look); at.set(camera.position.x + look.x * 15, y + 6.5, camera.position.z + look.z * 15); move.subVectors(camera.position, was).divideScalar(Math.max(dt, 1e-3)); was.copy(camera.position); if (move.length() > 130) move.set(0, 0, 0); // mudou de lugar de uma vez
      roll.addScaledVector(FALL, dt); for (const k of ['x', 'y', 'z']) roll[k] = (roll[k] % BOX[k] + BOX[k]) % BOX[k];
      u.uTime.value = (u.uTime.value + dt) % 600; u.uStreak.value.copy(FALL).sub(move).multiplyScalar(1 / 32); u.uPx.value = 2 / (camera.projectionMatrix.elements[5] * renderer.domElement.height); u.uFlash.value = f.flash; u.uForce.value = 0.35 + 0.65 * f.rain; u.uCar.value.set(x, y, z, h); u.uGrade.value.set(y - ground(x, z), Math.tan(tip));
      const count = f.rain * (detail > 0.75 ? 1 : detail > 0.5 ? 0.7 : 0.45); drops.geometry.instanceCount = Math.round(DROPS * count); splashes.geometry.instanceCount = Math.round(SPLASHES * count); drops.visible = splashes.visible = count > 0.01;
      if ((far = Math.hypot(at.x - this.x, at.z - this.z)) < 4) return; this.x = at.x; this.z = at.z; // tetos e postes por perto: só refaz quando anda
      roofs = roofsNear(at.x, at.z, 34, ROOFN); u.uRoofs.value = roofs.length; roofs.forEach((r, i) => { u.uRoof.value[i].set(r[0], r[1], r[2], r[3]); u.uTop.value[i].set(r[4], r[5] + ground(r[0], r[1]), 0); });
      const near = lamps.map(l => [Math.hypot(l[0] - at.x, l[2] - at.z), l]).filter(([d]) => d < 34).sort((a, b) => a[0] - b[0]).slice(0, LAMPN); u.uLamps.value = near.length; near.forEach(([, [px, py, pz, tint, k]], i) => { u.uLamp.value[i].set(px, py, pz, k); u.uTint.value[i].set(tint.r, tint.g, tint.b); });
    },
    x: Infinity, z: 0, who: null, shine: 1,
  };
}
