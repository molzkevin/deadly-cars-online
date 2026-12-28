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

export class Video {
  constructor(tela) {
    const gl = this.gl = tela.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('sem webgl2');
    this.malhas = new Map(); this.tex = []; this.n = 0; this.p = this.prog(VS, FS); this.pt = this.prog(VT, FT); this.u = {}; for (const k of ['uVP', 'uM', 'uCam', 'uSol', 'uCorSol', 'uAmb', 'uTint', 'uFogPar', 'uOpaco', 'uSemNevoa', 'uUi', 'uT', 'uGlow', 'uFog', 'uPasse', 'uGrade']) this.u[k] = gl.getUniformLocation(this.p, k);
    this.fbo = gl.createFramebuffer(); this.tela = tela; this.tamanho(1);
    this.vazio = gl.createVertexArray(); this.vp = new Float32Array(16); this.m = new Float32Array(16); this.m[15] = 1;
    tela.addEventListener('webglcontextlost', () => location.reload());
  }
  /// imagem de 640x360, ou o dobro na tela dividida
  tamanho(q) {
    if (this.q === q) return; this.q = q; const gl = this.gl, W = 640 * q, H = 360 * q; this.tela.width = W; this.tela.height = H; if (this.cor) { gl.deleteTexture(this.cor); gl.deleteRenderbuffer(this.fundo); }
    this.cor = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.cor); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, W, H); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    const z = this.fundo = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, z); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W, H); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.cor, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, z);
  }
  prog(v, f) { const gl = this.gl, p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p; }
  texturas(ex, mem) {
    const gl = this.gl; for (let i = 0; i < ex.TextureCount(); i++) { const d = ex.Texture(i), w = d & 65535, h = d >> 16; const t = this.tex[i] = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(mem(), ex.Bulk(), w * h * 4)); for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, gl.NEAREST); }
  }
  malha(I, k, b, bulk) {
    const gl = this.gl, id = I[k]; let m = this.malhas.get(id); if (!m) { m = { vao: gl.createVertexArray(), vb: gl.createBuffer(), ib: gl.createBuffer() }; this.malhas.set(id, m); gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); [[0, 3, 0], [1, 3, 12], [2, 4, 24], [3, 2, 40]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 48, o); }); }
    m.usado = this.n; gl.bindVertexArray(m.vao); if (I[k + 6] >= 0) { const u = I[k + 3] & 512 ? gl.STREAM_DRAW : gl.STATIC_DRAW; gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(b, bulk + I[k + 6], I[k + 4] * 48), u); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(b, bulk + I[k + 7], I[k + 5] * 4), u); }
  }
  um(I, F, k, b, bulk, passe) {
    const gl = this.gl, u = this.u, m = this.m; this.malha(I, k, b, bulk); if (this.texAtual !== I[k + 1]) { this.texAtual = I[k + 1]; gl.bindTexture(gl.TEXTURE_2D, this.tex[I[k + 1]]); }
    if (passe < 4) { for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) m[c * 4 + r] = F[k + 13 + c * 3 + r]; gl.uniformMatrix4fv(u.uM, false, m); gl.uniform4f(u.uTint, F[k + 8], F[k + 9], F[k + 10], F[k + 11]); gl.uniform1f(u.uGlow, F[k + 12]); gl.uniform1f(u.uSemNevoa, I[k + 3] & 256 ? 1 : 0); }
    gl.drawElements(gl.TRIANGLES, I[k + 5], gl.UNSIGNED_INT, 0);
  }
  desenha(I, F, b, bulk, esquece) {
    const gl = this.gl, u = this.u, q = I[31] || 1; this.n++; this.texAtual = -1; this.tamanho(q); const W = 640 * q, H = 360 * q, v = (i) => [F[i], F[i + 1], F[i + 2]], cruz = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]], dot = (a, c) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2];
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.clearColor(F[20], F[21], F[22], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.p); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(u.uT, 0); gl.uniform3fv(u.uSol, v(11)); gl.uniform3fv(u.uCorSol, v(14)); gl.uniform3fv(u.uAmb, v(17)); gl.uniform3fv(u.uFog, v(20)); gl.uniform3fv(u.uFogPar, v(23)); gl.uniform1f(u.uUi, 0); gl.frontFace(gl.CW);
    const vista = (c, vj, n, inicio) => {   // c: onde começa a câmera, vj: pedaço da tela, n: quantos desenhos
    const cam = v(c), fr = v(c + 3), vw = I[vj + 2], vh = I[vj + 3]; let dir = cruz(v(c + 6), fr); const l = Math.hypot(...dir) || 1; dir = dir.map(x => x / l); const cima = cruz(fr, dir), f = 1 / Math.tan(F[c + 9] * Math.PI / 360), fx = f * vh / vw, N = .15, L = 600, z = (L + N) / (L - N), P = this.vp;
    for (let i = 0; i < 3; i++) { P[i * 4] = dir[i] * fx; P[i * 4 + 1] = cima[i] * f; P[i * 4 + 2] = fr[i] * z; P[i * 4 + 3] = fr[i]; } P[12] = -dot(dir, cam) * fx; P[13] = -dot(cima, cam) * f; P[15] = -dot(fr, cam); P[14] = P[15] * z - 2 * L * N / (L - N);
    gl.viewport(I[vj] * q, H - (I[vj + 1] + vh) * q, vw * q, vh * q); gl.uniform2f(u.uGrade, vw * q / 2, vh * q / 2); gl.uniformMatrix4fv(u.uVP, false, P); gl.uniform3fv(u.uCam, cam); gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.POLYGON_OFFSET_FILL);
    for (let passe = 0; passe < 4; passe++) {
      if (passe === 0) gl.enable(gl.CULL_FACE); else gl.disable(gl.CULL_FACE); if (passe === 2) { gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -1); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); } if (passe === 3) gl.blendFunc(gl.ONE, gl.ONE);
      gl.uniform1i(u.uPasse, passe); gl.uniform1f(u.uOpaco, passe < 2 ? 1 : 0); for (let o = 0; o < (passe === 2 ? 3 : 1); o++) for (let i = 0, k = inicio; i < n; i++, k += PASSO) if (I[k + 2] === passe && (passe !== 2 || Math.min(2, I[k + 3] & 255) === o)) this.um(I, F, k, b, bulk, passe);
    }
    }; vista(1, 33, I[0], INICIO); for (let a = I[32]; a; a = I[a]) vista(a + 2, a + 12, I[a + 1], a + 16);
    gl.viewport(0, 0, W, H); gl.disable(gl.POLYGON_OFFSET_FILL); if (I[30]) { gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1f(u.uUi, 1); gl.uniform1i(u.uPasse, 4); this.um(I, F, I[30], b, bulk, 4); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.useProgram(this.pt); gl.bindVertexArray(this.vazio); gl.bindTexture(gl.TEXTURE_2D, this.cor); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (this.n % 600 === 0) for (const [id, m] of this.malhas) if (this.n - m.usado > 1200) { gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.vb); gl.deleteBuffer(m.ib); this.malhas.delete(id); esquece(id); }
  }
}
