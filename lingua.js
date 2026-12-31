// Idioma da página. Vale nesta ordem: ?lang=en ou ?lang=pt no endereço, o que a pessoa escolheu nas opções do jogo, o idioma do navegador.
// Dentro do jogo quem traduz é o Core (View/Lang.cs); aqui ficam só os textos em volta. Escrito em JavaScript antigo porque o teste do aparelho também usa.
(function () {
  var D = {
    'Carregando': 'Loading', 'Montando a arena': 'Building the arena', 'Afinando os motores': 'Tuning the engines',
    'Toque na tela pra começar': 'Tap the screen to start', 'O toque liga o som e a tela cheia': 'It turns on sound and full screen', 'Clique ou aperte uma tecla pra começar': 'Click or press a key to start', 'Isso liga o som do jogo': 'This turns on the sound',
    'Agora toque na tela com o dedo': 'Now tap the screen with your finger', 'Agora clique na tela': 'Now click the screen', 'Botão de controle não liga o som. É uma vez só. Pra entrar sem som, aperte de novo': 'Gamepad buttons cannot turn on the sound. Just this once. Press again to go in without sound',
    'Este navegador não tem WebGL 2. Tente no Chrome, Edge ou Firefox atualizado.': 'This browser has no WebGL 2. Try an up-to-date Chrome, Edge or Firefox.',
    'O jogo não abriu. Recarregue a página; se continuar, <a href="teste.html">teste este aparelho</a>.': 'The game did not open. Reload the page; if it keeps happening, <a href="teste.html">test this device</a>.',
    'Turbo': 'Turbo', 'Troca': 'Switch', 'Especial': 'Special', 'Acelera': 'Gas', 'Derrapa': 'Drift', 'Arma': 'Weapon', 'Fogo': 'Fire', 'Vire o celular de lado pra jogar.': 'Turn your phone sideways to play.',
    'Ponha seu nome e aperte Entrar.': 'Type your name and press Join.', 'Copie o link:': 'Copy the link:', 'Criando a sala...': 'Creating the room...', 'O serviço que apresenta os jogadores não respondeu. Tente de novo.': 'The matchmaking service did not answer. Try again.',
    'Não deu pra criar a sala. Confira a internet e tente de novo.': 'Could not create the room. Check your connection and try again.', 'O código tem 4 letras.': 'The code has 4 letters.', 'Não deu pra entrar. Confira a internet e tente de novo.': 'Could not join. Check your connection and try again.',
    'Não encontrei essa sala. Confira o código. Se estiver certo, a rede de um de vocês pode estar bloqueando a conexão direta.': 'Room not found. Check the code. If it is right, one of your networks may be blocking direct connections.', 'A sala está cheia.': 'The room is full.',
    'Sua página está numa versão diferente da do dono. Vocês dois recarreguem a página.': 'Your page is on a different version from the host. Both of you should reload the page.', 'A conexão caiu e não consegui voltar pra sala.': 'The connection dropped and the room could not be rejoined.', 'O dono saiu. Agora a sala é sua.': 'The host left. The room is yours now.',
    'Os dois times precisam de alguém. Troque de time ou ponha mais carros.': 'Both teams need someone. Switch teams or add more cars.',
    'WebAssembly (o motor do jogo)': 'WebAssembly (the game engine)', 'WebAssembly com exceções': 'WebAssembly with exceptions', 'WebGL 2 (a imagem)': 'WebGL 2 (the picture)', 'Módulos de JavaScript': 'JavaScript modules', 'Controles no navegador (Gamepad)': 'Gamepads in the browser', 'Som (Web Audio)': 'Sound (Web Audio)', 'Jogar online (WebRTC)': 'Online play (WebRTC)',
    'Este navegador não consegue rodar o jogo. Falta: ': 'This browser cannot run the game. Missing: ', 'Ver o teste completo': 'See the full test',
    'Tem': 'Yes', 'Não tem': 'No', '(o jogo abre sem isso)': '(the game opens without it)', 'O jogo não roda neste navegador.': 'The game does not run in this browser.', 'O jogo deve rodar neste navegador.': 'The game should run in this browser.', 'Este navegador não deixa sites usarem controles.': 'This browser does not let sites use gamepads.', 'Controle ': 'Gamepad ', ' (botões fora do padrão)': ' (non-standard buttons)', '. Apertando: ': '. Pressing: ', 'nada': 'nothing', '. Direção: ': '. Steering: '
  };
  function guardado() { try { var m = /(?:^|;)lingua=([01])/.exec(localStorage.getItem('dc-progresso') || ''); return m ? m[1] === '1' : null; } catch (e) { return null; } }
  var q = /[?&]lang=(en|pt)\b/i.exec(location.search), g = guardado(), nav = (navigator.languages && navigator.languages[0]) || navigator.language || 'en';
  window.dcEn = q ? q[1].toLowerCase() === 'en' : g !== null ? g : !/^pt/i.test(nav);
  window.dcT = function (s) { if (!window.dcEn) return s; if (D[s] !== undefined) return D[s]; var m = /^Entrando na sala (.*)$/.exec(s); if (m) return 'Joining room ' + m[1]; if (window.dcSemTraducao) window.dcSemTraducao.push(s); return s; };
  /// Elementos com data-pt: o português fica no atributo, o inglês é o que veio escrito na página ou está na tabela.
  window.dcPinta = function () { document.documentElement.lang = window.dcEn ? 'en' : 'pt-BR'; var l = document.querySelectorAll('[data-pt]'); for (var i = 0; i < l.length; i++) { var e = l[i], pt = e.getAttribute('data-pt'); if (!e.dcIngles) e.dcIngles = D[pt] || (e.textContent !== pt ? e.textContent : pt); e.textContent = window.dcEn ? e.dcIngles : pt; } };
  window.dcPinta();
})();
