// Diz o que falta no navegador. Escrito em JavaScript antigo de propósito: precisa rodar até onde o jogo não roda (video game, TV, celular velho).
(function () {
  var T = window.dcT || function (s) { return s; };
  function valida(b) { try { return WebAssembly.validate(new Uint8Array(b)); } catch (e) { return false; } }
  function gl() { try { var c = document.createElement('canvas'), g = c.getContext('webgl2'); if (!g) return ''; var x = g.getExtension('WEBGL_debug_renderer_info'); return String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); } catch (e) { return ''; } }
  var wasm = typeof WebAssembly === 'object', placa = gl();
  var itens = [
    { nome: 'WebAssembly (o motor do jogo)', ok: wasm, precisa: true },
    { nome: 'WebAssembly SIMD', ok: wasm && valida([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]), precisa: true },
    { nome: 'WebAssembly com exceções', ok: wasm && valida([0, 97, 115, 109, 1, 0, 0, 0, 1, 4, 1, 96, 0, 0, 3, 2, 1, 0, 10, 8, 1, 6, 0, 6, 64, 25, 11, 11]), precisa: true },
    { nome: 'WebGL 2 (a imagem)', ok: !!placa, precisa: true, nota: placa },
    { nome: 'Módulos de JavaScript', ok: 'noModule' in document.createElement('script'), precisa: true },
    { nome: 'Controles no navegador (Gamepad)', ok: !!navigator.getGamepads, precisa: false },
    { nome: 'Som (Web Audio)', ok: !!(window.AudioContext || window.webkitAudioContext), precisa: false },
    { nome: 'Jogar online (WebRTC)', ok: !!window.RTCPeerConnection, precisa: false }
  ];
  var falta = []; for (var i = 0; i < itens.length; i++) if (itens[i].precisa && !itens[i].ok) falta.push(T(itens[i].nome));
  window.dcCompat = { itens: itens, falta: falta };
  var t = document.getElementById('cargaTexto'); if (t && falta.length) { window.dcParou = true; t.innerHTML = T('Este navegador não consegue rodar o jogo. Falta: ') + falta.join(', ') + '.<br><a href="teste.html">' + T('Ver o teste completo') + '</a>'; }
})();
