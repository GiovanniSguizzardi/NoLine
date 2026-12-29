// O que a câmera vê, para não desenhar cópias que estão fora da tela. Sem Three.js, para poder testar
// A conta só é refeita quando a câmera anda 5 m, gira 3 graus ou muda a abertura: a folga em sees() cobre o que acontece no meio
const STEP = 5, TURN = 0.05, ZOOM = 0.03, SLACK = TURN + 0.02;
export function createView(floor = 0) { // floor = o chão mais baixo do mapa
  const fall = [0, 0]; // quanto a sombra anda em x e z a cada metro que desce
  const at = [Infinity, 0, 0], dir = new Float64Array(6), planes = new Float64Array(20), slide = new Float64Array(5), open = [0, 0]; let all = true;
  return {
    reset() { at[0] = Infinity; },
    light(x, y, z) { const a = -x / y, b = -z / y; if (Math.hypot(a - fall[0], b - fall[1]) > 0.02) { fall[0] = a; fall[1] = b; at[0] = Infinity; } }, // para onde a luz aponta, visto do chão; o sol muda ao longo da noite
    // câmera do Three.js já posicionada. Sem projectionMatrix (câmera de seis lados), tudo conta como visto. Devolve se a conta precisa ser refeita
    aim(cam) {
      const p = cam.projectionMatrix?.elements, was = all; all = !p; if (all) { at[0] = Infinity; return true; }
      const v = cam.matrixWorldInverse.elements, w = cam.matrixWorld.elements, d = [v[0], v[4], v[8], v[2], v[6], v[10]];
      if (!was && Math.hypot(w[12] - at[0], w[13] - at[1], w[14] - at[2]) < STEP && [0, 3].every(i => d[i] * dir[i] + d[i + 1] * dir[i + 1] + d[i + 2] * dir[i + 2] > Math.cos(TURN)) && Math.abs(p[0] / open[0] - 1) < ZOOM && Math.abs(p[5] / open[1] - 1) < ZOOM) return false;
      at[0] = w[12]; at[1] = w[13]; at[2] = w[14]; dir.set(d); open[0] = p[0]; open[1] = p[5];
      const row = i => [0, 1, 2, 3].map(c => p[i] * v[c * 4] + p[i + 4] * v[c * 4 + 1] + p[i + 8] * v[c * 4 + 2] + p[i + 12] * v[c * 4 + 3]), [x, y, z, k] = [0, 1, 2, 3].map(row);
      [[k, x, 1], [k, x, -1], [k, y, 1], [k, y, -1], [k, z, 1]].forEach(([a, b, s], i) => { const q = a.map((n, j) => n + s * b[j]), l = Math.hypot(q[0], q[1], q[2]); for (let j = 0; j < 4; j++) planes[i * 4 + j] = q[j] / l; slide[i] = Math.max(0, (q[0] * fall[0] - q[1] + q[2] * fall[1]) / l); });
      return true;
    },
    // Muitas bolas de uma vez, [x, y, z, r] em sequência. near() separa por distância quando a câmera anda; seen() passa por elas quando gira
    flock(balls) {
      const n = balls.length / 4, off = new Float32Array(n), list = new Uint32Array(n); let edge = 0, size = 0;
      return {
        off, get edge() { return edge; }, get size() { return size; },
        // primeiro as que estão a menos de `close` metros, depois as que estão a menos de `far`
        near(x, z, close, far) {
          let end = n; edge = 0; const a = close * close, b = far * far;
          for (let i = 0, j = 0; i < n; i++, j += 4) { const u = balls[j] - x, v = balls[j + 2] - z, d = off[i] = u * u + v * v; if (d < a) list[edge++] = i; else if (d < b) list[--end] = i; }
          size = edge + n - end; if (end > edge) list.copyWithin(edge, end, n);
        },
        // escreve em out os índices das vistas, em ordem; devolve quantas são de perto e o total
        seen(out) {
          let k = 0, close = 0; const px = at[0], py = at[1], pz = at[2];
          for (let q = 0; q < size; q++) {
            if (q === edge) close = k; const i = list[q], j = i * 4, x = balls[j], y = balls[j + 1], z = balls[j + 2], r = balls[j + 3];
            if (!all) {
              const a = x - px, b = y - py, c = z - pz, far = -(r + STEP + SLACK * Math.sqrt(a * a + b * b + c * c)), drop = q < edge ? Math.max(0, y + r - floor) : 0; let p = 0;
              while (p < 5 && planes[p * 4] * x + planes[p * 4 + 1] * y + planes[p * 4 + 2] * z + planes[p * 4 + 3] + drop * slide[p] >= far) p++; if (p < 5) continue;
            }
            out[k++] = i;
          }
          return [edge < size ? close : k, k];
        },
      };
    },
    // bola de raio r em x, y, z. Com shade, conta também a sombra dela até o chão: um objeto alto atrás da câmera pode escurecer a pista na frente
    sees(x, y, z, r, shade = false) {
      if (all) return true; // sem Math.hypot, que é lento: isto roda milhares de vezes
      const a = x - at[0], b = y - at[1], c = z - at[2], far = -(r + STEP + SLACK * Math.sqrt(a * a + b * b + c * c)), drop = shade ? Math.max(0, y + r - floor) : 0;
      for (let i = 0; i < 20; i += 4) if (planes[i] * x + planes[i + 1] * y + planes[i + 2] * z + planes[i + 3] + drop * slide[i / 4] < far) return false;
      return true;
    },
  };
}
