// O mesmo visual PS1 dos shaders do Unity (Assets/DeadlyCars/Resources), em WebGL 2.
const PASSO = 26, INICIO = 40;
const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec2 aU;
uniform mat4 uVP; uniform mat4 uM; uniform vec3 uCam, uSol, uCorSol, uAmb; uniform vec4 uTint; uniform vec3 uFogPar; uniform float uOpaco, uSemNevoa, uUi; uniform vec2 uGrade;
out vec4 vC; out vec2 vU; out float vF;
void main() {
  vU = aU; if (uUi > .5) { gl_Position = vec4(aP.x / 320. - 1., 1. - aP.y / 180., 0., 1.); vC = aC; vF = 0.; return; }
  vec3 w = (uM * vec4(aP, 1.)).xyz; vec4 c = uVP * vec4(w, 1.);
  if (c.w > .15) { vec2 g = uGrade; c.xy = floor(c.xy / c.w * g + .5) / g * c.w; }
  gl_Position = c; vec3 luz = vec3(1.);
  if (dot(aN, aN) > .25) { vec3 n = normalize(mat3(uM) * aN); luz = uAmb + uCorSol * max(0., dot(n, uSol)) * aC.a * mix(1., uTint.a, uOpaco); }
  vC = vec4(aC.rgb * uTint.rgb * luz, mix(aC.a * uTint.a, 1., uOpaco)); vF = (1. - uSemNevoa) * min(uFogPar.z, clamp((distance(w, uCam) - uFogPar.x) / (uFogPar.y - uFogPar.x), 0., 1.));
}`;
const FS = `#version 300 es
precision highp float; precision highp sampler2D;
in vec4 vC; in vec2 vU; in float vF; uniform sampler2D uT; uniform float uGlow; uniform vec3 uFog; uniform int uPasse; out vec4 o;
void main() {
  vec4 t = texture(uT, vU); if (uPasse == 4) { o = t * vC; return; } vec4 c = vec4(t.rgb * vC.rgb + uGlow, t.a * vC.a);
  if (uPasse == 1 && c.a < .5) discard; if (uPasse == 3) { o = vec4(c.rgb * c.a * (1. - vF), 1.); return; }
  o = vec4(mix(c.rgb, uFog, vF), uPasse == 2 ? clamp(c.a, 0., 1.) : 1.);
}`;
const VT = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`;
const FT = `#version 300 es
precision highp float; uniform sampler2D uT; out vec4 o;
void main() { ivec2 q = ivec2(gl_FragCoord.xy); vec3 c = texelFetch(uT, q, 0).rgb; vec2 p = vec2(q), a = mod(p, 2.), b = mod(floor(p / 2.), 2.); float d = (mod(a.x + a.y, 2.) * 2. + a.y) / 4. + (mod(b.x + b.y, 2.) * 2. + b.y) / 16.; o = vec4(floor(clamp(c, 0., 1.) * 31. + d) / 31., 1.); }`;

// ---------------------------------------------------------------- modo nítido: luz por pixel, sombra do sol, reflexo do céu, luzes soltas e clarão
const VN = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec2 aU;
uniform mat4 uVP, uM, uSomb; uniform vec3 uCam, uSol; uniform vec4 uTint; uniform vec3 uFogPar; uniform float uOpaco, uSemNevoa, uUi;
out vec4 vC; out vec2 vU; out float vF; out vec3 vW, vN, vS; out float vSol;
void main() {
  vU = aU; vW = vN = vS = vec3(0.); vSol = 0.; if (uUi > .5) { gl_Position = vec4(aP.x / 320. - 1., 1. - aP.y / 180., 0., 1.); vC = aC; vF = 0.; return; }
  vW = (uM * vec4(aP, 1.)).xyz; gl_Position = uVP * vec4(vW, 1.); if (dot(aN, aN) > .25) vN = normalize(mat3(uM) * aN);
  vSol = aC.a * mix(1., uTint.a, uOpaco); vS = (uSomb * vec4(vW + vN * .09 + uSol * .03, 1.)).xyz;
  vC = vec4(aC.rgb * uTint.rgb, mix(aC.a * uTint.a, 1., uOpaco)); vF = (1. - uSemNevoa) * min(uFogPar.z, clamp((distance(vW, uCam) - uFogPar.x) / (uFogPar.y - uFogPar.x), 0., 1.));
}`;
const FN = `#version 300 es
precision highp float; precision highp sampler2D; precision highp sampler2DShadow;
in vec4 vC; in vec2 vU; in float vF; in vec3 vW, vN, vS; in float vSol; uniform sampler2D uT, uCeu, uGrao; uniform sampler2DShadow uMapa; uniform float uGlow, uBrilho, uFixo, uOpaco, uRelevo; uniform vec3 uFog, uCam, uSol, uCorSol, uAmb; uniform int uPasse, uNLuz; uniform vec4 uLuz[12]; uniform vec3 uCorLuz[12]; out vec4 o;
vec3 ceu(vec3 r) { float el = asin(clamp(r.y, .015, 1.)), v = pow((el + .08) / 1.6508, .68966); return textureLod(uCeu, vec2(atan(r.x, r.z) / 6.283185, v), 0.).rgb; }
float sombra() {
  vec3 q = vS; float borda = max(max(abs(q.x - .5), abs(q.y - .5)) * 2., q.z); if (borda > 1.) return vSol; float s = 0., t = 1. / 2048.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) s += texture(uMapa, vec3(q.xy + vec2(x, y) * t * 1.1, q.z)); s /= 9.; return mix(s, vSol, smoothstep(.82, 1., borda));
}
void main() {
  vec4 t = texture(uT, vU); if (uPasse == 4) { o = t * vC; return; } float ac = 1.; if (uPasse == 1) { float a = t.a * vC.a; ac = clamp((a - .42) / max(fwidth(a), .001) + .5, 0., 1.); if (ac < .05) discard; } vec3 c = t.rgb * vC.rgb; float al = t.a * vC.a;
  if (uPasse == 3) { o = vec4((c + uGlow) * al * (1. - vF), 1.); return; }
  vec3 v = normalize(vW - uCam);
  if (dot(vN, vN) > .25) {
    vec3 n = normalize(vN); if (uRelevo > 0. && uPasse == 0) {   // relevo tirado da própria pintura: o que é escuro está fundo
      const vec3 P = vec3(.3, .55, .15); float e = 1. / 256., h = dot(t.rgb, P), hx = dot(texture(uT, vU + vec2(e, 0.)).rgb, P) - h, hy = dot(texture(uT, vU + vec2(0., e)).rgb, P) - h; vec3 p1 = dFdx(vW), p2 = dFdy(vW); vec2 u1 = dFdx(vU), u2 = dFdy(vU); vec3 q2 = cross(p2, n), q1 = cross(n, p1), T = q2 * u1.x + q1 * u2.x, B = q2 * u1.y + q1 * u2.y; float m = max(dot(T, T), dot(B, B)); if (m > 0.) n = normalize(n - (T * hx + B * hy) * inversesqrt(m) * 3.2 * uRelevo);
    }
    if (uPasse == 1 && dot(n, v) > 0. && n.y < .3) n = -n; float g = .5;
    if (uFixo > .5) { vec3 a = abs(n); vec2 q = a.y > .6 ? vW.xz : a.x > a.z ? vW.zy : vW.xy; g = texture(uGrao, q * .23).r * .6 + texture(uGrao, q * .031).r * .4; c *= .84 + .32 * g; }
    float sol = uOpaco > .5 ? sombra() : vSol, d = max(0., dot(n, uSol)); vec3 luz = uAmb * (.86 + .2 * n.y) + uCorSol * d * sol, br = vec3(0.); vec3 r = reflect(v, n);
    if (uBrilho > 0.) { vec2 w = vec2(g - .5, texture(uGrao, vW.xz * .19 + .37).r - .5) * (uFixo > .5 ? .22 : 0.); r = normalize(reflect(v, normalize(n + vec3(w.x, 0., w.y)))); }
    for (int i = 0; i < uNLuz; i++) { vec3 l = uLuz[i].xyz - vW; float q = length(l), a = max(0., 1. - q / uLuz[i].w); if (a <= 0.) continue; l /= q; a *= a; luz += uCorLuz[i] * a * 2.1 * (.25 + .75 * max(0., dot(n, l))); br += uCorLuz[i] * a * pow(max(0., dot(r, l)), 24.) * 1.4; }
    c *= luz;
    if (uBrilho > 0.) { float f = uBrilho * (.16 + .84 * pow(1. - max(0., -dot(v, n)), 4.)) * (.45 + .55 * dot(t.rgb, vec3(.33))) ; vec3 e = r.y > 0. ? ceu(r) : mix(ceu(vec3(r.x, .02, r.z)), uFog * .45, min(1., -r.y * 5.)); c = mix(c, e, min(f, .9)); c += (uCorSol * sol * pow(max(0., dot(r, uSol)), 70.) * .9 + br) * uBrilho; }
  }
  c += uGlow; float mx = max(c.r, max(c.g, c.b)); if (mx > .72) c *= (.72 + .28 * (1. - exp(-(mx - .72) / .28))) / mx;   // o que estoura de claro dobra em vez de virar branco chapado
  o = vec4(mix(c, uFog, vF), uPasse == 2 ? clamp(al, 0., 1.) : ac);
}`;
const VM = `#version 300 es
layout(location=0) in vec3 aP; layout(location=3) in vec2 aU; uniform mat4 uSol, uM; out vec2 vU; void main() { vU = aU; gl_Position = uSol * (uM * vec4(aP, 1.)); }`;
const FM = `#version 300 es
precision mediump float; in vec2 vU; uniform sampler2D uT; uniform float uCorta; void main() { if (uCorta > .5 && texture(uT, vU).a < .5) discard; }`;
// separa o que é mais claro que o papel, borra em dois tamanhos e soma no fim
const FB = `#version 300 es
precision highp float; uniform sampler2D uT; uniform vec2 uPasso; uniform float uCorte; out vec4 o; uniform vec2 uTam;
void main() { vec2 u = gl_FragCoord.xy / uTam; vec3 s = vec3(0.); if (uCorte > 0.) { for (int k = 0; k < 4; k++) { vec3 c = texture(uT, u + vec2(k & 1, k >> 1) * uPasso - uPasso * .5).rgb; float l = max(c.r, max(c.g, c.b)); s += c * smoothstep(uCorte, 1.05, l); } o = vec4(s / 4., 1.); return; }
  float p[5] = float[5](.227, .1945, .1216, .054, .0162); s = texture(uT, u).rgb * p[0]; for (int k = 1; k < 5; k++) s += (texture(uT, u + uPasso * float(k)).rgb + texture(uT, u - uPasso * float(k)).rgb) * p[k]; o = vec4(s, 1.); }`;
const FF = `#version 300 es
precision highp float; uniform sampler2D uT, uB1, uB2; uniform vec2 uTam; uniform float uAfia; out vec4 o;
void main() { vec2 u = gl_FragCoord.xy / uTam; vec3 c = texture(uT, u).rgb;
  if (uAfia > 0.) { vec2 e = 1. / vec2(textureSize(uT, 0)); vec3 a = texture(uT, u + vec2(e.x, 0.)).rgb, b = texture(uT, u - vec2(e.x, 0.)).rgb, d = texture(uT, u + vec2(0., e.y)).rgb, g = texture(uT, u - vec2(0., e.y)).rgb; c = clamp(c + (c - (a + b + d + g) * .25) * uAfia * 2., min(c, min(min(a, b), min(d, g))), max(c, max(max(a, b), max(d, g)))); }   // cena menor que a tela: devolve o contorno que a ampliação amolece
  c += texture(uB1, u).rgb * .5 + texture(uB2, u).rgb * .6; float l = dot(c, vec3(.299, .587, .114)); c = mix(vec3(l), c, 1.1); c = mix(c, c * c * (3. - 2. * c), .22 * step(l, 1.)); o = vec4(c, 1.); }`;

export class Video {
  constructor(tela) {
    const gl = this.gl = tela.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('sem webgl2');
    this.liga = []; this.malhas = new Map(); this.tex = []; this.hd = []; this.n = 0; this.retro = this.prog(VS, FS); this.pt = this.prog(VT, FT);
    this.fbo = gl.createFramebuffer(); this.tela = tela; this.tamanho(1, false);
    this.vazio = gl.createVertexArray(); this.vp = new Float32Array(16); this.m = new Float32Array(16); this.m[15] = 1;
    tela.addEventListener('webglcontextlost', () => location.reload());
  }
  /// tudo que só o modo nítido usa, montado na primeira vez que ligam ele
  monta() {
    if (this.nitido) return; const gl = this.gl; this.nitido = this.prog(VN, FN); this.pm = this.prog(VM, FM); this.pb = this.prog(VT, FB); this.pf = this.prog(VT, FF); const S = this.S = 2048;
    const d = this.mapa = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, d); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, S, S); for (const [a, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, a, v);
    this.fm = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fm); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    // grão: ruído que emenda, em várias escalas, pra superfície não ficar lisa de perto
    const N = 256, a = new Float32Array(N * N); let r = 7; const f = () => (r = (r * 16807) % 2147483647) / 2147483647; for (let c = 8, p = .5; c <= 256; c *= 2, p *= .72) { const g = Float32Array.from({ length: c * c }, f), e = N / c; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = x / e, Y = y / e, i = X | 0, j = Y | 0, u = X - i, v = Y - j, i1 = (i + 1) % c, j1 = (j + 1) % c; a[y * N + x] += p * ((g[j * c + i] * (1 - u) + g[j * c + i1] * u) * (1 - v) + (g[j1 * c + i] * (1 - u) + g[j1 * c + i1] * u) * v); } }
    let lo = 9, hi = 0; for (const v of a) { lo = Math.min(lo, v); hi = Math.max(hi, v); } const px = new Uint8Array(N * N); for (let i = 0; i < px.length; i++) px[i] = (a[i] - lo) / (hi - lo) * 255; const t = this.grao = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, N, N, 0, gl.RED, gl.UNSIGNED_BYTE, px); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.generateMipmap(gl.TEXTURE_2D);
    this.filtro = gl.createSampler(); gl.samplerParameteri(this.filtro, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.samplerParameteri(this.filtro, gl.TEXTURE_MAG_FILTER, gl.LINEAR); const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.samplerParameterf(this.filtro, an.TEXTURE_MAX_ANISOTROPY_EXT, 8); this.sol = new Float32Array(16); this.somb = new Float32Array(16);
  }
  alvo(W, H, f) { const gl = this.gl, t = gl.createTexture(), b = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, W, H); for (const [a, v] of [[gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, v); gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, b, W, H }; }
  /// q: quantas vezes 640x360. No nítido a cena é desenhada com 4 amostras por pixel, pra beirada não serrilhar
  tamanho(q, fino) {
    if (this.q === q && this.fino === fino) return; this.q = q; this.fino = fino; const gl = this.gl, W = 640 * q, H = 360 * q; this.tela.width = W; this.tela.height = H; if (this.cor) { gl.deleteTexture(this.cor.t); gl.deleteFramebuffer(this.cor.b); gl.deleteRenderbuffer(this.fundo); if (this.liso) gl.deleteRenderbuffer(this.liso); for (const x of this.claro || []) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.b); } } this.liso = this.claro = null;
    this.cor = this.alvo(W, H, gl.NEAREST); const n = fino ? Math.min(4, gl.getParameter(gl.MAX_SAMPLES)) : 0, z = this.fundo = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, z); if (n) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, W, H); else gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W, H);
    if (n) { this.liso = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.liso); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA8, W, H); } gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); if (n) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this.liso); else gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.cor.t, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, z);
    if (fino) { const w = W >> 2, h = H >> 2; this.claro = [this.alvo(w, h, gl.LINEAR), this.alvo(w, h, gl.LINEAR), this.alvo(w >> 2, h >> 2, gl.LINEAR), this.alvo(w >> 2, h >> 2, gl.LINEAR)]; }
  }
  /// devolve { p: programa, u: onde fica cada valor }
  prog(v, f) { const gl = this.gl, p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const n = gl.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n); } return { p, u }; }
  /// os céus são grandes e uma partida só usa um: ficam pra quando aparecerem
  texturas(ex, mem) { this.ex = ex; this.mem = mem; this.falta = new Set(); for (let i = 0; i < ex.TextureCount(); i++) if (!ex.Late(i)) this.textura(i); }
  /// a versão em alta resolução, só do que apareceu na tela com o modo nítido ligado
  fina(i) {
    const gl = this.gl, ex = this.ex, d = ex.Texture(i, true), w = d & 65535, h = d >> 16, t = this.hd[i] = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(this.mem(), ex.Bulk(), w * h * 4)); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, ex.Tiled(i) ? 8 : 3); gl.generateMipmap(gl.TEXTURE_2D);
  }
  textura(i) {
    const gl = this.gl, ex = this.ex, d = ex.Texture(i, false), w = d & 65535, h = d >> 16, t = this.tex[i] = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(this.mem(), ex.Bulk(), w * h * 4)); for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, ex.Late(i) ? 0 : w > 64 ? 2 : 3); gl.generateMipmap(gl.TEXTURE_2D);
  }
  /// chamar no fim do quadro: pintar uma textura ocupa o mesmo bloco de memória que trouxe as malhas
  completa() { if (!this.falta.size) return; let n = 0; for (const i of this.falta) { if (i < 1000) this.textura(i); else if (++n > 3) break; else this.fina(i - 1000); this.falta.delete(i); } }
  malha(I, k, b, bulk) {
    const gl = this.gl, id = I[k]; let m = this.malhas.get(id); if (!m) { m = { vao: gl.createVertexArray(), vb: gl.createBuffer(), ib: gl.createBuffer(), n: 0 }; this.malhas.set(id, m); gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); [[0, 3, 0], [1, 3, 12], [2, 4, 24], [3, 2, 40]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 48, o); }); }
    m.usado = this.n; gl.bindVertexArray(m.vao); if (I[k + 6] >= 0 && m.n !== this.n) { m.n = this.n; const u = I[k + 3] & 512 ? gl.STREAM_DRAW : gl.STATIC_DRAW; gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(b, bulk + I[k + 6], I[k + 4] * 48), u); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(b, bulk + I[k + 7], I[k + 5] * 4), u); }
  }
  matriz(F, k) { const m = this.m; for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) m[c * 4 + r] = F[k + 13 + c * 3 + r]; return m; }
  um(I, F, k, b, bulk, passe) {
    const gl = this.gl, u = this.u, i = I[k + 1]; this.malha(I, k, b, bulk); if (!this.tex[i]) { this.falta.add(i); return; } if (this.texAtual !== i) { this.texAtual = i; const f = this.fino && !(I[k + 3] & 256); if (f && !this.hd[i]) this.falta.add(i + 1000); gl.bindTexture(gl.TEXTURE_2D, f && this.hd[i] || this.tex[i]); if (this.fino) { const a = this.liga[i] ??= this.ex.Tiled(i) && i ? 1 : 0; gl.uniform1f(u.uRelevo, f && this.hd[i] ? a : 0); } }
    if (passe < 4) { gl.uniformMatrix4fv(u.uM, false, this.matriz(F, k)); gl.uniform4f(u.uTint, F[k + 8], F[k + 9], F[k + 10], F[k + 11]); gl.uniform1f(u.uGlow, F[k + 12]); gl.uniform1f(u.uSemNevoa, I[k + 3] & 256 ? 1 : 0); if (this.fino) { gl.uniform1f(u.uBrilho, F[k + 25]); gl.uniform1f(u.uFixo, I[k + 3] & 1024 ? 1 : 0); } }
    gl.drawElements(gl.TRIANGLES, I[k + 5], gl.UNSIGNED_INT, 0);
  }
  /// o mundo visto do sol, só a profundidade: quadrado de 116 m em volta de onde se olha, andando de texel em texel pra sombra não tremer
  sombras(I, F, b, bulk, cam, fr, n, inicio) {
    const gl = this.gl, S = this.S, R = 58, D = 170, s = [F[11], F[12], F[13]], a = [s[2], 0, -s[0]], l = Math.hypot(...a) || 1; a[0] /= l; a[2] /= l; const c = [s[1] * a[2] - s[2] * a[1], s[2] * a[0] - s[0] * a[2], s[0] * a[1] - s[1] * a[0]], h = Math.hypot(fr[0], fr[2]) || 1, o = [cam[0] + fr[0] / h * 34, 0, cam[2] + fr[2] / h * 34], q = 2 * R / S, x = Math.round((o[0] * a[0] + o[2] * a[2]) / q) * q, y = Math.round((o[0] * c[0] + o[2] * c[2]) / q) * q, z = o[0] * s[0] + o[2] * s[2], M = this.sol, B = this.somb;
    for (let i = 0; i < 3; i++) { M[i * 4] = a[i] / R; M[i * 4 + 1] = c[i] / R; M[i * 4 + 2] = -s[i] / D; M[i * 4 + 3] = 0; } M[12] = -x / R; M[13] = -y / R; M[14] = z / D; M[15] = 1; for (let i = 0; i < 4; i++) { for (let r = 0; r < 3; r++) B[i * 4 + r] = M[i * 4 + r] * .5 + (i === 3 ? .5 : 0); B[i * 4 + 3] = M[i * 4 + 3]; }
    const { p, u } = this.pm; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fm); gl.viewport(0, 0, S, S); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3); gl.useProgram(p); gl.uniform1i(u.uT, 0); gl.uniformMatrix4fv(u.uSol, false, M); this.texAtual = -1;
    for (let i = 0, k = inicio; i < n; i++, k += PASSO) { if (I[k + 2] > 1 || I[k + 3] & 256) continue; this.malha(I, k, b, bulk); const corta = I[k + 2] === 1; if (corta) { const t = this.hd[I[k + 1]] || this.tex[I[k + 1]]; if (!t) continue; gl.bindTexture(gl.TEXTURE_2D, t); } gl.uniform1f(u.uCorta, corta ? 1 : 0); gl.uniformMatrix4fv(u.uM, false, this.matriz(F, k)); gl.drawElements(gl.TRIANGLES, I[k + 5], gl.UNSIGNED_INT, 0); }
    gl.disable(gl.POLYGON_OFFSET_FILL);
  }
  desenha(I, F, b, bulk, esquece) {
    const gl = this.gl, q = I[31] || 1, fino = !!I[38]; if (fino) this.monta(); this.n++; this.texAtual = -1; this.tamanho(q, fino); const { p, u } = fino ? this.nitido : this.retro; this.u = u; const W = 640 * q, H = 360 * q, v = (i) => [F[i], F[i + 1], F[i + 2]], cruz = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]], dot = (a, c) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2];
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.clearColor(F[20], F[21], F[22], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.activeTexture(gl.TEXTURE0); gl.bindSampler(0, null);
    if (fino && !this.tex[I[39]]) this.falta.add(I[39]);
    const vista = (c, vj, n, inicio) => {   // c: onde começa a câmera, vj: pedaço da tela, n: quantos desenhos
    const cam = v(c), fr = v(c + 3), vw = I[vj + 2], vh = I[vj + 3]; if (fino && n) { this.sombras(I, F, b, bulk, cam, fr, n, inicio); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); this.texAtual = -1; }
    gl.useProgram(p); gl.uniform1i(u.uT, 0); gl.uniform3fv(u.uSol, v(11)); gl.uniform3fv(u.uCorSol, v(14)); gl.uniform3fv(u.uAmb, v(17)); gl.uniform3fv(u.uFog, v(20)); gl.uniform3fv(u.uFogPar, v(23)); gl.uniform1f(u.uUi, 0); gl.frontFace(gl.CW);
    if (fino) { const L = I[37], nl = Math.min(12, I[L]); gl.uniform1i(u.uNLuz, nl); if (nl) { const a = new Float32Array(48), e = new Float32Array(36); for (let i = 0; i < nl; i++) { a.set(F.subarray(L + 1 + i * 7, L + 5 + i * 7), i * 4); e.set(F.subarray(L + 5 + i * 7, L + 8 + i * 7), i * 3); } gl.uniform4fv(u.uLuz, a); gl.uniform3fv(u.uCorLuz, e); } gl.uniformMatrix4fv(u.uSomb, false, this.somb); [[1, this.tex[I[39]] || this.grao, u.uCeu], [2, this.grao, u.uGrao], [3, this.mapa, u.uMapa]].forEach(([i, t, w]) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(w, i); }); gl.activeTexture(gl.TEXTURE0); gl.bindSampler(0, this.filtro); }
    let dir = cruz(v(c + 6), fr); const l = Math.hypot(...dir) || 1; dir = dir.map(x => x / l); const cima = cruz(fr, dir), f = 1 / Math.tan(F[c + 9] * Math.PI / 360), fx = f * vh / vw, N = .15, L = 600, z = (L + N) / (L - N), P = this.vp;
    for (let i = 0; i < 3; i++) { P[i * 4] = dir[i] * fx; P[i * 4 + 1] = cima[i] * f; P[i * 4 + 2] = fr[i] * z; P[i * 4 + 3] = fr[i]; } P[12] = -dot(dir, cam) * fx; P[13] = -dot(cima, cam) * f; P[15] = -dot(fr, cam); P[14] = P[15] * z - 2 * L * N / (L - N);
    gl.viewport(I[vj] * q, H - (I[vj + 1] + vh) * q, vw * q, vh * q); if (!fino) gl.uniform2f(u.uGrade, vw * q / 2, vh * q / 2); gl.uniformMatrix4fv(u.uVP, false, P); gl.uniform3fv(u.uCam, cam); gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.POLYGON_OFFSET_FILL);
    for (let passe = 0; passe < 4; passe++) {
      if (passe === 0) gl.enable(gl.CULL_FACE); else gl.disable(gl.CULL_FACE); if (passe === 2) { gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -1); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); } if (passe === 3) gl.blendFunc(gl.ONE, gl.ONE);
      if (fino) { if (passe === 1) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); else gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); } gl.uniform1i(u.uPasse, passe); gl.uniform1f(u.uOpaco, passe < 2 ? 1 : 0); for (let o = 0; o < (passe === 2 ? 3 : 1); o++) for (let i = 0, k = inicio; i < n; i++, k += PASSO) if (I[k + 2] === passe && !(I[k + 3] & 2048) && (passe !== 2 || Math.min(2, I[k + 3] & 255) === o)) this.um(I, F, k, b, bulk, passe);
    }
    gl.bindSampler(0, null); }; vista(1, 33, I[0], INICIO); for (let a = I[32]; a; a = I[a]) vista(a + 2, a + 12, I[a + 1], a + 16);
    gl.disable(gl.POLYGON_OFFSET_FILL); if (fino) this.final(W, H, p);
    gl.viewport(0, 0, W, H); if (I[30]) { gl.enable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1f(u.uUi, 1); gl.uniform1i(u.uPasse, 4); this.texAtual = -1; gl.bindSampler(0, fino ? this.filtro : null); this.um(I, F, I[30], b, bulk, 4); gl.bindSampler(0, null); }
    if (!fino) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.useProgram(this.pt.p); gl.bindVertexArray(this.vazio); gl.bindTexture(gl.TEXTURE_2D, this.cor.t); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    if (this.n % 600 === 0) for (const [id, m] of this.malhas) if (this.n - m.usado > 1200) { gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.vb); gl.deleteBuffer(m.ib); this.malhas.delete(id); esquece(id); }
  }
  /// junta as amostras, tira o clarão do que passa do branco e põe a cena na tela. Os letreiros vêm depois, por cima
  final(W, H, p) {
    const gl = this.gl, c = this.claro; if (this.liso) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.fbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.cor.b); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.bindVertexArray(this.vazio); const u = this.pb.u; gl.useProgram(this.pb.p); gl.uniform1i(u.uT, 0);
    const passa = (de, pra, px, py, corte) => { gl.bindFramebuffer(gl.FRAMEBUFFER, pra.b); gl.viewport(0, 0, pra.W, pra.H); gl.bindTexture(gl.TEXTURE_2D, de.t); gl.uniform2f(u.uTam, pra.W, pra.H); gl.uniform2f(u.uPasso, px, py); gl.uniform1f(u.uCorte, corte); gl.drawArrays(gl.TRIANGLES, 0, 3); }; const [a, b, d, e] = c;
    passa(this.cor, a, 2 / W, 2 / H, .86); passa(a, b, 1 / a.W, 0, 0); passa(b, a, 0, 1 / a.H, 0); passa(a, d, 1 / a.W, 0, 0); passa(d, e, 1 / d.W, 0, 0); passa(e, d, 0, 1 / d.H, 0);
    const f = this.pf.u; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.useProgram(this.pf.p); gl.uniform2f(f.uTam, W, H); [[f.uT, this.cor.t], [f.uB1, a.t], [f.uB2, d.t]].forEach(([w, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(w, i); }); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.activeTexture(gl.TEXTURE0); gl.useProgram(p);
  }
}
