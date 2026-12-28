// Sala online sem servidor próprio. O PeerJS só apresenta os navegadores; o jogo viaja direto entre eles.
// O dono da sala simula a partida. Mensagens da sala vão em JSON; as da partida em dois canais binários.
const VERSAO = 8, PREFIXO = 'deadly-cars-v8-', LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', MAX = 6, CORES = ['#ffb347', '#e8503c', '#5fb8f0', '#9ccc48', '#c88af0', '#50d8c0'];
const $ = id => document.getElementById(id);
const limpa = s => String(s || '').toUpperCase().replace(/[^A-Z0-9ÁÂÃÉÊÍÓÔÕÚÇ ]/g, '').trim().slice(0, 12);
const emTimes = modo => modo === 3 || modo === 4, HORDA = 5, CAMPANHA = 6, FASE = 100, DO_CARRO = 7, SORTEIO = 6;   // mesma ordem do GameApp
const inteiro = (v, a, b) => Math.max(a, Math.min(b, v | 0));

export class Sala {
  constructor(ex, op) {
    this.ex = ex; this.op = op; this.dentro = false; this.dono = false; this.lig = new Map(); this.partida = 0; this.jogando = false; this.eu = 0; this.op_ = { mapa: 0, nivel: 1, total: 6, modo: 1, fase: 0 }; this.placar = { bots: 0, partidas: 0, ultimo: '' };
    const [carros, esp, mapas, niveis, modos, fases] = ex.Lists().split('|').map(x => x.split(';')); this.nomes = { carros, esp, mapas, niveis }; const enche = (id, l) => $(id).replaceChildren(...l.map((x, i) => new Option(x, i))); enche('carro', carros); enche('especial', [...esp.slice(0, 6), 'SORTEIO', 'DO CARRO']); this.nomeProprio(); enche('mapa', mapas); enche('nivel', niveis); enche('modo', [...modos, 'CAMPANHA']); enche('fase', fases.map((f, i) => (i + 1) + '. ' + f));
    try { $('nome').value = localStorage.getItem('dc-nome') || ''; } catch { }
    $('criar').onclick = () => this.cria(); $('formEntrar').onsubmit = e => { e.preventDefault(); this.entra($('codigo').value); }; $('fechar').onclick = () => { this.sai(); this.fecha(); }; $('copiar').onclick = () => this.copia(); $('comecar').onclick = () => this.comeca();
    for (const id of ['carro', 'especial']) $(id).onchange = () => { this.nomeProprio(); this.euMesmo(); }; $('trocaTime').onclick = () => this.trocaTime(); for (const id of ['mapa', 'nivel', 'total', 'modo', 'fase']) $(id).onchange = () => { if (this.dono) { this.op_ = this.escolhas(); this.avisa(); } };
    setInterval(() => this.pulso(), 1500); addEventListener('pagehide', () => this.peer?.destroy());
  }
  escolhas() { return { mapa: +$('mapa').value, nivel: +$('nivel').value, total: +$('total').value, modo: +$('modo').value, fase: +$('fase').value }; }
  nomeProprio() { $('especial').options[DO_CARRO].textContent = this.nomes.esp[6 + +$('carro').value] + ' (do carro)'; }
  aviso(t) { $('aviso').textContent = t || ''; }
  abre(codigo) {
    const e = this.ex.Choice(); if (!this.dentro) { $('carro').value = e & 255; $('especial').value = (e >> 8) & 255; $('mapa').value = (e >> 16) & 255; $('nivel').value = (e >> 24) & 7; $('total').value = 6; $('modo').value = (e >> 27) & 7 || 1; $('fase').value = this.ex.NextStage(); } this.nomeProprio();
    $('sala').hidden = false; this.op.aoAbrir(); this.pinta(); if (codigo) { $('codigo').value = limpa(codigo).slice(0, 4); if ($('nome').value) this.entra($('codigo').value); else { this.aviso('Ponha seu nome e aperte Entrar.'); $('nome').focus(); } } else if (!this.dentro) $('nome').focus();
  }
  fecha() { $('sala').hidden = true; this.op.aoFechar(); }
  meuNome() { const n = limpa($('nome').value) || 'PILOTO ' + (1 + Math.floor(Math.random() * 98)); $('nome').value = n; try { localStorage.setItem('dc-nome', n); } catch { } return n; }
  novoPeer(id) {
    const o = { debug: 0 }; const s = new URLSearchParams(location.search).get('servidor'); if (s && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) Object.assign(o, { host: '127.0.0.1', port: +s, path: '/', secure: false }); return id ? new Peer(id, o) : new Peer(o);
  }
  ocupado(sim) { $('criar').disabled = sim; for (const b of $('formEntrar').querySelectorAll('button')) b.disabled = sim; }
  limpo() { clearTimeout(this.prazo); const p = this.peer; this.peer = null; this.lig.clear(); this.dentro = this.dono = this.jogando = false; this.jogadores = []; this.codigo = ''; this.ocupado(false); p?.destroy(); history.replaceState(null, '', this.url('')); }
  url(c) { const u = new URL(location.href); if (c) u.searchParams.set('sala', c); else u.searchParams.delete('sala'); return u.href; }
  copia() { const l = this.url(this.codigo); const ok = () => { $('copiar').textContent = 'Link copiado'; setTimeout(() => $('copiar').textContent = 'Copiar link de convite', 2000); }; (navigator.clipboard?.writeText(l) || Promise.reject()).then(ok, () => prompt('Copie o link:', l)); }

  // ------------------------------------------------------------------ entrar e sair
  cria(tent = 0) {
    const nome = this.meuNome(); this.limpo(); this.ocupado(true); this.aviso('Criando a sala...'); const c = Array.from(crypto.getRandomValues(new Uint32Array(4)), x => LETRAS[x % LETRAS.length]).join(''); const p = this.peer = this.novoPeer(PREFIXO + c); this.prazo = setTimeout(() => { if (!this.dentro) { this.limpo(); this.pinta(); this.aviso('O serviço que apresenta os jogadores não respondeu. Tente de novo.'); } }, 15000);
    p.on('open', () => { if (this.peer !== p || this.dentro) return; clearTimeout(this.prazo); this.dentro = this.dono = true; this.codigo = c; this.eu = 0; this.op_ = this.escolhas(); this.placar = { bots: 0, partidas: 0, ultimo: '' }; this.jogadores = [{ nome, carro: +$('carro').value, esp: +$('especial').value, v: 0, time: 0, pin: this.ex.Paint() }]; this.ocupado(false); history.replaceState(null, '', this.url(c)); this.aviso(''); this.pinta(); });
    p.on('error', e => { if (this.peer !== p) return; if (e.type === 'unavailable-id' && tent < 4) return this.cria(tent + 1); if (!this.dentro) { this.limpo(); this.pinta(); this.aviso('Não deu pra criar a sala. Confira a internet e tente de novo.'); } });
    // cair do serviço não derruba quem já está ligado; só impede gente nova, então religa
    p.on('disconnected', () => { if (this.peer === p && !p.destroyed) setTimeout(() => { if (this.peer === p && !p.destroyed && p.disconnected) p.reconnect(); }, 2000); });
    p.on('connection', c2 => this.recebe(c2));
  }
  entra(cod) {
    cod = limpa(cod).replace(/[^A-Z]/g, '').slice(0, 4); if (cod.length < 4) { this.aviso('O código tem 4 letras.'); return; } const nome = this.meuNome(); this.limpo(); this.ocupado(true); this.aviso('Entrando na sala ' + cod + '...'); const p = this.peer = this.novoPeer();
    const falha = t => { if (this.peer !== p) return; const jogava = this.jogando; this.limpo(); if (jogava) this.ex.EndOnline(); this.abre(); this.aviso(t); }; this.prazo = setTimeout(() => { if (!this.dentro) falha('Não consegui ligar com o dono da sala. A rede de um de vocês pode estar bloqueando a conexão direta.'); }, 20000);
    p.on('error', e => { if (!this.dentro) falha(e.type === 'peer-unavailable' ? 'Não existe sala com esse código agora.' : 'Não deu pra entrar. Confira a internet e tente de novo.'); });
    p.on('open', () => { if (this.peer !== p || this.lig.size) return; const c = p.connect(PREFIXO + cod, { reliable: true, serialization: 'json' }); const g = this.canais(c, -1); this.lig.set(0, g); c.on('open', () => { g.abre(); g.visto = performance.now(); c.send({ t: 'oi', v: VERSAO, nome, carro: +$('carro').value, esp: +$('especial').value, pin: this.ex.Paint() }); });
      c.on('data', m => { g.visto = performance.now(); if (m.t === 'nao') falha(m.motivo === 'cheia' ? 'A sala está cheia.' : 'Sua página está numa versão diferente da do dono. Vocês dois recarreguem a página.'); else if (m.t === 'sala') { clearTimeout(this.prazo); const novo = !this.dentro; this.dentro = true; this.codigo = cod; this.jogadores = m.jogadores.slice(0, MAX); this.eu = m.eu | 0; this.op_ = m.op; this.placar = m.placar; this.donoJoga = m.jogando; if (novo) { this.ocupado(false); history.replaceState(null, '', this.url(cod)); this.aviso(m.jogando ? 'Tem uma partida rolando. Você entra na próxima.' : ''); } else if (!m.jogando && $('aviso').textContent.startsWith('Tem uma')) this.aviso(''); this.pinta(); } else if (m.t === 'comeca') this.inicia(m); });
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
    c.on('data', m => { g.visto = performance.now(); if (m.t === 'oi') { if (m.v !== VERSAO) { c.send({ t: 'nao', motivo: 'versao' }); return; } if (this.lig.size >= MAX - 1 || g.j) return; g.j = { nome: limpa(m.nome) || 'PILOTO', carro: inteiro(m.carro, 0, this.nomes.carros.length - 1), esp: inteiro(m.esp, 0, 7), v: 0, time: this.menorTime(), pin: inteiro(m.pin, 0, 9) }; this.lig.set(c.connectionId, g); this.avisa(); } else if (m.t === 'eu' && g.j) { g.j.carro = inteiro(m.carro, 0, this.nomes.carros.length - 1); g.j.esp = inteiro(m.esp, 0, 7); g.j.time = inteiro(m.time, 0, 1); this.avisa(); } });
    const fora = g.falha = () => { if (this.lig.get(c.connectionId) !== g) return; this.lig.delete(c.connectionId); if (this.jogando && g.lugar > 0) this.ex.NetDrop(g.lugar); c.close(); this.avisa(); }; c.on('close', fora); c.on('error', fora);
  }
  pulso() { if (!this.dentro) return; const t = performance.now(); for (const g of [...this.lig.values()]) { if (g.c.open) g.c.send({ t: 'p' }); if (t - g.visto > 12000) g.falha?.(); } }

  // ------------------------------------------------------------------ sala
  euMesmo() { const carro = +$('carro').value, esp = +$('especial').value; if (this.dono) { Object.assign(this.jogadores[0], { carro, esp }); this.avisa(); } else if (this.dentro) this.lig.get(0)?.c.send({ t: 'eu', carro, esp, time: this.jogadores[this.eu]?.time | 0 }); }
  trocaTime() { const j = this.jogadores[this.eu]; if (!j) return; j.time = j.time ? 0 : 1; this.euMesmo(); this.pinta(); }
  menorTime() { const n = this.jogadores.filter(j => j.time).length; return n * 2 < this.jogadores.length ? 1 : 0; }
  avisa() {
    if (!this.dono) return; const gs = [...this.lig.values()].filter(g => g.j); this.jogadores = [this.jogadores[0], ...gs.map(g => g.j)]; gs.forEach((g, i) => { if (g.c.open) g.c.send({ t: 'sala', jogadores: this.jogadores, eu: i + 1, op: this.op_, placar: this.placar, jogando: this.jogando }); }); this.pinta();
  }
  pinta() {
    const d = this.dentro; $('entrada').hidden = d; $('dentro').hidden = !d; $('fechar').textContent = d ? 'Sair da sala' : 'Voltar ao menu'; if (!d) return; $('codigoSala').textContent = this.codigo; const js = this.jogadores || []; $('conta').textContent = js.length + ' de ' + MAX; const pl = this.placar || { bots: 0, partidas: 0 }, topo = Math.max(0, ...js.map(j => j.v | 0)); $('vit').hidden = !pl.partidas;
    $('ultimo').hidden = !pl.partidas; $('ultimo').textContent = pl.partidas ? (pl.ultimo + ' ganhou a última. ') + (pl.partidas === 1 ? '1 partida' : pl.partidas + ' partidas') + (pl.bots ? ', ' + pl.bots + (pl.bots === 1 ? ' vencida' : ' vencidas') + ' por bots.' : '.') : '';
    const times = emTimes(this.op_.modo); $('trocaTime').hidden = !times; const li = js.map((j, i) => { const l = document.createElement('li'), a = document.createElement('b'), s = document.createElement('span'); l.style.setProperty('--cor', times ? (j.time ? '#e8503c' : '#5fb8f0') : CORES[i]); a.textContent = j.nome + (i === this.eu ? ' (você)' : i === 0 ? ' (dono)' : ''); s.textContent = (times ? (j.time ? 'time vermelho, ' : 'time azul, ') : '') + (this.nomes.carros[j.carro] || ''); l.append(a, s); if (pl.partidas) { const v = document.createElement('i'); v.textContent = j.v | 0; v.title = 'Vitórias nesta sala'; if (j.v > 0 && j.v === topo) l.className = 'lider'; l.append(v); } return l; }); const camp = this.op_.modo === CAMPANHA, horda = camp || this.op_.modo === HORDA; for (const [id, some] of [['total', horda], ['mapa', camp], ['nivel', camp], ['fase', !camp]]) $(id).closest('label').hidden = some; const bots = camp ? 0 : horda ? (js.length < 2 ? 1 : 0) : Math.max(0, this.op_.total - js.length); if (bots) { const l = document.createElement('li'); l.className = 'vaga'; l.textContent = horda ? 'Mais 1 aliado bot' : bots === 1 ? 'Mais 1 bot' : 'Mais ' + bots + ' bots'; li.push(l); } $('lista').replaceChildren(...li);
    for (const id of ['mapa', 'nivel', 'total', 'modo', 'fase']) { $(id).disabled = !this.dono; $(id).value = this.op_[id]; } $('comecar').hidden = !this.dono; $('comecar').disabled = !horda && Math.max(js.length, this.op_.total) < 2; $('espera').hidden = this.dono; $('espera').textContent = this.donoJoga ? 'Partida em andamento. Você entra na próxima.' : 'Esperando o dono da sala começar.';
  }

  // ------------------------------------------------------------------ partida
  comeca() {
    if (!this.dono) return; const js = this.jogadores, camp = this.op_.modo === CAMPANHA, horda = camp || this.op_.modo === HORDA, total = camp ? js.length : horda ? Math.max(2, js.length) : Math.max(js.length, this.op_.total), times = emTimes(this.op_.modo), sorte = n => crypto.getRandomValues(new Uint32Array(1))[0] % n, set = [], nomes = []; let livres = this.nomes.carros.map((_, i) => i).filter(i => !js.some(j => j.carro === i));
    // bots completam o time que tiver menos gente
    const gente = [0, 0]; if (times) for (const j of js) gente[j.time | 0]++; const vaga = () => { const t = gente[0] <= gente[1] ? 0 : 1; gente[t]++; return t; };
    for (let i = 0; i < total; i++) { const j = js[i]; if (j) { const e = j.esp === SORTEIO ? sorte(7) : j.esp; set.push(j.carro, e >= 6 ? 6 + j.carro : e, 0, times ? j.time | 0 : 0, j.pin | 0); nomes.push(j.nome); } else { if (!livres.length) livres = this.nomes.carros.map((_, k) => k); const c = livres.splice(sorte(livres.length), 1)[0]; set.push(c, sorte(10) < 6 ? 6 + c : sorte(6), 1, times ? vaga() : 0, 0); nomes.push('BOT ' + this.nomes.carros[c]); } }
    if (times && !(gente[0] && gente[1])) { this.aviso('Os dois times precisam de alguém. Troque de time ou ponha mais carros.'); return; } this.aviso('');
    const m = { t: 'comeca', set, nomes, seed: sorte(1 << 30) + 1, nivel: this.op_.nivel, mapa: this.op_.mapa, modo: camp ? FASE + this.op_.fase : this.op_.modo, id: (this.partida + 1) & 255 }; this.pistas = js.slice(); this.nomesPista = nomes; this.timesPista = times ? nomes.map((_, i) => set[i * 5 + 3]) : null; this.pistaHorda = horda; this.pistaFase = camp; this.contou = false; [...this.lig.values()].filter(g => g.j).forEach((g, i) => { g.lugar = i + 1; g.c.send({ ...m, eu: i + 1 }); }); this.inicia({ ...m, eu: 0 }); this.avisa();
  }
  inicia(m) {
    this.partida = m.id | 0; this.jogando = true; this.fecha(); this.aviso(''); this.ex.StartOnline(this.dono, m.eu | 0, m.set.slice(0, MAX * 5).map(x => x | 0), m.nomes.map(limpa).join('\n'), m.seed | 0, m.nivel | 0, m.mapa | 0, m.modo | 0);
  }
  /// Dono: soma a vitória de quem ganhou. Quem saiu no meio virou bot, então conta como bot.
  conta(lugar) {
    if (this.contou || !this.dono) return; this.contou = true; if (this.pistaHorda) { const venceu = lugar < this.nomesPista.length; this.placar.partidas++; if (venceu) this.pistas.forEach(j => { if (this.jogadores.includes(j)) j.v = (j.v | 0) + 1; }); else this.placar.bots++; this.placar.ultimo = venceu ? 'A equipe' : this.pistaFase ? 'O chefão' : 'A horda'; if (venceu && this.pistaFase && this.op_.fase < $('fase').options.length - 1) this.op_.fase++; this.avisa(); return; } if (this.timesPista) { const t = this.timesPista[lugar]; this.placar.partidas++; let gente = 0; this.pistas.forEach((j, i) => { if (this.timesPista[i] === t && this.jogadores.includes(j)) { j.v = (j.v | 0) + 1; gente++; } }); if (!gente) this.placar.bots++; this.placar.ultimo = t ? 'Time vermelho' : 'Time azul'; this.avisa(); return; } const j = this.pistas[lugar], vivo = j && this.jogadores.includes(j); this.placar.partidas++; if (vivo) j.v = (j.v | 0) + 1; else this.placar.bots++; this.placar.ultimo = vivo ? j.nome : (this.nomesPista[lugar] || 'Um bot'); this.avisa();
  }
  /// Chamado a cada quadro: leva os pacotes do Core pros canais.
  rede(I, b, bulk, k) {
    if (this.jogando && I[27] >> 3 & 15) this.conta((I[27] >> 3 & 15) - 1);
    if (this.jogando && !(I[27] & 4)) { this.jogando = false; if (this.dono) this.avisa(); } const n = I[k++]; for (let i = 0; i < n; i++, k += 4) {
      const para = I[k], len = I[k + 3], d = new Uint8Array(len + 1); d[0] = this.partida & 255; d.set(new Uint8Array(b, bulk + I[k + 2], len), 1); const g = this.dono ? [...this.lig.values()].find(x => x.lugar === para) : this.lig.get(0); const ch = g && (I[k + 1] ? g.r : g.f); if (!ch || ch.readyState !== 'open') continue; if (!I[k + 1] && ch.bufferedAmount > 30000) continue; ch.send(d);
    }
  }
}
