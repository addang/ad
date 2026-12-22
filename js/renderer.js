import { buildLUT, LUT_SIZE } from './lut.js';

const VERT = `#version 300 es
in vec2 p; out vec2 uv;
void main(){ uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;

const HEAD = `#version 300 es
precision highp float; precision highp sampler3D;
in vec2 uv; out vec4 o;
const vec3 LUMA = vec3(.2126, .7152, .0722);`;

// Cắt khung và lật gương.
const CROP = `${HEAD}
uniform sampler2D src; uniform vec4 crop;
void main(){ o = vec4(texture(src, crop.xy + uv * crop.zw).rgb, 1.); }`;

// Thu nhỏ; kênh alpha giữ vùng chói để làm quầng sáng.
const DOWN = `${HEAD}
uniform sampler2D src; uniform vec2 texel;
void main(){
  vec4 s = vec4(0.);
  for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) {
    vec3 c = texture(src, uv + (vec2(x, y) - 1.5) * .25 * texel).rgb;
    s += vec4(c, smoothstep(.82, 1., dot(c, LUMA)));
  }
  o = s / 16.;
}`;

const BLUR = `${HEAD}
uniform sampler2D src; uniform vec2 dir;
void main(){
  vec4 s = vec4(0.); float w = 0.;
  for (int i = -5; i <= 5; i++) {
    float k = exp(-float(i * i) / 10.);
    s += texture(src, uv + dir * float(i)) * k; w += k;
  }
  o = s / w;
}`;

const FINAL = `${HEAD}
uniform sampler2D src, soft; uniform sampler3D lut;
uniform vec2 size;
uniform float strength, smoothing, clarity, vignette, halation, grain, seed;

float hash(vec2 p){
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y) - .5;
}
float skinMask(vec3 c){
  float cb = dot(c, vec3(-.1687, -.3313, .5)), cr = dot(c, vec3(.5, -.4187, -.0813));
  return smoothstep(-.24, -.16, cb) * (1. - smoothstep(-.01, .03, cb))
       * smoothstep(.0, .035, cr) * (1. - smoothstep(.19, .25, cr))
       * smoothstep(.15, .3, dot(c, LUMA));
}
vec3 smoothSkin(vec3 c){
  float m = skinMask(c) * smoothing;
  if (m < .01) return c;
  float r = min(size.x, size.y) * .013;
  vec3 s = c; float w = 1.;
  for (int i = 1; i <= 28; i++) {
    float fi = float(i), a = fi * 2.39996;
    vec3 q = texture(src, uv + vec2(cos(a), sin(a)) * r * sqrt(fi / 28.) / size).rgb;
    vec3 d = q - c;
    // Chỉ trộn điểm có màu gần giống, nên mắt, tóc, viền môi vẫn nét.
    float k = exp(-dot(d, d) / .012);
    s += q * k; w += k;
  }
  // Giữ lại một phần vân da để không bị "nhựa".
  return mix(c, s / w, m * .82);
}
void main(){
  vec3 c = smoothSkin(texture(src, uv).rgb);
  vec4 b = texture(soft, uv);
  vec3 g = c;
  float y = dot(c, LUMA);
  g += (c - b.rgb) * clarity * (clarity > 0. ? .5 : .45) * (.35 + 2.6 * y * (1. - y));
  float n = ${LUT_SIZE}.;
  g = texture(lut, (clamp(g, 0., 1.) * (n - 1.) + .5) / n).rgb;
  float halo = b.a * (1. - smoothstep(.8, 1., y)) * halation;
  g = 1. - (1. - g) * (1. - halo * vec3(1., .28, .1));
  float d = length(uv - .5) * 1.4142;
  g *= 1. + vignette * smoothstep(.35, 1.05, d) * 1.4;
  c = mix(c, g, strength);
  if (grain > 0.) {
    // Cỡ hạt theo kích thước ảnh, nên xem trước và ảnh lưu giống nhau.
    vec2 gp = uv * size / max(min(size.x, size.y) / 720., .8) + seed;
    float gn = noise(gp) * .65 + noise(gp * 2.1 + 17.) * .55;
    float gy = dot(c, LUMA);
    c += gn * grain * .3 * (.35 + 2.4 * gy * (1. - gy));
  }
  o = vec4(clamp(c, 0., 1.), 1.);
}`;

export class Renderer {
  constructor(canvas = document.createElement('canvas')) {
    this.canvas = canvas;
    canvas.addEventListener('webglcontextlost', e => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => this.init());
    this.init();
  }

  init() {
    const gl = this.gl = this.canvas.getContext('webgl2', { alpha: false, antialias: false });
    if (!gl) throw new Error('webgl2');
    this.luts = new Map();
    this.targets = {};
    this.programs = Object.fromEntries(
      Object.entries({ crop: CROP, down: DOWN, blur: BLUR, final: FINAL }).map(([k, s]) => [k, this.program(s)]));
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.source = this.texture();
  }

  program(frag) {
    const gl = this.gl, prog = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, text);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(prog, s);
    }
    gl.bindAttribLocation(prog, 0, 'p');
    gl.linkProgram(prog);
    const u = {}, count = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < count; i++) {
      const { name } = gl.getActiveUniform(prog, i);
      u[name] = gl.getUniformLocation(prog, name);
    }
    return { prog, u };
  }

  texture(target = this.gl.TEXTURE_2D) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(target, t);
    for (const k of ['MIN_FILTER', 'MAG_FILTER']) gl.texParameteri(target, gl['TEXTURE_' + k], gl.LINEAR);
    for (const k of ['WRAP_S', 'WRAP_T', 'WRAP_R']) {
      if (k !== 'WRAP_R' || target === gl.TEXTURE_3D) gl.texParameteri(target, gl['TEXTURE_' + k], gl.CLAMP_TO_EDGE);
    }
    return t;
  }

  lut(filter) {
    const gl = this.gl, key = filter ? filter.id : '';
    if (!this.luts.has(key)) {
      const t = this.texture(gl.TEXTURE_3D), n = LUT_SIZE;
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA16F, n, n, n, 0, gl.RGBA, gl.FLOAT, buildLUT(filter));
      this.luts.set(key, t);
    }
    return this.luts.get(key);
  }

  target(name, w, h) {
    const gl = this.gl;
    let t = this.targets[name];
    if (!t) t = this.targets[name] = { tex: this.texture(), fbo: gl.createFramebuffer() };
    if (t.w !== w || t.h !== h) {
      gl.bindTexture(gl.TEXTURE_2D, t.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
      Object.assign(t, { w, h });
    }
    return t;
  }

  draw(name, out, w, h, uniforms, textures) {
    const gl = this.gl, { prog, u } = this.programs[name];
    gl.useProgram(prog);
    gl.bindFramebuffer(gl.FRAMEBUFFER, out);
    gl.viewport(0, 0, w, h);
    Object.entries(textures).forEach(([k, t], i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(k === 'lut' ? gl.TEXTURE_3D : gl.TEXTURE_2D, t);
      gl.uniform1i(u[k], i);
    });
    for (const [k, v] of Object.entries(uniforms)) {
      if (typeof v === 'number') gl.uniform1f(u[k], v);
      else gl[`uniform${v.length}fv`](u[k], v);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0);
  }

  // source: video/canvas/img. look: { filter, strength, smoothing, grain } trong khoảng 0..1.
  render(source, sw, sh, w, h, look, mirror = false) {
    const gl = this.gl;
    if (gl.isContextLost() || !sw || !sh) return false;
    if (this.canvas.width !== w || this.canvas.height !== h) Object.assign(this.canvas, { width: w, height: h });
    const f = look.filter, lut = this.lut(f);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.source);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);

    const sx = Math.min(1, (w / h) / (sw / sh)), sy = Math.min(1, (sw / sh) / (w / h));
    const crop = mirror ? [0.5 + sx / 2, 0.5 - sy / 2, -sx, sy] : [0.5 - sx / 2, 0.5 - sy / 2, sx, sy];
    const a = this.target('a', w, h);
    this.draw('crop', a.fbo, w, h, { crop }, { src: this.source });

    const k = 128 / Math.min(w, h), bw = Math.max(1, Math.round(w * k)), bh = Math.max(1, Math.round(h * k));
    const b = this.target('b', bw, bh), c = this.target('c', bw, bh);
    this.draw('down', b.fbo, bw, bh, { texel: [1 / bw, 1 / bh] }, { src: a.tex });
    this.draw('blur', c.fbo, bw, bh, { dir: [1 / bw, 0] }, { src: b.tex });
    this.draw('blur', b.fbo, bw, bh, { dir: [0, 1 / bh] }, { src: c.tex });

    this.draw('final', null, w, h, {
      size: [w, h],
      strength: f ? look.strength : 0,
      smoothing: look.smoothing,
      clarity: (f?.clarity || 0) / 100,
      vignette: (f?.vignette || 0) / 100,
      halation: f?.halation || 0,
      grain: look.grain * Math.max(f?.grain || 0, 18) / 50,
      seed: look.seed ?? 7,
    }, { src: a.tex, soft: b.tex, lut });
    return true;
  }
}
