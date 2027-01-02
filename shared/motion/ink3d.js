'use strict';
// v2: os jogos de movimento em 3D de verdade (WebGL), com cara de quadrinho: cor chapada em dois tons e contorno de tinta preta.
// O jogo continua chamando K.box, K.ball, K.person… e o desenho 2D (ctx) continua valendo: as formas vão para uma tela WebGL
// escondida, colada na tela 2D sempre que o jogo volta a desenhar no ctx. Assim a ordem de pintura é a mesma do 2D e a
// profundidade entre as formas é de verdade.
// Só liga em navegador novo com placa de vídeo (Ink3D.ok()). TV antiga e máquina fraca ficam com o desenho 2D de shared/motion/tv.js.
// K.three = true quando está ligado. Formas a mais: K.solid, K.tube, K.cone, K.torus, K.rbox, K.dome, K.crowd, K.pic.
(function () {
  var INK = '#0f0f14', TAU = Math.PI * 2, NEAR = 0.2, FAR = 900;

  // ---------- pode usar? ----------
  var okCache = null;
  function setting() { var q = /[?&]v2=(0|1)/.exec(location.search), v = null; if (q) return q[1]; try { v = localStorage.getItem('arcade_v2'); } catch (e) { v = null; } return v; }
  function context(cv) { var o = { alpha: true, antialias: true, depth: true, premultipliedAlpha: true, failIfMajorPerformanceCaveat: setting() !== '1' }; try { return cv.getContext('webgl', o); } catch (e) { return null; } }
  function ok() {
    if (okCache !== null) return okCache;
    var s = setting(), gl; okCache = false;
    if (s === '0' || !('noModule' in document.createElement('script'))) return okCache;   // sem noModule = Chrome 60 ou mais velho
    gl = context(document.createElement('canvas'));
    okCache = !!(gl && gl.getExtension('OES_standard_derivatives'));
    if (gl && gl.getExtension('WEBGL_lose_context')) gl.getExtension('WEBGL_lose_context').loseContext();
    return okCache;
  }
  function off() { okCache = false; }

  // ---------- cores ----------
  var cols = {}, probe = null;
  function rgba(s) {
    var v = cols[s], m, d; if (v) return v;
    if (typeof s !== 'string') return [1, 1, 1, 1];
    if ((m = /^#([0-9a-f]{6})$/i.exec(s))) { m = parseInt(m[1], 16); v = [(m >> 16) / 255, (m >> 8 & 255) / 255, (m & 255) / 255, 1]; }
    else if ((m = /^rgba?\(([^)]+)\)$/.exec(s))) { m = m[1].split(','); v = [m[0] / 255, m[1] / 255, m[2] / 255, m[3] === undefined ? 1 : +m[3]]; }
    else { if (!probe) { probe = document.createElement('canvas'); probe.width = probe.height = 1; probe = probe.getContext('2d'); } probe.fillStyle = s; probe.fillRect(0, 0, 1, 1); d = probe.getImageData(0, 0, 1, 1).data; v = [d[0] / 255, d[1] / 255, d[2] / 255, 1]; }
    return (cols[s] = v);
  }
  function dark(c) { return c[0] + c[1] + c[2] < 0.36; }

  // ---------- malhas: posição 3, normal 3, casca 3, uv 2 ----------
  var M = {};
  function mesh() { return { v: [], n: 0 }; }
  function vert(m, p, n, h, u, v) { m.v.push(p[0], p[1], p[2], n[0], n[1], n[2], h[0], h[1], h[2], u, v); m.n++; }
  function norm(a) { var l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function tri(m, a, b, c) {   // cada canto: [p, n, h, u, v]; conserta o sentido pela normal
    var A = a[0], e = [b[0][0] - A[0], b[0][1] - A[1], b[0][2] - A[2]], f = [c[0][0] - A[0], c[0][1] - A[1], c[0][2] - A[2]], n = cross(e, f), s = n[0] * (a[1][0] + b[1][0] + c[1][0]) + n[1] * (a[1][1] + b[1][1] + c[1][1]) + n[2] * (a[1][2] + b[1][2] + c[1][2]), t;
    if (s < 0) { t = b; b = c; c = t; }
    vert(m, a[0], a[1], a[2], a[3], a[4]); vert(m, b[0], b[1], b[2], b[3], b[4]); vert(m, c[0], c[1], c[2], c[3], c[4]);
  }
  function quad(m, a, b, c, d) { tri(m, a, b, c); tri(m, a, c, d); }
  function boxMesh(tx, tz) {   // cubo de -0,5 a 0,5; tx/tz = largura do topo (tronco de pirâmide)
    var m = mesh(), ax, s, i, c, q, P = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (ax = 0; ax < 3; ax++) for (s = -1; s <= 1; s += 2) {
      q = []; for (i = 0; i < 4; i++) { c = ax === 0 ? [s, P[i][0], P[i][1]] : ax === 1 ? [P[i][0], s, P[i][1]] : [P[i][0], P[i][1], s]; q.push([[c[0] / 2 * (c[1] > 0 ? tx : 1), c[1] / 2, c[2] / 2 * (c[1] > 0 ? tz : 1)], ax === 0 ? [s, 0, 0] : ax === 1 ? [0, s, 0] : [0, 0, s], norm(c), (P[i][0] + 1) / 2, (P[i][1] + 1) / 2]); }
      quad(m, q[0], q[1], q[2], q[3]);
    }
    return m;
  }
  function roundMesh(fn, nu, nv, uvEdge) {   // superfície de revolução: fn(u) → [raio, y, nr, ny]
    var m = mesh(), i, j, a, b, k0, k1;
    function pt(u, t) { var q = fn(u), c = Math.cos(t), s = Math.sin(t), n = norm([q[2] * c, q[3], q[2] * s]); return [[q[0] * c, q[1], q[0] * s], n, n, 0.5, uvEdge ? u : 0.5]; }
    for (i = 0; i < nu; i++) for (j = 0; j < nv; j++) { k0 = i / nu; k1 = (i + 1) / nu; a = j / nv * TAU; b = (j + 1) / nv * TAU; quad(m, pt(k0, a), pt(k1, a), pt(k1, b), pt(k0, b)); }
    return m;
  }
  function cap(m, y, r, nv) { var j, a, b, n = [0, y > 0 ? 1 : -1, 0]; function pt(t, R) { var c = Math.cos(t), s = Math.sin(t); return [[c * R, y, s * R], n, R ? norm([c, n[1] * 0.7, s]) : n, 0.5, R ? 1 : 0.5]; } for (j = 0; j < nv; j++) { a = j / nv * TAU; b = (j + 1) / nv * TAU; tri(m, pt(0, 0), pt(a, r), pt(b, r)); } }
  function makeMeshes() {
    M.box = boxMesh(1, 1); M.wedge = boxMesh(0.74, 0.74);
    M.ball = roundMesh(function (u) { var a = (u - 0.5) * Math.PI; return [Math.cos(a), Math.sin(a), Math.cos(a), Math.sin(a)]; }, 14, 24);
    M.dot = roundMesh(function (u) { var a = (u - 0.5) * Math.PI; return [Math.cos(a), Math.sin(a), Math.cos(a), Math.sin(a)]; }, 6, 10);
    M.mid = roundMesh(function (u) { var a = (u - 0.5) * Math.PI; return [Math.cos(a), Math.sin(a), Math.cos(a), Math.sin(a)]; }, 8, 14);   // só para K.batch
    M.dome = roundMesh(function (u) { var a = u * Math.PI / 2; return [Math.cos(a), Math.sin(a), Math.cos(a), Math.sin(a)]; }, 8, 24); cap(M.dome, 0, 1, 24);
    M.cyl = roundMesh(function (u) { return [1, u - 0.5, 1, 0]; }, 1, 28, true); cap(M.cyl, 0.5, 1, 28); cap(M.cyl, -0.5, 1, 28);
    M.tube = roundMesh(function (u) { return [1, u - 0.5, 1, 0]; }, 1, 14);
    M.cone = roundMesh(function (u) { return [1 - u, u - 0.5, 1, 1]; }, 1, 24); cap(M.cone, -0.5, 1, 24);
    M.torus = (function () {   // anel de raio 1 e grossura 0,09 no plano XY
      var m = mesh(), i, j, T = 0.09; function pt(a, b) { var c = Math.cos(a), s = Math.sin(a), n = [Math.cos(b) * c, Math.cos(b) * s, Math.sin(b)]; return [[c + n[0] * T, s + n[1] * T, n[2] * T], n, n, 0.5, 0.5]; }
      for (i = 0; i < 28; i++) for (j = 0; j < 8; j++) quad(m, pt(i / 28 * TAU, j / 8 * TAU), pt((i + 1) / 28 * TAU, j / 8 * TAU), pt((i + 1) / 28 * TAU, (j + 1) / 8 * TAU), pt(i / 28 * TAU, (j + 1) / 8 * TAU)); return m;
    })();
  }

  // ---------- sombreadores ----------
  var VS = 'attribute vec3 p,n,h;attribute vec2 t;uniform vec3 X,Y,Z,T,NX,NY,NZ,eye,R,U,F;uniform vec4 P;uniform vec3 res;uniform vec4 o;uniform vec2 sh;varying vec3 vn,vl;varying vec2 vt;varying float vd;' +
    'void main(){vec3 q,w=vec3(0.);vl=n;vt=t;if(o.x<.5){w=X*p.x+Y*p.y+Z*p.z+T;vn=NX*n.x+NY*n.y+NZ*n.z;vec3 e=w-eye;q=vec3(dot(e,R),dot(e,U),dot(e,F));}else{q=p;vn=n;}' +
    'float d=q.z;vd=d;gl_Position=vec4(q.x*P.x,q.y*P.y,P.z*d+P.w-o.w*1.0e-6*d,d);' +
    'if(o.y>0.){vec3 k=NX*h.x+NY*h.y+NZ*h.z;vec2 g=vec2(dot(k,R),dot(k,U));float l=length(g);if(l>1e-5)g/=l;float b=1.+.32*sin(dot(p,vec3(5.1,7.3,4.7))*2.1+res.z*2.4)+.16*sin(dot(p,vec3(11.,3.,13.))*2.+res.z*1.7);float pw=o.z>0.?min(o.y,max(.9,o.z*.05/max(d,.2)+.5)):o.y;gl_Position.xy+=g*pw*b*2./res.xy*gl_Position.w;}' +
    'gl_Position.xy+=sh*gl_Position.w;}';
  var FS = '#extension GL_OES_standard_derivatives:enable\nprecision highp float;varying vec3 vn,vl;varying vec2 vt;varying float vd;uniform vec4 c,ct,cs;uniform vec4 m;uniform vec3 L;uniform sampler2D s;uniform vec4 fog;uniform float fz,nr;' +
    'void main(){if(nr>0.&&vd<nr+4.*fract(dot(floor(gl_FragCoord.xy/2.),vec2(.37,.61))))discard;if(m.x>1.5){vec4 x=texture2D(s,vt);if(x.a<.02)discard;gl_FragColor=x*c.a;gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(gl_FragColor.a),m.w);return;}' +
    'vec4 k=c;if(m.x>.5){k=vl.y>.6?ct:abs(vl.x)>.6?cs:c;vec3 N=normalize(vn);float l=dot(N,L);vec3 dk=k.rgb*vec3(.60,.58,.72);float a=fwidth(l)+.004;' +
    'vec2 g=gl_FragCoord.xy/m.z;float w=abs(fract((g.x+g.y)*.14)-.5)*2.;float ht=step(.74,w)*step(l,.30)*step(.02,l);vec3 r=mix(dk,k.rgb,smoothstep(-a,a,l-.02));r=mix(r,dk,ht*.75);r+=vec3(.10)*smoothstep(.93,.95,l)*step(l,1.1);k.rgb=r;' +
    'if(m.y>0.){float my=fz>0.?min(m.y,max(.8,fz*.04/max(vd,.2)+.4)):m.y;vec2 f=max(fwidth(vt),vec2(1e-6)),e=min(vt,1.-vt)/f;float q=min(e.x,e.y);k.rgb=mix(vec3(.059,.059,.078),k.rgb,smoothstep(my-.7,my+.5,q));}}' +
    'k.rgb=mix(k.rgb,fog.rgb,fog.a*smoothstep(30.,160.,vd));k.rgb=mix(k.rgb,vec3(1.),m.w);gl_FragColor=vec4(k.rgb*k.a,k.a);}';

  // ---------- tela WebGL ----------
  function Screen() {
    var cv = this.canvas = document.createElement('canvas'), gl = this.gl = context(cv), self = this, k, a;
    if (!gl || !gl.getExtension('OES_standard_derivatives')) throw new Error('sem WebGL');
    function sh(t, src) { var s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
    var pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    a = ['p', 'n', 'h', 't']; for (k = 0; k < 4; k++) gl.bindAttribLocation(pr, k, a[k]);
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr)); gl.useProgram(pr);
    this.u = {}; a = 'X,Y,Z,T,NX,NY,NZ,eye,R,U,F,P,res,o,sh,c,ct,cs,m,L,s,fog,fz,nr'.split(','); for (k = 0; k < a.length; k++) this.u[a[k]] = gl.getUniformLocation(pr, a[k]);
    if (!M.box) makeMeshes();
    this.buf = {}; for (k in M) { this.buf[k] = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf[k]); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(M[k].v), gl.STATIC_DRAW); }
    this.dyn = gl.createBuffer(); this.arr = new Float32Array(11 * 6000); this.bound = null;
    for (k = 0; k < 4; k++) gl.enableVertexAttribArray(k);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.uniform1i(this.u.s, 0);
    cv.addEventListener('webglcontextlost', function () { self.lost = true; });
    this.dirty = false; this.layer = 0; this.mask = true; this.tex = [];
  }
  Screen.prototype.size = function (w, h) { if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; } this.gl.viewport(0, 0, w, h); };
  Screen.prototype.bind = function (b) {
    if (this.bound === b) return; this.bound = b; var gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 44, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 44, 12); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 44, 24); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 44, 36);
  };
  Screen.prototype.setMask = function (v) { if (this.mask !== v) { this.mask = v; this.gl.depthMask(v); } };
  Screen.prototype.texture = function (img) {
    var gl = this.gl, i, t; for (i = 0; i < this.tex.length; i++) if (this.tex[i].img === img) { t = this.tex[i]; break; }
    if (!t) { t = { img: img, id: gl.createTexture(), v: -1 }; this.tex.push(t); }
    gl.bindTexture(gl.TEXTURE_2D, t.id);
    if (t.v !== (img.inkVersion || 0)) {
      t.v = img.inkVersion || 0; gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    }
  };
  Screen.prototype.dispose = function () { var x = this.gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); };

  // ---------- liga no Kit ----------
  // K é um Kit de shared/motion/tv.js; troca as formas dele por sólidos e faz o ctx colar o 3D antes de cada desenho 2D
  function attach(K) {
    var S = new Screen(), gl = S.gl, u = S.u, c = K.ctx, proto = Object.getPrototypeOf(c), depth = 0, old = {}, name;
    K.three = true; K.screen3 = S; K.sx = K.sy = 0; K.flashAll = 0; K.fog = null;
    for (name in K) old[name] = K[name];

    function flush2d() {
      if (!S.dirty) return; S.dirty = false;
      proto.save.call(c); proto.setTransform.call(c, 1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.shadowBlur = 0;
      proto.drawImage.call(c, S.canvas, 0, 0); proto.restore.call(c);
      gl.clear(gl.COLOR_BUFFER_BIT); K.flushes++;
    }
    ['fill', 'stroke', 'fillRect', 'strokeRect', 'clearRect', 'fillText', 'strokeText', 'drawImage', 'clip'].forEach(function (f) { c[f] = function () { if (S.dirty) flush2d(); return proto[f].apply(c, arguments); }; });
    K.paste = flush2d;

    K.begin3 = function () {   // começo do quadro: a câmera do jogo (ou uma de frente para o plano 16×9)
      var cam = K.cam, D = 14;
      gl.disable(gl.SCISSOR_TEST); S.size(K.W, K.H); S.dirty = false; S.layer = 0; S.setMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); K.flushes = 0; K.draws = 0;
      if (!cam) { K.eye = { x: 0, y: 0, z: -D }; K.R = [1, 0, 0]; K.UP = [0, 1, 0]; K.F = [0, 0, 1]; K.focal = K.u * D; } else K.eye = cam;
      K.sync3();
    };
    // tela dividida: K.view3(x, y, w, h) depois de pôr K.W e K.H da fatia e antes do K.look; K.view3() no fim volta à tela toda
    K.view3 = function (x, y, w, h) {
      flush2d(); if (w === undefined) { gl.disable(gl.SCISSOR_TEST); gl.viewport(0, 0, S.canvas.width, S.canvas.height); return; }
      x = Math.round(x); w = Math.round(w); h = Math.round(h); y = S.canvas.height - Math.round(y) - h;
      gl.viewport(x, y, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(x, y, w, h); S.setMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); S.layer = 0;
    };
    K.sync3 = function () {
      var e = K.eye = K.cam || K.eye, L = norm(K.light || (K.cam ? [-0.55, 0.9, -0.55] : [-0.5, 0.75, -0.8]));
      gl.uniform3f(u.eye, e.x, e.y, e.z); gl.uniform3fv(u.R, K.R); gl.uniform3fv(u.U, K.UP); gl.uniform3fv(u.F, K.F);
      gl.uniform4f(u.P, K.focal * 2 / K.W, K.focal * 2 / K.H, (FAR + NEAR) / (FAR - NEAR), -2 * FAR * NEAR / (FAR - NEAR));
      gl.uniform3f(u.res, K.W, K.H, Math.floor(K.time * 7) % 97); gl.uniform2f(u.sh, K.sx * 2 / K.W, -K.sy * 2 / K.H); gl.uniform3fv(u.L, L);
      var f = K.fog ? rgba(K.fog) : null; gl.uniform4f(u.fog, f ? f[0] : 0, f ? f[1] : 0, f ? f[2] : 0, f ? 0.6 : 0);
    };
    K.look = function (t) { old.look.call(K, t); K.eye = K.cam; K.sync3(); };
    K.cs = function (q) { var e = K.eye, x = q[0] - e.x, y = q[1] - e.y, z = q[2] - e.z, R = K.R, U = K.UP, F = K.F; return [x * R[0] + y * R[1] + z * R[2], x * U[0] + y * U[1] + z * U[2], x * F[0] + y * F[1] + z * F[2]]; };

    function inkPx(d, r) { var s = K.focal / Math.max(0.2, d), w = K.H * 0.0042; return Math.max(0.9, Math.min(w, r ? r * s * 0.24 : w, s * 0.05 + 0.5)); }
    function set4(loc, v, a) { gl.uniform4f(loc, v[0], v[1], v[2], v[3] * a); }

    // sólido: malha, centro T e eixos X, Y, Z (já no tamanho). o: {top, side, ink:false, edge:false, flash, alpha, flat, r}
    K.solid = function (m, T, X, Y, Z, color, o) {
      o = o || {};
      var q = K.cs(T), ex = Math.sqrt(X[0] * X[0] + X[1] * X[1] + X[2] * X[2]), ey = Math.sqrt(Y[0] * Y[0] + Y[1] * Y[1] + Y[2] * Y[2]), ez = Math.sqrt(Z[0] * Z[0] + Z[1] * Z[1] + Z[2] * Z[2]), rad = ex + ey + ez;
      if (q[2] + rad < NEAR || !ex || !ey || !ez) return;
      var col = rgba(color), a = c.globalAlpha * (o.alpha === undefined ? 1 : o.alpha), al = col[3] * a, det = X[0] * (Y[1] * Z[2] - Y[2] * Z[1]) - X[1] * (Y[0] * Z[2] - Y[2] * Z[0]) + X[2] * (Y[0] * Z[1] - Y[1] * Z[0]);
      if (al < 0.004) return;
      S.bind(S.buf[m]); gl.uniform3f(u.X, X[0], X[1], X[2]); gl.uniform3f(u.Y, Y[0], Y[1], Y[2]); gl.uniform3f(u.Z, Z[0], Z[1], Z[2]); gl.uniform3f(u.T, T[0], T[1], T[2]);
      ex *= ex; ey *= ey; ez *= ez; gl.uniform3f(u.NX, X[0] / ex, X[1] / ex, X[2] / ex); gl.uniform3f(u.NY, Y[0] / ey, Y[1] / ey, Y[2] / ey); gl.uniform3f(u.NZ, Z[0] / ez, Z[1] / ez, Z[2] / ez);
      set4(u.c, col, a); set4(u.ct, o.top ? rgba(o.top) : col, a); set4(u.cs, o.side ? rgba(o.side) : col, a);
      var px = o.ink === false ? 0 : inkPx(Math.max(NEAR, q[2]), o.r || Math.min(Math.sqrt(ex), Math.sqrt(ey), Math.sqrt(ez)));
      S.setMask(al > 0.97); gl.enable(gl.CULL_FACE); gl.frontFace(det > 0 ? gl.CW : gl.CCW); gl.cullFace(gl.BACK);
      gl.uniform4f(u.o, 0, 0, 0, S.layer); gl.uniform4f(u.m, o.flat ? 0 : 1, px && o.edge !== false ? px * 0.8 : 0, K.H / 720, Math.max(o.flash || 0, K.flashAll)); gl.drawArrays(gl.TRIANGLES, 0, M[m].n);
      if (px && al > 0.3) { gl.cullFace(gl.FRONT); gl.uniform4f(u.c, 0.059, 0.059, 0.078, al); gl.uniform4f(u.o, 0, px * (o.inkK || 1), 0, S.layer); gl.uniform4f(u.m, 0, 0, 1, 0); gl.drawArrays(gl.TRIANGLES, 0, M[m].n); }
      S.dirty = true; K.draws++;
    };

    // cena parada (pista, árvores) ou modelo de muitas peças (kart): junta tudo por cor e desenha em poucas chamadas.
    // var b = K.batch(); b.solid(malha, T, X, Y, Z, cor, o); b.face(pontos, cor, o); b.hexa(8 cantos, cor, o); b.done(); K.drawBatch(b, {T, X, Y, Z, near, alpha, flash})
    // o: {top, ink:false, edge:false, flat, inkK, two}; near = some o que estiver mais perto da câmera do que isso
    K.batch = function () {
      var g = {}, B = { list: [] };
      function group(color, o) { var k = [color, o.top || '', o.flat ? 1 : 0, o.ink === false ? 0 : o.inkK || 1, o.edge === false ? 0 : 1, o.two ? 1 : 0, o.layer || 0].join('|'); if (!g[k]) B.list.push(g[k] = { color: color, o: o, v: [], n: 0, buf: null }); return g[k]; }
      B.solid = function (m, T, X, Y, Z, color, o) {
        var d = group(color, o || {}), v = M[m].v, n = M[m].n, i, j, k, a, l, lx = X[0] * X[0] + X[1] * X[1] + X[2] * X[2], ly = Y[0] * Y[0] + Y[1] * Y[1] + Y[2] * Y[2], lz = Z[0] * Z[0] + Z[1] * Z[1] + Z[2] * Z[2], cr = cross(X, Y), mir = cr[0] * Z[0] + cr[1] * Z[1] + cr[2] * Z[2] < 0;   // espelhada: troca a volta do triângulo
        for (i = 0; i < n; i++) {
          k = (mir && i % 3 ? i + (i % 3 === 1 ? 1 : -1) : i) * 11; a = [];
          for (j = 0; j < 3; j++) a.push(T[j] + X[j] * v[k] + Y[j] * v[k + 1] + Z[j] * v[k + 2]);
          for (l = 3; l < 9; l += 3) a = a.concat(norm([X[0] / lx * v[k + l] + Y[0] / ly * v[k + l + 1] + Z[0] / lz * v[k + l + 2], X[1] / lx * v[k + l] + Y[1] / ly * v[k + l + 1] + Z[1] / lz * v[k + l + 2], X[2] / lx * v[k + l] + Y[2] / ly * v[k + l + 1] + Z[2] / lz * v[k + l + 2]]));
          for (j = 0; j < 9; j++) d.v.push(a[j]); d.v.push(v[k + 9], v[k + 10]);
        }
        d.n += n;
      };
      B.face = function (p, color, o) {   // polígono convexo chapado, sem contorno, visto dos dois lados
        var d = group(color, { flat: true, ink: false, edge: false, two: true, layer: (o && o.layer) || 0 }), i, j, q, up = (o && o.up) || 0;
        for (i = 1; i < p.length - 1; i++) for (j = 0; j < 3; j++) { q = p[j ? i + j - 1 : 0]; d.v.push(q[0], q[1] + up, q[2], 0, 1, 0, 0, 1, 0, 0.5, 0.5); d.n++; }
      };
      B.hexa = function (P, color, o) {   // sólido de 8 cantos: 0-3 embaixo, 4-7 em cima, na mesma volta
        var d = group(color, o || {}), m = { v: d.v, n: 0 }, F = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], C = [0, 0, 0], i, j, q, n, a, b, c2, e;
        for (i = 0; i < 8; i++) for (j = 0; j < 3; j++) C[j] += P[i][j] / 8;
        for (i = 0; i < 6; i++) {
          a = P[F[i][0]]; b = P[F[i][1]]; c2 = P[F[i][2]]; e = P[F[i][3]]; n = norm(cross([c2[0] - a[0], c2[1] - a[1], c2[2] - a[2]], [e[0] - b[0], e[1] - b[1], e[2] - b[2]]));
          if (n[0] * (a[0] + c2[0] - 2 * C[0]) + n[1] * (a[1] + c2[1] - 2 * C[1]) + n[2] * (a[2] + c2[2] - 2 * C[2]) < 0) n = [-n[0], -n[1], -n[2]];
          q = []; for (j = 0; j < 4; j++) { a = P[F[i][j]]; q.push([a, n, norm([a[0] - C[0], a[1] - C[1], a[2] - C[2]]), j === 1 || j === 2 ? 1 : 0, j > 1 ? 1 : 0]); } quad(m, q[0], q[1], q[2], q[3]);
        }
        d.n += m.n;
      };
      B.done = function () { for (var i = 0; i < B.list.length; i++) { var d = B.list[i]; d.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, d.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d.v), gl.STATIC_DRAW); d.v = null; } S.bound = null; g = {}; return B; };
      B.free = function () { for (var i = 0; i < B.list.length; i++) if (B.list[i].buf) gl.deleteBuffer(B.list[i].buf); B.list = []; S.bound = null; };
      return B;
    };
    K.drawBatch = function (B, q) {
      q = q || {}; var T = q.T || [0, 0, 0], X = q.X || [1, 0, 0], Y = q.Y || [0, 1, 0], Z = q.Z || [0, 0, 1], i, d, o, col, a = c.globalAlpha * (q.alpha === undefined ? 1 : q.alpha), px = Math.max(0.9, K.H * 0.0042), x = X[0] * X[0] + X[1] * X[1] + X[2] * X[2], y = Y[0] * Y[0] + Y[1] * Y[1] + Y[2] * Y[2], z = Z[0] * Z[0] + Z[1] * Z[1] + Z[2] * Z[2];
      gl.uniform3fv(u.X, X); gl.uniform3fv(u.Y, Y); gl.uniform3fv(u.Z, Z); gl.uniform3fv(u.T, T); gl.uniform3f(u.NX, X[0] / x, X[1] / x, X[2] / x); gl.uniform3f(u.NY, Y[0] / y, Y[1] / y, Y[2] / y); gl.uniform3f(u.NZ, Z[0] / z, Z[1] / z, Z[2] / z);
      gl.uniform1f(u.fz, K.focal); gl.uniform1f(u.nr, q.near || 0); S.setMask(a > 0.97); gl.frontFace(gl.CW);
      for (i = 0; i < B.list.length; i++) {
        d = B.list[i]; o = d.o; col = rgba(d.color); S.bind(d.buf); set4(u.c, col, a); set4(u.ct, o.top ? rgba(o.top) : col, a); set4(u.cs, col, a);
        if (o.two) gl.disable(gl.CULL_FACE); else { gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); }
        gl.uniform4f(u.o, 0, 0, 0, o.layer || 0); gl.uniform4f(u.m, o.flat ? 0 : 1, o.edge !== false && o.ink !== false ? px * 0.8 * (o.inkK || 1) : 0, K.H / 720, Math.max(q.flash || 0, K.flashAll)); gl.drawArrays(gl.TRIANGLES, 0, d.n); K.draws++;
        if (o.ink !== false && a > 0.3 && !q.noHull) { gl.cullFace(gl.FRONT); gl.uniform4f(u.c, 0.059, 0.059, 0.078, a); gl.uniform4f(u.o, 0, px * (o.inkK || 1), K.focal, 0); gl.uniform4f(u.m, 0, 0, 1, 0); gl.drawArrays(gl.TRIANGLES, 0, d.n); }
      }
      gl.uniform1f(u.fz, 0); gl.uniform1f(u.nr, 0); S.dirty = true;
    };

    // triângulos já no espaço da câmera (linhas e polígonos)
    var nv = 0;
    function put(q, x, y) { var a = S.arr, i = nv * 11; a[i] = q[0]; a[i + 1] = q[1]; a[i + 2] = q[2]; a[i + 3] = 0; a[i + 4] = 0; a[i + 5] = -1; a[i + 9] = x || 0; a[i + 10] = y || 0; nv++; }
    function send(col, alpha, img, flash) {
      if (!nv) return; var al = col[3] * alpha; if (al < 0.004) { nv = 0; return; }
      S.bind(S.dyn); gl.bufferData(gl.ARRAY_BUFFER, S.arr.subarray(0, nv * 11), gl.DYNAMIC_DRAW); gl.disable(gl.CULL_FACE); S.setMask(al > 0.97); S.layer += 1;
      set4(u.c, col, alpha); gl.uniform4f(u.o, 1, 0, 0, S.layer); gl.uniform4f(u.m, img ? 2 : 0, 0, 1, Math.max(flash || 0, K.flashAll)); if (img) S.texture(img);
      gl.drawArrays(gl.TRIANGLES, 0, nv); nv = 0; S.dirty = true; K.draws++;
    }
    function seg(a, b, wa, wb) {   // faixa virada para a câmera, com ponta redonda
      var N = NEAR, t, pa, pb, dx, dy, l, i, A, B2, s, n = 5; if (a[2] < N && b[2] < N) return;
      if (a[2] < N) { t = (N - a[2]) / (b[2] - a[2]); a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, N]; }
      if (b[2] < N) { t = (N - b[2]) / (a[2] - b[2]); b = [b[0] + (a[0] - b[0]) * t, b[1] + (a[1] - b[1]) * t, N]; }
      pa = [a[0] / a[2], a[1] / a[2]]; pb = [b[0] / b[2], b[1] / b[2]]; dx = pb[0] - pa[0]; dy = pb[1] - pa[1]; l = Math.sqrt(dx * dx + dy * dy); if (l < 1e-7) { dx = 1; dy = 0; } else { dx /= l; dy /= l; }
      if (nv + 6 + n * 6 > 5990) return; wa /= 2; wb /= 2;
      var p1 = [a[0] - dy * wa, a[1] + dx * wa, a[2]], p2 = [a[0] + dy * wa, a[1] - dx * wa, a[2]], p3 = [b[0] + dy * wb, b[1] - dx * wb, b[2]], p4 = [b[0] - dy * wb, b[1] + dx * wb, b[2]];
      put(p1); put(p2); put(p3); put(p1); put(p3); put(p4);
      for (s = 0; s < 2; s++) { A = s ? b : a; t = s ? wb : wa; B2 = s ? 1 : -1; for (i = 0; i < n; i++) { var x0 = -Math.PI / 2 + i / n * Math.PI, x1 = x0 + Math.PI / n; put(A); put([A[0] + (dx * Math.cos(x0) * B2 - dy * Math.sin(x0)) * t, A[1] + (dy * Math.cos(x0) * B2 + dx * Math.sin(x0)) * t, A[2]]); put([A[0] + (dx * Math.cos(x1) * B2 - dy * Math.sin(x1)) * t, A[1] + (dy * Math.cos(x1) * B2 + dx * Math.sin(x1)) * t, A[2]]); } }
    }
    function ribbon(pts, color, w, back, alpha, px) {   // w em metros, ou px em pixels
      var i, a, b, q = []; for (i = 0; i < pts.length; i++) { a = K.cs(pts[i]); if (back) { b = (a[2] + back) / Math.max(0.01, a[2]); if (a[2] > NEAR) a = [a[0] * b, a[1] * b, a[2] * b]; } q.push(a); }
      function W(z, k) { var m = Math.max(NEAR, z) / K.focal; return px ? px * m : Math.max(w * k, m * 1.1); }
      for (i = 1; i < q.length; i++) seg(q[i - 1], q[i], W(q[i - 1][2], 1), W(q[i][2], 1));
      send(rgba(color), c.globalAlpha * (alpha === undefined ? 1 : alpha));
    }
    K.ribbon = ribbon;

    function ears(p) {   // triângulos de um polígono qualquer (plano); convexo = leque
      var n = p.length, o = [], i, ax, ay, N = [0, 0, 0], a, b, ids = [], s, pos = 0, neg = 0, e, f, x, guard = 0; if (n < 3) return o;
      for (i = 0; i < n; i++) { a = p[i]; b = p[(i + 1) % n]; N[0] += (a[1] - b[1]) * (a[2] + b[2]); N[1] += (a[2] - b[2]) * (a[0] + b[0]); N[2] += (a[0] - b[0]) * (a[1] + b[1]); }
      s = Math.abs(N[0]) > Math.abs(N[1]) ? (Math.abs(N[0]) > Math.abs(N[2]) ? 0 : 2) : (Math.abs(N[1]) > Math.abs(N[2]) ? 1 : 2); ax = (s + 1) % 3; ay = (s + 2) % 3; s = N[s] < 0 ? -1 : 1;
      function turn(a, b, d) { return ((b[ax] - a[ax]) * (d[ay] - a[ay]) - (b[ay] - a[ay]) * (d[ax] - a[ax])) * s; }
      for (i = 0; i < n; i++) { x = turn(p[i], p[(i + 1) % n], p[(i + 2) % n]); if (x < -1e-7) neg++; else pos++; ids.push(i); }
      if (!neg || n > 120) { for (i = 1; i < n - 1; i++) o.push(0, i, i + 1); return o; }
      while (ids.length > 3 && guard++ < 400) {
        for (i = 0; i < ids.length; i++) {
          a = p[ids[i]]; b = p[ids[(i + 1) % ids.length]]; e = p[ids[(i + 2) % ids.length]]; if (turn(a, b, e) <= 0) continue;
          for (f = 0; f < ids.length; f++) { x = p[ids[f]]; if (x === a || x === b || x === e) continue; if (turn(a, b, x) >= 0 && turn(b, e, x) >= 0 && turn(e, a, x) >= 0) break; }
          if (f === ids.length) { o.push(ids[i], ids[(i + 1) % ids.length], ids[(i + 2) % ids.length]); ids.splice((i + 1) % ids.length, 1); break; }
        }
        if (i === ids.length) break;
      }
      for (i = 1; i < ids.length - 1; i++) o.push(ids[0], ids[i], ids[i + 1]);
      return o;
    }
    K.poly = function (pts, fill, stroke, lw) {
      var i, q = [], t, vis = false; for (i = 0; i < pts.length; i++) { q.push(K.cs(pts[i])); if (q[i][2] > NEAR) vis = true; } if (!vis || pts.length < 3) return;
      if (fill && typeof fill === 'string') { t = ears(pts); for (i = 0; i < t.length && i < 5900; i++) put(q[t[i]]); send(rgba(fill), c.globalAlpha); }
      if (stroke) ribbon(pts.concat([pts[0]]), stroke, 0, 0, 1, lw || Math.max(1.5, K.H * 0.004));
    };
    K.path = function (pts, color, w) {
      var i, col = rgba(color), flat = true, big; w = w || 0.05;
      for (i = 0; i < pts.length; i++) if (Math.abs(pts[i][1] - pts[0][1]) > 0.002 || pts[i][1] > 0.15) flat = false;
      big = w * K.focal / Math.max(0.3, K.cs(pts[0])[2]);
      if (flat || col[3] * c.globalAlpha < 0.97 || big < 3.2) return ribbon(pts, color, w);
      if (dark(col)) return ribbon(pts, color, w, w * 0.9);
      for (i = 1; i < pts.length; i++) K.tube(pts[i - 1], pts[i], w / 2, color);
    };
    K.line = function (a, b, color, w) { K.path([a, b], color, w); };
    K.floor = function (x0, z0, x1, z1, fill, stroke, y) { y = y || 0; K.poly([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], fill, stroke); };
    function frame(a, b) {   // eixos de um cano de a até b
      var y = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.sqrt(y[0] * y[0] + y[1] * y[1] + y[2] * y[2]), n = l ? [y[0] / l, y[1] / l, y[2] / l] : [0, 1, 0], x = norm(cross(Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], n)), z = cross(x, n);
      return { y: l ? y : [0, 1e-4, 0], x: x, z: z, l: l, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2] };
    }
    function mul(v, k) { return [v[0] * k, v[1] * k, v[2] * k]; }
    K.tube = function (a, b, r, color, o) {   // cano com pontas redondas
      o = o || {}; var f = frame(a, b), sm = r * K.focal / Math.max(0.3, K.cs(a)[2]) > 14 ? 'ball' : 'dot', q = { ink: o.ink, flash: o.flash, alpha: o.alpha, flat: o.flat, r: r };
      if (f.l > 1e-4) K.solid('tube', f.m, mul(f.x, r), f.y, mul(f.z, r), color, q);
      if (o.caps !== false) { K.solid(sm, a, [r, 0, 0], [0, r, 0], [0, 0, r], color, q); K.solid(sm, b, [r, 0, 0], [0, r, 0], [0, 0, r], color, q); }
    };
    K.rod = function (a, b, r, color, o) { var f = frame(a, b); K.solid('cyl', f.m, mul(f.x, r), f.y, mul(f.z, r), color, o); };   // cilindro com tampa, em qualquer direção
    K.cone = function (a, b, r, color, o) { var f = frame(a, b); K.solid('cone', f.m, mul(f.x, r), f.y, mul(f.z, r), color, o); };   // base em a, ponta em b
    K.torus = function (p, r, color, n, k) { var z = norm(n || [0, 0, 1]), x = norm(cross(Math.abs(z[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], z)), y = cross(z, x); K.solid('torus', p, mul(x, r), mul(y, r), mul(z, r * (k || 1)), color, { r: r * 0.2 }); };
    K.dome = function (x, y, z, r, h, color, o) { K.solid('dome', [x, y, z], [r, 0, 0], [0, h, 0], [0, 0, r], color, o); };
    K.egg = function (x, y, z, rx, ry, rz, color, o) { K.solid('ball', [x, y, z], [rx, 0, 0], [0, ry, 0], [0, 0, rz], color, o); };
    // caixa girada: centro, tamanho e eixos (yaw em radianos; roll opcional)
    K.rbox = function (x, y, z, w, h, d, yaw, color, o) { var s = Math.sin(yaw || 0), k = Math.cos(yaw || 0), r = (o && o.roll) || 0, cr = Math.cos(r), sr = Math.sin(r), R = [k, 0, -s], Z = [s, 0, k], X = [R[0] * cr, sr, R[2] * cr], Y = [-R[0] * sr, cr, -R[2] * sr]; K.solid(o && o.wedge ? 'wedge' : 'box', [x, y, z], mul(X, w), mul(Y, h), mul(Z, d), color, o); };
    K.box = function (x, y, z, w, h, d, color, o) {
      o = o || {}; var st = o.stroke === undefined ? INK : o.stroke; if (!(h > 0)) return;
      K.solid('box', [x, y + h / 2, z], [w, 0, 0], [0, h, 0], [0, 0, d], color, { top: o.top, side: o.side, ink: st ? undefined : false, edge: !!st, flash: o.flash, alpha: o.alpha, flat: o.flat });
    };
    K.cyl = function (x, y, z, r, h, color, top, o) { if (h > 0) K.solid('cyl', [x, y + h / 2, z], [r, 0, 0], [0, h, 0], [0, 0, r], color, { top: top, alpha: o && o.alpha, flash: o && o.flash }); };
    K.ball = function (x, y, z, r, color, o) {
      var q = K.p(x, y, z); if (q.d < 0.15) return; r = Math.max(r, 2.2 / q.s);
      K.solid(r * q.s > 12 ? 'ball' : 'dot', [x, y, z], [r, 0, 0], [0, r, 0], [0, 0, r], color, o && { flash: o.flash, ink: o.ink, alpha: o.alpha });
      if (o && o.mark) { var R = r * q.s; flush2d(); c.save(); c.beginPath(); c.arc(q.x, q.y, R * 0.96, 0, TAU); c.clip(); o.mark(c, q.x, q.y, R); c.restore(); }
      return q;
    };
    // imagem de pé, virada para a câmera: base no centro de baixo
    K.sprite = function (img, x, y, z, w, h) { K.pic(img, [x, y + h / 2, z], w, h); };
    K.pic = function (img, p, w, h, o) {
      o = o || {}; var q = K.cs(p), X = o.x ? null : 1, a, b, d, e, r = o.roll || 0, k = Math.cos(r), s = Math.sin(r), hx = w / 2, hy = h / 2; if (q[2] < 0.2) return;
      if (X) { var zz = q[2] - (o.near || 0), f = zz / q[2]; q = [q[0] * f, q[1] * f, zz]; function at(i, j) { return [q[0] + (i * hx * k - j * hy * s) * f, q[1] + (i * hx * s + j * hy * k) * f, zz]; } a = at(-1, -1); b = at(1, -1); d = at(1, 1); e = at(-1, 1); }
      else { function wp(i, j) { return K.cs([p[0] + o.x[0] * hx * i + o.y[0] * hy * j, p[1] + o.x[1] * hx * i + o.y[1] * hy * j, p[2] + o.x[2] * hx * i + o.y[2] * hy * j]); } a = wp(-1, -1); b = wp(1, -1); d = wp(1, 1); e = wp(-1, 1); }
      put(a, 0, 0); put(b, 1, 0); put(d, 1, 1); put(a, 0, 0); put(d, 1, 1); put(e, 0, 1); send([1, 1, 1, 1], c.globalAlpha * (o.alpha === undefined ? 1 : o.alpha) * 0.999, img, o.flash);
    };
    var labels = {};
    K.label = function (t, color, line) {   // texto como imagem (fica guardado)
      var k = t + '|' + color + '|' + line, v = labels[k], x; if (v) return v;
      v = labels[k] = document.createElement('canvas'); v.height = 96; x = v.getContext('2d'); x.font = '900 72px Archivo, sans-serif'; v.width = Math.ceil(x.measureText(t).width) + 24; x.font = '900 72px Archivo, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
      if (line) { x.lineWidth = 12; x.strokeStyle = line; x.strokeText(t, v.width / 2, 52); } x.fillStyle = color; x.fillText(t, v.width / 2, 52); return v;
    };

    // plateia: gente em degraus. o: {n, x0, x1, y, z, dx, dz, up, back, rows, jump, seed}
    K.crowd = function (o) {
      var r, i, x, y, z, s, n = o.n || 16, rows = o.rows || 3, pal = o.colors || ['#f0443a', '#3db4f2', '#ffce1f', '#35d07f', '#ff7ab8', '#9b6bff', '#ff9a3c', '#f4f1e6'], skin = ['#ffd9b0', '#d99a6c', '#8a5a3c', '#f2c08c'], j, k = o.size || 1;
      for (r = rows - 1; r >= 0; r--) for (i = 0; i < n; i++) {
        s = (i * 7 + r * 13 + (o.seed || 0) * 5) % 31; j = Math.abs(Math.sin(K.time * (2.2 + s % 4 * 0.5) + s)) * (o.jump === undefined ? 0.12 : o.jump); x = (i + (r % 2) * 0.5) / n;
        z = o.z0 + ((o.z1 === undefined ? o.z0 : o.z1) - o.z0) * x + (o.bz || 0) * r; x = o.x0 + (o.x1 - o.x0) * x + (o.bx || 0) * r; y = (o.y || 0) + (o.up || 0.8) * r + j;
        K.solid('dot', [x, y + 0.32 * k, z], [0.34 * k, 0, 0], [0, 0.46 * k, 0], [0, 0, 0.26 * k], pal[s % pal.length]); K.solid('dot', [x, y + 0.98 * k, z], [0.24 * k, 0, 0], [0, 0.26 * k, 0], [0, 0, 0.24 * k], skin[s % 4]);
      }
    };
    K.tree = function (x, y, z, s, color) { K.cyl(x, y, z, 0.16 * s, 1.1 * s, '#8a5a3c'); K.egg(x, y + 1.9 * s, z, 1.0 * s, 1.15 * s, 1.0 * s, color || '#2f9e5c'); K.egg(x - 0.55 * s, y + 1.5 * s, z - 0.2 * s, 0.6 * s, 0.6 * s, 0.6 * s, color || '#2f9e5c'); K.egg(x + 0.55 * s, y + 1.45 * s, z - 0.1 * s, 0.62 * s, 0.6 * s, 0.6 * s, color || '#2f9e5c'); };
    K.pine = function (x, y, z, s, color, snow) { K.cyl(x, y, z, 0.15 * s, 0.6 * s, '#6e4528'); for (var i = 0; i < 3; i++) { K.cone([x, y + (0.5 + i * 0.75) * s, z], [x, y + (1.9 + i * 0.75) * s, z], (1.05 - i * 0.26) * s, snow && i === 2 ? '#ffffff' : color || '#24805a'); } };
    K.cloud = function (x, y, z, s, color) { var w = color || '#ffffff'; K.egg(x, y, z, 2.2 * s, 1.1 * s, 1 * s, w); K.egg(x - 1.9 * s, y - 0.3 * s, z, 1.4 * s, 0.75 * s, 0.8 * s, w); K.egg(x + 1.9 * s, y - 0.25 * s, z, 1.5 * s, 0.8 * s, 0.8 * s, w); };

    // ---------- boneco ----------
    K.person = function (slot, x, y, z, o) {
      o = o || {};
      var q = K.p(x, y + (o.jump || 0), z), h = o.h || 1.7, col = K.color(slot), fl = o.flash ? 0.6 : 0; if (q.d < 0.3) return;
      if (o.shadow !== false) K.shade(x, z, 0.38 * h / 1.7, 0.26, y);
      var F = K.F, m = Math.sqrt(F[0] * F[0] + F[2] * F[2]) || 1, R = K.R, N = [-F[0] / m, 0, -F[2] / m], base = [x, y + (o.jump || 0), z], cr = (o.crouch || 0) * 0.16, st = o.step ? Math.sin(o.step) : 0, ga = c.globalAlpha, l0 = (o.lean || 0) * Math.PI / 180, bk = o.back ? -1 : 1;
      if (o.alpha !== undefined) c.globalAlpha = ga * o.alpha;
      // ponto do boneco: a para a direita da tela, b para cima, f para perto de quem olha (em alturas); inclina a partir do pé
      function V(a, b, f) { var k = b > 0.36 ? l0 : l0 * 0.5, s = Math.sin(k), t = Math.cos(k), a2 = a * t + b * s, b2 = b * t - a * s; return [base[0] + (R[0] * a2 + N[0] * (f || 0)) * h, base[1] + b2 * h, base[2] + (R[2] * a2 + N[2] * (f || 0)) * h]; }
      function D(a, b, f) { var s = Math.sin(l0), t = Math.cos(l0), a2 = a * t + b * s, b2 = b * t - a * s; return [(R[0] * a2 + N[0] * f) * h, b2 * h, (R[2] * a2 + N[2] * f) * h]; }
      var T = { flash: fl }, hip = 0.36 - cr, sh = 0.63 - cr, i, s, kn, foot, L = 0.29 * (o.reach || 1);
      for (i = 0; i < 2; i++) {
        s = i ? 1 : -1; var up = Math.max(0, -s * st) * 0.09, fw = s * st * 0.10 * bk; foot = V(s * (0.105 + 0.05 * (o.crouch || 0)), 0.045 + up, fw); kn = V(s * (0.1 + 0.07 * (o.crouch || 0)), (hip + 0.045) / 2 + up * 0.7, fw * 0.5 + (0.05 * (o.crouch || 0) + up * 0.6) * bk);
        K.tube(V(s * 0.07, hip, 0), kn, 0.05 * h, '#2b2b36', T); K.tube(kn, foot, 0.043 * h, '#2b2b36', T);
        K.solid('ball', [foot[0] + N[0] * 0.03 * h * bk, foot[1] - 0.005 * h, foot[2] + N[2] * 0.03 * h * bk], mul(R, 0.055 * h), [0, 0.045 * h, 0], mul(N, 0.085 * h), '#ffffff', T);
        if (o.ski) K.tube(V(s * 0.13, 0.015, -0.55), V(s * 0.13, 0.015, 0.45), 0.02 * h, '#ffce1f', T);
      }
      // tronco: bacia escura, camisa em tronco de pirâmide virado e ombros redondos
      K.solid('ball', V(0, hip + 0.01, 0), D(0.115, 0, 0), D(0, 0.075, 0), D(0, 0, 0.085), '#2b2b36', T);
      K.solid('wedge', V(0, (hip + sh) / 2 + 0.035, 0), D(0.335, 0, 0), D(0, -(sh - hip + 0.03), 0), D(0, 0, 0.21), col, { flash: fl, edge: false });
      K.solid('ball', V(0, sh + 0.02, 0), D(0.168, 0, 0), D(0, 0.06, 0), D(0, 0, 0.105), col, T);
      if (o.back) K.pic(K.label(String(slot + 1), '#ffffff'), V(0, sh - 0.09, 0.13), 0.17 * h * K.label(String(slot + 1), '#ffffff').width / 96, 0.17 * h, { near: 0.06 * h });
      function arm(side, deg, item) {
        var a = deg * Math.PI / 180, df = o.back ? 0.04 : 0.11, p0 = V(side * 0.165, sh, 0), ex = side * 0.165 + Math.sin(a) * L * 0.5 + side * 0.03 * Math.cos(a), ey = sh - Math.cos(a) * L * 0.5, el = V(ex, ey, df * 0.35), hx = side * 0.14 + Math.sin(a) * L, hy = sh - Math.cos(a) * L, hd = V(hx, hy, df), ia = (o.ia === undefined ? deg : o.ia) * Math.PI / 180;
        K.tube(p0, el, 0.042 * h, col, T); K.tube(el, hd, 0.036 * h, '#ffd9b0', T);
        if (item) { var dn = D(Math.sin(ia), -Math.cos(ia), 0), rt = D(Math.cos(ia), Math.sin(ia), 0); K.item3(item, hd, norm(rt), norm(dn), N, h, col, fl); }
        K.ball(hd[0], hd[1], hd[2], 0.05 * h, '#ffffff', T);
      }
      arm(-1, o.arm2 === undefined ? -20 : o.arm2, o.item2); arm(1, o.arm === undefined ? 20 : o.arm, o.item);
      // cabeça
      var hc = V(0, sh + 0.2, 0), r = 0.165 * h;
      if (o.back) { K.solid('ball', hc, mul(R, r), [0, r, 0], mul(N, r), '#ffd9b0', T); K.solid('dome', [hc[0], hc[1] - r * 0.12, hc[2]], mul(R, r * 1.07), [0, r * 1.14, 0], mul(N, r * 1.07), col, { flash: fl, edge: false }); K.ball(hc[0], hc[1] + r * 1.05, hc[2], r * 0.16, col, T); }
      else { K.solid('ball', [hc[0] - N[0] * r * 0.25, hc[1], hc[2] - N[2] * r * 0.25], mul(R, r * 0.92), [0, r * 0.92, 0], mul(N, r * 0.92), col, T); K.pic(K.faceCanvas(slot), V(0, sh + 0.21, 0), 0.42 * h, 0.42 * h, { near: r * 0.9, flash: fl, roll: -l0 }); }
      c.globalAlpha = ga; return q;
    };
    // objeto na mão: p = mão, x = direita do objeto, d = para a ponta, n = de frente
    K.item3 = function (k, p, x, d, n, h, col, fl) {
      var T = { flash: fl || 0 }, i, a, b;
      function at(u, v, w) { return [p[0] + (x[0] * u + d[0] * v + n[0] * (w || 0)) * h, p[1] + (x[1] * u + d[1] * v + n[1] * (w || 0)) * h, p[2] + (x[2] * u + d[2] * v + n[2] * (w || 0)) * h]; }
      if (k === 'racket') {
        K.tube(at(0, -0.03), at(0, 0.16), 0.016 * h, '#ffffff', T); var g = c.globalAlpha, e = at(0, 0.3), net = [];
        for (i = 0; i < 18; i++) net.push(at(Math.cos(i / 18 * TAU) * 0.11, 0.3 + Math.sin(i / 18 * TAU) * 0.14)); K.poly(net, 'rgba(255,255,255,.55)');
        for (i = -2; i <= 2; i++) { ribbon([at(i * 0.036, 0.19), at(i * 0.036, 0.41)], 'rgba(15,15,20,.55)', 0.004 * h); ribbon([at(-0.1, 0.3 + i * 0.045), at(0.1, 0.3 + i * 0.045)], 'rgba(15,15,20,.55)', 0.004 * h); }
        K.solid('torus', e, mul(x, 0.115 * h), mul(d, 0.145 * h), mul(n, 0.15 * h), col, { flash: fl, r: 0.02 * h }); c.globalAlpha = g;
      } else if (k === 'paddle') { K.tube(at(0, -0.02), at(0, 0.07), 0.018 * h, '#c98b4b', T); K.solid('cyl', at(0, 0.16), mul(x, 0.105 * h), mul(n, 0.028 * h), mul(d, 0.105 * h), '#1f1f28', { top: '#f0443a', flash: fl }); }
      else if (k === 'club') { K.tube(at(0, -0.05), at(0, 0.5), 0.011 * h, '#e4e2d9', T); K.solid('box', at(0.035, 0.52, 0), mul(x, 0.11 * h), mul(d, 0.055 * h), mul(n, 0.05 * h), '#77777f', T); }
      else if (k === 'bat') { a = at(0, -0.05); b = at(0, 0.18); K.tube(a, b, 0.018 * h, '#c98b4b', T); K.tube(b, at(0, 0.48), 0.036 * h, '#e0a458', T); }
      else if (k === 'sword') { K.solid('box', at(0, 0.31), mul(x, 0.055 * h), mul(d, 0.5 * h), mul(n, 0.018 * h), '#e9f3ff', T); K.tube(at(0, -0.06), at(0, 0.05), 0.017 * h, '#7a4a21', T); K.solid('box', at(0, 0.06), mul(x, 0.15 * h), mul(d, 0.03 * h), mul(n, 0.045 * h), '#ffce1f', T); }
      else if (k === 'rod') { K.tube(at(0, -0.06), at(0, 0.3), 0.012 * h, '#c98b4b', T); K.tube(at(0, 0.3), at(0, 0.85), 0.007 * h, '#c98b4b', T); K.ball.apply(K, at(0.03, 0.05).concat([0.035 * h, '#ffce1f', T])); }
      else if (k === 'bow') { var pt = []; for (i = 0; i <= 10; i++) { a = -1.1 + 2.2 * i / 10; pt.push(at(-0.12 + Math.cos(a) * 0.27, Math.sin(a) * 0.27)); } for (i = 1; i < 11; i++) K.tube(pt[i - 1], pt[i], 0.014 * h, '#c98b4b', T); ribbon([pt[0], pt[10]], '#ffffff', 0.006 * h); }
      else if (k === 'glove') K.ball.apply(K, at(0, 0.03).concat([0.1 * h, '#f0443a', T]));
      else if (k === 'ball') K.ball.apply(K, at(0, 0.06).concat([0.09 * h, '#ff9a3c', T]));
      else if (k === 'dart') { K.tube(at(0, 0), at(0, 0.12), 0.011 * h, '#ffce1f', T); K.cone(at(0, 0.12), at(0, 0.18), 0.011 * h, '#c9ced6', T); }
    };
    K.item3At = function (k, p, h, col, deg) { var a = (deg || 0) * Math.PI / 180, R = K.R, U = K.UP, F = K.F; K.item3(k, p, [R[0] * Math.cos(a) + U[0] * Math.sin(a), R[1] * Math.cos(a) + U[1] * Math.sin(a), R[2] * Math.cos(a) + U[2] * Math.sin(a)], [R[0] * Math.sin(a) - U[0] * Math.cos(a), R[1] * Math.sin(a) - U[1] * Math.cos(a), R[2] * Math.sin(a) - U[2] * Math.cos(a)], [-F[0], -F[1], -F[2]], h, col, 0); };

    K.debris = function (p, k, s) { var a = p.age * 6 + p.x * 3, r = Math.min(Math.max(2.5 / K.p(p.x, p.y, p.z).s, s * 0.6), K.H * 0.012 / K.p(p.x, p.y, p.z).s); K.solid('box', [p.x, p.y, p.z], mul([Math.cos(a), 0, Math.sin(a)], r), [0, r, 0], mul([-Math.sin(a), 0, Math.cos(a)], r), p.color, { edge: false, alpha: k > 0.3 ? 1 : k / 0.3 }); };
    K.end3 = function () { flush2d(); };
    K.drop3 = function () { S.dispose(); };
    return K;
  }

  window.Ink3D = { ok: ok, off: off, attach: attach };
})();
