// Controles na tela para celular e tablet. O polegar esquerdo dirige no joystick; o direito atira. Nada acelera sozinho.
const BOTOES = [['turbo', 'Turbo', 4, 0], ['troca', 'Troca', 0, 4], ['especial', 'Especial', 0, 2], ['gas', 'Acelera', 0, 0], ['deriva', 'Derrapa', 1, 0], ['arma', 'Arma', 0, 1], ['fogo', 'Fogo', 2, 0]];
export class Toque {
  constructor(ctl) {
    this.ctl = ctl; this.ativo = false; this.virar = this.gas = this.freio = 0; this.segura = 0; this.pisa = false; const r = this.raiz = document.createElement('div'); r.id = 'toque'; r.hidden = true;
    r.innerHTML = '<div id="volante"><i></i></div><div id="botoes"></div><button id="pausa" type="button" aria-label="Pausar">II</button><p id="vire" data-pt="Vire o celular de lado pra jogar.">' + window.dcT('Vire o celular de lado pra jogar.') + '</p>'; document.body.append(r);
    // joystick: nasce onde o dedo encosta. Pra frente acelera, pra trás freia e dá ré, pros lados vira; na diagonal faz os dois por inteiro
    const v = r.querySelector('#volante'), pino = v.firstChild, R = 56, faixa = (n, a, b) => Math.max(0, Math.min(1, (n - a) / (b - a))); let dono = null, x0 = 0, y0 = 0;
    const move = (dx, dy) => { const k = Math.min(1, R / (Math.hypot(dx, dy) || 1)), x = dx * k / R, y = -dy * k / R; this.virar = Math.sign(x) * faixa(Math.abs(x), .12, .7) ** 1.3; this.gas = faixa(y, .15, .5); this.freio = faixa(-y, .3, .6); pino.style.setProperty('--x', x * R + 'px'); pino.style.setProperty('--y', -y * R + 'px'); };
    const solta = () => { dono = null; move(0, 0); pino.classList.remove('on'); pino.style.left = pino.style.top = ''; }; solta(); this.larga = solta;
    v.addEventListener('pointerdown', e => { e.preventDefault(); if (dono !== null) return; dono = e.pointerId; x0 = e.clientX; y0 = e.clientY; try { v.setPointerCapture(dono); } catch { } move(0, 0); pino.classList.add('on'); pino.style.left = x0 + 'px'; pino.style.top = y0 + 'px'; });
    v.addEventListener('pointermove', e => { if (e.pointerId === dono) move(e.clientX - x0, e.clientY - y0); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) v.addEventListener(t, e => { if (e.pointerId === dono) solta(); });
    const caixa = r.querySelector('#botoes'); for (const [id, nome, seg, ap] of BOTOES) { const b = document.createElement('button'); b.type = 'button'; b.className = id; b.setAttribute('data-pt', nome); b.textContent = window.dcT(nome); b.tabIndex = -1; const fim = () => { b.classList.remove('on'); this.segura &= ~seg; if (id === 'gas') this.pisa = false; }; b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { } b.classList.add('on'); this.segura |= seg; ctl.fila |= ap; if (id === 'gas') this.pisa = true; }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, fim); caixa.append(b); }
    r.querySelector('#pausa').addEventListener('pointerdown', e => { e.preventDefault(); ctl.fila |= 16; }); r.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('pointerdown', e => { if (e.pointerType === 'touch') { this.ativo = true; ctl.pad = false; } else if (e.pointerType === 'mouse') this.ativo = false; }, true); if (matchMedia('(pointer: coarse)').matches) this.ativo = true;
  }
  /// Quem usa o controle (portáteis como o Odin) não quer botões na tela; tocar traz de volta.
  /// jogando: a partida está na tela e aceita controle
  mostra(jogando) { if (this.ctl.pad) this.ativo = false; const v = this.ativo && jogando; if (this.raiz.hidden === v) { this.raiz.hidden = !v; if (!v) { this.larga(); this.segura = 0; this.pisa = false; } } this.vale = v; }
  soma(c) { if (!this.vale) return; if (Math.abs(this.virar) > Math.abs(c.virar)) c.virar = this.virar; c.segura |= this.segura; c.acelerar = Math.max(c.acelerar, this.gas, this.pisa ? 1 : 0); c.frear = Math.max(c.frear, this.freio); }
}
