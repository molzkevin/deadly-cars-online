// Controles na tela para celular e tablet. O polegar esquerdo vira; o carro acelera sozinho; o direito atira.
const BOTOES = [['turbo', 'Turbo', 4, 0], ['troca', 'Troca', 0, 4], ['especial', 'Especial', 0, 2], ['re', 'Ré', 0, 0], ['deriva', 'Derrapa', 1, 0], ['arma', 'Arma', 0, 1], ['fogo', 'Fogo', 2, 0]];
export class Toque {
  constructor(ctl) {
    this.ctl = ctl; this.ativo = false; this.virar = 0; this.segura = 0; this.re = false; const r = this.raiz = document.createElement('div'); r.id = 'toque'; r.hidden = true;
    r.innerHTML = '<div id="volante"><i></i></div><div id="botoes"></div><button id="pausa" type="button" aria-label="Pausar">II</button><p id="vire">Vire o celular de lado pra jogar.</p>'; document.body.append(r);
    const v = r.querySelector('#volante'), pino = v.firstChild; let dono = null, x0 = 0; const solta = () => { dono = null; this.virar = 0; pino.hidden = true; }; pino.hidden = true; this.larga = solta;
    v.addEventListener('pointerdown', e => { e.preventDefault(); if (dono !== null) return; dono = e.pointerId; x0 = e.clientX; try { v.setPointerCapture(dono); } catch { } pino.hidden = false; pino.style.left = x0 + 'px'; pino.style.top = e.clientY + 'px'; pino.style.setProperty('--d', '0px'); });
    v.addEventListener('pointermove', e => { if (e.pointerId !== dono) return; const d = Math.max(-64, Math.min(64, e.clientX - x0)), a = Math.max(0, Math.abs(d) - 6) / 50; this.virar = Math.sign(d) * Math.min(1, a) ** 1.3; pino.style.setProperty('--d', d + 'px'); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) v.addEventListener(t, e => { if (e.pointerId === dono) solta(); });
    const caixa = r.querySelector('#botoes'); for (const [id, nome, seg, ap] of BOTOES) { const b = document.createElement('button'); b.type = 'button'; b.className = id; b.textContent = nome; b.tabIndex = -1; const fim = () => { b.classList.remove('on'); this.segura &= ~seg; if (id === 're') this.re = false; }; b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { } b.classList.add('on'); this.segura |= seg; ctl.fila |= ap; if (id === 're') this.re = true; }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, fim); caixa.append(b); }
    r.querySelector('#pausa').addEventListener('pointerdown', e => { e.preventDefault(); ctl.fila |= 16; }); r.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('pointerdown', e => { if (e.pointerType === 'touch') { this.ativo = true; ctl.pad = false; } else if (e.pointerType === 'mouse') this.ativo = false; }, true); if (matchMedia('(pointer: coarse)').matches) this.ativo = true;
  }
  /// Quem usa o controle (portáteis como o Odin) não quer botões na tela nem acelerador automático; tocar traz de volta.
  /// jogando: a partida está na tela e aceita controle
  mostra(jogando) { if (this.ctl.pad) this.ativo = false; const v = this.ativo && jogando; if (this.raiz.hidden === v) { this.raiz.hidden = !v; if (!v) { this.larga(); this.segura = 0; this.re = false; } } this.vale = v; }
  soma(c) { if (!this.vale) return; if (Math.abs(this.virar) > Math.abs(c.virar)) c.virar = this.virar; c.segura |= this.segura; if (this.re) c.frear = 1; else if (!(this.segura & 1)) c.acelerar = 1; else c.acelerar = Math.max(c.acelerar, .6); }
}
