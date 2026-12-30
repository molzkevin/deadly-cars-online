// Toca os sons que o Core sintetiza. Distância e lado são calculados aqui, como as fontes 3D do Unity.
export class Som {
  constructor() { this.buf = []; this.grav = []; this.nomes = []; this.bruto = []; this.laco = []; this.vozes = 0; this.loops = {}; this.ctx = null; this.musica = null; }
  guarda(i, d, laco) { this.bruto[i] = new Float32Array(d); this.laco[i] = laco; }
  acorda() {
    this.gesto = true; if (this.ctx) { if (this.ctx.state !== 'running' && !document.hidden) this.ctx.resume(); return; } this.monta();
  }
  /// Saída travada (fone que caiu, placa que dormiu): o relógio do som para mas o navegador diz que está tudo certo. Refaz a saída. Devolve se está saindo som.
  vigia(agora) {
    const c = this.ctx; if (!c) return false; if (c.state !== 'running' || document.hidden) { this.visto = agora; if (this.gesto && !document.hidden && c.state !== 'closed' && !(agora < this.tenta)) { this.tenta = agora + 1000; c.resume().catch(() => { }); } return c.state === 'running'; }
    if (c.currentTime !== this.hora) { this.hora = c.currentTime; this.visto = agora; return true; } if (agora - this.visto < 2000) return true; if (agora < this.refaz) return false;
    this.refaz = agora + 8000; this.visto = agora; try { c.close(); } catch { } this.ctx = null; this.loops = {}; this.vozes = 0; this.musica = this.fonte = null; this.quer = -1; this.espera = 0; this.monta(); return false;
  }
  monta() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { }   // iPhone: toca mesmo com a chave no silencioso
   
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.ctx = new A({ latencyHint: 'interactive' }); const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = .002; lim.release.value = .12; const fim = c.createDynamicsCompressor(); fim.threshold.value = -2; fim.knee.value = 0; fim.ratio.value = 20; fim.attack.value = .002; fim.release.value = .08; this.geral = c.createGain(); this.geral.connect(fim).connect(c.destination); lim.connect(this.geral); this.saida = c.createGain(); this.saida.gain.value = .85; this.saida.connect(lim);   // a música vai por fora do primeiro limitador: explosão não abaixa ela
    this.bruto.forEach((d, i) => { const b = c.createBuffer(1, d.length, 22050); b.copyToChannel(d, 0); this.buf[i] = b; }); this.bruto = []; if (!this.baixou) { this.baixou = true; this.baixa(); }
  }
  /// gravações: chegam depois; enquanto não chegam (ou se falharem) toca a síntese
  baixa() { this.nomes.forEach(async (n, i) => { if (!n) return; try { const r = await fetch('sons/' + n + '.wav'); if (r.ok) this.grav[i] = await this.ctx.decodeAudioData(await r.arrayBuffer()); } catch { } }); }
  som(i) { return this.gravados && this.grav[i] || this.buf[i]; }
  escondido(sim) { if (!this.ctx) return; if (sim) this.geral.gain.setTargetAtTime(0, this.ctx.currentTime, .05); else { this.geral.gain.setTargetAtTime(1, this.ctx.currentTime, .05); this.ctx.resume(); } }
  lugar(F, x, y, z) {
    const dx = x - F[1], dy = y - F[2], dz = z - F[3], d = Math.hypot(dx, dy, dz); let rx = F[6], rz = -F[4]; const l = Math.hypot(rx, rz) || 1; rx /= l; rz /= l;
    return { v: Math.max(0, Math.min(1, 1 - (d - 9) / 96)), p: d < .5 ? 0 : Math.max(-1, Math.min(1, (dx * rx + dz * rz) / d)) * .75 * Math.min(1, d / 9) };
  }
  toca(I, F, k, gravados) {
    this.gravados = gravados;
    const c = this.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime, vol = F[k], vm = F[k + 1], mus = F[k + 2], n = I[k + 3]; k += 4;
    for (let i = 0; i <= n + 1; i++, k += 6) { const pneu = i >= n; this.motor(i, I[k], this.lugar(F, F[k + 1], F[k + 2], F[k + 3]), F[k + 4] * vol * (pneu ? 1 : .75), F[k + 5], t); }
    const im = I[k++], fx = I[k++]; if (fx !== this.quer && t > (this.espera || 0)) this.trilha(fx, im); if (this.musica) this.musica.gain.setTargetAtTime(mus * vm, t, mus < .6 ? .12 : .4);
    let q = I[k++]; for (; q > 0; q--, k += 7) { const flat = I[k + 1], l = flat ? { v: 1, p: 0 } : this.lugar(F, F[k + 2], F[k + 3], F[k + 4]), v = Math.min(1, F[k + 5] * vol) * l.v; if (v < .004 || (this.vozes > 34 && !flat)) continue; const s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = this.som(I[k]); s.playbackRate.value = Math.max(.1, F[k + 6]); g.gain.value = v; p.pan.value = l.p; s.connect(g).connect(p).connect(this.saida); this.vozes++; s.onended = () => { this.vozes--; p.disconnect(); }; s.start(); }
  }
  /// Troca a música com passagem suave. Cada trilha é um mp3 com sobra dos dois lados: só o miolo repete, então a emenda não aparece.
  async trilha(n, reserva) {
    this.quer = n; const c = this.ctx; let b = null, a = 0, z = 0; try { this.voltas ??= await (await fetch('musica/voltas.json')).json(); const r = await fetch('musica/' + n + '.mp3'); if (!r.ok) throw 0; b = await c.decodeAudioData(await r.arrayBuffer()); a = this.voltas.sobra; z = a + this.voltas.segundos[n]; if (z > b.duration) throw 0; } catch { b = null; }
    if (this.quer !== n || c !== this.ctx) return; if (!b) { this.espera = c.currentTime + 20; if (this.musica) { this.quer = -1; return; } b = this.buf[reserva]; a = 0; z = b.duration; this.quer = -1; }   // sem internet: fica a que já toca, ou a sintetizada
    const s = c.createBufferSource(), g = c.createGain(), t = c.currentTime, velha = this.musica, fv = this.fonte; s.buffer = b; s.loop = true; s.loopStart = a; s.loopEnd = z; g.gain.value = 0; s.connect(g).connect(this.geral); s.start(t, a); this.musica = g; this.fonte = s; this.tocando = n; if (velha) { velha.gain.cancelScheduledValues(t); velha.gain.setTargetAtTime(0, t, .25); fv.stop(t + 1.5); fv.onended = () => velha.disconnect(); }
  }
  motor(i, id, l, v, tom, t) {
    const som = this.som(id); let m = this.loops[i]; if (!m || m.som !== som) { if (m) { m.s.stop(t + .1); m.g.gain.setTargetAtTime(0, t, .03); } const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = som; s.loop = true; g.gain.value = 0; s.connect(g).connect(p).connect(this.saida); s.start(0, Math.random() * s.buffer.duration * .9); m = this.loops[i] = { som, s, g, p }; }
    m.g.gain.setTargetAtTime(v * l.v, t, .06); m.p.pan.setTargetAtTime(l.p, t, .05); m.s.playbackRate.setTargetAtTime(Math.max(.3, tom || 1), t, .08);
  }
}
