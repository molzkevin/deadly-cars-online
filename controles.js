// Teclado, mouse e controle: as mesmas teclas da versão do Unity (PlayerControls.cs).
// Botões fixos dos menus; os da partida vêm do jogo (Binds.cs) e a pessoa troca em OPÇÕES.
const MENU = { Escape: 16, KeyP: 16, Enter: 32, NumpadEnter: 32, Space: 32, Backspace: 64, KeyW: 128, ArrowUp: 128, KeyS: 256, ArrowDown: 256, KeyA: 512, ArrowLeft: 512, KeyD: 1024, ArrowRight: 1024 };
const MENUPAD = { 1: 64, 9: 16, 0: 32, 12: 128, 13: 256, 14: 512, 15: 1024 };
// ações na ordem do enum Do: acelerar, frear, metralhadora, arma, especial, turbo, freio de mão, próxima, anterior, olhar, esquerda, direita
const SEG = [0, 0, 2, 0, 0, 4, 1, 0, 0, 8, 0, 0], APE = [0, 0, 0, 1, 2, 0, 0, 4, 8, 0, 0, 0];
const SONY = /054c|sony|dualsense|dualshock|playstation|ps[345]/i;
export class Controles {
  constructor(tela, gesto) {
    this.t = new Set(); this.fila = 0; this.cruPad = this.cruTecla = -1; this.estilo = 0; this.escuta = false; this.pads = this.teclas = Array.from({ length: 12 }, () => []); this.nomes = []; this.segT = {}; this.apeT = {}; this.segP = {}; this.apeP = {}; this.pad = false; this.ligado = true; this.antes = {}; this.lugar = []; this.dev = Array.from({ length: 5 }, () => ({ virar: 0, acelerar: 0, frear: 0, segura: 0, aperta: 0, ligado: 0 })); this.px = this.py = -1; this.mouse = false;
    const onde = e => { const r = tela.getBoundingClientRect(); this.px = (e.clientX - r.left) / r.width * 640; this.py = (e.clientY - r.top) / r.height * 360; }; addEventListener('pointermove', e => { this.mouse = e.pointerType === 'mouse'; }, true); tela.addEventListener('pointermove', e => { if (!document.pointerLockElement) onde(e); }); tela.addEventListener('pointerleave', e => { if (e.pointerType !== 'mouse') return; this.px = this.py = -1; });
    tela.addEventListener('pointerdown', e => { if (!document.pointerLockElement) onde(e); this.mouse = e.pointerType === 'mouse'; if (!this.mouse) e.preventDefault(); if (this.ligado && e.button === 0) this.fila |= 2048; });
    const baixa = (c, e) => { gesto(); if (!this.ligado) return; const n = this.escuta ? this.nomes.indexOf(c) : -1; if (n < 0 && !(c in this.segT) && !(c in MENU)) return; if (e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); this.pad = false; if (e.repeat) return; if (c === 'Escape') { const t = e.timeStamp; if (Math.abs(t - (this.esc ?? -1e4)) < (this.soltou ? 700 : 150)) return; this.esc = t; this.soltou = false; } if (n >= 0) this.cruTecla = n; this.t.add(c); this.fila |= MENU[c] | this.apeT[c]; };
    addEventListener('keydown', e => baixa(e.code, e)); addEventListener('keyup', e => this.t.delete(e.code)); addEventListener('blur', () => this.solta());
    tela.addEventListener('mousedown', e => { tela.focus(); baixa('Mouse' + e.button, e); }); addEventListener('mouseup', e => this.t.delete('Mouse' + e.button)); tela.addEventListener('contextmenu', e => e.preventDefault()); for (const t of ['pointerdown', 'pointerup']) addEventListener(t, gesto);   // no toque, só soltar o dedo libera o som
    tela.addEventListener('wheel', e => { e.preventDefault(); if (this.ligado) this.fila |= e.deltaY < 0 ? 4 : 8; }, { passive: false });
  }
  solta() { this.t.clear(); }
  /// O navegador soltou o mouse (Esc ou troca de janela): pausa, a não ser que o próprio Esc já tenha pausado.
  pausa(t) { if (Math.abs(t - (this.esc ?? -1e4)) < 700) return; this.esc = t; this.soltou = true; this.fila |= 16; }
  /** Recebe do jogo quais botões e teclas fazem o quê (Program.cs, Buttons). */
  mapa(txt) {
    const [p, k, n] = txt.split('|'), parte = s => s.split(';').map(x => x ? x.split(' ') : []); this.pads = parte(p); this.teclas = parte(k); this.nomes = n.split(' '); this.segT = {}; this.apeT = {}; this.segP = {}; this.apeP = { ...MENUPAD };
    this.teclas.forEach((l, i) => l.forEach(c => { this.segT[c] = SEG[i]; this.apeT[c] = APE[i]; })); this.pads.forEach((l, i) => l.forEach(b => { if (SEG[i]) this.segP[b] = SEG[i]; if (APE[i]) this.apeP[b] = (this.apeP[b] || 0) | APE[i]; }));
  }
  /** Vibração: forca(i) devolve grave*1000+agudo (0 a 100). Aparelho 0 = o controle usado por último. */
  vibra(forca) {
    const agora = performance.now(), todos = navigator.getGamepads?.() || []; this.vib ??= {};
    for (const g of todos) {
      const m = g?.connected && g.vibrationActuator; if (!m?.playEffect) continue; const n = this.lugar.indexOf(g.index) + 1; let v = n > 0 ? forca(n) : 0; if (this.pad && g.index === this.ultimo) v = Math.max(v, forca(0));
      const a = this.vib[g.index] || { v: 0, t: 0 }; if (v === a.v && !v) continue; if (v && agora - a.t < 70) continue; this.vib[g.index] = { v, t: agora };
      (v ? m.playEffect('dual-rumble', { duration: 110, startDelay: 0, strongMagnitude: Math.floor(v / 1000) / 100, weakMagnitude: v % 1000 / 100 }) : m.reset?.())?.catch?.(() => { });
    }
  }
  le() {
    const kk = i => this.teclas[i].some(c => this.t.has(c)) ? 1 : 0; let segura = 0; for (const c of this.t) segura |= this.segT[c] || 0;
    let virar = kk(11) - kk(10), acelerar = kk(0), frear = kk(1);
    // cada aparelho também vai separado, pra tela dividida: 0 é o teclado, 1 a 4 os controles na ordem em que apareceram
    const D = this.dev; for (const d of D) { d.virar = d.acelerar = d.frear = d.segura = d.aperta = d.ligado = 0; } Object.assign(D[0], { virar, acelerar, frear, segura, aperta: this.fila & ~2048, ligado: 1 });
    for (const g of (navigator.getGamepads?.() || [])) {
      if (!g || !g.connected || !this.ligado) continue; const x = Math.abs(g.axes[0]) > .15 ? (g.axes[0] - Math.sign(g.axes[0]) * .15) / .85 : 0, y = g.axes[1] || 0, b = i => g.buttons[i]?.value || 0, foi = this.antes[g.index] || {}; if (Math.abs(x) > .3 || Math.abs(y) > .5 || g.buttons.some(q => q.value > .2)) { this.pad = true; this.ultimo = g.index; this.estilo = g.mapping !== 'standard' ? 2 : SONY.test(g.id) ? 1 : 0; }
      let n = this.lugar.indexOf(g.index); if (n < 0) { for (n = 0; n < 4 && this.lugar[n] !== undefined && [...navigator.getGamepads()].some(o => o?.connected && o.index === this.lugar[n]); n++); if (n < 4) this.lugar[n] = g.index; } const eu = D[n + 1] || {}, fila0 = this.fila; this.fila = 0; eu.virar = x; const forte = i => Math.max(0, ...this.pads[i].map(b)), ac = forte(0), fr = forte(1); eu.acelerar = ac; eu.frear = fr; eu.segura = 16; eu.ligado = 1;
      if (Math.abs(x) > Math.abs(virar)) virar = x; acelerar = Math.max(acelerar, ac); frear = Math.max(frear, fr);
      for (const i in this.segP) if (b(i) > .5) { segura |= this.segP[i]; eu.segura |= this.segP[i]; } const agora = {}; for (let i = 0; i < g.buttons.length; i++) { agora[i] = b(i) > .5; if (agora[i] && !foi[i]) { this.fila |= this.apeP[i] || 0; if (i < 32) this.cruPad = i; } }
      const d = { l: x < -.6, r: x > .6, u: y < -.6, d: y > .6 }; for (const [c, bit] of [['l', 512], ['r', 1024], ['u', 128], ['d', 256]]) { agora[c] = d[c]; if (d[c] && !foi[c]) this.fila |= bit; } this.antes[g.index] = agora; eu.aperta = this.fila; this.fila |= fila0;
    }
    if (this.pad) segura |= 16; const aperta = this.fila; this.fila = 0; return { virar, acelerar, frear, segura, aperta };
  }
}
