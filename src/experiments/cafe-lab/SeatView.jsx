import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { FLAVOUR_BY_ID } from '../../studio/data.js';
import { assetUrl } from './assets.js';
import { SEAT_DRINK, SEAT_SHADOW, coverRect } from './layout.js';
import { DURATION_MS, createTimer, elapsedAt, pauseTimer, restartTimer, resumeTimer, secondsLeft, startTimer, tickTimer } from './timer.js';
import { ArrowLeft, ArrowUpRight, Sun } from './icons.jsx';

/** Timer state lives above the view so leaving the seat only pauses it. Timestamps, not interval counting. */
export function useQuietMinute(visible) {
  const [timer, setTimer] = useState(createTimer);
  const [now, setNow] = useState(() => Date.now());
  const [announce, setAnnounce] = useState('');
  const act = useCallback((fn, message) => { const t = Date.now(); setNow(t); setTimer((s) => fn(s, t)); if (message !== undefined) setAnnounce(message); }, []);
  useEffect(() => {
    if (timer.status !== 'running') return undefined;
    const update = () => {
      const t = Date.now();
      setNow(t);
      setTimer((s) => tickTimer(s, t));
    };
    const id = window.setInterval(update, 200);
    document.addEventListener('visibilitychange', update);
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', update); };
  }, [timer.status]);
  useEffect(() => { if (!visible) act(pauseTimer); }, [visible, act]);
  useEffect(() => { if (timer.status === 'done') setAnnounce('A little pause, well spent.'); }, [timer.status]);
  return {
    status: timer.status,
    left: secondsLeft(timer, now),
    progress: elapsedAt(timer, now) / DURATION_MS,
    announce,
    start: () => act(startTimer, 'Quiet minute started.'),
    pause: () => act(pauseTimer, 'Paused.'),
    resume: () => act(resumeTimer, 'Resumed.'),
    restart: () => act(restartTimer, 'Quiet minute restarted.'),
  };
}

const R = 34;
const C = 2 * Math.PI * R;

export default function SeatView({ open, stack, vw, vh, flavourId, onBack, headingRef, minute }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const bgRef = useRef(null);
  const [box, setBox] = useState({ w: vw, h: vh });
  useEffect(() => {
    const el = bgRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // phones crop the photo around the table; desktop shows the whole room
  const posX = stack ? 0.3 : 0.5;
  const posY = 1;
  const drink = coverRect(box.w, box.h, SEAT_DRINK, posX, posY);
  const shadow = coverRect(box.w, box.h, SEAT_SHADOW, posX, posY);
  const flavour = FLAVOUR_BY_ID[flavourId] ?? FLAVOUR_BY_ID.classic;
  const { status } = minute;
  return (
    <section className="cl-view cl-view-seat" data-open={open} inert={!open} aria-hidden={!open} aria-labelledby={`${uid}h`}>
      <div ref={bgRef} className="cl-seat-photo" style={{ backgroundImage: `url(${assetUrl('window-seat-background.webp')})`, backgroundPosition: `${posX * 100}% ${posY * 100}%` }}>
        <div className="cl-seat-shadow" aria-hidden="true" style={{ left: shadow.x, top: shadow.y, width: shadow.w, height: shadow.h }} />
        <img className="cl-seat-drink" src={assetUrl(`drinks/${flavour.id}.webp`)} alt={`${flavour.name} in a STIR Cloud Glass on the table`} style={{ left: drink.x, top: drink.y, width: drink.w, height: drink.h }} width="960" height="960" />
      </div>
      <button type="button" className="cl-view-back cl-view-back-right" onClick={onBack}><ArrowLeft /> Back to café</button>
      <div className="cl-card">
        <p className="cl-eyebrow"><span>The window seat</span><i aria-hidden="true" /><Sun size={26} /></p>
        <h2 id={`${uid}h`} ref={headingRef} tabIndex={-1}>A moment, just for you.</h2>
        <p className="cl-card-copy">Make a little room for your daily pause.</p>

        {status !== 'idle' && (
          <div className="cl-minute" data-status={status}>
            <svg viewBox="0 0 80 80" width="80" height="80" aria-hidden="true">
              <circle cx="40" cy="40" r={R} fill="none" stroke="#2b4a2b22" strokeWidth="4" />
              <circle cx="40" cy="40" r={R} fill="none" stroke="#2b4a2b" strokeWidth="4" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - minute.progress)} transform="rotate(-90 40 40)" />
            </svg>
            {status === 'done'
              ? <p className="cl-done">A little pause, well spent.</p>
              : <p className="cl-left"><span role="timer" aria-live="off">{minute.left}</span><small>seconds left{status === 'paused' ? ' · paused' : ''}</small></p>}
          </div>
        )}

        <div className="cl-card-actions">
          {status === 'idle' && <button type="button" className="cl-solid" onClick={minute.start}>Take a quiet minute</button>}
          {status === 'running' && <button type="button" className="cl-solid" onClick={minute.pause}>Pause</button>}
          {status === 'paused' && <button type="button" className="cl-solid" onClick={minute.resume}>Resume</button>}
          {status !== 'idle' && <button type="button" className={status === 'done' ? 'cl-solid' : 'cl-outline'} onClick={minute.restart}>Restart</button>}
          <button type="button" className="cl-outline" onClick={onBack}>Back to café <ArrowUpRight size={16} /></button>
        </div>
        <p className="cl-fine-note">A little pause. No booking needed.</p>
        <p className="cl-sr" role="status">{minute.announce}</p>
      </div>
    </section>
  );
}
