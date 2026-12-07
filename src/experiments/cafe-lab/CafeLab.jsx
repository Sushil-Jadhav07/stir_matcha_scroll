import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import './cafe-lab.css';
import { BagDrawer, BagIcon, BagProvider, useBag } from '../../studio/bag.jsx';
import { FLAVOUR_BY_ID } from '../../studio/data.js';
import LabMixer from './LabMixer.jsx';
import MenuView from './MenuView.jsx';
import SeatView, { useQuietMinute } from './SeatView.jsx';
import { ArrowLeft } from './icons.jsx';
import { assetUrl } from './assets.js';
import { HOTSPOTS, MIXER_WIDE, ROOM, approachTarget, closeupBox, damp, lerpBox, mixerRoomBox, mixerRoomScreenBox, panelTarget, scrollView, sectionProgress, worldTransform } from './camera.js';
import { clamp, phase, smooth as ease } from '../../motion.js';

const SCROLL_RANGE = 2.2; // scroll distance of the approach, in viewport heights (adjustable)
const HEADER_H = 64;
const PAN_BEFORE_FADE = 280; // ms the camera moves toward the anchor before a destination cross-fades in
const BACKDROP_FADE = [0.25, 0.85]; // of the close-up expansion: the mixing-bar backdrop covers the room
const MOBILE_Q = '(max-width: 759.98px)';
const REDUCED_Q = '(prefers-reduced-motion: reduce)';
const isPanel = (v) => v === 'menu' || v === 'seat';

const useMedia = (q) => {
  const [m, setM] = useState(() => window.matchMedia(q).matches);
  useEffect(() => { const mq = window.matchMedia(q); const f = () => setM(mq.matches); f(); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f); }, [q]);
  return m;
};

const viewportSize = () => ({ w: document.documentElement.clientWidth, h: window.innerHeight });
const useViewport = () => {
  const [size, setSize] = useState(viewportSize);
  useEffect(() => { const f = () => setSize(viewportSize()); f(); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []);
  return size;
};

const Pin = ({ h, hotRef, onClick }) => (
  <button ref={hotRef} type="button" className="cl-hotspot" data-id={h.id} style={{ left: `${(h.x / ROOM.w) * 100}%`, top: `${(h.y / ROOM.h) * 100}%` }} onClick={onClick}>
    <span className="cl-hot-plus" aria-hidden="true">+</span>
    <span className="cl-hot-label"><span><span>{h.label}</span></span></span>
  </button>
);

function Shell({ onExit, toast }) {
  const bag = useBag();
  const reduced = useMedia(REDUCED_Q);
  const stack = useMedia(MOBILE_Q);
  const viewport = useViewport();
  const staticMode = reduced; // follows the system reduced-motion setting

  // wide -> approach -> mixing are scroll-derived; menu and seat are explicit. `dest` is the destination layer currently faded in.
  const [view, setViewState] = useState('wide');
  const [dest, setDest] = useState(null);
  const [active, setActive] = useState(false);
  const [glassPx, setGlassPx] = useState(0);
  const [flavourId, setFlavourId] = useState('strawberry');
  const minute = useQuietMinute(dest === 'seat');

  const rootRef = useRef(null);
  const sectionRef = useRef(null);
  const stageRef = useRef(null);
  const worldRef = useRef(null);
  const hotLayerRef = useRef(null);
  const backdropRef = useRef(null);
  const layerRef = useRef(null);
  const titleRef = useRef(null);
  const menuHeadRef = useRef(null);
  const seatHeadRef = useRef(null);
  const mixerApi = useRef(null);
  const hotRefs = useRef({});
  const S = useRef({ p: 0, view: 'wide', vw: 0, vh: 0, cur: null, last: 0, raf: 0, tau: 110, saved: null, mixReturn: null, settle: 0, destTimer: 0, focusAfter: null, focusRaf: 0 });
  const cfg = useRef({ staticMode, stack });
  cfg.current = { staticMode, stack };
  const bagOpen = useRef(bag.open);
  bagOpen.current = bag.open;
  const lastW = useRef({});

  const setView = useCallback((v) => { S.current.view = v; setViewState(v); }, []);

  // ---------------------------------------------------------------- the single camera authority
  const write = (el, key, prop, value) => {
    const id = `${key}.${prop}`;
    if (!el || lastW.current[id] === value) return;
    lastW.current[id] = value;
    if (prop.startsWith('--')) el.style.setProperty(prop, value); else el.style[prop] = value;
  };
  const kick = useCallback(() => {
    const st = S.current;
    if (!st.raf && !cfg.current.stack) { st.last = 0; st.raf = requestAnimationFrame(frame); }
    // eslint-disable-next-line no-use-before-define
  }, []);
  function frame(now) {
    const st = S.current;
    st.raf = 0;
    const stage = stageRef.current;
    if (!stage || cfg.current.stack) return;
    const dt = st.last ? Math.min(64, now - st.last) : 16;
    st.last = now;
    const t = isPanel(st.view) ? panelTarget(st.view) : approachTarget(st.p);
    const still = cfg.current.staticMode;
    const cur = st.cur ?? { pose: { ...t.pose }, e: t.e, title: t.title, hot: t.hot };
    let diff = 0;
    for (const k of ['k', 'fx', 'fy', 'ax', 'ay']) { cur.pose[k] = still ? t.pose[k] : damp(cur.pose[k], t.pose[k], dt, st.tau); diff += Math.abs(cur.pose[k] - t.pose[k]) * (k === 'k' ? 4 : 0.002); }
    for (const k of ['e', 'title', 'hot']) { cur[k] = still ? t[k] : damp(cur[k], t[k], dt, st.tau); diff += Math.abs(cur[k] - t[k]); }
    st.cur = cur;
    const { vw, vh } = st;
    const wt = worldTransform(vw, vh, cur.pose);
    const tf = `translate3d(${wt.tx.toFixed(2)}px,${wt.ty.toFixed(2)}px,0) scale(${wt.k.toFixed(4)})`;
    for (const [key, el] of [['w', worldRef.current], ['h', hotLayerRef.current]]) {
      write(el, key, 'width', `${wt.w.toFixed(1)}px`); write(el, key, 'height', `${wt.h.toFixed(1)}px`); write(el, key, 'transform', tf);
    }
    const root = rootRef.current;
    write(root, 'root', '--inv', (1 / wt.k).toFixed(4));
    const e = cur.e;
    const box = lerpBox(mixerRoomScreenBox(wt), closeupBox(vw, vh, HEADER_H), e);
    const layer = layerRef.current;
    write(layer, 'm', 'left', `${box.x.toFixed(1)}px`); write(layer, 'm', 'top', `${box.y.toFixed(1)}px`); write(layer, 'm', 'width', `${box.w.toFixed(1)}px`); write(layer, 'm', 'height', `${box.h.toFixed(1)}px`);
    write(layer, 'm', '--e', e.toFixed(4));
    // the room photo already shows the machine: the live mixer fades in over it only as the camera arrives
    write(layer, 'm', 'opacity', clamp(e / 0.12).toFixed(3));
    write(backdropRef.current, 'b', 'opacity', ease(phase(e, BACKDROP_FADE[0], BACKDROP_FADE[1])).toFixed(3));
    write(titleRef.current, 't', 'opacity', clamp(cur.title).toFixed(3));
    write(root, 'root', '--hot', cur.hot.toFixed(3));
    const hotOn = cur.hot > 0.04 && (st.view === 'wide' || st.view === 'approach');
    const titleOn = cur.title > 0.04;
    if (root.dataset.hot !== (hotOn ? 'on' : 'off')) root.dataset.hot = hotOn ? 'on' : 'off';
    if (root.dataset.title !== (titleOn ? 'on' : 'off')) root.dataset.title = titleOn ? 'on' : 'off';
    const soft = e > 0.04 ? 'on' : 'off';
    if (worldRef.current && worldRef.current.dataset.soft !== soft) worldRef.current.dataset.soft = soft;
    // interactivity: only after the close-up has settled
    if (st.view === 'mixing' && e > 0.995) {
      if (!st.settle) st.settle = window.setTimeout(() => { st.settle = 0; if (S.current.view === 'mixing') setActive(true); }, still ? 0 : 160);
    } else { if (st.settle) { clearTimeout(st.settle); st.settle = 0; } setActive((a) => (a ? false : a)); }
    if (diff > 0.0008) st.raf = requestAnimationFrame(frame);
  }

  const readScroll = useCallback(() => {
    const st = S.current;
    const sec = sectionRef.current;
    if (!sec || cfg.current.stack) return;
    st.vw = stageRef.current.clientWidth; st.vh = stageRef.current.clientHeight;
    if (isPanel(st.view)) return; // a destination is open: no scroll transforms (the body is never locked)
    st.p = sectionProgress(sec.getBoundingClientRect().top, sec.offsetHeight, st.vh);
    const v = scrollView(st.p);
    if (v !== st.view) setView(v);
    st.tau = 110;
    kick();
  }, [kick, setView]);

  useEffect(() => {
    if (stack) return undefined;
    lastW.current = {};
    S.current.cur = null;
    const onResize = () => {
      readScroll();
      setGlassPx(Math.round(closeupBox(S.current.vw, S.current.vh, HEADER_H).w * (390 / ROOM.w) / 8) * 8);
      kick();
    };
    onResize();
    window.addEventListener('scroll', readScroll, { passive: true });
    window.addEventListener('resize', onResize);
    window.addEventListener('pageshow', readScroll);
    const ro = new ResizeObserver(onResize);
    ro.observe(stageRef.current);
    return () => {
      window.removeEventListener('scroll', readScroll); window.removeEventListener('resize', onResize); window.removeEventListener('pageshow', readScroll); ro.disconnect();
      const st = S.current; cancelAnimationFrame(st.raf); st.raf = 0; clearTimeout(st.settle); st.settle = 0;
    };
  }, [stack, readScroll, kick]);
  useEffect(() => { S.current.cur = null; kick(); }, [staticMode, kick]);
  useEffect(() => {
    clearTimeout(S.current.destTimer);
    setDest(null);
    setView('wide');
    setActive(stack);
  }, [stack, setView]);
  useEffect(() => () => { clearTimeout(S.current.destTimer); cancelAnimationFrame(S.current.focusRaf); }, []);

  // ---------------------------------------------------------------- navigation (everything goes through scroll or an explicit view)
  const smooth = () => (cfg.current.staticMode ? 'auto' : 'smooth');
  const sectionTop = () => window.scrollY + sectionRef.current.getBoundingClientRect().top;
  const endOfApproach = () => sectionTop() + sectionRef.current.offsetHeight - window.innerHeight;

  // Give focus back once the scroll has arrived and the element is focusable again (hotspots fade back in with the camera).
  // Nothing here reads computed styles while a smooth scroll is running: that can cancel the scroll.
  const focusWhenVisible = useCallback((get, top) => {
    const st = S.current;
    cancelAnimationFrame(st.focusRaf);
    let tries = 0;
    const attempt = () => {
      const el = get();
      if (el && el.isConnected && Math.abs(window.scrollY - top) < 2) {
        el.focus({ preventScroll: true });
        if (document.activeElement === el) return;
      }
      if (++tries < 240) st.focusRaf = requestAnimationFrame(attempt);
    };
    st.focusRaf = requestAnimationFrame(attempt);
  }, []);

  /** Leave Menu / Window seat: cancel a pending cross-fade, restore the saved scroll position and the opener's focus. */
  const closePanel = useCallback(() => {
    const st = S.current;
    if (!isPanel(st.view)) return;
    const saved = st.saved;
    clearTimeout(st.destTimer);
    setDest(null);
    st.tau = 240;
    if (cfg.current.stack) {
      setView('wide');
      if (saved) window.scrollTo({ top: saved.y, behavior: 'instant' });
    } else {
      if (saved && Math.abs(window.scrollY - saved.y) > 1) window.scrollTo({ top: saved.y, behavior: 'instant' });
      st.p = saved ? saved.p : 0;
      setView(scrollView(st.p));
      kick();
    }
    focusWhenVisible(() => saved?.opener, saved ? saved.y : window.scrollY);
  }, [kick, setView, focusWhenVisible]);

  const openPanel = useCallback((id, opener) => {
    const st = S.current;
    if (isPanel(st.view)) return;
    cancelAnimationFrame(st.focusRaf);
    st.saved = { y: window.scrollY, p: st.p, opener };
    st.tau = 190;
    setActive(false);
    setView(id);
    kick();
    clearTimeout(st.destTimer);
    const delay = cfg.current.staticMode || cfg.current.stack ? 0 : PAN_BEFORE_FADE;
    st.destTimer = window.setTimeout(() => { if (S.current.view === id) setDest(id); }, delay);
  }, [kick, setView]);

  const goMix = useCallback((opener) => {
    const st = S.current;
    cancelAnimationFrame(st.focusRaf);
    st.mixReturn = { y: window.scrollY, p: cfg.current.stack ? 0 : st.p, opener: opener ?? hotRefs.current.mix };
    if (cfg.current.stack) { document.getElementById('cl-mixer-stack')?.scrollIntoView({ behavior: smooth(), block: 'start' }); return; }
    st.tau = 110;
    window.scrollTo({ top: endOfApproach(), behavior: smooth() });
  }, []);

  /** Menu CTA: choose in the mixer, then swap views under the menu layer (snap the camera, cross-fade the layer away). */
  const pickFromMenu = useCallback((id) => {
    const st = S.current;
    const saved = st.saved;
    const changed = mixerApi.current?.state().flavourId !== id;
    mixerApi.current?.choose(id);
    if (changed) bag.announce?.(`${FLAVOUR_BY_ID[id].name} selected. A fresh mix starts at 0 ml.`);
    st.mixReturn = saved ? { y: saved.y, p: saved.p, opener: saved.opener } : null;
    clearTimeout(st.destTimer);
    st.focusAfter = 'mixer';
    if (cfg.current.stack) {
      setView('wide');
      document.getElementById('cl-mixer-stack')?.scrollIntoView({ behavior: 'instant', block: 'start' });
      requestAnimationFrame(() => requestAnimationFrame(() => { st.focusAfter = null; mixerApi.current?.focusFirst(); }));
    } else {
      window.scrollTo({ top: endOfApproach(), behavior: 'instant' });
      st.p = 1; st.cur = null;
      setView('mixing');
      kick();
    }
    setDest(null);
  }, [bag, kick, setView]);

  const backToCafe = useCallback(() => {
    const st = S.current;
    if (isPanel(st.view)) { closePanel(); return; }
    const back = st.mixReturn;
    st.mixReturn = null;
    st.focusAfter = null;
    const wide = back && back.p < 0.01; // "back" always lands on the wide view
    const top = wide ? back.y : cfg.current.stack ? 0 : sectionTop();
    // jump the scroll; the damped camera does the visible zoom-out (no dependency on the browser's smooth scrolling)
    window.scrollTo({ top, behavior: 'instant' });
    focusWhenVisible(() => (back?.opener?.isConnected ? back.opener : hotRefs.current.mix), top);
  }, [closePanel, focusWhenVisible]);

  // focus handling after transitions
  useEffect(() => {
    if (dest === 'menu') menuHeadRef.current?.focus({ preventScroll: true });
    if (dest === 'seat') seatHeadRef.current?.focus({ preventScroll: true });
  }, [dest]);
  useEffect(() => {
    if (active && S.current.focusAfter === 'mixer') { S.current.focusAfter = null; mixerApi.current?.focusFirst(); }
  }, [active]);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented || bagOpen.current) return;
      const st = S.current;
      if (isPanel(st.view)) { e.preventDefault(); closePanel(); return; }
      if (e.target instanceof HTMLInputElement && e.target.type === 'range') return; // never interrupt a slider
      const inMixer = cfg.current.stack ? !!e.target.closest?.('#cl-mixer-stack') : st.view !== 'wide';
      if (inMixer) { e.preventDefault(); backToCafe(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [closePanel, backToCafe]);

  // existing bag drawer behaviour: the page behind it is inert while it is open
  useEffect(() => { const el = rootRef.current?.querySelector('main'); if (el) el.inert = bag.open; return () => { if (el) el.inert = false; }; }, [bag.open]);
  useLayoutEffect(() => { window.scrollTo(0, 0); }, []);

  const hot = (h) => (
    <Pin key={h.id} h={h} hotRef={(el) => { hotRefs.current[h.id] = el; }} onClick={(e) => (h.id === 'mix' ? goMix(e.currentTarget) : openPanel(h.id, e.currentTarget))} />
  );
  const mixerBox = mixerRoomBox(MIXER_WIDE);

  return (
    <div ref={rootRef} className="stir-cafe-lab" data-view={view} data-dest={dest ?? 'none'} data-layout={stack ? 'stack' : 'camera'} data-hot="on" data-title="on" data-static={staticMode ? 'true' : 'false'}>
      <header className="cl-header">
        <a className="cl-brand" href="/" onClick={(e) => { e.preventDefault(); onExit(); }} aria-label="STIR, back to the main site">STIR<span>Café lab</span></a>
        <nav aria-label="Café lab">
          <button ref={bag.buttonRef} type="button" className="cl-bag" aria-haspopup="dialog" aria-label={`Open bag, ${bag.count} ${bag.count === 1 ? 'item' : 'items'}`} onClick={bag.openBag}><BagIcon /><span aria-hidden="true">Bag ({bag.count})</span></button>
        </nav>
      </header>

      <main>
        {stack ? (
          <div className="cl-stack" inert={dest !== null}>
            <section className="cl-stack-hero" aria-labelledby="cl-h1">
              <h1 id="cl-h1" tabIndex={-1}>Your pause has a place.</h1>
              <p>Scroll closer. Tap to explore.</p>
              <img className="cl-stack-room" src={assetUrl('cafe-room-matcha.webp')} alt="A miniature STIR café with a pistachio mixer on a green tiled counter, an arched window seat and a STIR matcha menu board" width="1672" height="941" />
              <ul className="cl-stack-list" aria-label="Explore the café">
                {HOTSPOTS.map((h) => (
                  <li key={h.id}><button type="button" ref={(el) => { hotRefs.current[h.id] = el; }} onClick={(e) => (h.id === 'mix' ? goMix(e.currentTarget) : openPanel(h.id, e.currentTarget))}><span aria-hidden="true">+</span>{h.label}</button></li>
                ))}
              </ul>
            </section>
            <section id="cl-mixer-stack" className="cl-stack-mixer" style={{ backgroundImage: `url(${assetUrl('mixing-bar-background.webp')})` }}>
              <button type="button" className="cl-back cl-back-stack" onClick={backToCafe}><ArrowLeft /> Back to café</button>
              <LabMixer ref={mixerApi} layout="stack" active={dest === null} suspended={dest !== null} staticMode={staticMode} onFlavour={setFlavourId} />
            </section>
          </div>
        ) : (
          <section ref={sectionRef} inert={dest !== null} className="cl-section" style={{ height: `${(1 + SCROLL_RANGE) * 100}svh` }} aria-label="The STIR café">
            <div ref={stageRef} className="cl-stage">
              <div ref={worldRef} className="cl-world" data-soft="off" aria-hidden="true">
                <img src={assetUrl('cafe-room-matcha.webp')} alt="" width="1672" height="941" draggable="false" />
              </div>
              <div ref={backdropRef} className="cl-backdrop" aria-hidden="true" style={{ backgroundImage: `url(${assetUrl('mixing-bar-background.webp')})`, opacity: 0 }} />
              <div ref={hotLayerRef} className="cl-hotlayer" inert={isPanel(view)}>
                <div className="cl-mixer-pad" aria-hidden="true" onClick={() => goMix()} style={{ left: `${(mixerBox.x / ROOM.w) * 100}%`, top: `${(mixerBox.y / ROOM.h) * 100}%`, width: `${(mixerBox.w / ROOM.w) * 100}%`, height: `${(mixerBox.h / ROOM.h) * 100}%` }} />
                {HOTSPOTS.map(hot)}
              </div>
              <div ref={layerRef} className="cl-mixer-layer" style={{ opacity: 0 }} data-active={active ? 'true' : 'false'}>
                <LabMixer ref={mixerApi} layout="camera" active={active} suspended={dest !== null} staticMode={staticMode} glassPx={glassPx} onFlavour={setFlavourId} />
              </div>
              <div ref={titleRef} className="cl-title">
                <h1 tabIndex={-1}>Your pause has a place.</h1>
                <p>Scroll closer. Tap to explore.</p>
                <button type="button" className="cl-cta" onClick={(e) => goMix(e.currentTarget)}>Enter the mixing bar<span aria-hidden="true"> ↓</span></button>
              </div>
              {(view === 'mixing' || view === 'approach') && <button type="button" className="cl-back" onClick={backToCafe}><ArrowLeft /> Back to café</button>}
            </div>
          </section>
        )}
        <section className="cl-end" inert={dest !== null}><p>A little ritual. A moment of your own.</p><a href="/" onClick={(e) => { e.preventDefault(); onExit(); }}>Back to STIR</a></section>
        <MenuView open={dest === 'menu'} stack={stack} vw={viewport.w} vh={viewport.h} onBack={closePanel} onPick={pickFromMenu} headingRef={menuHeadRef} />
        <SeatView open={dest === 'seat'} stack={stack} vw={viewport.w} vh={viewport.h} flavourId={flavourId} onBack={closePanel} headingRef={seatHeadRef} minute={minute} />
      </main>
      <BagDrawer />
      <div className="cl-toast" role="status" data-show={toast ? 'true' : 'false'}>{toast}</div>
    </div>
  );
}

export default function CafeLab({ onExit }) {
  const [toast, setToast] = useState('');
  useEffect(() => { if (!toast) return undefined; const t = setTimeout(() => setToast(''), 4200); return () => clearTimeout(t); }, [toast]);
  return (
    <BagProvider announce={setToast}>
      <Shell onExit={onExit} toast={toast} />
    </BagProvider>
  );
}
