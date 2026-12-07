import { useEffect, useRef, useState } from 'react';
import './story.css';
import { CHAPTERS, INITIAL_CHAPTER, columnsFor } from './storyData.js';

const src = (file) => `${import.meta.env.BASE_URL}assets/stir-story/${file}`;
const num = (i) => String(i + 1).padStart(2, '0');
const Arrow = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" focusable="false"><path d="M6 18 18 6M8 6h10v10" /></svg>
);

/** Native modal dialog: the page behind is inert, focus is trapped, Escape closes. */
function ChapterDialog({ chapter, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    dialog.showModal();
    return () => { if (dialog.open) dialog.close(); opener?.focus?.({ preventScroll: true }); };
  }, []);
  return (
    <dialog ref={ref} className="ss-dialog" aria-labelledby="ss-dialog-title" aria-describedby="ss-dialog-body"
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="ss-dialog-in">
        <button type="button" className="ss-close" onClick={onClose} aria-label="Close chapter" autoFocus>×</button>
        <img src={src(chapter.image)} alt={chapter.alt} width="1536" height="1024" />
        <div className="ss-dialog-copy">
          <p className="ss-eyebrow">{chapter.eyebrow}</p>
          <h3 id="ss-dialog-title">{chapter.title}</h3>
          <p id="ss-dialog-body">{chapter.body}</p>
        </div>
      </div>
    </dialog>
  );
}

export default function StoryAccordion() {
  const [active, setActive] = useState(INITIAL_CHAPTER);
  const [open, setOpen] = useState(null);

  const makeItYours = (index) => {
    const target = document.getElementById('mixer');
    if (!target) { setOpen(index); return; }
    target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <section className="stir-story" id="story-chapters" aria-labelledby="ss-heading">
      <div className="ss-inner">
        <p className="ss-kicker"><span aria-hidden="true" />From leaf to little ritual</p>
        <h2 id="ss-heading">There is a story in every sip.</h2>

        <div className="ss-row" style={{ gridTemplateColumns: columnsFor(active).map((n) => `minmax(0, ${n}fr)`).join(' ') }}>
          {CHAPTERS.map((c, i) => {
            const on = i === active;
            return (
              <article key={c.id} className="ss-panel" data-active={on} data-id={c.id} style={{ '--focus': c.focus }}
                onPointerEnter={(e) => { if (e.pointerType !== 'touch') setActive(i); }}
                onClick={() => setActive(i)}>
                <img className="ss-photo" src={src(c.image)} alt={c.alt} width="1536" height="1024" loading="lazy" decoding="async" draggable="false" />
                <button type="button" className="ss-tab" aria-expanded={on} aria-controls={`ss-card-${c.id}`} onFocus={() => setActive(i)} onClick={() => setActive(i)}>
                  <span className="ss-num">{num(i)}</span><i aria-hidden="true" /><span className="ss-name">{c.name}</span>
                </button>
                <div className="ss-card" id={`ss-card-${c.id}`} inert={!on} onFocus={() => setActive(i)}>
                  <p className="ss-eyebrow">{c.eyebrow}</p>
                  <h3>{c.title}</h3>
                  <p className="ss-body">{c.body}</p>
                  <button type="button" className="ss-cta" onClick={() => (i === CHAPTERS.length - 1 ? makeItYours(i) : setOpen(i))}>
                    {i === CHAPTERS.length - 1 ? 'Make it yours' : 'Explore this chapter'} <Arrow />
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        <div className="ss-foot">
          <div className="ss-dots" role="group" aria-label="Choose a chapter">
            {CHAPTERS.map((c, i) => (
              <button key={c.id} type="button" aria-pressed={i === active} aria-label={`Chapter ${num(i)}, ${c.name}`} onClick={() => setActive(i)}><span /></button>
            ))}
          </div>
          <p className="ss-hint">Explore each chapter
            <svg viewBox="0 0 64 12" width="64" height="12" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true" focusable="false"><path d="M0 6h62M56 1l6 5-6 5" /></svg>
          </p>
        </div>
      </div>
      {open !== null && <ChapterDialog chapter={CHAPTERS[open]} onClose={() => setOpen(null)} />}
    </section>
  );
}
