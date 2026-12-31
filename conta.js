// Contador de uso: soma 1 num contador público e gratuito (abacus). Não manda nome, endereço, aparelho nem nada que diga quem é a pessoa: só "abriu", "jogou", "mais um minuto", com o idioma. Se o serviço cair, o jogo nem percebe.
// Os números aparecem em numeros.html.
const CASA = 'https://abacus.jasoncameron.dev/hit/', PASTA = 'dcx-5e81b7c2f04a/';
const vale = location.hostname.endsWith('.github.io') && !navigator.webdriver || location.hash.includes('conta');
const dia = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return d.getUTCFullYear() + z(d.getUTCMonth() + 1) + z(d.getUTCDate()); };
const soma = k => { if (vale) try { fetch(CASA + PASTA + k, { mode: 'no-cors', credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true, cache: 'no-store' }).catch(() => { }); } catch { } };
const lingua = () => window.dcEn ? 'en' : 'pt', le = k => { try { return localStorage.getItem(k); } catch { return null; } }, poe = (k, v) => { try { localStorage.setItem(k, v); } catch { } };
let jogo = 0, minuto = 0, jogou = false, online = false; const marcas = [5, 15, 30, 60];
/// A página abriu até o fim. Pessoa nova = navegador que nunca abriu; voltou = abriu em outro dia.
export function abriu() { const h = dia(), v = le('dc-visita'); soma('abriu-' + lingua()); soma('abriu-dia-' + h); if (!v) soma('novo-' + lingua()); else if (v !== h) soma('voltou'); if (v !== h) poe('dc-visita', h); if (matchMedia('(pointer: coarse)').matches) soma('aparelho-toque'); }
/// A cada quadro de partida (nunca no menu nem com a aba escondida).
export function joga(dt, naSala) {
  jogo += dt; if (!jogou && jogo > 10) { jogou = true; soma('jogou-' + lingua()); soma('jogou-dia-' + dia()); } if (naSala && !online && jogo > 10) { online = true; soma('jogou-online'); }
  if (jogo >= (minuto + 1) * 60) { minuto++; soma('minutos'); if (marcas.includes(minuto)) soma('ficou-' + minuto + 'min'); }
}
