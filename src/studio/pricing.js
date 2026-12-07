// Single source of truth for Flavour Studio pricing and bag state. Pure functions: no DOM, no React.
import {
  DEFAULT_CONFIG, FLAVOUR_BY_ID, MAX_QUANTITY, MILK_ADJUSTMENT_INR, SIZE_ADJUSTMENT_INR, SIZE_LABEL,
} from './data.js';

export const clampQuantity = (n) => Math.max(1, Math.min(MAX_QUANTITY, Math.round(Number(n) || 1)));

export function unitPrice(flavourId, config) {
  const flavour = FLAVOUR_BY_ID[flavourId];
  if (!flavour) return 0;
  return flavour.basePriceINR + (SIZE_ADJUSTMENT_INR[config.size] ?? 0) + (MILK_ADJUSTMENT_INR[config.milk] ?? 0);
}

export const lineTotal = (flavourId, config) => unitPrice(flavourId, config) * clampQuantity(config.quantity);

export const formatINR = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

const mixKey = (m) => (m ? `mix:${m.matcha}/${m.milk}/${m.fruit}` : '');
export const configKey = (flavourId, c) => [flavourId, c.size, c.milk, c.sweetness, c.ice, mixKey(c.mix)].join('|');

const THIRD = { strawberry: 'strawberry', mango: 'mango', vanilla: 'vanilla base', blueberry: 'blueberry' };
/** Human summary of a line. A Mixing Desk line shows the exact millilitres; a classic customiser line shows size/sweetness/ice. */
export function describeConfig(c) {
  if (c.mix) {
    const m = c.mix;
    const total = m.matcha + m.milk + m.fruit;
    const third = m.fruit > 0 && THIRD[c.flavourId] ? ` · ${m.fruit} ml ${THIRD[c.flavourId]}` : '';
    return `Your mix, ${total} ml · ${m.matcha} ml matcha · ${m.milk} ml ${String(c.milk).toLowerCase()} milk${third}`;
  }
  return `${SIZE_LABEL[c.size]} · ${c.milk} milk · ${c.sweetness}% sweet · ${c.ice} ice`;
}

export function normaliseConfig(c = DEFAULT_CONFIG) {
  const out = { size: c.size, milk: c.milk, sweetness: c.sweetness, ice: c.ice, quantity: clampQuantity(c.quantity) };
  if (c.mix) out.mix = { matcha: c.mix.matcha, milk: c.mix.milk, fruit: c.mix.fruit };
  return out;
}

/** Bag reducer. Identical configurations merge (quantity capped); different options stay separate lines. */
export function bagReducer(items, action) {
  switch (action.type) {
    case 'add': {
      const config = normaliseConfig(action.config);
      const key = configKey(action.flavourId, config);
      const existing = items.find((i) => i.key === key);
      if (existing) {
        return items.map((i) => (i.key === key ? { ...i, quantity: clampQuantity(i.quantity + config.quantity) } : i));
      }
      return [...items, { key, flavourId: action.flavourId, size: config.size, milk: config.milk, sweetness: config.sweetness, ice: config.ice, quantity: config.quantity, ...(config.mix ? { mix: config.mix } : {}) }];
    }
    case 'setQuantity':
      return items.map((i) => (i.key === action.key ? { ...i, quantity: clampQuantity(action.quantity) } : i));
    case 'remove':
      return items.filter((i) => i.key !== action.key);
    case 'clear':
      return [];
    default:
      return items;
  }
}

export const bagCount = (items) => items.reduce((n, i) => n + i.quantity, 0);
export const bagTotal = (items) => items.reduce((n, i) => n + lineTotal(i.flavourId, i), 0);
