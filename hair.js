/* Волосы, которые растут из текста. WebGL2 без библиотек: положение каждого волоска считает видеокарта. */
(function () {
  const SEG = 9;
  const VS = `#version 300 es
  precision highp float;
  layout(location=0) in vec4 aRoot;   // корень x, y, корень пряди x, y
  layout(location=1) in vec4 aDir;    // направление x, y, номер пряди, оттенок
  layout(location=2) in vec4 aRnd;
  uniform vec2 uRes, uMouse, uVel, uSway; uniform float uLen, uWidth, uRazor, uFall, uDpr, uR;
  uniform vec3 uDark, uMid, uShine;
  out vec3 vCol; out float vA;
  vec2 at(float t) {
    float L = uLen * mix(.6, 1.08, aRnd.x), d = L / (L + 70.);
    vec2 dir = vec2(aDir.x, aDir.y < 0. ? aDir.y * mix(1., .16, smoothstep(.15, .6, d)) : aDir.y);   // длинный волос вверх не торчит
    vec2 p = aRoot.xy + dir * L * t * (1. - .62 * d * t) + vec2(0., 1.) * L * d * t * t * .82;
    float ph = aDir.z * 6.283;
    p.x += (sin(t * 4.2 + ph) - sin(ph)) * L * .085 * t;
    p += (aRoot.zw - aRoot.xy) * t * t * .7 * d;                       // концы сходятся в прядь
    vec2 q = p - uMouse;
    p += uVel * t * (.35 + .65 * t) * exp(-dot(q, q) / (uR * uR)) * min(1., L / 60.);
    p += uSway * t * t * min(1., L / 60.);
    return p;
  }
  void main() {
    int id = gl_VertexID; float t = float(id / 2) / float(${SEG}), side = float(id % 2) * 2. - 1.;
    vec2 p = at(t), n = at(t + .03) - at(t - .03);
    n = vec2(-n.y, n.x) / max(length(n), .001);
    float w = uWidth * mix(.75, 1.25, aRnd.y) * (1. - .82 * t * t);
    p += n * side * w * .5;
    float k = (uRazor - aRoot.x - (aRnd.z - .5) * 14.) / uFall;        // срезан, как только прошло лезвие
    vA = 1.;
    if (k > 0.) {
      vec2 c = at(.45); float a = (aRnd.w - .5) * 5. * k, cs = cos(a), sn = sin(a);
      p = c + mat2(cs, sn, -sn, cs) * (p - c);
      p += vec2(30. * k * (aRnd.z + .3), uRes.y * (k * k * (1.2 + aRnd.w) + .05 * k));
    }
    float shine = exp(-pow((t - .3 - .16 * aRnd.w) * 5., 2.)) * smoothstep(18., 80., uLen);
    vCol = mix(mix(uDark, uMid, aDir.w * (.35 + .65 * t)), uShine, shine * (.25 + .5 * aRnd.z));
    gl_Position = vec4(p / uRes * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
  }`;
  const FS = `#version 300 es
  precision mediump float; in vec3 vCol; in float vA; out vec4 o; void main() { o = vec4(vCol, 1.) * vA; }`;

  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const random = (s) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5 | 0), ((s ^ (s >>> 13)) >>> 0) / 4294967296);

  class Hair {
    constructor(canvas, colors, width) {
      this.v = { len: 0, razor: -1e4, mx: -1e4, my: 0, vx: 0, vy: 0, sx: 0, sy: 0, r: 110 };
      const gl = this.gl = canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true });
      this.canvas = canvas; this.ok = false; if (!gl) return;
      const pr = this.pr = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return; }
        gl.attachShader(pr, s);
      }
      gl.linkProgram(pr); gl.useProgram(pr);
      this.u = (n) => (this["_" + n] ??= gl.getUniformLocation(pr, n));
      this.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
      for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); }
      ["uDark", "uMid", "uShine"].forEach((n, i) => gl.uniform3fv(this.u(n), rgb(colors[i])));
      this.width = width; this.n = 0; this.ok = true;
    }
    size(w, h, dpr) {
      this.W = w; this.H = h; this.dpr = dpr;
      this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
      this.canvas.style.width = w + "px"; this.canvas.style.height = h + "px";
      this.gl?.viewport(0, 0, this.canvas.width, this.canvas.height);
    }
    /** paint(ctx) рисует слово чёрным. По нему расставляем корни: чем ближе к краю буквы, тем сильнее волос смотрит наружу. */
    plant(paint, per, clump) {
      if (!this.ok) return;
      const W = Math.ceil(this.W), H = Math.ceil(this.H), rnd = random(7);
      const make = () => { const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d", { willReadFrequently: true }); paint(x); return x.getImageData(0, 0, W, H).data; };
      const a = make(), ink = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : a[((y | 0) * W + (x | 0)) * 4 + 3]);
      const cell = Math.sqrt(per), out = [], ring = [...Array(12)].map((_, i) => [Math.cos(i * Math.PI / 6), Math.sin(i * Math.PI / 6)]), R = clump * 0.7;
      for (let gy = 0; gy < H; gy += cell) for (let gx = 0; gx < W; gx += cell) {
        const x = gx + rnd() * cell, y = gy + rnd() * cell;
        if (ink(x, y) < 128) continue;
        let nx = 0, ny = 0;
        for (const [cx, cy] of ring) for (const m of [0.45, 1]) if (ink(x + cx * R * m, y + cy * R * m) < 128) { nx += cx / 8; ny += cy / 8; }
        const cxi = Math.floor(x / clump + Math.sin(y / clump) * 0.4), cyi = Math.floor(y / clump), id = Math.abs(Math.sin(cxi * 127.1 + cyi * 311.7) * 43758.5) % 1, id2 = (id * 97.3) % 1;
        const f = Math.sin(x * 0.011 + 1.3) + Math.cos(y * 0.017 + x * 0.006);
        let dx = nx * 1.5 + f * 0.42 + (rnd() - 0.5) * 0.5 + (id - 0.5) * 0.6, dy = ny * 1.3 + 0.22 + (rnd() - 0.5) * 0.45; const l = Math.hypot(dx, dy) || 1, s = Math.min(1, 0.45 + l * 0.5);
        out.push([x, y, (cxi + 0.5 + (id - 0.5) * 0.5) * clump, (cyi + 0.5) * clump, dx / l * s, dy / l * s, id, Math.min(1, id2 * 0.65 + rnd() * 0.45), rnd(), rnd(), rnd(), rnd()]);
      }
      out.sort((p, q) => q[1] - p[1]);                                    // верхние пряди ложатся поверх нижних
      this.n = out.length; const gl = this.gl;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out.flat()), gl.STATIC_DRAW);
    }
    /** Сколько миллисекунд видеокарта рисует кадр с волосами длины len */
    cost(len) {
      if (!this.ok) return 0; const { gl, v } = this, px = new Uint8Array(4), was = v.len, once = () => { this.draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
      v.len = len; once(); once(); const t = performance.now(); once(); once(); v.len = was; return (performance.now() - t) / 2;
    }
    draw() {
      if (!this.ok) return; const { gl, u, v } = this;
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      if (!this.n || v.len < 0.4) return;
      gl.uniform2f(u("uRes"), this.W, this.H); gl.uniform2f(u("uMouse"), v.mx, v.my); gl.uniform2f(u("uVel"), v.vx, v.vy); gl.uniform2f(u("uSway"), v.sx, v.sy);
      gl.uniform1f(u("uLen"), v.len); gl.uniform1f(u("uWidth"), this.width); gl.uniform1f(u("uRazor"), v.razor); gl.uniform1f(u("uFall"), this.W * 0.42); gl.uniform1f(u("uR"), v.r);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEG + 1) * 2, this.n);
    }
  }
  window.Hair = Hair;
})();
