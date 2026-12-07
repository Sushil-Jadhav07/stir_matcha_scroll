import { forwardRef, useImperativeHandle, useRef } from 'react';
import { TRANSITION_ASSETS as A } from './data.js';
import { frontEnvelope } from './front.js';
import { lerp, phase, smooth } from '../motion.js';

const asset = (p) => import.meta.env.BASE_URL + p;

// Droplets: short curved paths relative to the (moving) cup. Offsets are fractions of the cup's visible height,
// measured from the cup centre; `g` adds a little fall. All progress comes from the boundary progress b.
const DROPS = [
  { id: 'cream-a', asset: 'creamDroplet', w: 0.07, p0: [-0.3, 0.3], c: [-0.58, 0.06], p1: [-0.64, 0.4], b0: -0.2, b1: 0.4, r0: -18, r1: -32, g: 0.1, mobile: true },
  { id: 'cream-b', asset: 'creamDroplet', w: 0.052, p0: [0.28, 0.26], c: [0.56, 0.02], p1: [0.62, 0.36], b0: -0.06, b1: 0.54, r0: 14, r1: 30, g: 0.12 },
  { id: 'cream-c', asset: 'creamDroplet', w: 0.04, p0: [-0.08, 0.46], c: [-0.22, 0.28], p1: [-0.34, 0.6], b0: 0.14, b1: 0.68, r0: -8, r1: -22, g: 0.14 },
  { id: 'matcha-a', asset: 'matchaDroplet', w: 0.058, p0: [0.2, 0], c: [0.46, -0.24], p1: [0.6, 0.06], b0: 0.24, b1: 0.82, r0: 10, r1: 26, g: 0.1, mobile: true },
];

const quad = (p0, c, p1, t) => {
  const u = 1 - t;
  return [u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1]];
};
const originOf = (a) => `${(((a.vis[0] + a.vis[2]) / 2) / a.w) * 100}% ${(((a.vis[1] + a.vis[3]) / 2) / a.h) * 100}%`;

// paint order; all paths come from the same wave, so light and shade stick to its surface
const WAVE = [
  ['behind', 'url(#liq-behind)', 1],
  ['shadow', '#06180e', 0.14],
  ['body', 'url(#liq-body)', 1],
  ['light', '#ffffff', 0.3],
  ['shade', '#8f7640', 0.1],
  ['glint', '#ffffff', 0.85],
];
const Gradient = ({ id, stops }) => (
  <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
    {stops.map(([o, c, a = 1]) => <stop key={o} offset={o} stopColor={c} stopOpacity={a} />)}
  </linearGradient>
);

/**
 * Decorative liquid, entirely derived from scroll progress by App's draw loop (no timers, no autoplay).
 *  - under the cup: the photoreal cream splash cradling the base, a thin matcha streak and small droplets
 *  - over the cup: ONE cream wave; it covers the seam where the preparation art turns into the studio art
 * The wave is layered SVG (gradient body, soft light, soft shade, crest highlight) with no filters, so it stays cheap to
 * paint. Everything is pointer-events: none and aria-hidden; the header and controls stay above / clear of it.
 */
const LiquidFront = forwardRef(function LiquidFront(_, ref) {
  const back = useRef(null);
  const front = useRef(null);
  const svg = useRef(null);
  const paths = useRef({});
  const swell = useRef(null);
  const streak = useRef(null);
  const drops = useRef([]);
  const last = useRef({});

  const write = (el, key, prop, value) => {
    if (!el) return;
    const id = `${key}.${prop}`;
    if (last.current[id] === value) return;
    last.current[id] = value;
    el.style[prop] = value;
  };
  const attr = (el, key, name, value) => {
    if (!el) return;
    const id = `${key}@${name}`;
    if (last.current[id] === value) return;
    last.current[id] = value;
    el.setAttribute(name, value);
  };

  // place an element by the centre of its VISIBLE pixels (images carry transparent padding)
  const place = (el, key, a, cx, cy, visW, rot, opacity, scale = 1) => {
    if (!el || el.dataset.missing) { write(el, key, 'visibility', 'hidden'); return; }
    const width = visW * (a.w / (a.vis[2] - a.vis[0]));
    const height = (width * a.h) / a.w;
    const vcx = ((a.vis[0] + a.vis[2]) / 2 / a.w) * width;
    const vcy = ((a.vis[1] + a.vis[3]) / 2 / a.h) * height;
    write(el, key, 'width', `${width.toFixed(1)}px`);
    write(el, key, 'height', `${height.toFixed(1)}px`);
    write(el, key, 'transform', `translate3d(${(cx - vcx).toFixed(1)}px,${(cy - vcy).toFixed(1)}px,0) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(3)})`);
    write(el, key, 'opacity', opacity.toFixed(3));
    write(el, key, 'visibility', opacity > 0.01 ? 'visible' : 'hidden');
  };

  useImperativeHandle(ref, () => ({
    hide() {
      write(back.current, 'back', 'visibility', 'hidden');
      write(front.current, 'front', 'visibility', 'hidden');
    },
    /**
     * b: boundary progress (unclamped, damped by the caller); W/H: viewport; geo: frontGeometry(); cupAt(b): flight pose of
     * the cup at progress b ({cx, cy, visH, visW, rot}); mobile: reduced set (wave + two small droplets).
     */
    update({ b, W, H, geo, cupAt, mobile }) {
      const env = frontEnvelope(b);
      const on = env > 0.002;
      write(back.current, 'back', 'visibility', on ? 'visible' : 'hidden');
      write(front.current, 'front', 'visibility', on ? 'visible' : 'hidden');
      if (!on) return;
      const cup = cupAt(b);

      attr(svg.current, 'svg', 'viewBox', `0 0 ${W} ${H}`);
      for (const [k] of WAVE) attr(paths.current[k], k, 'd', geo.paths[k]);
      write(front.current, 'front', 'opacity', env.toFixed(3));

      // cream splash cradling the cup base while it is held; it leaves as the wave reaches the base
      const grow = lerp(0.62, 1, smooth(phase(b, -0.38, -0.04)));
      const swellOp = smooth(phase(b, -0.4, -0.24)) * (1 - smooth(phase(b, -0.1, 0.05)));
      if (mobile) write(swell.current, 'swell', 'visibility', 'hidden');
      else {
        const sw = cup.visW * 1.62 * grow;
        const swVisH = (sw * (A.creamWave.vis[3] - A.creamWave.vis[1])) / (A.creamWave.vis[2] - A.creamWave.vis[0]);
        place(swell.current, 'swell', A.creamWave, cup.cx, cup.cy + cup.visH * 0.5 - swVisH * 0.26, sw, cup.rot * 0.4, swellOp);
      }

      // thin matcha streak behind the cup, following slightly behind it
      const lag = cupAt(b - 0.07);
      const streakOp = 0.8 * smooth(phase(b, 0.02, 0.24)) * (1 - smooth(phase(b, 0.74, 0.92)));
      if (mobile) write(streak.current, 'streak', 'visibility', 'hidden');
      else {
        const sh = lag.visH * 0.46;
        const sw2 = (sh * (A.matchaStreak.vis[2] - A.matchaStreak.vis[0])) / (A.matchaStreak.vis[3] - A.matchaStreak.vis[1]);
        place(streak.current, 'streak', A.matchaStreak, lag.cx - lag.visH * 0.27, lag.cy + lag.visH * 0.16, sw2, -6 + lag.rot * 0.5, streakOp);
      }

      // droplets on short curved paths
      DROPS.forEach((d, i) => {
        const el = drops.current[i];
        if (mobile && !d.mobile) { write(el, d.id, 'visibility', 'hidden'); return; }
        const u = smooth(phase(b, d.b0, d.b1));
        const pos = quad(d.p0, d.c, d.p1, u);
        const op = smooth(phase(u, 0, 0.18)) * (1 - smooth(phase(u, 0.72, 1))) * (b > 0.9 ? 1 - smooth(phase(b, 0.9, 0.97)) : 1);
        place(el, d.id, A[d.asset], cup.cx + pos[0] * cup.visH, cup.cy + (pos[1] + d.g * u * u) * cup.visH, d.w * cup.visH * (mobile ? 1.15 : 1), lerp(d.r0, d.r1, u), op, lerp(0.7, 1, smooth(phase(u, 0, 0.3))));
      });
    },
  }), []);

  const imgProps = (a) => ({
    src: asset(a.src), alt: '', 'aria-hidden': 'true', draggable: false, decoding: 'async', style: { transformOrigin: originOf(a) },
    onError: (e) => { e.currentTarget.dataset.missing = '1'; console.warn('Liquid transition asset failed to load', e.currentTarget.src); },
  });

  return (
    <>
      <div ref={back} className="liquid-back" aria-hidden="true">
        <img ref={swell} className="liquid-img" {...imgProps(A.creamWave)} />
        <img ref={streak} className="liquid-img" {...imgProps(A.matchaStreak)} />
        {DROPS.map((d, i) => <img key={d.id} ref={(el) => { drops.current[i] = el; }} className="liquid-img" {...imgProps(A[d.asset])} />)}
      </div>
      <div ref={front} className="liquid-front" aria-hidden="true">
        <svg ref={svg} className="liquid-svg" width="100%" height="100%" preserveAspectRatio="none" focusable="false">
          <defs>
            <Gradient id="liq-body" stops={[[0, '#fffcf2'], [0.3, '#f6edd4'], [0.62, '#ecdeb8'], [1, '#d3bd87']]} />
            <Gradient id="liq-behind" stops={[[0, '#e9dcb6'], [1, '#c4ad75']]} />
          </defs>
          {WAVE.map(([k, fill, opacity]) => <path key={k} ref={(el) => { paths.current[k] = el; }} data-liquid={k} fill={fill} fillOpacity={opacity} />)}
        </svg>
      </div>
    </>
  );
});

export default LiquidFront;
