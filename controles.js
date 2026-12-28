// Teclado, mouse e controle: as mesmas teclas da versão do Unity (PlayerControls.cs).
const SEGURA = { Space: 1, KeyJ: 2, Mouse0: 2, ShiftLeft: 4, ShiftRight: 4, KeyC: 8 };
const APERTA = { KeyK: 1, Mouse2: 1, KeyL: 2, KeyF: 2, Mouse1: 2, KeyE: 4, KeyQ: 8, Escape: 16, KeyP: 16, Enter: 32, NumpadEnter: 32, Space: 32, Backspace: 64, KeyW: 128, ArrowUp: 128, KeyS: 256, ArrowDown: 256, KeyA: 512, ArrowLeft: 512, KeyD: 1024, ArrowRight: 1024 };
// botões do controle padrão: 0 A, 1 B, 2 X, 3 Y, 4 L1, 5 R1, 6 L2, 7 R2, 9 start, 11 R3, 12-15 direcional
const PSEG = { 0: 1, 5: 2, 2: 4, 11: 8 }, PAPE = { 1: 1 | 64, 3: 2, 4: 4, 15: 4 | 1024, 14: 8 | 512, 9: 16, 0: 32, 12: 128, 13: 256 };
export class Controles {
  constructor(tela, gesto) {
    this.t = new Set(); this.fila = 0; this.pad = false; this.ligado = true; this.antes = {}; this.lugar = []; this.dev = Array.from({ length: 5 }, () => ({ virar: 0, acelerar: 0, frear: 0, segura: 0, aperta: 0, ligado: 0 })); this.px = this.py = -1;
    const onde = e => { const r = tela.getBoundingClientRect(); this.px = (e.clientX - r.left) / r.width * 640; this.py = (e.clientY - r.top) / r.height * 360; }; tela.addEventListener('pointermove', onde); tela.addEventListener('pointerleave', e => { if (e.pointerType !== 'mouse') return; this.px = this.py = -1; });
    tela.addEventListener('pointerdown', e => { onde(e); if (e.pointerType !== 'mouse') e.preventDefault(); if (this.ligado && e.button === 0) this.fila |= 2048; });
    const baixa = (c, e) => { gesto(); if (!this.ligado) return; if (!(c in SEGURA) && !(c in APERTA)) return; if (e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); this.pad = false; if (e.repeat) return; this.t.add(c); this.fila |= APERTA[c] || 0; };
    addEventListener('keydown', e => baixa(e.code, e)); addEventListener('keyup', e => this.t.delete(e.code)); addEventListener('blur', () => this.solta());
    tela.addEventListener('mousedown', e => { tela.focus(); baixa('Mouse' + e.button, e); }); addEventListener('mouseup', e => this.t.delete('Mouse' + e.button)); tela.addEventListener('contextmenu', e => e.preventDefault()); for (const t of ['pointerdown', 'pointerup']) addEventListener(t, gesto);   // no toque, só soltar o dedo libera o som
    tela.addEventListener('wheel', e => { e.preventDefault(); if (this.ligado) this.fila |= e.deltaY < 0 ? 4 : 8; }, { passive: false });
  }
  solta() { this.t.clear(); }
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
    const k = c => this.t.has(c) ? 1 : 0; let segura = 0; for (const c of this.t) segura |= SEGURA[c] || 0;
    let virar = Math.max(k('KeyD'), k('ArrowRight')) - Math.max(k('KeyA'), k('ArrowLeft')), acelerar = Math.max(k('KeyW'), k('ArrowUp')), frear = Math.max(k('KeyS'), k('ArrowDown'));
    // cada aparelho também vai separado, pra tela dividida: 0 é o teclado, 1 a 4 os controles na ordem em que apareceram
    const D = this.dev; for (const d of D) { d.virar = d.acelerar = d.frear = d.segura = d.aperta = d.ligado = 0; } Object.assign(D[0], { virar, acelerar, frear, segura, aperta: this.fila & ~2048, ligado: 1 });
    for (const g of (navigator.getGamepads?.() || [])) {
      if (!g || !g.connected || !this.ligado) continue; const x = Math.abs(g.axes[0]) > .15 ? (g.axes[0] - Math.sign(g.axes[0]) * .15) / .85 : 0, y = g.axes[1] || 0, b = i => g.buttons[i]?.value || 0, foi = this.antes[g.index] || {}; if (Math.abs(x) > .3 || Math.abs(y) > .5 || g.buttons.some(q => q.value > .2)) { this.pad = true; this.ultimo = g.index; }
      let n = this.lugar.indexOf(g.index); if (n < 0) { for (n = 0; n < 4 && this.lugar[n] !== undefined && [...navigator.getGamepads()].some(o => o?.connected && o.index === this.lugar[n]); n++); if (n < 4) this.lugar[n] = g.index; } const eu = D[n + 1] || {}, fila0 = this.fila; this.fila = 0; eu.virar = x; eu.acelerar = Math.max(b(7), b(12)); eu.frear = Math.max(b(6), b(13)); eu.segura = 16; eu.ligado = 1;
      if (Math.abs(x) > Math.abs(virar)) virar = x; acelerar = Math.max(acelerar, b(7), b(12)); frear = Math.max(frear, b(6), b(13));   // o direcional também acelera, pra quem tem gatilho que o navegador não lê
      for (const i in PSEG) if (b(i) > .5) { segura |= PSEG[i]; eu.segura |= PSEG[i]; } const agora = {}; for (const i in PAPE) { agora[i] = b(i) > .5; if (agora[i] && !foi[i]) this.fila |= PAPE[i]; }
      const d = { l: x < -.6, r: x > .6, u: y < -.6, d: y > .6 }; for (const [c, bit] of [['l', 512], ['r', 1024], ['u', 128], ['d', 256]]) { agora[c] = d[c]; if (d[c] && !foi[c]) this.fila |= bit; } this.antes[g.index] = agora; eu.aperta = this.fila; this.fila |= fila0;
    }
    if (this.pad) segura |= 16; const aperta = this.fila; this.fila = 0; return { virar, acelerar, frear, segura, aperta };
  }
}
