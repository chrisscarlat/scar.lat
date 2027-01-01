// Cloth view of the home page: an endless diagonal strip of project posters, each one a small simulated sheet of cloth.
// Scroll, drag, arrow keys or tap. Own code, plain WebGL2, no library. Idea after "DomGL Cloth" by Jesper Landberg (Codrops).
// Posters: tools/build-cloth.py. Which visitors see it: assets/view.js.
(function () {
  'use strict';
  var ORDER = ['aleph-alpha', 'grover', 'amazon-credit-card-app', 'roa', 'mozilla', 'college-of-extraordinary-experiences', 'financefox', 'detect-classic-festival', 'iehana', 'adac-credit-card-app', 'stegreif-orchestra', 'dstoq', 'tiptrace', 'district-berlin', 'metabolic', 'amorf', 'tedx-amsterdam', 'real-farm-game', '1618-jewelry', 'hamburg-stream', 'liechtenstein-life', 'transsylvania-phoenix', 'givrs', 'moonbase-social'];
  var SHORT = { 'college-of-extraordinary-experiences': 'The College', 'amazon-credit-card-app': 'Amazon', 'adac-credit-card-app': 'ADAC', 'detect-classic-festival': 'Detect Classic', 'financefox': 'FinanceFox', 'transsylvania-phoenix': 'Phoenix', 'district-berlin': 'District Berlin' };
  var W = window.WORK_PAGES || {}, D = window.CASE_STUDIES || {}, by = {};
  Object.keys(W).forEach(function (k) { var d = D[k] || {}; by[W[k].slug] = { slug: W[k].slug, name: W[k].name, year: String(d.year || '').split(' — ')[0], kind: d.industry || '', color: d.brandColor || '#16161a' }; });
  var P = ORDER.map(function (s) { return by[s]; }).filter(Boolean), N = P.length;
  var root = document.createElement('div'); root.className = 'cl';
  root.innerHTML = '<ol aria-label="Projects" class="notranslate" translate="no"></ol><canvas tabindex="-1" aria-hidden="true"></canvas><div class="cl-cap" aria-hidden="true"><b class="notranslate" translate="no"></b><span></span></div>';
  var cv = root.querySelector('canvas'), ol = root.querySelector('ol'), cap = root.querySelector('.cl-cap');
  var gl = cv.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl || !N) { window.scarViewSet('grid'); return; }              // cannot draw here: the grid instead
  document.querySelector('main').appendChild(root);
  P.forEach(function (p, i) {
    var li = document.createElement('li'), a = document.createElement('a');
    a.href = '/work/' + p.slug + '/'; a.textContent = SHORT[p.slug] || p.name; a.draggable = false; a.setAttribute('aria-label', p.name + ', case study');
    a.addEventListener('focus', function () { if (a.matches(':focus-visible')) goTo(near(i)); });
    a.addEventListener('click', function (e) { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); open(near(i)); });
    li.appendChild(a); ol.appendChild(li); p.li = li;
  });

  /* ---------- drawing ---------- */
  function prog(vs, fs) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (s) { var o = gl.createShader(s[0]); gl.shaderSource(o, '#version 300 es\nprecision highp float;\n' + s[1]); gl.compileShader(o); gl.attachShader(p, o); });
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('cloth: ' + gl.getProgramInfoLog(p));
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p: p, u: u };
  }
  // positions are in screen pixels from the middle, y down, z towards the viewer
  var PLACE = 'uniform mat3 R;uniform vec3 T;uniform vec2 V;const float DIST=1700.;vec4 place(vec3 q){vec3 w=R*q+T;float k=1.-w.z/DIST;return vec4(w.x*2./V.x,-w.y*2./V.y,-w.z/6000.*k,k);}';
  var NX = 15, NY = 21, CW = 288, CH = 400, VN = NX * NY;             // the sheet: 15 x 21 points, 288 x 400 units
  var cloth = prog('layout(location=0) in vec3 a;layout(location=1) in vec3 n;layout(location=2) in vec2 t;out vec3 vn;out vec2 vt;' + PLACE + 'void main(){vn=n;vt=t;gl_Position=place(a);}',
    'in vec3 vn;in vec2 vt;out vec4 o;uniform sampler2D tex;uniform float A;uniform vec3 C;void main(){vec3 n=normalize(vn);if(!gl_FrontFacing)n=-n;vec3 c=mix(C,texture(tex,vt).rgb,A);' +
    'vec3 L=normalize(vec3(-.45,-.55,.75));float d=dot(n,L)-L.z;float flatness=smoothstep(0.,.12,1.-n.z);' +      // lying flat it shows the exact colours
    'c*=1.+d*.85;c+=pow(max(dot(n,normalize(vec3(-.3,-.5,1.1))),0.),24.)*.16*flatness;' +
    'vec2 w=vt*vec2(360.,500.);float we=sin(w.x*3.14159)*sin(w.y*3.14159);c*=1.+we*.03*(1.-smoothstep(.4,1.,max(fwidth(w.x),fwidth(w.y))));' +
    'if(!gl_FrontFacing)c=mix(c,vec3(dot(c,vec3(.33))),.5)*.72;o=vec4(c,1.);}');
  var shade = prog('layout(location=0) in vec2 a;out vec2 v;' + PLACE + 'void main(){v=a*vec2(' + CW + '.,' + CH + '.)*1.5;gl_Position=place(vec3(v,-30.));}',
    'in vec2 v;out vec4 o;uniform float S;void main(){vec2 d=abs(v)-vec2(' + CW / 2 + '.,' + CH / 2 + '.);vec2 e=1.-smoothstep(vec2(-46.),vec2(46.),d);o=vec4(0.,0.,0.,S*e.x*e.y);}');
  var idx = [], uv = new Float32Array(VN * 2), i, j;
  for (j = 0; j < NY; j++) for (i = 0; i < NX; i++) {
    uv[(j * NX + i) * 2] = i / (NX - 1); uv[(j * NX + i) * 2 + 1] = j / (NY - 1);
    if (i < NX - 1 && j < NY - 1) { var a0 = j * NX + i; idx.push(a0, a0 + NX, a0 + 1, a0 + 1, a0 + NX, a0 + NX + 1); }
  }
  function buf(t, d, u) { var b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, u || gl.STATIC_DRAW); return b; }
  var ib = buf(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx)), ub = buf(gl.ARRAY_BUFFER, uv), sq = gl.createVertexArray();
  gl.bindVertexArray(sq); buf(gl.ARRAY_BUFFER, new Float32Array([-.5, -.5, -.5, .5, .5, -.5, .5, .5])); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);

  /* ---------- pictures, loaded only when they come near ---------- */
  var aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  function picture(p) {
    if (p.im) return; p.im = new Image(); p.fade = 0;
    p.im.onload = function () {
      (p.im.decode ? p.im.decode() : Promise.resolve()).catch(function () {}).then(function () {
        var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, p.im); gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
        p.tex = t; wake();
      });
    };
    p.im.src = '/assets/cloth/' + p.slug + '.webp';
  }

  /* ---------- the cloth ---------- */
  var DX = CW / (NX - 1), DY = CH / (NY - 1), DG = Math.hypot(DX, DY), L = [];
  for (j = 0; j < NY; j++) for (i = 0; i < NX; i++) {
    var q = j * NX + i;
    if (i < NX - 1) L.push([q, q + 1, DX]);
    if (j < NY - 1) L.push([q, q + NX, DY]);
    if (i < NX - 1 && j < NY - 1) { L.push([q, q + NX + 1, DG]); L.push([q + 1, q + NX, DG]); }
    if (i < NX - 2) L.push([q, q + 2, DX * 2, .35]);                  // stiffness against sharp folds
    if (j < NY - 2) L.push([q, q + NX * 2, DY * 2, .35]);
  }
  var LA = new Uint16Array(L.map(function (l) { return l[0]; })), LB = new Uint16Array(L.map(function (l) { return l[1]; })), LR = new Float32Array(L.map(function (l) { return l[2]; })), LK = new Float32Array(L.map(function (l) { return l[3] || 1; }));
  function Sheet(k) {
    this.k = k; this.seed = (k * 2.399) % 6.283; this.still = 0; this.asleep = false;
    this.p = new Float32Array(VN * 3); this.o = new Float32Array(VN * 3); this.d = new Float32Array(VN * 6); this.rest();
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    this.vb = buf(gl.ARRAY_BUFFER, this.d, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ARRAY_BUFFER, ub); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bindVertexArray(null); this.dirty = true;
  }
  Sheet.prototype.rest = function () {
    for (var q = 0; q < VN; q++) { var x = (q % NX) * DX - CW / 2, y = Math.floor(q / NX) * DY - CH / 2; this.p[q * 3] = this.o[q * 3] = x; this.p[q * 3 + 1] = this.o[q * 3 + 1] = y; this.p[q * 3 + 2] = this.o[q * 3 + 2] = 0; }
    this.mx = this.my = 0; this.dirty = true;
  };
  // one step of 1/60 s. move: how far the poster went along the strip; the cloth stays behind, held by its top edge
  Sheet.prototype.step = function (move, t, poke) {
    if (this.asleep && Math.abs(move) < .02 && !poke) return;
    this.asleep = false;
    var p = this.p, o = this.o, mv = Math.max(-26, Math.min(26, move)), wind = Math.min(2.6, Math.abs(mv) * .11), most = 0, q, k, e;
    for (q = 0; q < VN; q++) {
      var i = q % NX, j = (q - i) / NX, h = j / (NY - 1), rx = i * DX - CW / 2, ry = j * DY - CH / 2; e = q * 3;
      if (j === 0) { p[e] = o[e] = rx; p[e + 1] = o[e + 1] = ry; p[e + 2] = o[e + 2] = 0; continue; }
      var vx = (p[e] - o[e]) * .955, vy = (p[e + 1] - o[e + 1]) * .955, vz = (p[e + 2] - o[e + 2]) * .95, hold = .012 + .3 * Math.pow(1 - h, 2.2), lag = mv * Math.pow(h, 1.5) * .6;
      var x = p[e] + vx, y = p[e + 1] + vy, z = p[e + 2] + vz + wind * h * Math.sin(rx * .021 + ry * .012 * (mv < 0 ? 1 : -1) - t * 9 + this.seed);
      if (poke) { var ax = rx - poke.x, ay = ry - poke.y, g = Math.exp(-(ax * ax + ay * ay) / 5200) * h; z -= g * poke.f; x += g * poke.vx; y += g * poke.vy; }
      o[e] = p[e] - lag * .82; o[e + 1] = p[e + 1]; o[e + 2] = p[e + 2];
      p[e] = x - lag + (rx - x) * hold; p[e + 1] = y + (ry - y) * hold; p[e + 2] = z * (1 - hold);
    }
    for (k = 0; k < 4; k++) for (var l = 0; l < LA.length; l++) {
      var A = LA[l], B = LB[l], a = A * 3, b = B * 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2];
      var s = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1, f = (s - LR[l]) / s * (s < LR[l] ? .12 : LK[l]), wa = A < NX ? 0 : .5, wb = B < NX ? 0 : .5;
      if (!wa && !wb) continue; if (!wa) wb = 1;
      p[a] += dx * f * wa; p[a + 1] += dy * f * wa; p[a + 2] += dz * f * wa; p[b] -= dx * f * wb; p[b + 1] -= dy * f * wb; p[b + 2] -= dz * f * wb;
    }
    this.mx = this.my = 0;
    for (q = NX; q < VN; q += 3) { e = q * 3; this.mx += p[e] - ((q % NX) * DX - CW / 2); this.my += p[e + 1] - (Math.floor(q / NX) * DY - CH / 2); most = Math.max(most, Math.abs(p[e] - o[e]), Math.abs(p[e + 2] - o[e + 2]), Math.abs(p[e + 2]) * .1); }
    this.mx *= 3 / VN; this.my *= 3 / VN;                               // where the cloth is on average: its shadow goes there
    this.still = most < .03 ? this.still + 1 : 0;
    if (this.still > 20) { this.rest(); this.asleep = true; this.still = 0; }
    this.dirty = true;
  };
  Sheet.prototype.send = function () {
    var p = this.p, d = this.d;
    for (var q = 0; q < VN; q++) {
      var i = q % NX, j = (q - i) / NX, l = (i ? q - 1 : q) * 3, r = (i < NX - 1 ? q + 1 : q) * 3, u = (j ? q - NX : q) * 3, b = (j < NY - 1 ? q + NX : q) * 3, e = q * 3, w = q * 6;
      var ax = p[r] - p[l], ay = p[r + 1] - p[l + 1], az = p[r + 2] - p[l + 2], bx = p[b] - p[u], by = p[b + 1] - p[u + 1], bz = p[b + 2] - p[u + 2];
      var nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, s = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      d[w] = p[e]; d[w + 1] = p[e + 1]; d[w + 2] = p[e + 2]; d[w + 3] = nx / s; d[w + 4] = ny / s; d[w + 5] = nz / s;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d); this.dirty = false;
  };

  /* ---------- layout and movement. pos counts posters: 0 is the first, it runs on for ever ---------- */
  var vw, vh, dpr, S, GAP, ROT, phone, FS, sheets = {}, pos = 0, aim = 0, vel = 0, raf = 0, lastT = 0, acc = 0, now = -1, opened = null, openT = 0, quiet = 0, clock = 0;
  var mod = function (n) { return ((n % N) + N) % N; };
  function near(i) { var c = Math.round(aim), d = mod(i - c); if (d > N / 2) d -= N; return c + d; }
  function goTo(k) { aim = k; quiet = 0; wake(); }
  function size() {
    vw = root.clientWidth; vh = root.clientHeight; dpr = Math.min(2, devicePixelRatio || 1); phone = vw <= 768;
    cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
    S = (phone ? Math.min(vw * .78 / CW, vh * .46 / CH) : Math.min(vh * .56 / CH, vw * .3 / CW));
    ROT = phone ? -.42 : -.36; GAP = CW * S * (phone ? 1.06 : 1.09);
    FS = Math.min(vw * (phone ? .2 : .135), vh * .24); ol.style.setProperty('--fs', FS + 'px');
    P.forEach(function (p) { p.w = p.li.offsetWidth; p.fit = Math.min(1, vw * .92 / p.w); });
    wake();
  }
  var ease = function (x) { return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  function pose(k) {
    var d = (k - pos) * GAP, rz = ROT, rx = -.34, ry = .3, s = S, x = d * Math.cos(ROT), y = d * Math.sin(ROT) - (phone ? vh * .03 : 0), z = -Math.abs(d) * .05;
    if (opened !== null) {
      var e = ease(openT);
      if (k === opened) { var big = Math.min(vw * .86 / CW, vh * .8 / CH); rz *= 1 - e; rx *= 1 - e; ry *= 1 - e; s += (big - s) * e; x *= 1 - e; y *= 1 - e; z = z * (1 - e) + e * 2; }
      else { var g = e * vw * 1.1 * (k < opened ? -1 : 1); x += g * Math.cos(ROT); y += g * Math.sin(ROT); }
    }
    var cz = Math.cos(rz), sz = Math.sin(rz), cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry);
    // Rz * Rx * Ry, columns
    return { s: s, x: x, y: y, z: z, m: [s * (cz * cy - sz * sx * sy), s * (sz * cy + cz * sx * sy), s * (-cx * sy), s * (-sz * cx), s * (cz * cx), s * sx, s * (cz * sy + sz * sx * cy), s * (sz * sy - cz * sx * cy), s * (cx * cy)] };
  }
  function project(o, x, y) { var m = o.m, X = m[0] * x + m[3] * y + o.x, Y = m[1] * x + m[4] * y + o.y, Z = m[2] * x + m[5] * y + o.z, k = 1 - Z / 1700; return [X / k + vw / 2, Y / k + vh / 2]; }
  // which poster is under a point, and where on it
  function hit(px, py) {
    for (var k = Math.ceil(pos + 4); k >= pos - 4; k--) {
      var o = pose(k), c = project(o, 0, 0), a = project(o, 1, 0), b = project(o, 0, 1), ax = a[0] - c[0], ay = a[1] - c[1], bx = b[0] - c[0], by = b[1] - c[1], dt = ax * by - ay * bx, dx = px - c[0], dy = py - c[1];
      var u = (dx * by - dy * bx) / dt, v = (dy * ax - dx * ay) / dt;
      if (Math.abs(u) < CW / 2 && Math.abs(v) < CH / 2) return { k: k, x: u, y: v };
    }
    return null;
  }
  var poke = null;
  function frame(t) {
    raf = 0;
    var dt = Math.min(50, t - lastT || 16); lastT = t; acc = Math.min(acc + dt, 50);
    var moving = false;
    while (acc >= 16.6) {
      acc -= 16.6; clock += 1 / 60; quiet++;
      if (!drag && Math.abs(vel) > .0005) { aim += vel; vel *= .94; quiet = 0; } else if (!drag) vel = 0;
      if (!drag && quiet > 14) aim += (Math.round(aim) - aim) * .09;                     // comes to rest on a poster
      var was = pos; pos += (aim - pos) * (drag ? .3 : .11); if (Math.abs(aim - pos) < .0004) pos = aim;
      if (opened !== null) openT = Math.min(1, openT + 1 / 40);
      var mv = (pos - was) * GAP / S, r = reach();
      for (var k = Math.ceil(pos - r); k <= pos + r; k++) { var sh = sheets[k] || (sheets[k] = spare(k)); sh.step(opened !== null && k !== opened ? (k < opened ? -14 : 14) : mv, clock, poke && poke.k === k ? poke : null); if (!sh.asleep) moving = true; }
      if (poke) { poke.f *= .8; poke.vx *= .8; poke.vy *= .8; if (poke.f < .05) poke = null; }
    }
    draw(); labels();
    if (moving || drag || poke || pos !== aim || Math.abs(aim - Math.round(aim)) > .0005 || fading || (opened !== null && openT < 1)) wake();
    else { aim = Math.round(aim); pos = aim; lastT = 0; }
  }
  function reach() { return Math.ceil((Math.hypot(vw, vh) / 2 + CH * S * .4) / GAP); }
  var pool = [];
  function spare(k) {
    var r = reach(); Object.keys(sheets).forEach(function (x) { if (Math.abs(x - pos) > r + 1) { pool.push(sheets[x]); delete sheets[x]; } });
    var s = pool.pop(); if (!s) return new Sheet(k); s.k = k; s.seed = (k * 2.399) % 6.283; s.rest(); s.asleep = false; return s;
  }
  function rgb(h) { if (h.length === 4) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]; var n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }
  var fading = false;
  function draw() {
    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    var ks = Object.keys(sheets).map(Number).filter(function (k) { return Math.abs(k - pos) <= reach() + .5; }), o = {}; fading = false;
    ks.forEach(function (k) { o[k] = pose(k); });
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(shade.p); gl.uniform2f(shade.u.V, vw, vh); gl.bindVertexArray(sq); gl.uniform1f(shade.u.S, document.documentElement.classList.contains('dark') ? .5 : .2);
    ks.forEach(function (k) { gl.uniformMatrix3fv(shade.u.R, false, o[k].m); var m = o[k].m, s = sheets[k]; gl.uniform3f(shade.u.T, o[k].x + 4 + m[0] * s.mx + m[3] * s.my, o[k].y + 26 * S + m[1] * s.mx + m[4] * s.my, o[k].z); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); });
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.useProgram(cloth.p); gl.uniform2f(cloth.u.V, vw, vh);
    ks.forEach(function (k) {
      var p = P[mod(k)], s = sheets[k]; picture(p); if (s.dirty) s.send();
      if (p.tex) { if (p.fade < 1) { p.fade = Math.min(1, p.fade + .06); fading = true; } gl.bindTexture(gl.TEXTURE_2D, p.tex); } else gl.bindTexture(gl.TEXTURE_2D, null);
      var c = rgb(p.color); gl.uniform3f(cloth.u.C, c[0], c[1], c[2]); gl.uniform1f(cloth.u.A, p.tex ? p.fade : 0);
      gl.uniformMatrix3fv(cloth.u.R, false, o[k].m); gl.uniform3f(cloth.u.T, o[k].x, o[k].y, o[k].z);
      gl.bindVertexArray(s.vao); gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
    });
    gl.bindVertexArray(null);
  }
  function labels() {
    for (var i = 0; i < N; i++) {
      var d = mod(i - pos); if (d > N / 2) d -= N;
      var p = P[i], off = Math.abs(d) * FS > vh * .5 + FS;
      if (!off) p.li.style.transform = 'translate(-50%,-50%) translateY(' + (d * FS * 1.02).toFixed(1) + 'px) scale(' + p.fit.toFixed(3) + ')';
      if (off !== p.off) { p.off = off; p.li.style.opacity = off ? 0 : 1; if (off) p.li.style.transform = 'translate(-50%,-50%)'; }
    }
    var c = mod(Math.round(pos));
    if (c !== now) { if (now >= 0) P[now].li.classList.remove('on'); now = c; var q = P[c]; q.li.classList.add('on'); cap.firstChild.textContent = q.name; cap.lastChild.textContent = [q.year, q.kind].filter(Boolean).join(' · '); }
  }
  function wake() { if (!raf && !document.hidden) raf = requestAnimationFrame(frame); }

  /* ---------- opening: the poster straightens and grows, then the case page rises over its colour ---------- */
  function open(k) {
    if (opened !== null) return;
    var p = P[mod(k)], url = '/work/' + p.slug + '/'; opened = k; openT = 0; vel = 0; aim = pos; drag = null; poke = null;
    try { history.replaceState({ cloth: mod(k) }, ''); sessionStorage.setItem('scar-arrive', JSON.stringify({ p: url, c: p.color })); } catch (e) {}
    root.classList.add('open'); root.style.background = p.color; wake();
    setTimeout(function () { location.href = url; }, 760);
  }
  window.addEventListener('pageshow', function (e) { if (!e.persisted) return; pos = aim = opened === null ? pos : opened; opened = null; openT = 0; root.classList.remove('open'); root.style.background = ''; lastT = 0; raf = 0; wake(); });

  /* ---------- hands ---------- */
  var drag = null, px = 0, py = 0;
  // along the strip: right and up is forwards, so dragging that way goes back
  function along(dx, dy) { return phone && Math.abs(dy) > Math.abs(dx) ? -dy : dx * Math.cos(ROT) + dy * Math.sin(ROT); }
  root.addEventListener('wheel', function (e) {
    e.preventDefault(); if (e.ctrlKey || opened !== null) return;
    var d = (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * (e.deltaMode === 1 ? 18 : 1);
    aim += Math.max(-260, Math.min(260, d)) / GAP * .8; quiet = 0; vel = 0; wake();
  }, { passive: false });
  cv.addEventListener('pointerdown', function (e) {
    if (e.button || opened !== null || drag) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0, t: e.timeStamp, v: 0 }; vel = 0; aim = pos; px = e.clientX; py = e.clientY; cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', function (e) {
    var dx = e.clientX - px, dy = e.clientY - py; px = e.clientX; py = e.clientY;
    if (drag && e.pointerId === drag.id) {
      var d = along(dx, dy) / GAP * 1.15, w = Math.max(4, e.timeStamp - drag.t); drag.far = Math.max(drag.far, Math.hypot(px - drag.x, py - drag.y)); drag.t = e.timeStamp;
      if (drag.far > 6) { aim -= d; drag.v = drag.v * .6 - d / w * 16.6 * .4; cv.classList.add('drag'); wake(); }
    } else if (e.pointerType === 'mouse' && opened === null) {
      var h = hit(px - 0, py - 0); cv.classList.toggle('over', !!h);
      var sp = Math.min(40, Math.hypot(dx, dy));
      if (h && sp > 1) { poke = { k: h.k, x: h.x, y: h.y, f: sp * .22, vx: dx * .07, vy: dy * .05 }; wake(); }
    }
  });
  function up(e) {
    if (!drag || e.pointerId !== drag.id) return; var d = drag; drag = null; cv.classList.remove('drag'); quiet = 0;
    if (d.far <= 6 && e.type === 'pointerup') {
      var h = hit(e.clientX, e.clientY);
      if (h) { if (e.metaKey || e.ctrlKey) window.open('/work/' + P[mod(h.k)].slug + '/', '_blank', 'noopener'); else open(h.k); }
    } else if (e.timeStamp - d.t < 80) vel = Math.max(-.22, Math.min(.22, d.v));
    wake();
  }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('dragstart', function (e) { e.preventDefault(); });
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey || opened !== null || document.querySelector('.frame.menu-open, .chat-widget.open')) return;
    if (e.target.closest && e.target.closest('input, textarea, select, [role=tab]')) return;
    var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (d) { e.preventDefault(); goTo(Math.round(aim) + d); } else if (e.key === 'Enter' && (e.target === document.body || e.target === cv)) open(Math.round(pos));
  });
  document.addEventListener('visibilitychange', function () { lastT = 0; if (!document.hidden) { raf = 0; wake(); } });
  new MutationObserver(wake).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); location.reload(); });
  new ResizeObserver(size).observe(root);
  if (document.fonts) document.fonts.ready.then(size);

  // the header takes the opposite tone of the poster under it, except while its menu or language list is open
  var fr = document.querySelector('.frame'), de = document.documentElement, bt = 0;
  if (fr) { var blend = function () { var on = !fr.classList.contains('menu-open'); clearTimeout(bt); if (!on) de.classList.remove('cl-blend'); else bt = setTimeout(function () { de.classList.add('cl-blend'); }, 700); };
    new MutationObserver(blend).observe(fr, { attributes: true, attributeFilter: ['class'] }); blend(); }

  var st = history.state && history.state.cloth;
  if (st >= 0) pos = aim = st; else { aim = 0; pos = -3.2; }                                // first time: the strip sweeps in
  size();
  window.scarCloth = { get pos() { return pos; }, get aim() { return aim; }, get awake() { return !!raf; }, hit: hit, name: function () { return P[now].slug; } };
})();
