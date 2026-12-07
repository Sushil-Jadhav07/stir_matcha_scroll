import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { FLAVOUR_BY_ID, MAX_QUANTITY } from './data.js';
import { bagCount, bagReducer, bagTotal, describeConfig, formatINR, lineTotal, unitPrice } from './pricing.js';

const asset = (p) => import.meta.env.BASE_URL + p;
const BagContext = createContext(null);

export function BagProvider({ children, announce }) {
  const [items, dispatch] = useReducer(bagReducer, []);
  const [open, setOpen] = useState(false);
  const buttonRef = useRef(null);
  const add = useCallback((flavourId, config) => dispatch({ type: 'add', flavourId, config }), []);
  const closeBag = useCallback(() => {
    setOpen(false);
    requestAnimationFrame(() => buttonRef.current?.focus());
  }, []);
  const value = useMemo(
    () => ({ items, add, dispatch, open, openBag: () => setOpen(true), closeBag, buttonRef, announce, count: bagCount(items), total: bagTotal(items) }),
    [items, add, open, closeBag, announce],
  );
  return <BagContext.Provider value={value}>{children}</BagContext.Provider>;
}

export const useBag = () => {
  const ctx = useContext(BagContext);
  if (!ctx) throw new Error('useBag must be used inside <BagProvider>');
  return ctx;
};

export const BagIcon = (props) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...props}>
    <path d="M5.2 8.2h13.6l-.9 11.3a1.4 1.4 0 0 1-1.4 1.3H7.5a1.4 1.4 0 0 1-1.4-1.3L5.2 8.2Z" />
    <path d="M9 8.2V7a3 3 0 0 1 6 0v1.2" />
  </svg>
);

export function BagDrawer() {
  const { items, dispatch, open, closeBag, total, count } = useBag();
  const closeRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    closeRef.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') closeBag(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, closeBag]);

  return (
    <div className={`bag-layer ${open ? 'is-open' : ''}`} aria-hidden={!open} inert={!open}>
      <button className="bag-scrim" tabIndex={-1} aria-label="Close bag" onClick={closeBag} />
      <aside className="bag-drawer" role="dialog" aria-modal="true" aria-labelledby="bag-title">
        <header className="bag-head">
          <h2 id="bag-title">Your bag <span>({count})</span></h2>
          <button ref={closeRef} className="bag-close" onClick={closeBag} aria-label="Close bag">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </header>
        {items.length === 0 ? (
          <p className="bag-empty">Your bag is empty. Pick a flavour and add it from the Flavour Studio.</p>
        ) : (
          <ul className="bag-list">
            {items.map((item) => {
              const flavour = FLAVOUR_BY_ID[item.flavourId];
              return (
                <li key={item.key} className="bag-item">
                  <img src={asset(flavour.thumbnail)} alt="" width="64" height="64" />
                  <div className="bag-item-body">
                    <p className="bag-item-name">{flavour.name}</p>
                    <p className="bag-item-config">{describeConfig(item)}</p>
                    <p className="bag-item-price">{formatINR(unitPrice(item.flavourId, item))} each</p>
                    <div className="bag-item-actions">
                      <div className="stepper" role="group" aria-label={`Quantity for ${flavour.name}`}>
                        <button type="button" aria-label="Decrease quantity" disabled={item.quantity <= 1} onClick={() => dispatch({ type: 'setQuantity', key: item.key, quantity: item.quantity - 1 })}>−</button>
                        <output aria-live="polite">{item.quantity}</output>
                        <button type="button" aria-label="Increase quantity" disabled={item.quantity >= MAX_QUANTITY} onClick={() => dispatch({ type: 'setQuantity', key: item.key, quantity: item.quantity + 1 })}>+</button>
                      </div>
                      <button type="button" className="bag-remove" onClick={() => dispatch({ type: 'remove', key: item.key })}>Remove</button>
                    </div>
                  </div>
                  <p className="bag-item-total">{formatINR(lineTotal(item.flavourId, item))}</p>
                </li>
              );
            })}
          </ul>
        )}
        <footer className="bag-foot">
          <p className="bag-subtotal"><span>Subtotal</span><strong>{formatINR(total)}</strong></p>
          <p className="bag-note">Demo bag with illustrative prices. There is no checkout or payment here.</p>
        </footer>
      </aside>
    </div>
  );
}
