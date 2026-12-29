// Controle de videogame (sem tela nem jogo): lê uma vez por quadro e diz o que acabou de ser apertado. Quem decide o que cada botão faz é main.js
export const BUTTONS = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', 'Up', 'Down', 'Left', 'Right']; // na ordem do mapeamento padrão dos navegadores
const DIRS = ['Up', 'Down', 'Left', 'Right'], FIRST = 0.4, AGAIN = 0.11, DEAD = 0.18; // segundos até repetir uma direção segurada e entre as repetições; folga dos analógicos
const soft = v => Math.abs(v ?? 0) < DEAD ? 0 : (v - Math.sign(v) * DEAD) / (1 - DEAD);
export function createPad() {
  let known = false, dir = '', wait = 0, stale = new Set();
  const pad = { held: new Set(), x: 0, y: 0, rx: 0, ry: 0, lt: 0, rt: 0,
    // hits = botões apertados agora; move = direção nova ou repetida, do direcional ou do analógico esquerdo; used = alguém mexeu no controle
    read(p, dt) {
      const now = new Set(p ? BUTTONS.filter((b, i) => p.buttons[i] && (b === 'LT' || b === 'RT' ? p.buttons[i].value > 0.5 : p.buttons[i].pressed)) : []);
      const hits = known ? [...now].filter(b => !pad.held.has(b)) : []; known = !!p; // o toque que acorda o controle não conta como escolha
      stale = new Set([...stale].filter(b => now.has(b))); pad.held = now;
      [pad.x, pad.y, pad.rx, pad.ry] = [0, 1, 2, 3].map(i => soft(p?.axes[i])); pad.lt = p?.buttons[6]?.value ?? 0; pad.rt = p?.buttons[7]?.value ?? 0;
      const far = Math.max(Math.abs(pad.x), Math.abs(pad.y)) > 0.5, lean = far ? Math.abs(pad.x) > Math.abs(pad.y) ? pad.x < 0 ? 'Left' : 'Right' : pad.y < 0 ? 'Up' : 'Down' : '', to = DIRS.find(d => now.has(d)) ?? lean;
      let move = ''; if (to !== dir) { dir = to; wait = FIRST; move = to; } else if (to && (wait -= dt) <= 0) { wait = AGAIN; move = to; }
      return { hits, move, used: hits.length > 0 || far || Math.max(pad.lt, pad.rt) > 0.15 };
    },
    down: b => pad.held.has(b) && !stale.has(b), // segurado de propósito
    swallow() { stale = new Set(pad.held); }, // o botão que escolheu algo no menu não vira nitro na rua: só vale de novo depois de solto
  };
  return pad;
}
// Os nomes nos avisos da tela, conforme o controle
const PS = { A: '✕', B: '○', X: '□', Y: '△', LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2', View: 'Create', Menu: 'Options' };
export const label = (text, id = '') => /054c|dualsense|dualshock/i.test(id) ? text.replace(/\b(A|B|X|Y|LB|RB|LT|RT|View|Menu)\b/g, b => PS[b]) : text;
