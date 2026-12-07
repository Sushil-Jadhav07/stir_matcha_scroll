import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import './studio.css';
import {
  ART, ASSET_ROOT, DEFAULT_CONFIG, FLAVOURS, FLAVOUR_BY_ID, HANDOFF_PRESETS, decoGeometry, flavourIndex,
} from './data.js';
import { formatINR, unitPrice } from './pricing.js';
import { HANDOFF, WHEEL, exitShift, flavourSegment, ghostOffset, wheelFrames } from './handoff.js';
import { clamp, phase, smooth } from '../motion.js';

const asset = (p) => import.meta.env.BASE_URL + p;
const EASE_OUT = 'cubic-bezier(.22,1,.36,1)';
const EASE_IN = 'cubic-bezier(.5,0,.75,0)';
const narrow = () => window.matchMedia('(max-width:1023px)').matches;

const imageCache = new Map();
function preload(src) {
  if (!imageCache.has(src)) {
    const img = new Image();
    img.decoding = 'async';
    img.src = asset(src);
    const done = img.decode ? img.decode() : new Promise((res, rej) => { img.onload = res; img.onerror = rej; });
    imageCache.set(src, done.catch(() => {}));
  }
  return imageCache.get(src);
}
const flavourSources = (f) => {
  const mobile = narrow();
  return [f.cupSrc, ...f.decos.filter((d) => !mobile || d.mobile).map((d) => `${ASSET_ROOT}${d.asset}.webp`)];
};
// Decode the next flavour before it is revealed; never block longer than ~1.4s (a missing file must not freeze the UI).
const ensureReady = (f) => Promise.race([Promise.all(flavourSources(f).map(preload)), new Promise((r) => setTimeout(r, 1400))]);
const warnMissing = (e) => { e.currentTarget.style.visibility = 'hidden'; console.warn('Flavour Studio: asset failed to load', e.currentTarget.currentSrc || e.currentTarget.src); };

function Deco({ deco, index }) {
  const g = decoGeometry(deco);
  const style = {
    '--dx': g.dx, '--dy': g.dy, '--w': g.boxW.toFixed(2), '--dxm': g.mdx, '--dym': g.mdy, '--wm': g.mBoxW.toFixed(2), '--ar': g.aspect, '--vx': `${g.vcx.toFixed(3)}%`, '--vy': `${g.vcy.toFixed(3)}%`,
    '--rot': `${deco.rot}deg`, '--flip': deco.flip ? -1 : 1,
  };
  const idle = { '--amp': `${3 + (index % 3)}px`, '--sway': `${2 + (index % 3)}deg`, '--dur': `${5.2 + ((index * 7) % 5) * 0.55}s`, '--delay': `${-index * 1.37}s` };
  return (
    <div className="deco" data-layer={deco.layer} data-m={deco.mobile ? '1' : '0'} data-dx={g.dx} data-dy={g.dy} data-rot={deco.rot} data-flip={deco.flip ? -1 : 1} style={style}>
      <div className="deco-h" data-role="handoff" data-preset={deco.preset} data-depth={deco.depth}>
        <div className="deco-s" data-swap="deco">
          <div className="deco-i" data-parallax="" data-depth={deco.depth} style={idle}>
            <img src={asset(`${ASSET_ROOT}${deco.asset}.webp`)} alt="" draggable="false" decoding="async" onError={warnMissing} />
          </div>
        </div>
      </div>
    </div>
  );
}

function Scene({ scene, register }) {
  const f = FLAVOUR_BY_ID[scene.flavourId];
  const rear = f.decos.map((d, i) => [d, i]).filter(([d]) => d.layer === 'rear');
  const front = f.decos.map((d, i) => [d, i]).filter(([d]) => d.layer === 'front');
  return (
    <div className="scene" data-uid={scene.uid} data-flavour={f.id} data-settled={scene.settled ? '1' : undefined} ref={(el) => register(scene.uid, el)}>
      {rear.map(([d, i]) => <Deco key={d.id} deco={d} index={i} />)}
      <div className="cup-shadow" data-role="shadow"><div data-swap="shadow"><i /></div></div>
      <div className="cup-box" data-role="cup-outer">
        <div className="cup-swap" data-swap="cup">
          <div className="cup-idle" data-parallax="" data-depth="1">
            <img className="cup-img" src={asset(f.cupSrc)} width="960" height="960" alt={`${f.name}: STIR Cloud Glass, an open-top glass of iced matcha`} draggable="false" decoding="async" onError={warnMissing} />
          </div>
        </div>
      </div>
      {front.map(([d, i]) => <Deco key={d.id} deco={d} index={i} />)}
    </div>
  );
}

const Chevron = ({ dir }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d={dir === 'prev' ? 'M14.5 6 8.5 12l6 6' : 'M9.5 6l6 6-6 6'} />
  </svg>
);

const FlavourStudio = forwardRef(function FlavourStudio({ staticMode, onFlavour, onMix }, ref) {
  const [selectedId, setSelectedId] = useState('classic');
  const [scenes, setScenes] = useState([{ uid: 1, flavourId: 'classic', status: 'active', settled: true }]);

  const pinRef = useRef(null);
  const sceneRef = useRef(null);
  const rootRef = useRef(null);
  const stageRef = useRef(null);
  const anchorRef = useRef(null);
  const copyRef = useRef(null);
  const scenesRef = useRef(scenes);
  const sceneEls = useRef(new Map());
  const exiting = useRef(new Set());
  const uidRef = useRef(1);
  const tokenRef = useRef(0);
  const aliveRef = useRef(true);
  const dockedRef = useRef(false);
  const staticRef = useRef(staticMode);
  const lastFrame = useRef(null);
  const flyers = useRef(new Set());
  const firstCopy = useRef(true);
  const segRef = useRef(null);
  const dirRef = useRef(0);
  const selectedRef = useRef('classic');
  const railRef = useRef(null);
  const railDrag = useRef(null);
  const prevSlot = useRef({});
  const lastClip = useRef('');
  const lastReveal = useRef('');
  staticRef.current = staticMode;
  selectedRef.current = selectedId;

  const flavour = FLAVOUR_BY_ID[selectedId];
  const index = flavourIndex(selectedId);
  const unit = unitPrice(selectedId, DEFAULT_CONFIG);

  // --- scroll-linked handoff, driven by App's single draw loop ------------------------------------------------------
  const apply = useCallback((frame) => {
    const root = rootRef.current;
    if (!root) return;
    lastFrame.current = frame;
    const docked = frame.docked;
    dockedRef.current = docked;
    const d = String(docked);
    if (root.dataset.docked !== d) root.dataset.docked = d;
    if (root.dataset.handoff !== 'ready') root.dataset.handoff = 'ready';
    const { b, k, top } = frame;
    // The receiving scene is revealed through the liquid front's organic edge (clip-path in studio-local px).
    if (sceneRef.current) {
      const clip = frame.sceneClip || '';
      if (lastClip.current !== clip) { lastClip.current = clip; sceneRef.current.style.clipPath = clip; }
    }
    // Studio copy, panel and rail reveal as the cup settles (b 0.62-0.92); they stay inert until then.
    const reveal = smooth(phase(b, 0.62, 0.92));
    const rv = reveal.toFixed(3);
    if (lastReveal.current !== rv) {
      lastReveal.current = rv;
      root.style.setProperty('--reveal', rv);
      root.dataset.reveal = reveal >= 0.98 ? 'done' : 'pending';
    }
    for (const el of root.querySelectorAll('[data-role="handoff"]')) {
      const preset = HANDOFF_PRESETS[el.dataset.preset];
      const depth = Number(el.dataset.depth) || 1;
      const y = preset.dy * k * (1 - smooth(phase(b, preset.start, 1))) + exitShift(top, depth);
      const rot = preset.dr * (1 - smooth(phase(b, preset.start, 1)));
      el.style.transform = `translate3d(0,${y.toFixed(2)}px,0) rotate(${rot.toFixed(2)}deg)`;
      el.style.opacity = smooth(phase(b, preset.start, preset.start + preset.fade)).toFixed(3);
    }
    const shift = exitShift(top, 0.8, 40);
    for (const el of root.querySelectorAll('[data-role="cup-outer"]')) {
      el.style.transform = shift ? `translate3d(0,${shift.toFixed(2)}px,0) rotate(${HANDOFF.tilt}deg)` : '';
    }
    const shadowOpacity = smooth(phase(b, 0.55, 0.95)).toFixed(3);
    for (const el of root.querySelectorAll('[data-role="shadow"]')) el.style.opacity = shadowOpacity;

    // While the studio is pinned, native scrolling walks through the flavours (one fifth of the pin each).
    if (frame.pinActive && docked) {
      const seg = flavourSegment(frame.q, FLAVOURS.length, segRef.current ?? 0);
      if (segRef.current === null) {
        segRef.current = seg;
        if (seg !== 0) { dirRef.current = 1; selectedRef.current = FLAVOURS[seg].id; setSelectedId(FLAVOURS[seg].id); }
      } else if (seg !== segRef.current) {
        dirRef.current = Math.sign(seg - segRef.current);
        segRef.current = seg;
        selectedRef.current = FLAVOURS[seg].id;
        setSelectedId(FLAVOURS[seg].id);
      }
    }
  }, []);

  useImperativeHandle(ref, () => ({
    get pin() { return pinRef.current; },
    get root() { return rootRef.current; },
    get anchor() { return anchorRef.current; },
    get flavour() { return FLAVOUR_BY_ID[selectedId]; },
    apply,
  }), [apply, selectedId]);

  useLayoutEffect(() => { if (lastFrame.current) apply(lastFrame.current); }, [scenes, apply]);
  useEffect(() => { onFlavour?.(flavour); }, [flavour, onFlavour]);

  // --- scene machinery: decode, cancel stale transitions, animate old out / new in ----------------------------------
  const registerScene = useCallback((uid, el) => { if (el) sceneEls.current.set(uid, el); else sceneEls.current.delete(uid); }, []);
  const commitScenes = (next) => { scenesRef.current = next; setScenes(next); };
  const removeScene = (uid) => {
    exiting.current.delete(uid);
    if (!aliveRef.current) return;
    commitScenes(scenesRef.current.filter((s) => s.uid !== uid));
  };

  // Every moving piece gets the same wheel (rigid rotation about a point below the cup) so the composition
  // swings as one; ingredients are staggered and follow slightly later.
  const wheelParts = useCallback((el) => {
    const k = (anchorRef.current?.getBoundingClientRect().height || ART.cupH) / ART.cupH;
    const R = WHEEL.radius * ART.cupH * k;
    const parts = [{ el: el.querySelector('[data-swap="cup"]'), p: { x: 0, y: 0 }, rotDeg: HANDOFF.tilt, flip: 1, kind: 'cup' }];
    el.querySelectorAll('.deco').forEach((d) => parts.push({
      el: d.querySelector('[data-swap="deco"]'), p: { x: Number(d.dataset.dx) * k, y: Number(d.dataset.dy) * k },
      rotDeg: Number(d.dataset.rot), flip: Number(d.dataset.flip), kind: 'deco',
    }));
    return { parts: parts.filter((x) => x.el), R };
  }, []);

  const animateOut = useCallback((uid, dir = 1) => {
    if (exiting.current.has(uid)) return;
    exiting.current.add(uid);
    const el = sceneEls.current.get(uid);
    if (!el) { removeScene(uid); return; }
    // A scene that is still arriving cannot start a fresh arc from its current pose: freeze it and fade it out.
    const inFlight = el.getAnimations({ subtree: true }).filter((a) => a.effect?.target?.dataset?.swap !== undefined);
    inFlight.forEach((a) => { try { a.commitStyles(); } catch { /* not rendered */ } a.cancel(); });
    const out = [];
    if (inFlight.length) {
      el.querySelectorAll('[data-swap]').forEach((n) => out.push(n.animate({ opacity: 0 }, { duration: 260, easing: 'ease-out', fill: 'forwards' })));
    } else {
      const { parts, R } = wheelParts(el);
      let i = 0;
      for (const part of parts) {
        const delay = part.kind === 'cup' ? 0 : 20 + i++ * 30;
        out.push(part.el.animate(wheelFrames({ p: part.p, R, dir, mode: 'out', rotDeg: part.rotDeg, flip: part.flip }), { duration: 320, delay, easing: 'cubic-bezier(.5,0,.85,.45)', fill: 'forwards' }));
      }
      const sh = el.querySelector('[data-swap="shadow"]');
      if (sh) out.push(sh.animate({ opacity: 0 }, { duration: 300, easing: 'linear', fill: 'forwards' }));
    }
    Promise.all(out.map((a) => a.finished)).then(() => removeScene(uid), () => {});
  }, [wheelParts]);

  const animateIn = useCallback((uid, dir = 1) => {
    const el = sceneEls.current.get(uid);
    if (!el) return;
    const { parts, R } = wheelParts(el);
    const anims = [];
    let i = 0;
    for (const part of parts) {
      const delay = part.kind === 'cup' ? 60 : 130 + i++ * 50;
      anims.push(part.el.animate(wheelFrames({ p: part.p, R, dir, mode: 'in', rotDeg: part.rotDeg, flip: part.flip }), { duration: 560, delay, easing: 'cubic-bezier(.16,.8,.3,1)', fill: 'backwards' }));
    }
    const sh = el.querySelector('[data-swap="shadow"]');
    if (sh) anims.push(sh.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 260, easing: 'ease-out', fill: 'backwards' }));
    Promise.all(anims.map((a) => a.finished)).then(() => { el.dataset.settled = '1'; }, () => {});
  }, [wheelParts]);

  useEffect(() => {
    aliveRef.current = true;
    return () => { aliveRef.current = false; tokenRef.current += 1; };
  }, []);

  useEffect(() => {
    const active = scenesRef.current.find((s) => s.status === 'active');
    if (active && active.flavourId === selectedId) return undefined;
    const target = FLAVOUR_BY_ID[selectedId];
    const token = ++tokenRef.current;
    const animate = !staticRef.current && dockedRef.current && !document.hidden;
    (async () => {
      if (animate) {
        await ensureReady(target);
        if (token !== tokenRef.current || !aliveRef.current) return; // a newer selection owns the transition
      } else {
        ensureReady(target);
      }
      const uid = ++uidRef.current;
      if (!animate) {
        exiting.current.clear();
        commitScenes([{ uid, flavourId: target.id, status: 'active', settled: true }]);
        return;
      }
      let leaving = scenesRef.current.map((s) => ({ ...s, status: 'leaving' }));
      if (leaving.length > 2) leaving = leaving.slice(-2);
      flushSync(() => commitScenes([...leaving, { uid, flavourId: target.id, status: 'active', settled: false }]));
      const dir = dirRef.current || 1;
      for (const s of leaving) animateOut(s.uid, dir);
      animateIn(uid, dir);
    })();
    return undefined;
  }, [selectedId, animateIn, animateOut]);


  // Switching to static mode (reduced motion / Pause motion) must leave exactly one settled scene.
  useEffect(() => {
    if (!staticMode) return;
    const active = scenesRef.current.find((s) => s.status === 'active');
    if (scenesRef.current.length > 1 || (active && !active.settled)) {
      commitScenes([{ uid: active?.uid ?? ++uidRef.current, flavourId: selectedId, status: 'active', settled: true }]);
    }
  }, [staticMode, selectedId]);

  // Warm the cache: all five cups shortly after mount, ingredients for the selected flavour first.
  useEffect(() => {
    const idle = window.requestIdleCallback || ((cb) => setTimeout(cb, 600));
    const cancel = window.cancelIdleCallback || clearTimeout;
    const h = idle(() => { FLAVOURS.forEach((f) => preload(f.cupSrc)); FLAVOURS.forEach((f) => f.decos.forEach((d) => preload(`${ASSET_ROOT}${d.asset}.webp`))); });
    return () => cancel(h);
  }, []);

  // --- copy reveal -------------------------------------------------------------------------------------------------
  useEffect(() => {
    if (firstCopy.current) { firstCopy.current = false; return undefined; }
    if (staticMode || !copyRef.current) return undefined;
    const anims = [...copyRef.current.querySelectorAll('[data-reveal]')].map((el, i) =>
      el.animate([{ opacity: 0, transform: 'translateY(26px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 400, delay: i * 55, easing: EASE_OUT, fill: 'backwards' }));
    return () => anims.forEach((a) => a.cancel());
  }, [selectedId, staticMode]);

  // --- selection ---------------------------------------------------------------------------------------------------
  // While pinned, choosing a flavour by hand also moves the (invisible, instant) scroll position to that flavour's
  // segment, so scrolling afterwards continues from the chosen flavour instead of snapping back.
  const syncScroll = useCallback((index) => {
    const f = lastFrame.current;
    if (!f || !f.pinActive) return;
    const range = f.pinH - f.stageH;
    if (-f.pinTop < -1 || -f.pinTop > range + 1) return;
    segRef.current = index;
    window.scrollTo({ top: window.scrollY + f.pinTop + ((index + 0.5) / FLAVOURS.length) * range, behavior: 'instant' });
  }, []);
  const choose = useCallback((id, dir) => {
    const cur = selectedRef.current;
    if (cur === id) return; // clicking the current flavour is a no-op
    dirRef.current = dir || Math.sign(flavourIndex(id) - flavourIndex(cur)) || 1;
    selectedRef.current = id;
    setSelectedId(id);
    syncScroll(flavourIndex(id));
  }, [syncScroll]);
  const select = useCallback((id) => choose(id), [choose]);
  const step = useCallback((dir) => {
    const n = FLAVOURS.length;
    choose(FLAVOURS[(flavourIndex(selectedRef.current) + dir + n) % n].id, dir);
  }, [choose]);

  // Deliberate horizontal swipe / drag on the stage and rail. Vertical panning stays native (touch-action: pan-y).
  const swipe = useRef(null);
  const suppressClick = useRef(false);
  const onPointerDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.target.closest?.('.studio-rail')) return;
    swipe.current = { id: e.pointerId, x: e.clientX, y: e.clientY, dragging: false };
  };
  const onPointerMove = (e) => {
    const s = swipe.current;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (!s.dragging && Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      s.dragging = true;
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    }
  };
  const onPointerUp = (e) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s || s.id !== e.pointerId || !s.dragging) return;
    const dx = e.clientX - s.x;
    suppressClick.current = true;
    setTimeout(() => { suppressClick.current = false; }, 0);
    if (Math.abs(dx) >= 56) step(dx < 0 ? 1 : -1);
  };
  const onClickCapture = (e) => { if (suppressClick.current) { e.preventDefault(); e.stopPropagation(); } };

  // --- flavour carousel (rail): drag / swipe follows the pointer, release snaps to the nearest flavour -------------------
  const slotPitch = () => {
    const els = railRef.current?.querySelectorAll('.rail-item');
    if (!els || els.length < 2) return 100;
    const at = (d) => [...els].find((el) => Number(el.dataset.d) === d);
    const a = at(0)?.getBoundingClientRect();
    const b = at(1)?.getBoundingClientRect();
    return a && b ? Math.abs(b.left - a.left) || 100 : 100;
  };
  const onRailDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    railDrag.current = { id: e.pointerId, x: e.clientX, pitch: slotPitch(), dragging: false, dx: 0 };
  };
  const onRailMove = (e) => {
    const d = railDrag.current;
    if (!d || d.id !== e.pointerId) return;
    d.dx = e.clientX - d.x;
    if (!d.dragging && Math.abs(d.dx) > 7) {
      d.dragging = true;
      railRef.current.classList.add('is-dragging');
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    }
    if (d.dragging) railRef.current.style.setProperty('--drag', `${clamp(d.dx, -d.pitch * 1.45, d.pitch * 1.45)}px`);
  };
  const endRailDrag = (e, cancelled) => {
    const d = railDrag.current;
    railDrag.current = null;
    if (!d || d.id !== e.pointerId || !d.dragging) return;
    railRef.current.classList.remove('is-dragging');
    railRef.current.style.setProperty('--drag', '0px');
    suppressClick.current = true;
    setTimeout(() => { suppressClick.current = false; }, 0);
    const steps = cancelled ? 0 : clamp(Math.round(-d.dx / d.pitch), -2, 2);
    if (steps) {
      const n = FLAVOURS.length;
      choose(FLAVOURS[(flavourIndex(selectedRef.current) + steps + n) % n].id, Math.sign(steps));
    }
  };

  // Horizontal trackpad / shift+wheel moves the carousel; plain vertical wheel is never touched.
  useEffect(() => {
    const el = railRef.current;
    if (!el) return undefined;
    let acc = 0;
    let last = 0;
    const onWheel = (e) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) * 1.2) return;
      e.preventDefault();
      const now = performance.now();
      if (now - last < 260) return;
      acc += e.deltaX;
      if (Math.abs(acc) > 50) { step(acc > 0 ? 1 : -1); acc = 0; last = now; }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [step]);

  // --- ambient: pause offscreen / hidden; optional pointer parallax -------------------------------------------------
  useEffect(() => {
    const root = rootRef.current;
    let visible = false;
    const set = () => { root.dataset.ambient = visible && !document.hidden ? 'running' : 'paused'; };
    const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; set(); }, { threshold: 0 });
    io.observe(root);
    document.addEventListener('visibilitychange', set);
    set();
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', set); };
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    const stage = stageRef.current;
    if (staticMode || !window.matchMedia('(hover:hover) and (pointer:fine)').matches) return undefined;
    let raf = 0;
    let nx = 0;
    let ny = 0;
    const paint = () => {
      raf = 0;
      for (const el of root.querySelectorAll('[data-parallax]')) {
        const depth = Number(el.dataset.depth) || 1;
        el.style.transform = nx || ny ? `translate3d(${(nx * 8 * depth).toFixed(2)}px,${(ny * 6 * depth).toFixed(2)}px,0) rotate(${(nx * 1.6 * depth).toFixed(2)}deg)` : '';
      }
    };
    const queue = () => { if (!raf) raf = requestAnimationFrame(paint); };
    const move = (e) => {
      if (root.dataset.docked !== 'true' || root.dataset.ambient !== 'running' || e.pointerType !== 'mouse') return;
      const r = stage.getBoundingClientRect();
      nx = clamp((e.clientX - (r.left + r.width / 2)) / (r.width / 2), -1, 1);
      ny = clamp((e.clientY - (r.top + r.height / 2)) / (r.height / 2), -1, 1);
      queue();
    };
    const leave = () => { nx = 0; ny = 0; queue(); };
    stage.addEventListener('pointermove', move);
    stage.addEventListener('pointerleave', leave);
    return () => {
      stage.removeEventListener('pointermove', move);
      stage.removeEventListener('pointerleave', leave);
      if (raf) cancelAnimationFrame(raf);
      nx = 0; ny = 0; paint();
    };
  }, [staticMode]);

  // --- customiser + bag --------------------------------------------------------------------------------------------
  const themeStyle = useMemo(() => ({
    '--bg': flavour.palette.background, '--accent': flavour.palette.accent, '--ink': flavour.palette.ink,
    '--sel-bg': flavour.ui.selBg, '--sel-ink': flavour.ui.selInk, '--cta-bg': flavour.ui.ctaBg, '--cta-ink': flavour.ui.ctaInk,
    '--glass': flavour.ui.glass, '--line': flavour.ui.line, '--tilt': `${HANDOFF.tilt}deg`,
  }), [flavour]);

  const prev = FLAVOURS[(index + FLAVOURS.length - 1) % FLAVOURS.length];
  const next = FLAVOURS[(index + 1) % FLAVOURS.length];

  return (
    <div ref={pinRef} className="studio-pin">
    <section ref={rootRef} id="flavours" className="studio" data-docked="false" data-ambient="paused" data-static={staticMode ? 'true' : 'false'} style={themeStyle} aria-labelledby="studio-heading">
      <div ref={sceneRef} className="studio-scene" aria-hidden="true">
        <div className="scene-inner">
          <div className="studio-bg" />
        </div>
      </div>

      <div ref={stageRef} className="studio-stage" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={() => { swipe.current = null; }} onClickCapture={onClickCapture}>
        <div className="comp">
          <div ref={anchorRef} className="cup-box cup-anchor" aria-hidden="true" />
          {scenes.map((s) => <Scene key={s.uid} scene={s} register={registerScene} />)}
        </div>

        <div className="studio-rail" role="group" aria-label="Choose a flavour">
          <button type="button" className="rail-arrow" aria-label={`Previous flavour: ${prev.name}`} onClick={() => step(-1)}><Chevron dir="prev" /></button>
          <div ref={railRef} className="rail-items" onPointerDown={onRailDown} onPointerMove={onRailMove} onPointerUp={(e) => endRailDrag(e, false)} onPointerCancel={(e) => endRailDrag(e, true)}>
            <span className="rail-indicator" aria-hidden="true" />
            {FLAVOURS.map((f, i) => {
              const d = ghostOffset(i, index, FLAVOURS.length);
              const wrapped = prevSlot.current[f.id] !== undefined && Math.abs(d - prevSlot.current[f.id]) > 2;
              prevSlot.current[f.id] = d;
              return (
                <label key={f.id} className="rail-item" data-d={d} data-ad={Math.abs(d)} style={{ '--d': d, ...(wrapped ? { transition: 'none' } : null) }}>
                  <input type="radio" name="flavour" value={f.id} aria-label={f.name} checked={f.id === selectedId} onChange={() => choose(f.id, Math.sign(d))} />
                  <span className="rail-card">
                    <img src={asset(f.thumbnail)} alt="" width="180" height="180" draggable="false" decoding="async" onError={warnMissing} />
                    <span className="rail-name">{f.short}</span>
                  </span>
                </label>
              );
            })}
          </div>
          <button type="button" className="rail-arrow" aria-label={`Next flavour: ${next.name}`} onClick={() => step(1)}><Chevron dir="next" /></button>
        </div>
      </div>

      <div className="studio-grid">
        <div ref={copyRef} className="studio-copy">
          <p className="studio-eyebrow" data-reveal="">{flavour.number} / {flavour.name.toUpperCase()}</p>
          <h2 id="studio-heading" className="studio-headline" data-reveal="">{flavour.headline}</h2>
          <p className="studio-desc" data-reveal="">{flavour.description}</p>
          <p className="studio-price" data-reveal=""><span>{formatINR(unit)}</span><small>per drink · demo price</small></p>
        </div>

        <aside className="studio-panel" aria-label="Create your own mix">
          <h3>Make it yours</h3>
          <p className="panel-lead">Three controls decide your drink: matcha, milk and {selectedId === 'classic' ? 'oat' : selectedId === 'vanilla' ? 'vanilla base' : 'fruit'}, in millilitres.</p>
          <p className="panel-price"><span>{formatINR(unit)}</span><small>per drink · demo price</small></p>
          <button type="button" className="cta" onClick={() => onMix?.(selectedId)}>
            <span>Create your own mix</span>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6" /></svg>
          </button>
          <p className="panel-note">Opens the Mixing Desk with {flavour.name} selected.</p>
        </aside>
      </div>

      <p className="sr-only" role="status">{`${flavour.name} selected. ${formatINR(unit)} per drink.`}</p>
    </section>
    </div>
  );
});

export default FlavourStudio;
