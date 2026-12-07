import { useEffect, useId, useRef, useState } from 'react';
import { FLAVOURS } from '../../studio/data.js';
import { formatINR } from '../../studio/pricing.js';
import { FLAVOUR_COLORS } from '../../mixer/flavourColors.js';
import { assetUrl } from './assets.js';
import { MENU_EXTRA } from './menuData.js';
import { MENU_FRAME, coverRect } from './layout.js';
import { ArrowLeft, ArrowUpRight } from './icons.jsx';

/** The menu destination: five real HTML rows inside the photographed board. One row expands at a time. */
export default function MenuView({ open, stack, vw, vh, onBack, onPick, headingRef }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [row, setRow] = useState(null);
  const listRef = useRef(null);
  const press = useRef({ type: 'mouse', wasOpen: false });
  useEffect(() => { if (!open) setRow(null); }, [open]);

  const focusInside = () => listRef.current?.contains(document.activeElement);
  const rect = stack ? null : coverRect(vw, vh, MENU_FRAME, 0.5, 0.5, { left: 8, right: 8, top: 70, bottom: 10 });

  return (
    <section className="cl-view cl-view-menu" data-open={open} inert={!open} aria-hidden={!open} aria-labelledby={`${uid}h`}>
      <div className="cl-view-bg" style={{ backgroundImage: `url(${assetUrl('menu-background.webp')})` }} aria-hidden="true" />
      <button type="button" className="cl-view-back" onClick={onBack}><ArrowLeft /> Back to café</button>
      <div className="cl-board" style={rect ? { left: rect.x, top: rect.y, width: rect.w, height: rect.h } : undefined}>
        <h2 id={`${uid}h`} ref={headingRef} tabIndex={-1}>Find your little favourite.</h2>
        <ul ref={listRef} onPointerLeave={(e) => { if (e.pointerType === 'mouse' && !focusInside()) setRow(null); }}>
          {FLAVOURS.map((f) => {
            const x = MENU_EXTRA[f.id];
            const isOpen = row === f.id;
            return (
              <li
                key={f.id}
                data-id={f.id}
                data-open={isOpen}
                style={{ '--accent': FLAVOUR_COLORS[f.id].fruit }}
                onPointerEnter={(e) => { if (e.pointerType === 'mouse' && !focusInside()) setRow(f.id); }}
                onFocus={() => setRow(f.id)}
                onBlur={(e) => { if (!listRef.current?.contains(e.relatedTarget) && !e.currentTarget.matches(':hover')) setRow((r) => (r === f.id ? null : r)); }}
              >
                <button
                  type="button"
                  className="cl-row"
                  aria-expanded={isOpen}
                  aria-controls={`${uid}${f.id}`}
                  onPointerDown={(e) => { press.current = { type: e.pointerType, wasOpen: isOpen }; }}
                  onClick={(e) => {
                    // touch: tap toggles. mouse / keyboard: the row stays open (hover and focus already opened it).
                    if (e.detail !== 0 && press.current.type === 'touch' && press.current.wasOpen) { setRow(null); e.currentTarget.blur(); } else setRow(f.id);
                  }}
                >
                  <img src={assetUrl(`thumbnails/${f.id}.webp`)} alt="" width="240" height="280" />
                  <span className="cl-row-text"><span className="cl-row-name">{x.label}</span><span className="cl-row-desc">{f.description}</span></span>
                  <span className="cl-row-price">{formatINR(f.basePriceINR)}</span>
                  <span className="cl-row-arrow"><ArrowUpRight /></span>
                </button>
                <div className="cl-more" id={`${uid}${f.id}`} inert={!isOpen}>
                  <div className="cl-more-in">
                    <p>{x.more}</p>
                    <button type="button" className="cl-mix-cta" onClick={() => onPick(f.id)}>Mix this flavour <ArrowUpRight size={15} /></button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="cl-board-note">Demo prices. Choosing a different flavour in the mixer starts a fresh mix.</p>
      </div>
    </section>
  );
}
