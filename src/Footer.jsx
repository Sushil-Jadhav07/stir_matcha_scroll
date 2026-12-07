import './footer.css';
import { FLAVOURS } from './studio/data.js';
import { formatINR } from './studio/pricing.js';
import { useBag } from './studio/bag.jsx';

// Site footer. Everything here is real: it links to sections that exist and opens the Mixing Desk / bag that exist.
// No invented contact details, social accounts or newsletter form (this is a concept demo, and nothing here collects data).
export default function Footer({ go, onFlavour }) {
  const bag = useBag();
  const jump = (id) => (e) => {
    e.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  };
  return (
    <footer className="site-footer" aria-label="Site footer">
      <div className="sf-inner">
        <div className="sf-brand">
          <a href="#" className="sf-mark" onClick={(e) => { e.preventDefault(); go(0); }} aria-label="STIR, back to the beginning">STIR</a>
          <p className="sf-sub">Matcha &amp; moments</p>
          <p className="sf-line">A little ritual.<br />A moment of your own.</p>
          <button type="button" className="sf-top" onClick={() => go(0)}>
            <span>Back to the beginning</span>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg>
          </button>
        </div>

        <nav className="sf-col" aria-label="Explore">
          <h2>Explore</h2>
          <ul>
            <li><a href="#" onClick={(e) => { e.preventDefault(); go(0); }}>The ritual</a></li>
            <li><a href="#flavours" onClick={(e) => { e.preventDefault(); go(1); }}>Flavours</a></li>
            <li><a href="#mixer" onClick={jump('mixer')}>Mix it your way</a></li>
            <li><a href="/cafe-lab">Café</a></li>
            <li><button type="button" onClick={bag.openBag}>Your bag <span aria-hidden="true">({bag.count})</span><span className="sr-only">, {bag.count} {bag.count === 1 ? 'item' : 'items'}</span></button></li>
          </ul>
        </nav>

        <nav className="sf-col" aria-label="Flavours">
          <h2>Flavours</h2>
          <ul>
            {FLAVOURS.map((f) => (
              <li key={f.id}>
                <button type="button" onClick={() => onFlavour(f.id)} aria-label={`Mix ${f.name}, from ${formatINR(f.basePriceINR)}`}>
                  <span>{f.name}</span><em>{formatINR(f.basePriceINR)}</em>
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <div className="sf-col sf-note">
          <h2>Good to know</h2>
          <ul>
            <li>This is a concept demo. Prices and quantities are illustrative.</li>
            <li>Saving a mix adds it to your bag only. No payment is taken and nothing is stored.</li>
          </ul>
        </div>
      </div>

      <div className="sf-bar">
        <span>&copy; 2026 STIR. Concept demo.</span>
        <span className="sf-fine">Illustrations are generated artwork. Quantities, prices and ingredients are demo content.</span>
        <button type="button" onClick={() => go(0)}>Back to the beginning</button>
      </div>
      <div className="sf-word" aria-hidden="true">STIR</div>
    </footer>
  );
}
