// O que a câmera sente: só imagem, nada aqui volta para a direção do carro. Tudo em metros, graus de abertura e radianos.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export function createChase() {
  let vs = 0, lag = 0, lean = 0, punch = 0, was = false, shake = 0, t = 0;
  const near = (cur, goal, rate, dt) => cur + (goal - cur) * (1 - Math.exp(-rate * dt)); // igual a 30 ou 144 quadros por segundo
  const wob = k => Math.sin(t * 47 + k) * 0.6 + Math.sin(t * 73 + k * 2.7) * 0.4;
  return {
    snap(v = 0) { vs = v; lag = lean = punch = shake = 0; was = false; },
    hit(force) { shake = Math.max(shake, Math.min(0.5, force * 0.05)); },
    // v = velocidade para a frente (m/s), r = giro (rad/s). A velocidade "atrasada" mostra a aceleração sem tremer: acelerar deixa o carro escapar, frear ou bater traz a câmera para perto
    update(dt, v, r, boost, on = true) {
      const sp = Math.abs(v), fast = Math.min(1, sp / 75); t += dt; vs = near(vs, v, 3.5, dt); shake *= Math.exp(-dt * 7);
      lag = near(lag, clamp(v - vs, -4, 3), 12, dt); lean = near(lean, clamp(r * v / 10, -1, 1), 5, dt);
      if (boost && !was) punch = 1; was = !!boost; punch *= Math.exp(-dt * 3);
      const fov = 60 + sp * 0.32 + (boost ? 12 : 0);
      if (!on) return { back: 0, up: 0, aim: 0, roll: 0, fov, x: 0, y: 0, z: 0 };
      const amp = shake + (boost ? 0.03 : 0) + fast ** 3 * 0.02;
      return { back: lag * 0.17 + punch * 0.35, up: -0.22 * fast + Math.min(0, lag) * 0.03, aim: Math.min(0, lag) * 0.05, roll: lean * 0.02, fov: fov + 5 * fast ** 2 + punch * 5 + Math.min(0, lag) * 1.1, x: amp * wob(1), y: amp * wob(4), z: amp * wob(8) };
    },
  };
}
