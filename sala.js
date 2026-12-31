// Sala online sem servidor próprio. O PeerJS só apresenta os navegadores; o jogo viaja direto entre eles.
// O dono da sala simula a partida. Mensagens da sala vão em JSON; as da partida em dois canais binários.
// Se o dono cai, os outros combinam sozinhos quem assume: a sala muda de endereço (código-1, código-2...) e o novo
// dono continua a partida da cópia que já tinha. Quem só perdeu a internet por uns segundos religa e pega o carro de volta.
// A tela de dentro da sala é desenhada pelo jogo (Lobby.cs); aqui no HTML fica só a entrada: nome e código.
const VERSAO = 28, PREFIXO = 'deadly-cars-v28-', LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', MAX = 6;
const $ = id => document.getElementById(id);
const limpa = s => String(s || '').toUpperCase().replace(/[^A-Z0-9ÁÂÃÉÊÍÓÔÕÚÇ ]/g, '').trim().slice(0, 12);
const emTimes = modo => modo === 3 || modo === 4, HORDA = 5, CAMPANHA = 7, FASE = 100, ESPECIAL = 6;   // mesma ordem do GameApp
const inteiro = (v, a, b) => Math.max(a, Math.min(b, v | 0)), espera = ms => new Promise(ok => setTimeout(ok, ms)), agora = () => performance.now();
const CASAS = 4, casa = (cod, g) => PREFIXO + cod + (g ? '-' + g : '');

export class Sala {
  constructor(ex, op) {
    this.ex = ex; this.op = op; this.dentro = false; this.dono = false; this.lig = new Map(); this.partida = 0; this.jogando = false; this.eu = 0; this.ger = 0; this.antes = -1; this.lugar = 0; this.pistas = []; this.saidos = []; this.velhos = []; this.chave = Array.from(crypto.getRandomValues(new Uint32Array(2)), x => x.toString(36)).join(''); this.op_ = { mapa: 0, nivel: 1, total: 6, modo: 1, fase: 0 }; this.placar = { bots: 0, partidas: 0, ultimo: '' };
    const [carros, , mapas, , modos, fases] = ex.Lists().split('|').map(x => x.split(';')); this.nomes = { carros, mapas, modos, fases };
    try { $('nome').value = localStorage.getItem('dc-nome') || ''; } catch { }
    $('criar').onclick = () => this.cria(); $('formEntrar').onsubmit = e => { e.preventDefault(); this.entra($('codigo').value); }; $('fechar').onclick = () => { this.sai(); this.fecha(); };
    setInterval(() => this.pulso(), 1500); addEventListener('pagehide', () => { this.tchau(); this.peer?.destroy(); this.porta?.destroy(); });
  }
  /// Carro e pintura são os do jogo; as regras começam pelas últimas usadas no menu.
  eu_() { return { carro: this.ex.Choice() & 255, pin: this.ex.Paint() }; }
  escolhas() { const e = this.ex.Choice(); return { mapa: (e >> 16) & 255, nivel: (e >> 24) & 7, total: 6, modo: (e >> 27) & 7 || 1, fase: this.ex.NextStage() }; }
  aviso(t) { this.nota = t || ''; $('aviso').textContent = window.dcT(this.nota); if (this.dentro) this.pinta(); }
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
  /// Avisa que está saindo de propósito: ninguém fica esperando voltar.
  tchau() { for (const g of this.lig.values()) try { if (g.c.open) g.c.send({ t: 'tchau' }); } catch { } }
  limpo() { clearTimeout(this.prazo); const p = this.peer, q = this.porta; this.peer = this.porta = this.religando = this.procurando = null; this.ger = 0; this.antes = -1; this.saidos = []; this.velhos = []; this.lig.clear(); this.dentro = this.dono = this.jogando = false; this.donoJoga = false; this.jogadores = []; this.ex.CloseLobby(); this.codigo = ''; this.ocupado(false); q?.destroy(); if (p) setTimeout(() => p.destroy(), 300); history.replaceState(null, '', this.url('')); }
  url(c) { const u = new URL(location.href); if (c) u.searchParams.set('sala', c); else u.searchParams.delete('sala'); return u.href; }
  copia() { const l = this.url(this.codigo); (navigator.clipboard?.writeText(l) || Promise.reject()).catch(() => prompt(window.dcT('Copie o link:'), l)); }

  // ------------------------------------------------------------------ entrar e sair
  cria(tent = 0) {
    const nome = this.meuNome(); this.limpo(); this.ocupado(true); this.aviso('Criando a sala...'); const c = Array.from(crypto.getRandomValues(new Uint32Array(4)), x => LETRAS[x % LETRAS.length]).join(''); const p = this.peer = this.novoPeer(PREFIXO + c); this.prazo = setTimeout(() => { if (!this.dentro) { this.limpo(); this.pinta(); this.aviso('O serviço que apresenta os jogadores não respondeu. Tente de novo.'); } }, 15000);
    p.on('open', () => { if (this.peer !== p || this.dentro) return; clearTimeout(this.prazo); this.dentro = this.dono = true; this.codigo = c; this.eu = 0; this.op_ = this.escolhas(); this.placar = { bots: 0, partidas: 0, ultimo: '' }; this.jogadores = [{ nome, ...this.eu_(), v: 0, time: 0 }]; this.ocupado(false); history.replaceState(null, '', this.url(c)); this.aviso(''); this.pinta(); });
    p.on('error', e => { if (this.peer !== p) return; if (e.type === 'unavailable-id' && tent < 4) return this.cria(tent + 1); if (!this.dentro) { this.limpo(); this.pinta(); this.aviso('Não deu pra criar a sala. Confira a internet e tente de novo.'); } });
    this.atende(p);
  }
  /// Fica disponível pra receber gente. Cair do serviço não derruba quem já está ligado; só impede gente nova, então religa.
  atende(p) {
    p.on('disconnected', () => { const meu = () => this.peer === p || this.porta === p; if (meu() && !p.destroyed) setTimeout(() => { if (meu() && !p.destroyed && p.disconnected) p.reconnect(); }, 2000); });
    p.on('connection', c => this.recebe(c));
  }
  /// Um Peer já aberto (com o endereço pedido, se houver), ou nulo se não deu.
  async pronto(id, ms = 6000) {
    const p = this.novoPeer(id); const ok = await new Promise(diz => { p.on('open', () => diz(true)); p.on('error', e => { if (e.type !== 'peer-unavailable') diz(false); }); setTimeout(() => diz(false), ms); }); if (!ok) { p.destroy(); return null; } return p;
  }
  /// Liga no endereço e se apresenta. Devolve a resposta do dono, ou nulo se lá não tem ninguém.
  liga(p, id, oi, ms) {
    return new Promise(diz => {
      const c = p.connect(id, { reliable: true, serialization: 'json' }), g = this.canais(c, -1); let fim = false, fila = null; const da = x => { if (fim) return; fim = true; clearTimeout(t); p.off('error', erro); if (!x) c.close(); diz(x); }, t = setTimeout(() => da(null), ms);
      const erro = e => { if (e.type === 'peer-unavailable' && String(e.message).trim().endsWith(id)) da(null); }; p.on('error', erro); c.on('open', () => { g.abre(); g.visto = agora(); c.send(oi); }); c.on('close', () => da(null)); c.on('error', () => da(null));
      c.on('data', m => { g.visto = agora(); if (!fim) { if (m.t === 'nao' || m.t === 'sala') { if (m.t === 'nao') { da({ nao: m.motivo }); c.close(); } else da(fila = { g, msgs: [m] }); } return; } if (this.lig.get(0) === g) this.ouve(g, m); else fila?.msgs.push(m); });
    });
  }
  /// Quem responder primeiro serve; se o outro também responder, desliga.
  primeiro(ps) { return new Promise(diz => { let n = ps.length, achou = false; for (const q of ps) q.then(x => { if (x?.g) { if (achou) x.g.c.close(); else { achou = true; diz(x); } } if (!--n && !achou) diz(null); }); }); }
  /// Passa a ser convidado de quem respondeu.
  adota(x) { for (const m of x.msgs) this.ouve(x.g, m); return x.msgs.filter(m => m.t === 'sala').pop(); }
  async entra(cod) {
    cod = limpa(cod).replace(/[^A-Z]/g, '').slice(0, 4); if (cod.length < 4) { this.aviso('O código tem 4 letras.'); return; } const nome = this.meuNome(); this.limpo(); this.ocupado(true); this.aviso('Entrando na sala ' + cod + '...'); const vez = this.tentativa = {};
    const falha = t => { this.limpo(); this.abre(); this.aviso(t); }; const p = await this.pronto(null, 12000); if (this.tentativa !== vez || this.dentro) { p?.destroy(); return; } if (!p) return falha('Não deu pra entrar. Confira a internet e tente de novo.'); this.peer = p;
    // o endereço normal primeiro; se o dono mudou há pouco, a sala pode estar num dos outros
    const oi = { t: 'oi', v: VERSAO, nome, chave: this.chave, ...this.eu_() }; let x = await this.liga(p, casa(cod, 0), oi, 9000); for (let g = 1; !x && g <= CASAS && this.tentativa === vez; g++) x = await this.liga(p, casa(cod, g), oi, 5000);
    if (this.tentativa !== vez || this.peer !== p) return; if (!x) return falha('Não encontrei essa sala. Confira o código. Se estiver certo, a rede de um de vocês pode estar bloqueando a conexão direta.'); if (x.nao) return falha(x.nao === 'cheia' ? 'A sala está cheia.' : 'Sua página está numa versão diferente da do dono. Vocês dois recarreguem a página.'); this.adota(x);
  }
  /// Convidado: tudo que chega do dono da sala.
  ouve(g, m) {
    if (m.t === 'sala') {
      const novo = !this.dentro; this.lig.set(0, g); g.falha = certeza => { if (this.lig.get(0) === g) this.religa(certeza); }; if (novo) g.c.on('close', () => g.falha(false)); else if (!g.ligado) g.c.on('close', () => g.falha(false)); g.ligado = true;
      this.dentro = true; this.codigo = m.codigo; this.ger = m.ger | 0; this.jogadores = m.jogadores.slice(0, MAX); this.eu = m.eu | 0; this.op_ = m.op; this.placar = m.placar; this.donoJoga = m.jogando; if (novo) { this.ocupado(false); history.replaceState(null, '', this.url(m.codigo)); this.aviso(''); } this.pinta();
    } else if (m.t === 'comeca') this.inicia(m); else if (m.t === 'tchau') g.falha(true);
  }

  // ------------------------------------------------------------------ dono caiu, ou a internet piscou
  recado(t) { this.nota = t; if (this.jogando) this.ex.NetNote(limpa(t.toUpperCase())); this.pinta(); }
  /// certeza: o dono avisou que saiu. Sem ela, primeiro tenta voltar pra ele mesmo.
  async religa(certeza) {
    if (this.religando || !this.dentro || this.dono) return; const minha = this.religando = {}, vale = () => this.religando === minha; const velho = this.peer; this.lig.clear(); setTimeout(() => velho?.destroy(), 200); this.recado(certeza ? 'O DONO SAIU. TROCANDO DE DONO' : 'CONEXÃO CAIU. RELIGANDO');
    const t0 = agora(), prox = this.ger % CASAS + 1, vez = Math.max(0, this.eu - 1), eu = this.jogadores[this.eu] || {}, oi = { t: 'oi', volta: 1, v: VERSAO, nome: eu.nome, carro: eu.carro, pin: eu.pin, time: eu.time, eu: this.eu, chave: this.chave, lugar: this.jogando ? this.lugar : -1, partida: this.partida }; let p = null;
    while (vale() && agora() - t0 < 45000) {
      if (!p || p.destroyed || p.disconnected) { p?.destroy(); p = await this.pronto(null, 5000); if (!p) { await espera(800); continue; } } if (!vale()) break;
      const x = await this.primeiro((certeza ? [prox] : [this.ger, prox]).map(g => this.liga(p, casa(this.codigo, g), oi, 2600))); if (!vale()) break;
      if (x) { this.religando = null; this.peer = p; this.nota = ''; this.depois(this.adota(x)); return; }
      // ninguém respondeu: assume na ordem da lista, pra não aparecerem dois donos
      if (agora() - t0 > (certeza ? 0 : 3200) + vez * 4500) { const n = await this.pronto(casa(this.codigo, prox), 5000); if (!vale()) { n?.destroy(); break; } if (n) { p.destroy(); this.assume(n, prox, certeza ? -1 : this.ger); return; } }
      await espera(350);
    }
    p?.destroy(); if (!vale()) return; const jogava = this.jogando; this.limpo(); if (jogava) this.ex.EndOnline(); this.abre(); this.aviso('A conexão caiu e não consegui voltar pra sala.');
  }
  /// Religou. Se a partida ainda é a mesma, segue nela; senão volta pra sala.
  depois(m) { if (!this.jogando) { this.pinta(); return; } if (m.jogando && m.partida === (this.partida & 255) && m.lugar === this.lugar) this.ex.NetResume(); else { this.jogando = false; this.ex.EndOnline(); this.pinta(); } }
  /// Este jogador vira o dono.
  assume(p, ger, antes) {
    this.antes = antes; this.religando = null; this.peer = p; this.ger = ger; this.dono = true; this.donoJoga = false; this.lig = new Map(); const eu = this.jogadores[this.eu]; this.velhos = this.jogadores.map((j, i) => ({ j, i })).filter(x => x.i && x.i !== this.eu); eu.ok = 0; this.jogadores = [eu]; this.eu = 0; this.nota = 'O dono saiu. Agora a sala é sua.'; this.atende(p);
    if (this.jogando) { this.pistas = []; this.pistas[this.lugar] = eu; this.ex.NetPromote(); } this.avisa(); this.reabre(); if (antes >= 0) setTimeout(() => { if (this.peer === p && !this.lig.size) this.procura(); }, 1500);
  }
  /// O endereço normal da sala continua preso ao dono antigo por um tempo. Quando soltar, fica com o novo: assim o link de antes volta a valer.
  async reabre() { while (this.dono && this.dentro && this.ger && !this.porta) { const p = this.peer, q = await this.pronto(casa(this.codigo, 0), 8000); if (this.peer !== p || !this.dono) { q?.destroy(); return; } if (q) { this.porta = q; this.atende(q); return; } await espera(8000); } }
  /// O dono está sozinho de repente: talvez quem caiu foi ele, e a sala seguiu com outro (ou com o dono de antes). Procura por ela e entra de volta.
  async procura() {
    if (this.procurando || !this.dono) return; const minha = this.procurando = {}, vale = () => this.procurando === minha && this.dono && !this.lig.size; const prox = this.ger % CASAS + 1, eu = this.jogadores[0], oi = { t: 'oi', volta: 1, v: VERSAO, nome: eu.nome, carro: eu.carro, pin: eu.pin, time: eu.time, eu: 0, v0: eu.v, chave: this.chave, lugar: this.jogando ? this.lugar : -1, partida: this.partida }; let p = null;
    for (const t0 = agora(); vale() && agora() - t0 < 25000; await espera(700 + Math.random() * 1300)) {
      if (!p || p.destroyed || p.disconnected) { p?.destroy(); p = await this.pronto(null, 5000); if (!p) continue; } if (!vale()) break; const x = await this.primeiro([prox, ...(this.antes >= 0 ? [this.antes] : [])].map(g => this.liga(p, casa(this.codigo, g), oi, 2600))); if (!x) continue; if (!vale()) { x.g.c.close(); break; }
      const velho = this.peer; this.porta?.destroy(); this.porta = null; this.procurando = null; this.dono = false; this.peer = p; setTimeout(() => velho?.destroy(), 200); if (this.jogando) this.ex.NetDemote(); this.nota = ''; this.depois(this.adota(x)); return;
    }
    p?.destroy(); if (this.procurando === minha) this.procurando = null;
  }
  sai() { this.tchau(); this.limpo(); this.pinta(); this.aviso(''); }

  /// Dois canais extras na mesma conexão: um que não espera pacote perdido (posições) e um garantido (eventos).
  canais(c, de) {
    const g = { c, de, visto: agora(), abre: () => {
      const pc = c.peerConnection; g.f = pc.createDataChannel('f', { negotiated: true, id: 100, ordered: false, maxRetransmits: 0 }); g.r = pc.createDataChannel('r', { negotiated: true, id: 101, ordered: true }); for (const ch of [g.f, g.r]) { ch.binaryType = 'arraybuffer'; ch.onmessage = e => { g.visto = agora(); const d = new Uint8Array(e.data); if (this.jogando && d[0] === (this.partida & 255)) this.ex.NetReceive(g.lugar ?? 0, d.subarray(1)); }; }
    } }; return g;
  }
  recebe(c) {
    const g = this.canais(c, 0); c.on('open', () => { g.abre(); if (this.lig.size >= MAX - 1) { c.send({ t: 'nao', motivo: 'cheia' }); setTimeout(() => c.close(), 500); } });
    c.on('data', m => {
      g.visto = agora(); if (m.t === 'tchau') { fora(true); return; } if (m.t === 'eu' && g.j) { const k = inteiro(m.carro, 0, this.nomes.carros.length - 1); if (!this.jogadores.some(j => j !== g.j && j.carro === k)) g.j.carro = k; g.j.pin = inteiro(m.pin, 0, 9); g.j.time = inteiro(m.time, 0, 1); g.j.ok = m.ok ? 1 : 0; this.avisa(); return; }
      if (m.t !== 'oi' || g.j) return; if (m.v !== VERSAO) { c.send({ t: 'nao', motivo: 'versao' }); return; } const chave = String(m.chave || '').slice(0, 40);
      // a mesma pessoa religando antes de eu notar que ela tinha caído
      const antiga = [...this.lig.values()].find(x => x.chave && x.chave === chave); if (antiga) antiga.falha(); if (this.lig.size >= MAX - 1) { c.send({ t: 'nao', motivo: 'cheia' }); return; }
      const carro = inteiro(m.carro, 0, this.nomes.carros.length - 1), k = m.volta ? this.saidos.findIndex(x => x.chave === chave) : -1, saiu = k >= 0 ? this.saidos.splice(k, 1)[0].j : null, h = m.volta && !saiu ? this.velhos.findIndex(x => x.i === m.eu && x.j.nome === limpa(m.nome)) : -1, velho = h >= 0 ? this.velhos.splice(h, 1)[0].j : null;
      g.chave = chave; g.j = saiu || velho || { nome: limpa(m.nome) || 'PILOTO', v: inteiro(m.v0, 0, 999), time: m.volta ? inteiro(m.time, 0, 1) : this.menorTime(), pin: inteiro(m.pin, 0, 9) }; g.j.ok = 0; g.j.carro = this.livre(carro);
      const l = m.lugar | 0; if (m.volta && this.jogando && l >= 0 && l < this.gente && l !== this.lugar && m.partida === this.partida && ![...this.lig.values()].some(x => x.lugar === l)) { g.lugar = l; this.pistas[l] = g.j; this.ex.NetRejoin(l); }
      this.lig.set(c.connectionId, g); this.avisa();
    });
    // de: saiu de propósito. Senão guarda o lugar, porque pode religar
    const fora = g.falha = de => { if (this.lig.get(c.connectionId) !== g) return; this.lig.delete(c.connectionId); if (this.jogando && g.lugar >= 0) this.ex.NetDrop(g.lugar); if (de !== true && g.j) { this.saidos.push({ chave: g.chave, j: g.j }); if (this.saidos.length > 12) this.saidos.shift(); } c.close(); this.avisa(); if (de !== true && !this.lig.size) this.procura(); }; c.on('close', () => fora()); c.on('error', () => fora());
  }
  pulso() { if (!this.dentro) return; const t = agora(), parou = t - (this.ultimo || t) > 4000; this.ultimo = t; for (const g of [...this.lig.values()]) { if (g.c.open) g.c.send({ t: 'p' }); if (parou) g.visto = Math.max(g.visto, t - 4000); else if (t - g.visto > (this.jogando ? 5000 : 12000)) g.falha?.(); } }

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
    if (!this.dono) return; const gs = [...this.lig.values()].filter(g => g.j); this.jogadores = [this.jogadores[0], ...gs.map(g => g.j)]; gs.forEach((g, i) => { if (g.c.open) g.c.send({ t: 'sala', codigo: this.codigo, ger: this.ger, lugar: g.lugar ?? -1, partida: this.partida & 255, jogadores: this.jogadores, eu: i + 1, op: this.op_, placar: this.placar, jogando: this.jogando }); }); this.pinta();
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
    const m = { t: 'comeca', set, nomes, seed: sorte(1 << 30) + 1, nivel: this.op_.nivel, mapa: this.op_.mapa, modo: camp ? FASE + this.op_.fase : this.op_.modo, id: (this.partida + 1) & 255 }; this.pistas = js.slice(); [...this.lig.values()].filter(g => g.j).forEach((g, i) => { g.lugar = i + 1; g.c.send({ ...m, eu: i + 1 }); }); for (const j of js) j.ok = 0; this.inicia({ ...m, eu: 0 }); this.avisa();
  }
  inicia(m) {
    this.partida = m.id | 0; this.jogando = true; this.lugar = m.eu | 0; this.contou = false; const n = m.nomes.length; this.nomesPista = m.nomes; this.pistaFase = m.modo >= FASE; this.pistaHorda = this.pistaFase || m.modo === HORDA; this.timesPista = emTimes(m.modo) ? m.nomes.map((_, i) => m.set[i * 5 + 3]) : null; this.gente = 0; for (let i = 0; i < n; i++) if (!m.set[i * 5 + 2]) this.gente = i + 1; for (const g of this.lig.values()) if (!this.dono) g.lugar = undefined; this.nota = ''; this.fecha(); this.ex.StartOnline(this.dono, m.eu | 0, m.set.slice(0, MAX * 5).map(x => x | 0), m.nomes.map(limpa).join('\n'), m.seed | 0, m.nivel | 0, m.mapa | 0, m.modo | 0);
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
