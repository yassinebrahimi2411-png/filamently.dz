/* Filamently – tiny dependency-free WebGL2 glTF viewer (built for filamently.glb) */
(function () {
  'use strict';
  const M = {
    ident: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
    mul(a, b) {
      const o = new Float32Array(16);
      for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
        let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s;
      }
      return o;
    },
    persp(fov, asp, n, f) {
      const t = 1 / Math.tan(fov / 2), o = new Float32Array(16);
      o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o;
    },
    look(e, c, u) {
      let z = [e[0] - c[0], e[1] - c[1], e[2] - c[2]]; let l = Math.hypot(...z); z = z.map(v => v / l);
      let x = [u[1] * z[2] - u[2] * z[1], u[2] * z[0] - u[0] * z[2], u[0] * z[1] - u[1] * z[0]]; l = Math.hypot(...x); x = x.map(v => v / l);
      const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
      const o = M.ident();
      o[0] = x[0]; o[4] = x[1]; o[8] = x[2]; o[1] = y[0]; o[5] = y[1]; o[9] = y[2]; o[2] = z[0]; o[6] = z[1]; o[10] = z[2];
      o[12] = -(x[0] * e[0] + x[1] * e[1] + x[2] * e[2]); o[13] = -(y[0] * e[0] + y[1] * e[1] + y[2] * e[2]); o[14] = -(z[0] * e[0] + z[1] * e[1] + z[2] * e[2]);
      return o;
    },
    trs(t, q) {
      const [x, y, z, w] = q, o = M.ident();
      o[0] = 1 - 2 * (y * y + z * z); o[1] = 2 * (x * y + z * w); o[2] = 2 * (x * z - y * w);
      o[4] = 2 * (x * y - z * w); o[5] = 1 - 2 * (x * x + z * z); o[6] = 2 * (y * z + x * w);
      o[8] = 2 * (x * z + y * w); o[9] = 2 * (y * z - x * w); o[10] = 1 - 2 * (x * x + y * y);
      o[12] = t[0]; o[13] = t[1]; o[14] = t[2]; return o;
    }
  };

  const VS = `#version 300 es
  in vec3 aPos; in vec3 aNor; in vec2 aUv;
  uniform mat4 uVP; uniform mat4 uModel;
  out vec3 vN; out vec3 vW; out vec2 vUv;
  void main(){ vec4 w = uModel*vec4(aPos,1.0); vW=w.xyz; vN=mat3(uModel)*aNor; vUv=aUv; gl_Position=uVP*w; }`;
  const FS = `#version 300 es
  precision highp float;
  in vec3 vN; in vec3 vW; in vec2 vUv; out vec4 o;
  uniform vec3 uCol; uniform vec3 uEm; uniform float uMet; uniform float uRough; uniform vec3 uCam; uniform sampler2D uTex; uniform float uHasTex;
  vec3 env(vec3 d){ float t=clamp(d.y*0.5+0.5,0.,1.); return mix(vec3(0.05,0.12,0.09), vec3(0.97,0.95,0.9), smoothstep(0.1,0.95,t)); }
  void main(){
    vec3 n = normalize(vN); vec3 v = normalize(uCam - vW);
    if(!gl_FrontFacing) n=-n;
    vec3 base = uCol;
    if(uHasTex>0.5){ vec4 t = texture(uTex,vUv); base = pow(t.rgb, vec3(2.2)); }
    vec3 L1 = normalize(vec3(0.5,0.9,0.7)), L2 = normalize(vec3(-0.8,0.3,0.4)), L3 = normalize(vec3(0.0,0.4,-1.0));
    float d1 = max(dot(n,L1),0.), d2 = max(dot(n,L2),0.)*0.35, d3 = max(dot(n,L3),0.)*0.5;
    vec3 amb = mix(vec3(0.03,0.05,0.04), vec3(0.30,0.33,0.31), n.y*0.5+0.5);
    vec3 diff = base*(1.0-uMet)*(amb*0.9 + vec3(1.0,0.97,0.92)*d1*0.95 + vec3(0.7,0.9,0.8)*d2 + vec3(0.6,0.8,0.7)*d3);
    vec3 h = normalize(L1+v); float sp = pow(max(dot(n,h),0.), mix(90.,8.,uRough))*(1.0-uRough*0.7);
    vec3 r = reflect(-v,n);
    vec3 spec = vec3(sp)*0.28 + mix(vec3(0.04), base, uMet)*env(r)*(0.18+uMet*0.8);
    float fr = pow(1.0-max(dot(n,v),0.),3.0);
    vec3 c = diff + spec + fr*vec3(0.45,0.8,0.6)*0.10 + uEm*0.9;
    c = c/(1.0+c*0.15);
    o = vec4(pow(c, vec3(1.0/2.2)),1.0);
  }`;
  const SVS = `#version 300 es
  in vec2 aP; uniform mat4 uVP; uniform vec3 uC; uniform vec2 uS; out vec2 vP;
  void main(){ vP=aP; gl_Position=uVP*vec4(uC.x+aP.x*uS.x, uC.y, uC.z+aP.y*uS.y,1.0); }`;
  const SFS = `#version 300 es
  precision highp float; in vec2 vP; out vec4 o; uniform float uA;
  void main(){ float d=length(vP); float a=smoothstep(1.0,0.0,d); o=vec4(0.0,0.02,0.01,a*a*uA); }`;

  function shader(gl, type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function program(gl, v, f) {
    const p = gl.createProgram(); gl.attachShader(p, shader(gl, gl.VERTEX_SHADER, v)); gl.attachShader(p, shader(gl, gl.FRAGMENT_SHADER, f));
    gl.bindAttribLocation(p, 0, 'aPos'); gl.bindAttribLocation(p, 1, 'aNor'); gl.bindAttribLocation(p, 2, 'aUv'); gl.bindAttribLocation(p, 0, 'aP');
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p;
  }

  const cache = {};
  function loadGLB(url) {
    return cache[url] || (cache[url] = (window.FILAMENTLY_GLB ? Promise.resolve(Uint8Array.from(atob(window.FILAMENTLY_GLB), c => c.charCodeAt(0)).buffer) : fetch(url).then(r => r.arrayBuffer())).then(buf => {
      const dv = new DataView(buf); const jl = dv.getUint32(12, true);
      const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl)));
      const bin = buf.slice(28 + jl);
      return { json, bin };
    }));
  }

  const VIEWS = {
    hero:     { az: -0.62, el: 0.30, dist: 0.56, t: [0.03, 0.12, 0.0] },
    overview: { az: -0.55, el: 0.30, dist: 0.70, t: [0.03, 0.12, 0.0] },
    spool:    { az: -0.35, el: 0.12, dist: 0.40, t: [-0.09, 0.18, 0.0] },
    panel:    { az: 0.42, el: 0.18, dist: 0.30, t: [0.15, 0.055, 0.09] },
    heater:   { az: 0.85, el: 0.45, dist: 0.30, t: [0.15, 0.14, -0.03] },
    logo:     { az: 0.0, el: 0.06, dist: 0.46, t: [0.0, 0.07, 0.07] },
    top:      { az: -0.2, el: 1.15, dist: 0.55, t: [0.03, 0.10, 0.0] }
  };

  class Viewer {
    constructor(canvas, opts) {
      this.canvas = canvas; this.opts = opts || {};
      this.gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: false });
      if (!this.gl) { canvas.dispatchEvent(new Event('nogl')); return; }
      this.cur = Object.assign({}, VIEWS[this.opts.view || 'hero'], { t: VIEWS[this.opts.view || 'hero'].t.slice() });
      this.tgt = Object.assign({}, this.cur, { t: this.cur.t.slice() });
      this.drag = { az: 0, el: 0 }; this.dragging = false; this.speed = 1; this.scrollAz = 0; this.mouse = [0, 0];
      this.visible = true; this.time = 0; this.last = performance.now();
      this.ready = false;
      try { this.init(); } catch (e) { console.error(e); canvas.dispatchEvent(new Event('nogl')); }
    }
    init() {
      const gl = this.gl;
      this.prog = program(gl, VS, FS); this.sprog = program(gl, SVS, SFS);
      this.u = n => gl.getUniformLocation(this.prog, n);
      this.su = n => gl.getUniformLocation(this.sprog, n);
      this.quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
      loadGLB(this.opts.src || 'assets/filamently.glb').then(g => { this.build(g); this.ready = true; this.canvas.classList.add('ready'); this.canvas.dispatchEvent(new Event('ready')); })
        .catch(e => { console.error(e); this.canvas.dispatchEvent(new Event('nogl')); });
      this.bind();
      requestAnimationFrame(t => this.frame(t));
    }
    build({ json, bin }) {
      const gl = this.gl; this.json = json;
      const view = i => json.bufferViews[i], accData = i => {
        const a = json.accessors[i], v = view(a.bufferView), n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
        const T = a.componentType === 5126 ? Float32Array : Uint32Array;
        return new T(bin, v.byteOffset + (a.byteOffset || 0), a.count * n);
      };
      this.meshes = json.meshes.map(m => m.primitives.map(p => {
        const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
        const attr = (loc, data, size) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0); };
        attr(0, accData(p.attributes.POSITION), 3); attr(1, accData(p.attributes.NORMAL), 3);
        if (p.attributes.TEXCOORD_0 !== undefined) attr(2, accData(p.attributes.TEXCOORD_0), 2); else gl.vertexAttrib2f(2, 0, 0);
        const idx = accData(p.indices); const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
        const mat = json.materials[p.material], pbr = mat.pbrMetallicRoughness;
        const c = pbr.baseColorFactor, lin = c.slice(0, 3);
        return { vao, count: idx.length, col: lin, em: mat.emissiveFactor || [0, 0, 0], met: pbr.metallicFactor, rough: pbr.roughnessFactor, tex: !!pbr.baseColorTexture };
      }));
      gl.bindVertexArray(null);
      // texture
      const img = json.images && json.images[0];
      if (img) {
        const v = view(img.bufferView); const blob = new Blob([new Uint8Array(bin, v.byteOffset, v.byteLength)], { type: img.mimeType });
        createImageBitmap(blob, { imageOrientation: 'none' }).then(bm => {
          const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bm); gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          const ext = gl.getExtension('EXT_texture_filter_anisotropic'); if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, 8);
          this.tex = t;
        });
      }
      // animation
      const an = json.animations[0]; this.anim = an.channels.map(ch => {
        const s = an.samplers[ch.sampler]; return { node: ch.target.node, t: accData(s.input), q: accData(s.output) };
      });
      this.dur = this.anim[0].t[this.anim[0].t.length - 1];
    }
    bind() {
      const c = this.canvas;
      c.addEventListener('pointerdown', e => { this.dragging = true; this.px = e.clientX; this.py = e.clientY; c.setPointerCapture(e.pointerId); c.classList.add('grab'); });
      c.addEventListener('pointermove', e => {
        const r = c.getBoundingClientRect(); this.mouse = [(e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5];
        if (!this.dragging) return; this.drag.az -= (e.clientX - this.px) * 0.008; this.drag.el += (e.clientY - this.py) * 0.006;
        this.drag.el = Math.max(-0.6, Math.min(0.9, this.drag.el)); this.px = e.clientX; this.py = e.clientY;
      });
      const up = () => { this.dragging = false; c.classList.remove('grab'); };
      c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
      new IntersectionObserver(es => { this.visible = es[0].isIntersecting; }, { threshold: 0 }).observe(c);
    }
    setView(name) { const v = VIEWS[name]; if (!v) return; this.tgt = Object.assign({}, v, { t: v.t.slice() }); this.drag.az = 0; this.drag.el = 0; }
    resize() {
      const c = this.canvas, dpr = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr);
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    }
    frame(now) {
      requestAnimationFrame(t => this.frame(t));
      const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
      if (!this.ready || !this.visible || document.hidden) return;
      const k = 1 - Math.pow(0.001, dt);
      const c = this.cur, g = this.tgt;
      c.az += (g.az - c.az) * k; c.el += (g.el - c.el) * k; c.dist += (g.dist - c.dist) * k;
      for (let i = 0; i < 3; i++) c.t[i] += (g.t[i] - c.t[i]) * k;
      if (!this.dragging && !this.opts.noIdle) this.drag.az += (this.opts.idleSpin || 0) * dt;
      this.time += dt * this.speed; this.speed += (1 - this.speed) * (1 - Math.pow(0.2, dt));
      this.draw();
    }
    draw() {
      const gl = this.gl; this.resize();
      const w = this.canvas.width, h = this.canvas.height; gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.CULL_FACE);
      const c = this.cur;
      const az = c.az + this.drag.az + this.scrollAz + this.mouse[0] * 0.25, el = Math.max(-0.2, c.el + this.drag.el - this.mouse[1] * 0.12);
      const aspect = w / h; const dist = c.dist * Math.max(1, Math.pow(1.45 / aspect, 0.95));
      const eye = [c.t[0] + dist * Math.sin(az) * Math.cos(el), c.t[1] + dist * Math.sin(el), c.t[2] + dist * Math.cos(az) * Math.cos(el)];
      const VP = M.mul(M.persp(0.62, aspect, 0.02, 4), M.look(eye, c.t, [0, 1, 0]));
      // soft shadow
      gl.bindVertexArray(null); gl.useProgram(this.sprog); gl.uniformMatrix4fv(this.su('uVP'), false, VP); gl.uniform3f(this.su('uC'), 0.04, -0.002, 0.0); gl.uniform2f(this.su('uS'), 0.30, 0.16); gl.uniform1f(this.su('uA'), 0.5);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      const sl = 0; gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.enableVertexAttribArray(sl); gl.vertexAttribPointer(sl, 2, gl.FLOAT, false, 0, 0);
      gl.disableVertexAttribArray(1); gl.drawArrays(gl.TRIANGLES, 0, 6); gl.depthMask(true); gl.disable(gl.BLEND);
      // model
      gl.useProgram(this.prog); gl.uniformMatrix4fv(this.u('uVP'), false, VP); gl.uniform3fv(this.u('uCam'), eye); gl.uniform1i(this.u('uTex'), 0);
      const nodes = this.json.nodes, t = this.time % this.dur, quat = {};
      for (const a of this.anim) {
        let i = Math.min(a.t.length - 2, Math.max(0, Math.floor(t / this.dur * (a.t.length - 1))));
        while (i < a.t.length - 2 && a.t[i + 1] < t) i++;
        const f = (t - a.t[i]) / (a.t[i + 1] - a.t[i]), q0 = a.q.subarray(i * 4, i * 4 + 4), q1 = a.q.subarray(i * 4 + 4, i * 4 + 8);
        const q = [0, 0, 0, 0]; let d = q0[0] * q1[0] + q0[1] * q1[1] + q0[2] * q1[2] + q0[3] * q1[3]; const s = d < 0 ? -1 : 1; let l = 0;
        for (let j = 0; j < 4; j++) { q[j] = q0[j] * (1 - f) + q1[j] * f * s; l += q[j] * q[j]; } l = Math.sqrt(l); quat[a.node] = q.map(v => v / l);
      }
      for (const [ni, n] of nodes.entries()) {
        gl.uniformMatrix4fv(this.u('uModel'), false, M.trs(n.translation || [0, 0, 0], quat[ni] || [0, 0, 0, 1]));
        for (const p of this.meshes[n.mesh]) {
          gl.uniform3fv(this.u('uCol'), p.col); gl.uniform3fv(this.u('uEm'), p.em); gl.uniform1f(this.u('uMet'), p.met); gl.uniform1f(this.u('uRough'), p.rough);
          gl.uniform1f(this.u('uHasTex'), p.tex && this.tex ? 1 : 0); if (p.tex && this.tex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); }
          gl.bindVertexArray(p.vao); gl.drawElements(gl.TRIANGLES, p.count, gl.UNSIGNED_INT, 0);
        }
      }
    }
  }
  window.FilamentlyViewer = Viewer;
})();
