// Inline versions of the kit's SVG icons (so they take currentColor).
const I = ({ d, children, size = 18 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{d ? <path d={d} /> : children}</svg>
);
export const ArrowLeft = (p) => <I {...p} d="M19 12H5m6-6-6 6 6 6" />;
export const ArrowUpRight = (p) => <I {...p} d="M7 17 17 7M8 7h9v9" />;
export const Sun = (p) => (<I {...p}><circle cx="12" cy="12" r="4" /><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2" /></I>);
