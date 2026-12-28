// Sala online sem servidor próprio. O PeerJS só apresenta os navegadores; o jogo viaja direto entre eles.
// O dono da sala simula a partida. Mensagens da sala vão em JSON; as da partida em dois canais binários.
// A tela de dentro da sala é desenhada pelo jogo (Lobby.cs); aqui no HTML fica só a entrada: nome e código.
const VERSAO = 10, PREFIXO = 'deadly-cars-v10-', LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', MAX = 6;
const $ = id => document.getElementById(id);
const limpa = s => String(s || '').toUpperCase().replace(/[^A-Z0-9ÁÂÃÉÊÍÓÔÕÚÇ ]/g, '').trim().slice(0, 12);
const emTimes = modo => modo === 3 || modo === 4, HORDA = 5, CAMPANHA = 6, FASE = 100, ESPECIAL = 6;   // mesma ordem do GameApp
const inteiro = (v, a, b) => Math.max(a, Math.min(b, v | 0));

export class Sala {
  constructor(ex, op) {
    this.ex = ex; this.op = op; this.dentro = false; this.dono = false; this.lig = new Map(); this.partida = 0; this.jogando = false; this.eu = 0; this.op_ = { mapa: 0, nivel: 1, total: 6, modo: 1, fase: 0 }; this.placar = { bots: 0, partidas: 0, ultimo: '' };
    const [carros, , mapas, , modos, fases] = ex.Lists().split('|').map(x => x.split(';')); this.nomes = { carros, mapas, modos, fases };
    try { $('nome').value = localStorage.getItem('dc-nome') || ''; } catch { }
    $('criar').onclick = () => this.cria(); $('formEntrar').onsubmit = e => { e.preventDefault(); this.entra($('codigo').value); }; $('fechar').onclick = () => { this.sai(); this.fecha(); };
    setInterval(() => this.pulso(), 1500); addEventListener('pagehide', () => this.peer?.destroy());
  }
  /// Carro e pintura são os do jogo; as regras começam pelas últimas usadas no menu.
  eu_() { return { carro: this.ex.Choice() & 255, pin: this.ex.Paint() }; }
  escolhas() { const e = this.ex.Choice(); return { mapa: (e >> 16) & 255, nivel: (e >> 24) & 7, total: 6, modo: (e >> 27) & 7 || 1, fase: this.ex.NextStage() }; }
  aviso(t) { this.nota = t || ''; $('aviso').textContent = this.nota; if (this.dentro) this.pinta(); }
  abre(codigo) {
    if (this.dentro) { this.pinta(); return; }
    $('sala').hidden = false; this.op.aoAbrir(); this.pinta(); if (codigo) { $('codigo').value = limpa(codigo).slice(0, 4); if ($('nome').value) this.entra($('codigo').value); else { this.aviso('Ponha seu nome e aperte Entrar.'); $('nome').focus(); } } else $('nome').focus();
  }
  fecha() { if (!$('sala').hidden) { $('sala').hidden = true; this.op.aoFechar(); } }
  meuNome() { const n = limpa($('nome').value) || 'PILOTO ' + (1 + Math.floor(Math.random() * 98)); $('nome').value = n; try { localStorage.setItem('dc-nome', n); } catch { } return n; }
  novoPeer(id) {
    const o = { debug: 0 }; const s = new URLSearchParams(location.search).get('servidor'); if (s && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) Object.assign(o, { host: '127.0.0.1', port: +s, path: '/', secure: false }); return id ? new Peer(id, o) : new Peer(o);
  }
  ocupado(sim) { $('criar').disabled = sim; for (const b of $('formEntrar').querySelectorAll('button')) b.disabled = sim; }
  limpo() { clearTimeout(this.prazo); const p = this.peer; this.peer = null; this.lig.clear(); this.dentro = this.dono = this.jogando = false; this.donoJoga = false; this.jogadores = []; this.ex.CloseLobby(); this.codigo = ''; this.ocupado(false); p?.destroy(); history.replaceState(null, '', this.url('')); }
  url(c) { const u = new URL(location.href); if (c) u.searchParams.set('sala', c); else u.searchParams.delete('sala'); return u.href; }
  copia() { const l = this.url(this.codigo); (navigator.clipboard?.writeText(l) || Promise.reject()).catch(() => prompt('Copie o link:', l)); }

  // ------------------------------------------------------------------ entrar e sair
  cria(tent = 0) {
    const nome = this.meuNome(); this.limpo(); this.ocupado(true); this.aviso('Criando a sala...'); const c = Array.from(crypto.getRandomValues(new Uint32Array(4)), x => LETRAS[x % LETRAS.length]).join(''); const p = this.peer = this.novoPeer(PREFIXO + c); this.prazo = setTimeout(() => { if (!this.dentro) { this.limpo(); this.pinta(); this.aviso('O serviço que apresenta os jogadores não respondeu. Tente de novo.'); } }, 15000);
    p.on('open', () => { if (this.peer !== p || this.dentro) return; clearTimeout(this.prazo); this.dentro = this.dono = true; this.codigo = c; this.eu = 0; this.op_ = this.escolhas(); this.placar = { bots: 0, partidas: 0, ultimo: '' }; this.jogadores = [{ nome, ...this.eu_(), v: 0, time: 0 }]; this.ocupado(false); history.replaceState(null, '', this.url(c)); this.aviso(''); this.pinta(); });
    p.on('error', e => { if (this.peer !== p) return; if (e.type === 'unavailable-id' && tent < 4) return this.cria(tent + 1); if (!this.dentro) { this.limpo(); this.pinta(); this.aviso('Não deu pra criar a sala. Confira a internet e tente de novo.'); } });
    // cair do serviço não derruba quem já está ligado; só impede gente nova, então religa
    p.on('disconnected', () => { if (this.peer === p && !p.destroyed) setTimeout(() => { if (this.peer === p && !p.destroyed && p.disconnected) p.reconnect(); }, 2000); });
    p.on('connection', c2 => this.recebe(c2));
  }
  entra(cod) {
    cod = limpa(cod).replace(/[^A-Z]/g, '').slice(0, 4); if (cod.length < 4) { this.aviso('O código tem 4 letras.'); return; } const nome = this.meuNome(); this.limpo(); this.ocupado(true); this.aviso('Entrando na sala ' + cod + '...'); const p = this.peer = this.novoPeer();
    const falha = t => { if (this.peer !== p) return; const jogava = this.jogando; this.limpo(); if (jogava) this.ex.EndOnline(); this.abre(); this.aviso(t); }; this.prazo = setTimeout(() => { if (!this.dentro) falha('Não consegui ligar com o dono da sala. A rede de um de vocês pode estar bloqueando a conexão direta.'); }, 20000);
    p.on('error', e => { if (!this.dentro) falha(e.type === 'peer-unavailable' ? 'Não existe sala com esse código agora.' : 'Não deu pra entrar. Confira a internet e tente de novo.'); });
    p.on('open', () => { if (this.peer !== p || this.lig.size) return; const c = p.connect(PREFIXO + cod, { reliable: true, serialization: 'json' }); const g = this.canais(c, -1); this.lig.set(0, g); c.on('open', () => { g.abre(); g.visto = performance.now(); c.send({ t: 'oi', v: VERSAO, nome, ...this.eu_() }); });
      c.on('data', m => { g.visto = performance.now(); if (m.t === 'nao') falha(m.motivo === 'cheia' ? 'A sala está cheia.' : 'Sua página está numa versão diferente da do dono. Vocês dois recarreguem a página.'); else if (m.t === 'sala') { clearTimeout(this.prazo); const novo = !this.dentro; this.dentro = true; this.codigo = cod; this.jogadores = m.jogadores.slice(0, MAX); this.eu = m.eu | 0; this.op_ = m.op; this.placar = m.placar; this.donoJoga = m.jogando; if (novo) { this.ocupado(false); history.replaceState(null, '', this.url(cod)); this.aviso(''); } this.pinta(); } else if (m.t === 'comeca') this.inicia(m); });
      c.on('close', () => falha('A sala fechou: o dono saiu ou caiu.')); g.falha = () => falha('A conexão com o dono da sala caiu.'); });
  }
  sai() { this.limpo(); this.pinta(); this.aviso(''); }

  /// Dois canais extras na mesma conexão: um que não espera pacote perdido (posições) e um garantido (eventos).
  canais(c, de) {
    const g = { c, de, visto: performance.now(), abre: () => {
      const pc = c.peerConnection; g.f = pc.createDataChannel('f', { negotiated: true, id: 100, ordered: false, maxRetransmits: 0 }); g.r = pc.createDataChannel('r', { negotiated: true, id: 101, ordered: true }); for (const ch of [g.f, g.r]) { ch.binaryType = 'arraybuffer'; ch.onmessage = e => { g.visto = performance.now(); const d = new Uint8Array(e.data); if (this.jogando && d[0] === (this.partida & 255)) this.ex.NetReceive(g.lugar ?? 0, d.subarray(1)); }; }
    } }; return g;
  }
  recebe(c) {
    const g = this.canais(c, 0); c.on('open', () => { g.abre(); if (this.lig.size >= MAX - 1) { c.send({ t: 'nao', motivo: 'cheia' }); setTimeout(() => c.close(), 500); } });
    c.on('data', m => { g.visto = performance.now(); if (m.t === 'oi') { if (m.v !== VERSAO) { c.send({ t: 'nao', motivo: 'versao' }); return; } if (this.lig.size >= MAX - 1 || g.j) return; g.j = { nome: limpa(m.nome) || 'PILOTO', carro: this.livre(inteiro(m.carro, 0, this.nomes.carros.length - 1)), v: 0, time: this.menorTime(), pin: inteiro(m.pin, 0, 9), ok: 0 }; this.lig.set(c.connectionId, g); this.avisa(); } else if (m.t === 'eu' && g.j) { { const c = inteiro(m.carro, 0, this.nomes.carros.length - 1); if (!this.jogadores.some(j => j !== g.j && j.carro === c)) g.j.carro = c; } g.j.pin = inteiro(m.pin, 0, 9); g.j.time = inteiro(m.time, 0, 1); g.j.ok = m.ok ? 1 : 0; this.avisa(); } });
    const fora = g.falha = () => { if (this.lig.get(c.connectionId) !== g) return; this.lig.delete(c.connectionId); if (this.jogando && g.lugar > 0) this.ex.NetDrop(g.lugar); c.close(); this.avisa(); }; c.on('close', fora); c.on('error', fora);
  }
  pulso() { if (!this.dentro) return; const t = performance.now(); for (const g of [...this.lig.values()]) { if (g.c.open) g.c.send({ t: 'p' }); if (t - g.visto > 12000) g.falha?.(); } }

  // ------------------------------------------------------------------ sala
  /// Pedidos feitos na tela da sala (GameApp.acts).
  atos(txt) {
    for (const a of txt.split('\n')) {
      const [q, r = ''] = a.split(':'), n = r.split(',').map(x => x | 0); if (q === 'sair') { this.sai(); return; } if (!this.dentro) continue;
      if (q === 'copiar') this.copia(); else if (q === 'comecar') this.comeca();
      else if (q === 'eu') { const eu = { carro: n[0], pin: n[1], time: n[2], ok: n[3] }; if (this.dono) { if (this.jogadores.some((j, i) => i && j.carro === eu.carro)) eu.carro = this.jogadores[0].carro; Object.assign(this.jogadores[0], eu, { ok: 0 }); this.avisa(); } else this.lig.get(0)?.c.send({ t: 'eu', ...eu }); }
      else if (q === 'op' && this.dono) { this.op_ = { mapa: n[0], nivel: n[1], total: n[2], modo: n[3], fase: n[4] }; this.nota = ''; this.avisa(); }
    }
  }
  /// Ninguém repete carro: se o que a pessoa trouxe já tem dono, ganha um livre ao acaso.
  livre(c) { const tem = k => this.jogadores.some(j => j.carro === k), l = this.nomes.carros.map((_, k) => k).filter(k => !tem(k)); return tem(c) ? l[Math.floor(Math.random() * l.length)] : c; }
  menorTime() { const n = this.jogadores.filter(j => j.time).length; return n * 2 < this.jogadores.length ? 1 : 0; }
  avisa() {
    if (!this.dono) return; const gs = [...this.lig.values()].filter(g => g.j); this.jogadores = [this.jogadores[0], ...gs.map(g => g.j)]; gs.forEach((g, i) => { if (g.c.open) g.c.send({ t: 'sala', jogadores: this.jogadores, eu: i + 1, op: this.op_, placar: this.placar, jogando: this.jogando }); }); this.pinta();
  }
  /// Manda o retrato da sala pro jogo desenhar. Durante a partida só guarda.
  pinta() {
    if (!this.dentro) return; const o = this.op_, pl = this.placar || {}, t = x => limpa(x).replace(/\|/g, ''); this.fecha();
    this.ex.Lobby([[this.codigo, this.eu, this.dono ? 1 : 0, this.donoJoga ? 1 : 0, o.mapa, o.nivel, o.total, o.modo, o.fase, pl.partidas | 0, String(pl.ultimo || '').toUpperCase(), String(this.nota || '').toUpperCase()].join('|'), ...(this.jogadores || []).map(j => [t(j.nome), j.carro, j.pin | 0, j.time | 0, j.v | 0, j.ok ? 1 : 0].join('|'))].join('\n'), !this.jogando);
  }

  // ------------------------------------------------------------------ partida
  comeca() {
    if (!this.dono) return; const js = this.jogadores, camp = this.op_.modo === CAMPANHA, horda = camp || this.op_.modo === HORDA, total = camp ? js.length : horda ? Math.max(2, js.length) : Math.max(js.length, this.op_.total), times = emTimes(this.op_.modo), sorte = n => crypto.getRandomValues(new Uint32Array(1))[0] % n, set = [], nomes = []; let livres = this.nomes.carros.map((_, i) => i).filter(i => !js.some(j => j.carro === i));
    // bots completam o time que tiver menos gente
    const gente = [0, 0]; if (times) for (const j of js) gente[j.time | 0]++; const vaga = () => { const t = gente[0] <= gente[1] ? 0 : 1; gente[t]++; return t; };
    for (let i = 0; i < total; i++) { const j = js[i]; if (j) { set.push(j.carro, ESPECIAL + j.carro, 0, times ? j.time | 0 : 0, j.pin | 0); nomes.push(j.nome); } else { if (!livres.length) livres = this.nomes.carros.map((_, k) => k); const c = livres.splice(sorte(livres.length), 1)[0]; set.push(c, ESPECIAL + c, 1, times ? vaga() : 0, 0); nomes.push('BOT ' + this.nomes.carros[c]); } }
    if (times && !(gente[0] && gente[1])) { this.aviso('Os dois times precisam de alguém. Troque de time ou ponha mais carros.'); return; } this.aviso('');
    const m = { t: 'comeca', set, nomes, seed: sorte(1 << 30) + 1, nivel: this.op_.nivel, mapa: this.op_.mapa, modo: camp ? FASE + this.op_.fase : this.op_.modo, id: (this.partida + 1) & 255 }; this.pistas = js.slice(); this.nomesPista = nomes; this.timesPista = times ? nomes.map((_, i) => set[i * 5 + 3]) : null; this.pistaHorda = horda; this.pistaFase = camp; this.contou = false; [...this.lig.values()].filter(g => g.j).forEach((g, i) => { g.lugar = i + 1; g.c.send({ ...m, eu: i + 1 }); }); for (const j of js) j.ok = 0; this.inicia({ ...m, eu: 0 }); this.avisa();
  }
  inicia(m) {
    this.partida = m.id | 0; this.jogando = true; this.nota = ''; this.fecha(); this.ex.StartOnline(this.dono, m.eu | 0, m.set.slice(0, MAX * 5).map(x => x | 0), m.nomes.map(limpa).join('\n'), m.seed | 0, m.nivel | 0, m.mapa | 0, m.modo | 0);
  }
  /// Dono: soma a vitória de quem ganhou. Quem saiu no meio virou bot, então conta como bot.
  conta(lugar) {
    if (this.contou || !this.dono) return; this.contou = true; if (this.pistaHorda) { const venceu = lugar < this.nomesPista.length; this.placar.partidas++; if (venceu) this.pistas.forEach(j => { if (this.jogadores.includes(j)) j.v = (j.v | 0) + 1; }); else this.placar.bots++; this.placar.ultimo = venceu ? 'A equipe' : this.pistaFase ? 'O chefão' : 'A horda'; if (venceu && this.pistaFase && this.op_.fase < this.nomes.fases.length - 1) this.op_.fase++; this.avisa(); return; } if (this.timesPista) { const t = this.timesPista[lugar]; this.placar.partidas++; let gente = 0; this.pistas.forEach((j, i) => { if (this.timesPista[i] === t && this.jogadores.includes(j)) { j.v = (j.v | 0) + 1; gente++; } }); if (!gente) this.placar.bots++; this.placar.ultimo = t ? 'Time vermelho' : 'Time azul'; this.avisa(); return; } const j = this.pistas[lugar], vivo = j && this.jogadores.includes(j); this.placar.partidas++; if (vivo) j.v = (j.v | 0) + 1; else this.placar.bots++; this.placar.ultimo = vivo ? j.nome : (this.nomesPista[lugar] || 'Um bot'); this.avisa();
  }
  /// Chamado a cada quadro: leva os pacotes do Core pros canais.
  rede(I, b, bulk, k) {
    if (this.jogando && I[27] >> 3 & 15) this.conta((I[27] >> 3 & 15) - 1);
    if (this.jogando && !(I[27] & 4)) { this.jogando = false; if (this.dono) this.avisa(); } const n = I[k++]; for (let i = 0; i < n; i++, k += 4) {
      const para = I[k], len = I[k + 3], d = new Uint8Array(len + 1); d[0] = this.partida & 255; d.set(new Uint8Array(b, bulk + I[k + 2], len), 1); const g = this.dono ? [...this.lig.values()].find(x => x.lugar === para) : this.lig.get(0); const ch = g && (I[k + 1] ? g.r : g.f); if (!ch || ch.readyState !== 'open') continue; if (!I[k + 1] && ch.bufferedAmount > 30000) continue; ch.send(d);
    }
  }
}
