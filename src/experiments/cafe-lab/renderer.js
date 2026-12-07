// CLONE of src/mixer/renderer.js for the cafe lab: own marbling path and canvas class. The original file is untouched.
// Liquid renderer for the Mixing Desk. One transparent canvas holds the liquid only (back glass / front glass / stream are separate
// layers). Everything is drawn in 1280x1280 glass coordinates. This is an art-directed fixed-camera 2.5D illusion, not a fluid
// simulation: layers are stacked by volume (fruit, milk, matcha from the base), the surface is an ellipse, the milk/matcha interface
// is blended with the supplied marbling texture only where both ingredients exist, and the whole thing is clipped to the glass interior.
import { BOTTOM, CX, MASK_PATH, SURFACE_E, TOP, halfWidthAt } from '../../mixer/glass.js';

const MARBLE_SRC = `${import.meta.env.BASE_URL}assets/cafe-lab/matcha-marbling.webp`;
const SIZE = 1280;

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main(){ vUv = vec2(aPos.x*.5+.5, .5-aPos.y*.5); gl_Position = vec4(aPos,0.,1.); }`;

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
uniform sampler2D uMask, uMarble, uHW;
uniform vec3 uLev, uRad, uVol, uCm, uCl, uCf;
uniform float uTime, uRipple, uCx, uE, uHasMarble, uBand, uTop, uBottom;

float arcY(float L, float R, float x, float s){
  float t = clamp((x - uCx) / max(R, 1.), -1., 1.);
  return L + s * uE * R * sqrt(max(0., 1. - t * t));
}
void main(){
  vec2 p = vUv * 1280.;
  float m = texture2D(uMask, vUv).a;
  float total = uVol.x + uVol.y + uVol.z;
  if (m < .004 || total <= 0.) { gl_FragColor = vec4(0.); return; }

  float rip = (sin(p.x * .021 + uTime * 1.7) * 1.7 + sin(p.x * .047 - uTime * 2.3) * .9) * uRipple;
  float Lt = uLev.x;
  float backT = arcY(Lt, uRad.x, p.x, -1.) + rip * .6;
  float frontT = arcY(Lt, uRad.x, p.x, 1.) + rip * .6;
  if (p.y < backT) { gl_FragColor = vec4(0.); return; }

  vec2 mu = vec2(p.x / 1280., p.y / 1280.) * .86 + .07 + .014 * vec2(sin(uTime * .31), cos(uTime * .23));
  vec3 mt = texture2D(uMarble, clamp(mu, 0., 1.)).rgb;
  float ivory = uHasMarble > .5 ? smoothstep(.60, .92, mt.r) : .5;

  float hwv = texture2D(uHW, vec2(clamp((p.y - uTop) / (uBottom - uTop), 0., 1.), .5)).r * 640.;
  float nx = clamp((p.x - uCx) / max(hwv, 40.), -1., 1.);

  float haveM = smoothstep(0., 2., uVol.x);
  float haveL = smoothstep(0., 2., uVol.y);
  float haveF = smoothstep(0., 2., uVol.z);
  vec3 topCol = haveM > .5 ? uCm : (haveL > .5 ? uCl : uCf);
  // top face: the liquid surface seen from slightly above
  float d = length(vec2((p.x - uCx) / uRad.x, (p.y - Lt) / (uE * uRad.x)));
  vec3 faceCol = topCol;
  if (haveM > .5 && haveL > .5) faceCol = mix(faceCol, uCl, ivory * .34 * haveL);
  faceCol *= 1.07 - .22 * d * d;
  faceCol += vec3(.10) * smoothstep(.55, 1., d) * .35;

  float f2 = arcY(uLev.y, uRad.y, p.x, 1.);
  float f1 = arcY(uLev.z, uRad.z, p.x, 1.);
  float wob = (ivory - .5) * uBand * 1.0;
  float soft = max(1.5, uBand * .5);
  float wm = (1. - smoothstep(-soft, soft, p.y + wob - f2)) * haveM;
  float w1 = 1. - smoothstep(-1.6, 1.6, p.y + (mt.g - .5) * 10. * haveF * haveL - f1);
  vec3 below = mix(mix(uCm, uCl, haveL), uCf, haveF);
  vec3 body = mix(below, uCl, w1);
  vec3 fruitTex = uCf * (.93 + .12 * mt.g);
  body = mix(body, mix(body, fruitTex, .8), (1. - w1) * haveF);
  vec3 matchaTex = uCm * (.9 + .2 * (1. - ivory));
  vec3 bodyCol = mix(body, matchaTex, wm);
  bodyCol *= 1. - .26 * nx * nx;
  float gx = (nx + .58) / .1;
  bodyCol += vec3(.075) * exp(-(gx * gx));
  bodyCol *= 1. - .10 * smoothstep(uLev.x, uBottom, p.y);
  float gy = (p.y - frontT) / 3.;
  bodyCol += vec3(.10) * exp(-(gy * gy));
  vec3 col = mix(faceCol, bodyCol, smoothstep(frontT - 1.4, frontT + 1.4, p.y));
  float a = clamp(m, 0., 1.) * .985;
  col = clamp(col, 0., 1.);
  gl_FragColor = vec4(col * a, a);
}`;

export const COLORS = {
  matcha: [0.47, 0.63, 0.17],
  milk: [0.945, 0.9, 0.78],
};

const hex = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
export const rgbOf = hex;

function maskCanvas(px) {
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const g = c.getContext('2d');
  g.scale(px / SIZE, px / SIZE);
  g.fillStyle = '#fff';
  g.fill(new Path2D(MASK_PATH));
  return c;
}

function frameState(s) {
  const bandMl = Math.min(s.vols.matcha, s.vols.milk);
  const band = 66 * Math.max(0, Math.min(1, bandMl / 30));
  return { ...s, band };
}

function createWebGL(canvas, opts) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false })
    || canvas.getContext('experimental-webgl');
  if (!gl) return null;
  const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(prog, n);
  const u = Object.fromEntries(['uMask', 'uMarble', 'uHW', 'uLev', 'uRad', 'uVol', 'uCm', 'uCl', 'uCf', 'uTime', 'uRipple', 'uCx', 'uE', 'uHasMarble', 'uBand', 'uTop', 'uBottom'].map((n) => [n, U(n)]));

  const tex = (unit, setup) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); setup(); return t; };
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  const maskTex = tex(0, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, maskCanvas(opts.maskPx)));
  const marbleTex = tex(1, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([200, 200, 120])));
  const hw = new Uint8Array(256);
  for (let i = 0; i < 256; i++) hw[i] = Math.round((halfWidthAt(TOP + (i / 255) * (BOTTOM - TOP)) / 640) * 255);
  const hwTex = tex(2, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 256, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, hw));
  gl.uniform1i(u.uMask, 0); gl.uniform1i(u.uMarble, 1); gl.uniform1i(u.uHW, 2);
  gl.uniform1f(u.uCx, CX); gl.uniform1f(u.uE, SURFACE_E); gl.uniform1f(u.uTop, TOP); gl.uniform1f(u.uBottom, BOTTOM);
  gl.clearColor(0, 0, 0, 0);
  let hasMarble = 0;
  let marbleImg = null;
  let checks = 0;
  let verified = false;
  const px4 = new Uint8Array(4);
  const loadMarble = () => {
    marbleImg = new Image();
    marbleImg.decoding = 'async';
    marbleImg.onload = () => {
      if (gl.isContextLost()) return;
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, marbleTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, marbleImg);
      hasMarble = 1; opts.onReady?.();
    };
    marbleImg.src = MARBLE_SRC;
  };
  loadMarble();

  return {
    kind: 'webgl',
    resize(px) { if (canvas.width !== px) { canvas.width = canvas.height = px; gl.viewport(0, 0, px, px); } },
    draw(s0) {
      if (gl.isContextLost()) return;
      const s = frameState(s0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform3f(u.uLev, s.levels.top, s.levels.l2, s.levels.l1);
      gl.uniform3f(u.uRad, s.levels.rTop, s.levels.r2, s.levels.r1);
      gl.uniform3f(u.uVol, s.vols.matcha, s.vols.milk, s.vols.fruit);
      gl.uniform3fv(u.uCm, s.colors.matcha); gl.uniform3fv(u.uCl, s.colors.milk); gl.uniform3fv(u.uCf, s.colors.fruit);
      gl.uniform1f(u.uTime, s.time); gl.uniform1f(u.uRipple, s.ripple); gl.uniform1f(u.uHasMarble, hasMarble); gl.uniform1f(u.uBand, s.band);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      // Self-check (once the liquid is meaningfully deep): sample a pixel low in the glass. A driver that compiles the shader but
      // renders nothing would leave the glass looking empty while the numbers say otherwise, so fall back to Canvas2D.
      if (!verified && s.levels.total > 30 && !opts.forceBroken) {
        const size = gl.drawingBufferWidth;
        gl.readPixels(Math.round(size * (CX / 1280)), Math.round(size * (1 - (BOTTOM - 40) / 1280)), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px4);
        if (px4[3] > 20) verified = true;
        else if (++checks >= 6) opts.onBroken?.();
      }
      if (opts.forceBroken && s.levels.total > 30 && ++checks >= 3) opts.onBroken?.();
    },
    destroy() {
      if (marbleImg) marbleImg.onload = null;
      const ext = gl.getExtension('WEBGL_lose_context');
      [maskTex, marbleTex, hwTex].forEach((t) => gl.deleteTexture(t));
      gl.deleteBuffer(buf); gl.deleteProgram(prog);
      ext?.loseContext();
    },
  };
}

function createCanvas2D(canvas, opts) {
  const ctx = canvas.getContext('2d');
  const mask = new Path2D(MASK_PATH);
  const marble = new Image();
  let marbleReady = false;
  marble.onload = () => { marbleReady = true; opts.onReady?.(); };
  marble.src = MARBLE_SRC;
  const css = (c, k = 1) => `rgb(${Math.round(c[0] * 255 * k)},${Math.round(c[1] * 255 * k)},${Math.round(c[2] * 255 * k)})`;
  // lower half of a surface ellipse as a closed region below the arc, used for interface fills
  const belowArc = (g, L, R) => { g.beginPath(); g.rect(0, L + SURFACE_E * R + 2, SIZE, SIZE); g.moveTo(CX - R, L); g.ellipse(CX, L, R, SURFACE_E * R, 0, Math.PI, 0, true); g.lineTo(CX + R, L + 4); g.lineTo(CX - R, L + 4); g.closePath(); };
  const aboveFrontArc = (g, L, R) => { g.beginPath(); g.rect(0, 0, SIZE, L); g.ellipse(CX, L, R, SURFACE_E * R, 0, 0, Math.PI); g.closePath(); };
  return {
    kind: 'canvas',
    resize(px) { if (canvas.width !== px) { canvas.width = canvas.height = px; } },
    draw(s0) {
      const s = frameState(s0);
      const g = ctx;
      g.setTransform(canvas.width / SIZE, 0, 0, canvas.width / SIZE, 0, 0);
      g.clearRect(0, 0, SIZE, SIZE);
      if (s.levels.total <= 0) return;
      const { top, l2, l1, rTop, r2, r1 } = s.levels;
      g.save();
      g.clip(mask);
      // keep only what is below the back arc of the surface
      g.beginPath(); g.rect(0, top, SIZE, SIZE); g.ellipse(CX, top, rTop, SURFACE_E * rTop, 0, Math.PI, 2 * Math.PI); g.clip();
      g.fillStyle = css(s.vols.fruit > 0 ? s.colors.fruit : s.vols.milk > 0 ? s.colors.milk : s.colors.matcha); g.fillRect(0, 0, SIZE, SIZE);
      if (s.vols.milk > 0) { g.fillStyle = css(s.colors.milk); aboveFrontArc(g, l1, r1); g.fill(); }
      if (s.vols.matcha > 0) {
        g.fillStyle = css(s.colors.matcha); aboveFrontArc(g, l2, r2); g.fill();
        if (marbleReady && s.vols.milk > 0 && s.band > 1) {
          g.save(); g.beginPath(); g.rect(0, l2 - s.band, SIZE, s.band * 2.2); g.clip();
          g.globalAlpha = 0.5; g.drawImage(marble, 0, l2 - 480, SIZE, 960); g.restore();
        }
      }
      // surface face
      const topCol = s.vols.matcha > 0 ? s.colors.matcha : s.vols.milk > 0 ? s.colors.milk : s.colors.fruit;
      g.fillStyle = css(topCol, 1.06); g.beginPath(); g.ellipse(CX, top, rTop, SURFACE_E * rTop, 0, 0, 2 * Math.PI); g.fill();
      // depth shading
      const sh = g.createLinearGradient(CX - 560, 0, CX + 560, 0);
      sh.addColorStop(0, 'rgba(0,0,0,.22)'); sh.addColorStop(0.2, 'rgba(0,0,0,0)'); sh.addColorStop(0.8, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.26)');
      g.fillStyle = sh; g.fillRect(0, 0, SIZE, SIZE);
      g.restore();
    },
    destroy() { marble.onload = null; },
  };
}

/**
 * Creates a renderer inside `host` (a positioned element). Prefers WebGL; falls back to Canvas2D when WebGL is unavailable, fails to
 * compile, or the context is lost. `onFallback` is called when it switches so the caller can keep drawing.
 */
export function createLiquidRenderer(host, { forceCanvas = false, forceBroken = false, onReady, onFallback } = {}) {
  let current = null;
  let canvas = null;
  let destroyed = false;
  const maskPx = 640;
  const mount = (useGL) => {
    canvas?.remove();
    canvas = document.createElement('canvas');
    canvas.className = 'cl-liquid';
    canvas.setAttribute('aria-hidden', 'true');
    host.appendChild(canvas);
    current?.destroy?.();
    current = null;
    if (useGL) {
      try { current = createWebGL(canvas, { maskPx, onReady, forceBroken, onBroken: () => { if (!destroyed) { console.warn('Cafe lab mixer: WebGL rendered nothing, switching to Canvas.'); mount(false); onFallback?.(); } } }); } catch (e) { console.warn('Cafe lab mixer: WebGL unavailable, using Canvas fallback.', e); }
      if (!current) { canvas.remove(); canvas = document.createElement('canvas'); canvas.className = 'cl-liquid'; canvas.setAttribute('aria-hidden', 'true'); host.appendChild(canvas); }
    }
    if (!current) current = createCanvas2D(canvas, { onReady });
    if (current.kind === 'webgl') {
      const mine = canvas;
      mine.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (destroyed || mine !== canvas) return; mount(false); onFallback?.(); }, { once: true });
    }
    return current;
  };
  mount(!forceCanvas);
  let size = 0;
  return {
    get kind() { return current.kind; },
    get canvas() { return canvas; },
    resize(cssPx, dpr) {
      const px = Math.max(64, Math.min(1024, Math.round(cssPx * Math.min(dpr || 1, 2))));
      size = px;
      current.resize(px);
    },
    draw(state) { current.draw(state); },
    destroy() { destroyed = true; current?.destroy?.(); canvas?.remove(); },
    get size() { return size; },
  };
}
