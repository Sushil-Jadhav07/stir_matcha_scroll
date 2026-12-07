// Minimal pathname switch (the project has no router): "/cafe-lab" renders the isolated experiment, everything else renders the app
// exactly as before. The popstate listener exists only while the lab is shown, so the original page is never affected.
import { lazy, Suspense, useEffect, useState } from 'react';

const CafeLab = lazy(() => import('./CafeLab.jsx'));
const isLabPath = (p) => /^\/cafe-lab\/?$/.test(p);

export default function Root({ App }) {
  const [lab, setLab] = useState(() => isLabPath(window.location.pathname));
  useEffect(() => {
    if (!lab) return undefined;
    if (window.location.pathname.endsWith('/')) window.history.replaceState(window.history.state, '', window.location.pathname.replace(/\/+$/, '') + window.location.search + window.location.hash);
    const onPop = () => setLab(isLabPath(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [lab]);
  if (!lab) return <App />;
  return (
    <Suspense fallback={<div className="stir-cafe-lab-loading" role="status" style={{ minHeight: '100svh', display: 'grid', placeItems: 'center', background: '#d3d8b8', color: '#143f26', font: '16px system-ui' }}>Loading the café…</div>}>
      <CafeLab onExit={() => { window.history.pushState({}, '', '/'); setLab(false); }} />
    </Suspense>
  );
}
