// Liga o jogo (WebAssembly) à tela, ao som e aos controles. A sala online fica em sala.js.
import { dotnet } from './_framework/dotnet.js';
import { Video } from './video.js?v=7b0abdcf';
import { Som } from './som.js?v=7b0abdcf';
import { Controles } from './controles.js?v=7b0abdcf';
import { Sala } from './sala.js?v=7b0abdcf';
import { Toque } from './toque.js?v=7b0abdcf';
import { abriu, joga } from './conta.js?v=7b0abdcf';
const T = window.dcT;

const $ = id => document.getElementById(id);
const barra = $('cargaBarra'), texto = $('cargaTexto');
const respira = () => new Promise(r => setTimeout(r));

// Porta de entrada: o navegador só solta o som e a tela cheia depois de um toque, clique ou tecla de verdade. Botão de controle não vale pra ele.
const porta = (caixa, dedo, entra) => new Promise(ok => {
  if (navigator.webdriver && !location.hash.includes('porta')) return ok();
  const diz = (a, b) => { texto.textContent = T(a); const s = document.createElement('small'); s.textContent = T(b); texto.append(s); }; barra.style.width = '100%'; caixa.classList.add('pronto');
  if (dedo) diz('Toque na tela pra começar', 'O toque liga o som e a tela cheia'); else diz('Clique ou aperte uma tecla pra começar', 'Isso liga o som do jogo');
  let fim = false, antes = true, avisou = 0; const sai = () => { if (fim) return; fim = true; removeEventListener('pointerup', vai); removeEventListener('keydown', vai); ok(); }, vai = e => { if (e.type === 'keydown' && (e.repeat || /^(Alt|Control|Shift|Meta|Escape|F\d)/.test(e.key))) return; entra(); sai(); };
  addEventListener('pointerup', vai); addEventListener('keydown', vai);
  const olha = () => { if (fim) return; requestAnimationFrame(olha); const on = [...(navigator.getGamepads?.() ?? [])].some(g => g?.buttons.some(b => b.pressed)); if (on && !antes) { if (!avisou) { avisou = performance.now(); diz(dedo ? 'Agora toque na tela com o dedo' : 'Agora clique na tela', 'Botão de controle não liga o som. É uma vez só. Pra entrar sem som, aperte de novo'); } else if (performance.now() - avisou > 900) sai(); } antes = on; }; olha();
});

async function main() {
  if (window.dcParou) return;   // compat.js já disse o que falta
  const tela = $('tela'); let video;
  try { video = new Video(tela); } catch (e) { texto.textContent = T('Este navegador não tem WebGL 2. Tente no Chrome, Edge ou Firefox atualizado.'); return; }
  const rt = await dotnet.withModuleConfig({ onDownloadResourceProgress: (a, b) => { barra.style.width = Math.round(70 * a / Math.max(1, b)) + '%'; } }).create();
  const ex = (await rt.getAssemblyExports('DeadlyCars.Web.dll')).DeadlyCars.Web.Bridge;
  await rt.runMain('DeadlyCars.Web', []);
  const mem = () => rt.localHeapViewU8().buffer;
  texto.textContent = T('Montando a arena'); await respira(); ex.Language(window.dcEn); ex.Init((Math.random() * 1e9) | 0); ex.House(location.hostname); if (matchMedia('(pointer: coarse)').matches) ex.Look(0); try { ex.Load(localStorage.getItem('dc-progresso') || ''); } catch { } ex.Language(window.dcEn); barra.style.width = '78%';
  await respira(); video.texturas(ex, mem); barra.style.width = '82%';
  const som = new Som(); const n = ex.SoundCount(); texto.textContent = T('Afinando os motores');
  for (let i = 0; i < n; i++) { const len = ex.Sound(i); som.guarda(i, new Float32Array(mem(), ex.Bulk(), len), ex.SoundLoops(i)); som.nomes[i] = ex.Recording(i); if (i % 3 === 0) { barra.style.width = 82 + 18 * i / n + '%'; await respira(); } }

  let estado = -1; const ctl = new Controles(tela, () => som.acorda()), toque = new Toque(ctl); ctl.mapa(ex.Buttons()); const avisoSom = $('avisoSom');
  // tela cheia: pelo botão do menu, F11 ou Alt+Enter. Quem usou uma vez volta nela no primeiro clique da próxima visita
  const raiz = document.documentElement, pede = raiz.requestFullscreen || raiz.webkitRequestFullscreen, cheio = () => !!(document.fullscreenElement || document.webkitFullscreenElement), lembra = v => { try { localStorage.setItem('dc-cheia', v); } catch { } };
  let entrou = -1e4; const entraCheia = async () => { entrou = performance.now(); try { await pede.call(raiz, { navigationUI: 'hide' }); await navigator.keyboard?.lock?.(['Escape']); } catch { if (!cheio() && jogando && dedo && !querJanela()) volta = true; } }; const trocaCheia = () => { if (performance.now() - entrou < 700) { lembra(1); return; }   /* o mesmo toque já pediu a tela cheia: não desfaz */ if (cheio()) { lembra(0); (document.exitFullscreen || document.webkitExitFullscreen).call(document); } else if (pede) { lembra(1); entraCheia(); } tela.focus(); };
  const contaTela = () => { ex.Screen(!!pede && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled ?? true), cheio()); if (cheio()) { volta = false; $('avisoCheia').hidden = true; } else if (jogando && dedo && !querJanela()) { volta = true; $('avisoCheia').hidden = false; } };
  // no celular e no portátil a tela cheia é o normal; se o sistema tirar, o próximo toque devolve. Só fica em janela quem escolheu isso no menu
  const dedo = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0 && /Android|iPhone|iPad/i.test(navigator.userAgent), querJanela = () => { try { return localStorage.getItem('dc-cheia') === '0'; } catch { return false; } }; let volta = false, jogando = false; contaTela(); for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, contaTela);
  addEventListener('keydown', e => { if (pede && (e.code === 'F11' || (e.altKey && e.code === 'Enter'))) { e.preventDefault(); if (!e.repeat) trocaCheia(); } });
  try { volta = localStorage.getItem('dc-cheia') === '1' || dedo && !querJanela(); } catch { } const primeiro = e => { if (!volta || e.code === 'F11' || e.code === 'Escape') return; volta = false; if (!cheio()) entraCheia(); }; for (const n of ['pointerup', 'keydown']) addEventListener(n, primeiro);
  // durante a partida o mouse fica preso no jogo: não foge pra outra tela nem clica fora. Esc solta e pausa
  let pedido = -1e4;   // um pedido por vez: repetir enquanto o navegador ainda responde cancela o primeiro
  const preso = () => document.pointerLockElement === tela, prende = () => { const t = performance.now(); if (estado !== 1 || !ctl.ligado || !ctl.mouse || preso() || !tela.requestPointerLock || document.hidden || t < pedido + 900) return; pedido = t; try { tela.requestPointerLock()?.catch?.(() => { }); } catch { } };
  // o navegador só deixa prender logo depois de um clique ou tecla; quem entrou na partida sem clicar prende no primeiro que der, e enquanto isso vê o aviso
  for (const n of ['mousedown', 'mouseup', 'keydown', 'mousemove']) addEventListener(n, e => { if (e.code !== 'Escape' && (n !== 'mousemove' || navigator.userActivation?.isActive)) prende(); }, true);
  const avisoMouse = $('avisoMouse'); let soltoT = 0; const contaMouse = dt => { soltoT = estado === 1 && ctl.ligado && ctl.mouse && !!tela.requestPointerLock && !preso() ? soltoT + dt : 0; avisoMouse.hidden = soltoT < 0.6; if (soltoT > (contaMouse.vez || 0) + 0.4 && navigator.userActivation?.isActive) { contaMouse.vez = soltoT; prende(); } else if (!soltoT) contaMouse.vez = 0; tela.style.cursor = estado === 1 && soltoT < 0.6 ? 'none' : 'default'; };
  document.addEventListener('pointerlockchange', e => { if (!preso() && estado === 1 && ctl.ligado) ctl.pausa(e.timeStamp); });
  const sala = new Sala(ex, { aoFechar: () => { ctl.ligado = true; tela.focus(); }, aoAbrir: () => { ctl.ligado = false; }, som });
  function ajusta() { const r = devicePixelRatio || 1, W = innerWidth * r, H = innerHeight * r; let s = Math.min(W / 640, H / 360); if (s >= 1 && s - Math.floor(s) < 0.12) s = Math.floor(s); tela.style.width = 640 * s / r + 'px'; tela.style.height = 360 * s / r + 'px'; }
  addEventListener('resize', ajusta); ajusta();

  const pads = ex.Pads(), poe = D => { const f = new Float32Array(mem(), pads, 30); D.forEach((d, i) => f.set([d.virar, d.acelerar, d.frear, d.segura, d.aperta, d.ligado], i * 6)); };
  let antes = performance.now(), semSom = 0; const custo = [];
  // PC que não dá conta do visual bonito: dois trechos seguidos de 2 s abaixo de uns 36 quadros por segundo baixam um degrau
  let ritmo = [], ruim = 0; const mede = dt => { ritmo.push(dt); if (ritmo.reduce((a, b) => a + b, 0) < 2) return; ritmo.sort((a, b) => a - b); ruim = ritmo[ritmo.length >> 1] > .0278 ? ruim + 1 : 0; ritmo = []; if (ruim > 1) { ruim = 0; ex.Slower(); } };
  function quadro(agora, desenha) {
    const dt = Math.min(0.25, Math.max(0, (agora - antes) / 1000)); antes = agora; if (desenha && !document.hidden) { mede(dt); if (estado === 1) joga(dt, sala.jogando); } else ritmo = []; const t0 = performance.now(); const c = ctl.le(); toque.mostra(estado === 1 && ctl.ligado); contaMouse(dt); if (som.vigia(agora)) semSom = 0; else if (ctl.pad || estado === 1) semSom += dt; avisoSom.hidden = semSom < 1; toque.soma(c);
    // aba escondida acorda atrasada: anda em pedaços pra não perder tempo de partida
    let falta = dt, p = 0; do { const d = Math.min(falta, 0.09); falta -= d; const ultimo = falta <= 0.0001; poe(ctl.dev); ex.Raw(ctl.cruPad, ctl.cruTecla, ctl.estilo); ctl.cruPad = ctl.cruTecla = -1; p = ex.Step(d, c.virar, c.acelerar, c.frear, c.segura, c.aperta, ctl.px, ctl.py, desenha && ultimo); c.aperta = 0; for (const x of ctl.dev) x.aperta = 0; const b = mem(), I = new Int32Array(b, p, 1 << 16), F = new Float32Array(b, p, 1 << 16), bulk = ex.Bulk();
      if (desenha && ultimo) video.desenha(I, F, b, bulk, id => ex.Forget(id)); som.toca(I, F, I[28], !!(I[27] & 512)); if (ultimo) ctl.vibra(i => ex.Rumble(i)); sala.rede(I, b, bulk, I[29]); video.completa();
      if (I[26] !== estado) { estado = I[26]; if (estado === 1) prende(); else if (preso()) document.exitPointerLock(); }
      ctl.escuta = !!(I[27] & 1024); if (I[27] & 2048) ctl.mapa(ex.Buttons());
      if (I[27] & 256) try { localStorage.setItem('dc-progresso', ex.Save()); } catch { }
      if (I[27] & 4096) { const a = ex.LobbyActs().split('\n'); if (a.includes('cheia')) trocaCheia(); if (a.includes('lingua')) { window.dcEn = ex.English(); window.dcPinta(); } const r = a.filter(x => x !== 'cheia' && x !== 'lingua').join('\n'); if (r) sala.atos(r); }
      if (I[27] & 1) sala.abre(); if (I[27] & 2) sala.sai(); if (ultimo) break; } while (true);
    if (desenha) { custo.push(performance.now() - t0); if (custo.length > 240) custo.shift(); }
  }
  const anima = t => { requestAnimationFrame(anima); if (!document.hidden) quadro(performance.now(), true); };
  // com a aba escondida o navegador para de desenhar; quem é dono da sala precisa continuar simulando
  const relogio = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),16)'], { type: 'text/javascript' }))); relogio.onmessage = () => { if (document.hidden && sala.dentro) quadro(performance.now(), false); };
  document.addEventListener('visibilitychange', () => { ctl.solta(); if (!document.hidden && !sala.dentro) antes = performance.now(); som.escondido(document.hidden); });

  await porta($('carga'), dedo, () => { som.acorda(); if (volta && pede) { volta = false; entraCheia(); } }); jogando = true;
  $('carga').remove(); tela.focus(); antes = performance.now(); requestAnimationFrame(anima); abriu(); window.deadlyCars = { estado: () => ex.Debug(), custo: () => { const s = [...custo].sort((a, b) => a - b); return { tipico: s[s.length >> 1], pior5: s[Math.floor(s.length * .95)], n: s.length }; }, sala, som };
  const conv = new URLSearchParams(location.search).get('sala'); if (conv) sala.abre(conv);
}
main().catch(e => { console.error(e); texto.innerHTML = T('O jogo não abriu. Recarregue a página; se continuar, <a href="teste.html">teste este aparelho</a>.'); });
