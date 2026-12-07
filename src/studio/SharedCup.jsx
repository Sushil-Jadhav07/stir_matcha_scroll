import { forwardRef, useImperativeHandle, useRef } from 'react';

const asset = (p) => import.meta.env.BASE_URL + p;
const CLASSIC = 'assets/cloud-glass/glasses/classic.webp';

/**
 * The shared floating glass layer: one viewport-fixed, untransformed container holding ONE transparent Cloud Glass image
 * (the selected flavour's render; Classic during preparation). It is clipped to the area BELOW the liquid wave's seam.
 *
 * Why only below the seam: the preparation film has the finished glass baked into its frame and that glass cannot move. The
 * transparent Classic glass is registered exactly over it (see FINAL_FIT). The film shows above the seam, this image below it,
 * and the thick wave covers the seam, so exactly one glass renders at every pixel: no doubled rim, no doubled wordmark. Once
 * the wave has swept past the whole glass the film glass is fully hidden and this layer flies to the studio anchor.
 * Only App's draw loop writes here. After the dock threshold the studio's own natively scrolling glass takes over and this
 * layer is hidden, so a fixed glass can never leak over later content.
 */
const SharedCup = forwardRef(function SharedCup(_, ref) {
  const layer = useRef(null);
  const clip = useRef(null);
  const box = useRef(null);
  const fresh = useRef(null);
  const last = useRef({});

  const write = (el, key, prop, value) => {
    const cache = last.current;
    const id = `${key}.${prop}`;
    if (cache[id] === value) return;
    cache[id] = value;
    el.style[prop] = value;
  };

  useImperativeHandle(ref, () => ({
    setArt(src) {
      const el = fresh.current;
      if (el && el.dataset.src !== src) { el.dataset.src = src; el.src = asset(src); }
    },
    hide() {
      write(layer.current, 'layer', 'visibility', 'hidden');
      write(layer.current, 'layer', 'opacity', '0');
    },
    /** box: {w, h} of the glass canvas; transform: placement; split: {mode: 'old'|'split'|'new', below} */
    update({ box: b, transform, split }) {
      write(layer.current, 'layer', 'visibility', 'visible');
      write(layer.current, 'layer', 'opacity', '1');
      write(box.current, 'box', 'width', `${b.w}px`);
      write(box.current, 'box', 'height', `${b.h}px`);
      write(box.current, 'box', 'transform', transform);
      write(clip.current, 'clip', 'visibility', split.mode === 'old' ? 'hidden' : 'visible');
      write(clip.current, 'clip', 'clipPath', split.mode === 'split' ? split.below : 'none');
    },
  }), []);

  return (
    <div ref={layer} className="shared-cup" data-shared-cup>
      <div ref={clip} className="cup-clip">
        <div ref={box} className="cup-layer-box">
          <img ref={fresh} className="shared-cup-fresh" src={asset(CLASSIC)} data-src={CLASSIC} alt="" aria-hidden="true" width="960" height="960" />
        </div>
      </div>
    </div>
  );
});

export default SharedCup;
