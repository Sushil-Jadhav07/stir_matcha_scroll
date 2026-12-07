// CLONE of src/mixer/MixingDesk.jsx for the cafe lab (the original is untouched). Same recipe / pour / glass / renderer logic, with its own
// state, refs, DOM ids (useId), class names (cl-*, scoped under .stir-cafe-lab) and persistence key.
// Pure, unmodified helpers are imported from the original mixer folder; the renderer and the component are clones.
import { forwardRef, useCallback, useEffect, useId, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { FLAVOUR_BY_ID, FLAVOURS, MILK_ADJUSTMENT_INR } from '../../studio/data.js';
import { bagCount, bagReducer, describeConfig, formatINR } from '../../studio/pricing.js';
import { useBag } from '../../studio/bag.jsx';
import { CAPACITY_ML, EMPTY, KEYS, LIMITS, STEP, channelLabel, fruitEnabledFor, isReady, setIngredient, snap, ticksFor, totalMl } from '../../mixer/recipe.js';
import { createPour, isReducing, resetPour, setTarget, snapToTarget, stepPour } from '../../mixer/pour.js';
import { BOTTOM, levelsFor } from '../../mixer/glass.js';
import { COLORS, createLiquidRenderer } from './renderer.js';
import { FLAVOUR_COLORS, fruitHex, hexToRgb01 } from '../../mixer/flavourColors.js';
import { assetUrl } from './assets.js';

const asset = (p) => assetUrl(p);
export const STORAGE_KEY = 'stir-cafe-lab:v1'; // own persistence key (the original mixer persists nothing)

// ---- shared coordinate space: the console plate is 1672x941; every overlay is positioned in it (percentages of the scene) ----
const W = 1672;
const H = 941;
const pctX = (x) => `${(x / W) * 100}%`;
const pctY = (y) => `${(y / H) * 100}%`;
const GLASS = { x: 1124, y: 346, size: 390 }; // glass canvas box (kit start: 1115,325,390; calibrated so the base sits on the coaster and the rim clears the total)
const gk = GLASS.size / 1280;
const toConsole = (gx, gy) => [GLASS.x + gx * gk, GLASS.y + gy * gk];
const SPOUT = [1427, 374]; // outlet of the bent spout on the plate
const STRIP = { x: 808, y: 720, w: 230, h: 44 }; // the neutral third recess of console-transparent (calibrated: strip-mask.webp / strip-shade.webp)
const RAILS = { matcha: { k: -0.0688, b: 368.4 }, milk: { k: -0.0104, b: 631.8 }, fruit: { k: 0.0544, b: 889.4 } }; // x = k*y + b, measured from console-transparent (the original plate differs by <= 1.5px)
const Y0 = 682; // knob centre at 0 ml
const Y1 = 424; // knob centre at the channel maximum
const railX = (key, y) => RAILS[key].k * y + RAILS[key].b;
const knobY = (key, ml) => Y0 - (ml / LIMITS[key]) * (Y0 - Y1);
const DISPLAY = { matcha: [223, 273, 218, 50], milk: [505, 273, 218, 50], fruit: [788, 273, 221, 50] };
const LABEL_X = { matcha: 333, milk: 617, fruit: 909 };
const MILKS = ['Oat', 'Dairy', 'Almond'];

const recipeName = (flavour, milk) => `${flavour.id === 'classic' ? 'Classic' : flavour.name.replace(' Matcha', '')} ${milk.toLowerCase()}`;
const mlText = (v) => `${Math.round(v)} ML`;

function loadSaved() {
  try {
    const v = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
    if (!v || !FLAVOUR_BY_ID[v.flavourId] || !MILKS.includes(v.milk)) return null;
    let out = { ...EMPTY };
    for (const k of KEYS) out = setIngredient(out, k, v.recipe?.[k] ?? 0, { fruitEnabled: v.flavourId !== 'classic' }).recipe;
    return { flavourId: v.flavourId, milk: v.milk, recipe: out };
  } catch { return null; }
}

const LabMixer = forwardRef(function LabMixer({ layout = 'camera', active = true, staticMode = false, glassPx = 0, suspended = false, onFlavour }, ref) {
  const bag = useBag();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const initial = useMemo(loadSaved, []);
  const [flavourId, setFlavourId] = useState(initial?.flavourId ?? 'strawberry');
  const [milkType, setMilkType] = useState(initial?.milk ?? 'Oat');
  const [recipe, setRecipe] = useState(initial?.recipe ?? { ...EMPTY });
  const [pouring, setPouring] = useState(false);
  const [ready, setReady] = useState(false);
  const [full, setFull] = useState(false);
  const [saved, setSaved] = useState(false);
  const [renderer, setRenderer] = useState('');
  const [fresh, setFresh] = useState(0);
  const [tip, setTip] = useState(null); // which fader shows its "Drag to adjust ..." hint
  const flavour = FLAVOUR_BY_ID[flavourId];
  const fruitOn = fruitEnabledFor(flavourId);
  const fruitColor = useMemo(() => hexToRgb01(fruitHex(flavourId)), [flavourId]);

  const rootRef = useRef(null);
  const sceneRef = useRef(null);
  const glassRef = useRef(null);
  const P = useRef(null);
  if (P.current === null) {
    let p = createPour();
    for (const k of KEYS) if (initial?.recipe?.[k]) p = setTarget(p, k, initial.recipe[k]);
    P.current = snapToTarget(p); // a restored recipe is shown as it was left (no replay of the pour)
  }
  const live = useRef({ flavourId, fruitColor, staticMode, fruitOn, glassPx, suspended });
  live.current = { flavourId, fruitColor, staticMode, fruitOn, glassPx, suspended };
  const refs = useRef({});
  const flags = useRef({ pouring: false, ready: false });
  const fullTimer = useRef(0);
  const savedTimer = useRef(0);

  // ---------------------------------------------------------------------------------------------- recipe actions
  const flashFull = useCallback(() => {
    setFull(true);
    clearTimeout(fullTimer.current);
    fullTimer.current = setTimeout(() => setFull(false), 2600);
  }, []);

  const setChannel = useCallback((key, ml) => {
    const cur = P.current.target;
    const out = setIngredient(cur, key, ml, { fruitEnabled: live.current.fruitOn });
    if (out.clamped) flashFull(); // capacity, not the channel maximum, cut the request
    if (out.recipe[key] === cur[key]) return;
    let next = setTarget(P.current, key, out.recipe[key]);
    if (live.current.staticMode) next = snapToTarget(next);
    P.current = next;
    setRecipe({ ...next.target });
    setSaved(false);
  }, [flashFull]);

  const resetMix = useCallback(() => {
    P.current = resetPour();
    setRecipe({ ...EMPTY });
    setFull(false);
    setSaved(false);
    refs.current.drops?.forEach((d) => { d.age = 99; });
  }, []);

  const chooseFlavour = useCallback((id) => {
    if (id === live.current.flavourId) return;
    P.current = resetPour(); // cancels every outstanding pour safely
    setRecipe({ ...EMPTY });
    setFlavourId(id);
    setFull(false);
    setSaved(false);
    setFresh((n) => n + 1);
    refs.current.drops?.forEach((d) => { d.age = 99; });
  }, []);

  useEffect(() => { if (staticMode) P.current = snapToTarget(P.current); }, [staticMode]);
  useEffect(() => () => { clearTimeout(fullTimer.current); clearTimeout(savedTimer.current); }, []);

  // keep the clone's recipe across views, reloads of /cafe-lab and unmount/mount (never touches the original mixer)
  useEffect(() => {
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ flavourId, milk: milkType, recipe })); } catch { /* storage may be blocked */ }
  }, [flavourId, milkType, recipe]);
  useImperativeHandle(ref, () => ({
    choose: chooseFlavour,
    focusFirst: () => refs.current.firstPill?.focus({ preventScroll: true }),
    state: () => ({ flavourId: live.current.flavourId, target: { ...P.current.target }, shown: { ...P.current.shown } }),
  }), [chooseFlavour]);

  useEffect(() => { onFlavour?.(flavourId); }, [flavourId, onFlavour]);
  useEffect(() => { if (!suspended) refs.current.kick?.(); }, [suspended]); // the loop sleeps while another view covers the mixer

  // a copy of the poured glass arcs into the header bag (lab-scoped clone of the original desk's fly-to-bag; removed afterwards)
  const flyers = useRef(new Set());
  useEffect(() => () => { flyers.current.forEach((el) => el.remove()); flyers.current.clear(); }, []);
  const flyToBag = useCallback(() => {
    if (live.current.staticMode) return; // reduced motion: the bag updates instantly, no flying copy
    const button = bag.buttonRef.current;
    const glass = glassRef.current;
    const host = rootRef.current?.closest('.stir-cafe-lab');
    const snap = refs.current.snapshot?.();
    if (!button || !glass || !host || !snap) return;
    const a = glass.getBoundingClientRect();
    const t = button.getBoundingClientRect();
    if (!a.width || !t.width) return;
    snap.className = 'cl-fly';
    snap.setAttribute('aria-hidden', 'true');
    snap.style.width = `${a.width}px`;
    snap.style.height = `${a.height}px`;
    host.appendChild(snap);
    const sx = a.left + a.width / 2;
    const sy = a.top + a.height / 2;
    const ex = t.left + t.width / 2;
    const ey = t.top + t.height / 2;
    const at = (x, y, sc, rot) => `translate3d(${x - a.width / 2}px,${y - a.height / 2}px,0) rotate(${rot}deg) scale(${sc})`;
    const arcY = Math.min(sy, ey) - Math.min(120, a.height * 0.3);
    const anim = snap.animate([
      { transform: at(sx, sy, 0.62, 0), opacity: 0, offset: 0 },
      { transform: at(sx, sy - 10, 0.66, 0), opacity: 1, offset: 0.12 },
      { transform: at(sx + (ex - sx) * 0.55, arcY, 0.34, -6), opacity: 1, offset: 0.55 },
      { transform: at(ex, ey, 0.07, 0), opacity: 0.85, offset: 1 },
    ], { duration: 740, easing: 'cubic-bezier(.45,.05,.25,1)', fill: 'forwards' });
    flyers.current.add(snap);
    const cleanup = () => { flyers.current.delete(snap); snap.remove(); };
    anim.finished.then(() => {
      cleanup();
      button.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }], { duration: 340, easing: 'cubic-bezier(.22,1,.36,1)' });
    }, cleanup);
  }, [bag.buttonRef]);

  const price = flavour.basePriceINR + (MILK_ADJUSTMENT_INR[milkType] ?? 0);

  const save = () => {
    if (!isReady(P.current.target, P.current.shown)) return;
    const mix = { ...P.current.target };
    const config = { size: 'M', milk: milkType, sweetness: 50, ice: 'Regular', quantity: 1, mix };
    const after = bagReducer(bag.items, { type: 'add', flavourId, config });
    bag.add(flavourId, config); // exactly once per click; no checkout, no charge
    flyToBag();
    setSaved(true);
    clearTimeout(savedTimer.current);
    savedTimer.current = setTimeout(() => setSaved(false), 3200);
    const n = bagCount(after);
    bag.announce?.(`Saved ${describeConfig({ ...config, flavourId })} to your bag. Bag: ${n} ${n === 1 ? 'item' : 'items'}. No payment was taken.`);
  };

  // ---------------------------------------------------------------------------------------------- drag (pointer capture)
  const drag = useRef(null);
  const consoleY = (e) => {
    const r = sceneRef.current.getBoundingClientRect();
    const sceneH = r.width * (H / W);
    return ((e.clientY - r.top) / sceneH) * H; // the scene space is aspect-locked
  };
  const onDown = (key) => (e) => {
    if (live.current.fruitOn === false && key === 'fruit') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const cy = consoleY(e);
    const knob = knobY(key, P.current.target[key]);
    setTip(null);
    drag.current = { key, id: e.pointerId, off: Math.abs(cy - knob) < 36 ? knob - cy : 0 };
    el.dataset.drag = '1';
    const f = (Y0 - (cy + drag.current.off)) / (Y0 - Y1);
    setChannel(key, snap(Math.max(0, Math.min(1, f)) * LIMITS[key]));
    refs.current.inputs?.[key]?.focus({ preventScroll: true });
  };
  const onMove = (key) => (e) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId || d.key !== key) return;
    const f = (Y0 - (consoleY(e) + d.off)) / (Y0 - Y1);
    setChannel(key, snap(Math.max(0, Math.min(1, f)) * LIMITS[key]));
  };
  const onUp = (e) => { if (drag.current?.id === e.pointerId) { drag.current = null; delete e.currentTarget.dataset.drag; } };

  // ---------------------------------------------------------------------------------------------- RAF: pour, liquid, stream
  useEffect(() => {
    const root = rootRef.current;
    const glass = glassRef.current;
    const forceCanvas = new URLSearchParams(window.location.search).get('mixer') === 'canvas';
    const forceBroken = new URLSearchParams(window.location.search).get('mixer') === 'glbroken'; // test hook for the self-check
    const r = createLiquidRenderer(glass, { forceCanvas, forceBroken, onFallback: () => { setRenderer('canvas'); size(); } });
    // A picture of the glass as it looks right now (the liquid is redrawn in the same task so a WebGL canvas can be copied).
    refs.current.snapshot = () => {
      if (!lastState) return null;
      const c = document.createElement('canvas');
      c.width = c.height = 512;
      const g = c.getContext('2d');
      const back = root.querySelector('.cl-glass-back');
      const front = root.querySelector('.cl-glass-front');
      try {
        if (back?.complete) g.drawImage(back, 0, 0, 512, 512);
        r.draw(lastState);
        if (r.canvas) g.drawImage(r.canvas, 0, 0, 512, 512);
        if (front?.complete) g.drawImage(front, 0, 0, 512, 512);
      } catch { return null; }
      return c;
    };
    setRenderer(r.kind);
    const size = () => r.resize(live.current.glassPx || glass.getBoundingClientRect().width, window.devicePixelRatio);
    refs.current.size = size;
    const ro = new ResizeObserver(() => { if (!live.current.glassPx) size(); });
    ro.observe(glass);
    size();

    const drops = Array.from({ length: 5 }, () => ({ x: 0, y: 0, vx: 0, vy: 0, age: 99, c: '#fff' }));
    refs.current.drops = drops;
    let raf = 0;
    let last = 0;
    let visible = true;
    let lastShown = '';
    let lastState = null;
    let lastActive = null;
    const rdy = (s) => isReady(s.target, s.shown);

    const frame = (now) => {
      raf = 0;
      if (!visible || document.hidden || live.current.suspended) return;
      const dt = last ? (now - last) / 1000 : 0.016;
      last = now;
      const { staticMode: still, fruitColor: fc } = live.current;
      let s = P.current;
      s = still ? snapToTarget(s) : stepPour(s, dt);
      P.current = s;

      const levels = levelsFor(s.shown);
      const t = now / 1000;
      const ripple = still ? 0 : (levels.total > 0 ? 0.3 : 0) + s.env * 0.9;
      lastState = { levels, vols: s.shown, colors: { matcha: COLORS.matcha, milk: COLORS.milk, fruit: fc }, time: t, ripple };
      r.draw(lastState);

      // numbers (DOM refs, no React render per frame)
      const rf = refs.current;
      const total = KEYS.reduce((n, k) => n + s.shown[k], 0);
      KEYS.forEach((k) => { if (rf.lcd?.[k]) rf.lcd[k].textContent = mlText(s.shown[k]); if (rf.mlcd?.[k]) rf.mlcd[k].textContent = mlText(s.shown[k]); });
      if (rf.total) rf.total.textContent = String(Math.round(total));
      if (rf.mtotal) rf.mtotal.textContent = String(Math.round(total));
      const key = `${s.shown.matcha.toFixed(1)},${s.shown.milk.toFixed(1)},${s.shown.fruit.toFixed(1)}`;
      if (key !== lastShown) { lastShown = key; root.dataset.shown = key; }
      const busy = s.active !== null || isReducing(s) || KEYS.some((k) => Math.abs(s.shown[k] - s.target[k]) > 0.01);
      if (busy !== flags.current.pouring) { flags.current.pouring = busy; setPouring(busy); }
      const rd = rdy(s);
      if (rd !== flags.current.ready) { flags.current.ready = rd; setReady(rd); }

      // pour stream: from the spout outlet, through the open rim, to the CURRENT surface
      const active = s.active ?? (s.env > 0.02 ? s.last : null);
      const env = still ? 0 : s.env;
      const [sx, sy] = SPOUT;
      const surfaceY = levels.total > 0 ? levels.top : BOTTOM - 20;
      const hitX = 640 + (levels.total > 0 ? levels.rTop : 260) * 0.34;
      const [ex, ey] = toConsole(hitX + Math.sin(t * 5) * 4, surfaceY);
      const wob = Math.sin(t * 9) * 1.6 * env;
      const d = `M${sx} ${sy} C${sx - 1 + wob} ${sy + 70}, ${ex + 3 + wob} ${Math.max(sy + 90, ey - 150)}, ${ex} ${ey}`;
      const col = active === 'matcha' ? COLORS.matcha : active === 'milk' ? COLORS.milk : fc;
      const css = (c, k = 1) => `rgb(${Math.round(Math.min(1, c[0] * k) * 255)},${Math.round(Math.min(1, c[1] * k) * 255)},${Math.round(Math.min(1, c[2] * k) * 255)})`;
      const w = 15 * env * (0.82 + 0.18 * Math.sin(t * 12));
      [rf.streamIn, rf.streamOut].forEach((g) => {
        if (!g) return;
        g.base.setAttribute('d', d); g.hi.setAttribute('d', d); g.edge.setAttribute('d', d);
        g.edge.setAttribute('stroke-width', (w + 2.6).toFixed(2)); g.base.setAttribute('stroke-width', w.toFixed(2)); g.hi.setAttribute('stroke-width', (w * 0.24).toFixed(2));
        g.base.setAttribute('stroke', css(col)); g.edge.setAttribute('stroke', css(col, 0.62));
        g.root.style.display = env > 0.01 ? '' : 'none';
      });
      if (rf.splash) {
        rf.splash.setAttribute('cx', ex.toFixed(1)); rf.splash.setAttribute('cy', ey.toFixed(1));
        rf.splash.setAttribute('rx', (10 + 26 * env).toFixed(1)); rf.splash.setAttribute('ry', (3 + 7 * env).toFixed(1));
        rf.splash.setAttribute('opacity', (0.45 * env).toFixed(2)); rf.splash.setAttribute('stroke', css(col, 1.1));
      }
      // last droplets when a pour stops
      if (lastActive && !s.active && !still) {
        drops.forEach((p, i) => { p.x = ex + (i - 2) * 6; p.y = ey - 6; p.vx = (i - 2) * 16; p.vy = -90 - i * 14; p.age = 0; p.c = css(col); });
      }
      lastActive = s.active;
      drops.forEach((p, i) => {
        const el = rf.drop?.[i];
        if (!el) return;
        if (p.age < 0.55 && !still) {
          p.age += dt; p.vy += 520 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
          el.setAttribute('cx', p.x.toFixed(1)); el.setAttribute('cy', Math.min(p.y, ey + 3).toFixed(1)); el.setAttribute('r', (2.6 - p.age * 3).toFixed(2)); el.setAttribute('fill', p.c); el.style.display = '';
        } else el.style.display = 'none';
      });
      raf = requestAnimationFrame(frame);
    };
    const kick = () => { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } };
    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) kick(); }, { rootMargin: '120px' });
    io.observe(root);
    const vis = () => { if (!document.hidden) kick(); };
    document.addEventListener('visibilitychange', vis);
    refs.current.kick = kick;
    kick();
    return () => {
      refs.current.kick = null; refs.current.snapshot = null;
      cancelAnimationFrame(raf); raf = 0; visible = false;
      io.disconnect(); ro.disconnect(); document.removeEventListener('visibilitychange', vis);
      r.destroy();
    };
  }, []);
  useEffect(() => { refs.current.size?.(); }, [glassPx]);

  // ---------------------------------------------------------------------------------------------- render
  const third = channelLabel('fruit', flavourId);
  const status = full ? 'Glass is full — lower an ingredient to make room.' : pouring ? 'Pouring…' : ready ? 'Your mix is ready' : totalMl(recipe) === 0 ? 'Drag a knob up to begin' : totalMl(recipe) < CAPACITY_ML ? 'Release to stop pouring' : 'Add milk and matcha to save';
  const ticks = (key) => ticksFor(key);
  const knobStyle = (key) => {
    const y = knobY(key, recipe[key]);
    return { left: pctX(railX(key, y)), top: pctY(y), transform: `translate(-50%,-50%) rotate(${(-Math.atan(RAILS[key].k) * 180) / Math.PI}deg)` };
  };
  const setRef = (group, key) => (el) => { (refs.current[group] ||= {})[key] = el; };
  const streamGroup = (name) => (el) => {
    if (!el) { refs.current[name] = null; return; }
    refs.current[name] = { root: el, edge: el.querySelector('.s-edge'), base: el.querySelector('.s-base'), hi: el.querySelector('.s-hi') };
  };
  const dropRef = (i) => (el) => { (refs.current.drop ||= [])[i] = el; };

  const channels = KEYS.map((key) => ({
    key,
    label: key === 'fruit' ? third : channelLabel(key, flavourId),
    disabled: key === 'fruit' && !fruitOn,
    max: LIMITS[key],
  }));

  return (
    <div ref={rootRef} className="cl-mixer" data-layout={layout} data-active={active ? 'true' : 'false'} style={{ "--knob": `url(${asset("fader-knob.webp")})`, "--strip": fruitHex(flavourId), "--strip-mask": `url(${asset("strip-mask.webp")})` }} data-renderer={renderer} data-static={staticMode ? 'true' : 'false'} data-flavour={flavourId} role="group" aria-labelledby={`${uid}h`} inert={!active} aria-hidden={!active}>
      <div className="cl-wrap">
        <div className="cl-head">
          <h2 id={`${uid}h`}>Mix it your way.</h2>
          <p className="cl-sub">Three controls. Your kind of good.</p>
          <div className="cl-pills" role="radiogroup" aria-label="Flavour">
            {FLAVOURS.map((f, i) => (
              <button ref={i === 0 ? (el) => { refs.current.firstPill = el; } : undefined} key={f.id} type="button" role="radio" aria-checked={f.id === flavourId} className="cl-pill" style={{ '--pill': FLAVOUR_COLORS[f.id].fruit, '--pill-ink': FLAVOUR_COLORS[f.id].ink }} onClick={() => chooseFlavour(f.id)}>{f.short}</button>
            ))}
          </div>
          <p key={fresh} className={`cl-helper ${fresh ? 'is-fresh' : ''}`}>Changing flavour starts a fresh mix.</p>
        </div>

        <div ref={sceneRef} className="cl-scene">
          <div className="cl-space">
            <div className="cl-contact" aria-hidden="true" />
            <img className="cl-plate" src={asset('console-transparent.webp')} alt="" width="1672" height="941" draggable="false" />
            {/* The third-channel recess is baked pink into the plate bitmap. This masked overlay covers exactly that recess with the
                selected flavour's colour (opaque base) and re-applies the recess's own highlights and shading on top. */}
            <div className={`cl-strip ${fruitOn ? '' : 'is-off'}`} data-flavour={flavourId} aria-hidden="true" style={{ left: pctX(STRIP.x), top: pctY(STRIP.y), width: pctX(STRIP.w), height: pctY(STRIP.h) }}>
              <div className="cl-strip-base" />
              <img className="cl-strip-shade" src={asset('strip-shade.webp')} alt="" draggable="false" />
            </div>

            {/* ---- desktop controls (hidden on phones, where the stacked controls below take over) ---- */}
            {channels.map((c) => {
              const [x, y, w, h] = DISPLAY[c.key];
              return (
                <div key={`d-${c.key}`} className="cl-desk cl-lcd" style={{ left: pctX(x), top: pctY(y), width: pctX(w), height: pctY(h) }} aria-hidden="true">
                  <span ref={setRef('lcd', c.key)}>{c.disabled ? 'N/A' : '0 ML'}</span>
                </div>
              );
            })}
            {channels.map((c) => (
              <div key={`l-${c.key}`} className="cl-desk cl-chan" style={{ left: pctX(LABEL_X[c.key]), top: pctY(362) }}>{c.label}</div>
            ))}
            {channels.map((c) => (
              <div key={`t-${c.key}`} className={`cl-desk cl-ticks ${c.disabled ? 'is-off' : ''}`} aria-hidden="true">
                {ticks(c.key).map((v) => {
                  const y = knobY(c.key, v) + 4;
                  return <span key={v} className="cl-tick" style={{ left: pctX(railX(c.key, y) - 46), top: pctY(y) }}><b>{v}</b><i /></span>;
                })}
              </div>
            ))}
            {channels.map((c) => (
              <div
                key={`r-${c.key}`}
                className={`cl-desk cl-rail ${c.disabled ? 'is-off' : ''}`}
                style={{ left: pctX(railX(c.key, 560) - 40), top: pctY(388), width: pctX(80), height: pctY(330) }}
                onPointerDown={onDown(c.key)} onPointerMove={onMove(c.key)} onPointerUp={onUp} onPointerCancel={onUp}
                onPointerEnter={(e) => { if (e.pointerType === 'mouse' && !drag.current) setTip(c.key); }} onPointerLeave={() => setTip((t) => (t === c.key ? null : t))}
              >
                <div className="cl-fill" aria-hidden="true" />
              </div>
            ))}
            {channels.map((c) => (
              <div key={`k-${c.key}`} className={`cl-desk cl-knobwrap ${c.disabled ? 'is-off' : ''}`}>
                <input
                  ref={(el) => { (refs.current.inputs ||= {})[c.key] = el; }}
                  className="cl-range" type="range" min="0" max={c.max} step={STEP} value={recipe[c.key]} disabled={c.disabled}
                  aria-label={`${c.label} amount in millilitres`} aria-orientation="vertical" aria-valuetext={`${recipe[c.key]} millilitres`}
                  onChange={(e) => setChannel(c.key, Number(e.target.value))}
                  onFocus={(e) => { if (e.currentTarget.matches(':focus-visible') && !drag.current) setTip(c.key); }} onBlur={() => setTip((t) => (t === c.key ? null : t))}
                />
                <img className="cl-knob" src={asset('fader-knob.webp')} alt="" width="964" height="606" draggable="false" style={knobStyle(c.key)} />
              </div>
            ))}
            {/* hint above the knob; pointer-events none so it never blocks the drag; the millilitre read-outs stay uncovered */}
            {channels.map((c) => {
              const y = knobY(c.key, recipe[c.key]);
              return (
                <span key={`h-${c.key}`} className="cl-desk cl-tip" data-key={c.key} data-show={tip === c.key && !c.disabled ? 'true' : 'false'} aria-hidden="true" style={{ left: pctX(railX(c.key, y)), top: pctY(y - 40) }}>
                  Drag to adjust {c.key === 'fruit' ? c.label.toLowerCase() : c.key}
                </span>
              );
            })}
            {!fruitOn && <p className="cl-desk cl-fnote" style={{ left: pctX(910), top: pctY(782) }}>Classic has no fruit base.</p>}
            <div className="cl-desk cl-milkseg" style={{ left: pctX(612), top: pctY(776) }} role="radiogroup" aria-label="Milk">
              {MILKS.map((m) => <button key={m} type="button" role="radio" aria-checked={m === milkType} onClick={() => { setMilkType(m); setSaved(false); }}>{m}</button>)}
            </div>

            {/* ---- right: recipe name, total, glass ---- */}
            <div className="cl-desk cl-remix" style={{ left: pctX(1313), top: pctY(272), width: 0, height: 0 }}>
              <small>YOUR REMIX /</small>
              <em>{totalMl(recipe) === 0 ? 'Start your mix' : recipeName(flavour, milkType)}</em>
              <div className="total"><strong ref={(el) => { refs.current.total = el; }} /> <span>/ {CAPACITY_ML} ml</span></div>
            </div>

            <div className="cl-gshadow" aria-hidden="true" style={{ left: pctX(1316), top: pctY(710) }} />
            <img className="cl-glass-back" src={asset('glass-empty.webp')} alt="" aria-hidden="true" width="1280" height="1280" draggable="false"
              style={{ left: pctX(GLASS.x), top: pctY(GLASS.y), width: pctX(GLASS.size), height: pctY(GLASS.size) }} />
            <div ref={glassRef} className="cl-glass" style={{ left: pctX(GLASS.x), top: pctY(GLASS.y), width: pctX(GLASS.size), height: pctY(GLASS.size) }}>
              {/* the liquid canvas is created here by the renderer */}
            </div>
            <svg className="cl-svg cl-svg-in" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
              <defs>
                <clipPath id={`${uid}in`}><path d={INSIDE_PATH} transform={`translate(${GLASS.x} ${GLASS.y}) scale(${gk})`} /></clipPath>
              </defs>
              <g clipPath={`url(#${uid}in)`}>
                <g ref={streamGroup('streamIn')} style={{ display: 'none' }} fill="none" strokeLinecap="round">
                  <path className="s-edge" /><path className="s-base" /><path className="s-hi" stroke="rgba(255,255,255,.42)" transform="translate(-3 0)" />
                </g>
                <ellipse ref={(el) => { refs.current.splash = el; }} fill="none" strokeWidth="2.2" />
              </g>
            </svg>
            <img className="cl-glass-front" src={asset('glass-front.webp')} alt="STIR Cloud Glass on a coaster, filled by the three controls" width="1280" height="1280" draggable="false"
              style={{ left: pctX(GLASS.x), top: pctY(GLASS.y), width: pctX(GLASS.size), height: pctY(GLASS.size) }} />
            <svg className="cl-svg cl-svg-out" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
              <defs>
                <mask id={`${uid}out`} maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
                  <rect width={W} height={H} fill="#fff" />
                  <path d={INSIDE_PATH} transform={`translate(${GLASS.x} ${GLASS.y}) scale(${gk})`} fill="#000" />
                </mask>
              </defs>
              <g mask={`url(#${uid}out)`}>
                <g ref={streamGroup('streamOut')} style={{ display: 'none' }} fill="none" strokeLinecap="round">
                  <path className="s-edge" /><path className="s-base" /><path className="s-hi" stroke="rgba(255,255,255,.42)" transform="translate(-3 0)" />
                </g>
              </g>
              {[0, 1, 2, 3, 4].map((i) => <circle key={i} ref={dropRef(i)} style={{ display: 'none' }} />)}
            </svg>
            <span className="cl-wordmark" aria-hidden="true" style={{ left: pctX(1316), top: pctY(673) }}>STIR</span>
            <p className="cl-desk cl-status" style={{ left: pctX(1316), top: pctY(744) }} role="status" aria-live="polite">{status}</p>

            <button type="button" className="cl-desk cl-save" disabled={!ready} onClick={save} style={{ left: pctX(390), top: pctY(804), width: pctX(620), height: pctY(82) }} aria-describedby={`${uid}hint`}>
              <span>{saved ? 'SAVED TO BAG ✓' : 'SAVE THIS MIX ↗'}</span><small>{formatINR(price)}</small>
            </button>
            <p id={`${uid}hint`} className="cl-sr">{ready ? 'Adds this exact mix to your bag. No payment is taken.' : 'Fill the glass to 250 millilitres with milk and matcha to save.'}</p>
            <span className="cl-desk cl-reset-label" style={{ left: pctX(1197), top: pctY(851) }}>RESET</span>
            <button type="button" className="cl-desk cl-reset" onClick={resetMix} aria-label="Reset mix to empty" style={{ left: pctX(1300), top: pctY(844) }} />
          </div>
        </div>

        {/* ---- phones: stacked, readable controls with the same materials ---- */}
        <div className="cl-mobile">
          <div className="cl-m-readout" aria-hidden="true">
            <small>YOUR REMIX /</small>
            <em>{totalMl(recipe) === 0 ? 'Start your mix' : recipeName(flavour, milkType)}</em>
            <div className="total"><strong ref={(el) => { refs.current.mtotal = el; }} /> <span>/ {CAPACITY_ML} ml</span> <b>{formatINR(price)}</b></div>
          </div>
          <p className="cl-m-status" role="status" aria-live="polite">{status}</p>
          {channels.map((c) => (
            <div key={`m-${c.key}`} className={`cl-m-card ${c.disabled ? 'is-off' : ''}`}>
              <div className="cl-m-row">
                <label htmlFor={`${uid}m${c.key}`}>{c.label}</label>
                <div className="cl-lcd"><span ref={setRef('mlcd', c.key)}>{c.disabled ? 'N/A' : '0 ML'}</span></div>
              </div>
              <input id={`${uid}m${c.key}`} className="cl-m-range" type="range" min="0" max={c.max} step={STEP} value={recipe[c.key]} disabled={c.disabled}
                style={{ '--p': `${(recipe[c.key] / c.max) * 100}%` }} aria-valuetext={`${recipe[c.key]} millilitres`} onChange={(e) => setChannel(c.key, Number(e.target.value))} />
              <div className="cl-m-ticks" aria-hidden="true">{ticks(c.key).map((v) => <span key={v}>{v}</span>)}</div>
              {c.disabled && <p className="cl-m-note">Classic has no fruit base.</p>}
            </div>
          ))}
          <div className="cl-m-milk" role="radiogroup" aria-label="Milk">
            {MILKS.map((m) => <button key={m} type="button" role="radio" aria-checked={m === milkType} onClick={() => { setMilkType(m); setSaved(false); }}>{m}</button>)}
          </div>
          <div className="cl-m-actions">
            <button type="button" className="cl-m-save" disabled={!ready} onClick={save}>{saved ? 'SAVED TO BAG ✓' : 'SAVE THIS MIX ↗'}</button>
            <button type="button" className="cl-m-reset" onClick={resetMix}>Reset</button>
          </div>
        </div>
        <p className="cl-fine">Illustrative demo quantities and prices, not a measured serving size. Only the flavour changes the glass; milk type updates the order.</p>
      </div>
    </div>
  );
});

// The stream is clipped to the glass interior as seen from the FRONT (the kit's original outline, whose top edge is the front rim arc):
// above it the stream is drawn in front of the back rim, below it behind the glass front, so it passes through the open rim.
const INSIDE_PATH = 'M 280 260 C 240 315 201 385 208 472 C 212 535 250 570 268 602 C 282 632 251 670 222 713 C 192 767 193 845 224 913 C 244 959 274 987 311 1014 Q 625 1085 967 1014 C 1007 982 1035 944 1046 899 C 1072 812 1051 749 1020 700 C 991 654 990 631 1006 601 C 1043 540 1061 495 1058 442 C 1055 372 1024 312 980 260 Q 630 330 280 260 Z';

export default LabMixer;
