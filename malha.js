// Versão simples de uma malha, para ver de longe. Pontos da mesma caixinha de `cell` metros viram um só, e os triângulos que somem com isso saem.
// A forma muda no máximo o tamanho da caixinha; normal, cor e textura de cada lado são mantidas, e as faces vizinhas usam o mesmo ponto, então não abre fresta. Sem Three.js, para poder testar
export function cluster(at, normal, uv, count, index, cell) { // at, normal, uv = (vértice, eixo) → número; index = null quando os triângulos vêm em ordem
  const spots = new Map(), kinds = new Map(), spot = new Uint32Array(count), kind = new Uint32Array(count), from = [], place = [], out = [], q = v => Math.round(v / cell) + 512;
  for (let v = 0; v < count; v++) {
    const box = (q(at(v, 0)) * 1024 + q(at(v, 1))) * 1024 + q(at(v, 2)); if (!spots.has(box)) spots.set(box, v); spot[v] = spots.get(box);
    const n = [normal(v, 0), normal(v, 1), normal(v, 2)], big = n.map(Math.abs), axis = big.indexOf(Math.max(...big)), side = axis * 2 + +(n[axis] < 0), key = (box * 6 + side) * 256 + (uv ? (Math.floor(uv(v, 0) * 16) & 15) * 16 + (Math.floor(uv(v, 1) * 16) & 15) : 0);
    if (!kinds.has(key)) { kinds.set(key, from.length); from.push(v); place.push(spot[v]); } kind[v] = kinds.get(key);
  }
  for (let i = 0, n = index ? index.length : count; i < n; i += 3) { const [a, b, c] = [0, 1, 2].map(k => index ? index[i + k] : i + k); if (spot[a] !== spot[b] && spot[b] !== spot[c] && spot[a] !== spot[c]) out.push(kind[a], kind[b], kind[c]); }
  return { from, place, index: out }; // from = de que vértice vem a cor de cada ponto; place = de qual vem a posição
}
