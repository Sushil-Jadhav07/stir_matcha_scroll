// Flavour Studio data. Copy, prices and palettes come from the supplied kit (data/flavours.json).
// Prices are illustrative demo prices, not real product pricing.
// Pure module (no import.meta / DOM) so it can be unit-tested with `node --test`.

export const ASSET_ROOT = 'assets/cloud-glass/'; // Cloud Glass kit (glasses, ingredients, liquids, thumbnails)
export const TRANSITION_ROOT = 'assets/flavour-studio/transitions/'; // liquid-transition add-on

export const DEFAULT_CONFIG = Object.freeze({ size: 'M', milk: 'Oat', sweetness: 50, ice: 'Regular', quantity: 1 });
export const SIZE_ADJUSTMENT_INR = Object.freeze({ S: -20, M: 0, L: 40 });
export const MILK_ADJUSTMENT_INR = Object.freeze({ Oat: 0, Dairy: 0, Almond: 30 });
export const OPTIONS = Object.freeze({
  size: ['S', 'M', 'L'],
  milk: ['Oat', 'Dairy', 'Almond'],
  sweetness: [0, 50, 100],
  ice: ['Light', 'Regular'],
});
export const SIZE_LABEL = Object.freeze({ S: 'Small', M: 'Medium', L: 'Large' });
export const MAX_QUANTITY = 10;

// [canvasW, canvasH, x0, y0, x1, y1] visible alpha bounds (alpha > 32) from the kit's data/asset-manifest.json.
export const BOUNDS = {
  'glasses/classic': [960, 960, 159, 99, 801, 883],
  'glasses/strawberry': [960, 960, 158, 97, 802, 883],
  'glasses/mango': [960, 960, 158, 97, 801, 883],
  'glasses/vanilla': [960, 960, 158, 97, 802, 883],
  'glasses/blueberry': [960, 960, 157, 97, 802, 883],
  'ingredients/strawberry-fan': [990, 1000, 79, 150, 850, 820],
  'ingredients/mango-crescent': [991, 1000, 100, 127, 895, 838],
  'ingredients/blueberry-cluster': [986, 1000, 151, 152, 838, 861],
  'ingredients/tea-sprig': [986, 1000, 109, 105, 870, 883],
  'ingredients/vanilla-twist': [1006, 1000, 115, 136, 899, 847],
  'ingredients/vanilla-orchid': [996, 1000, 122, 127, 845, 855],
  'ingredients/ice-pebble': [1087, 1000, 139, 140, 961, 859],
  'liquids/milk-arc': [1200, 646, 183, 146, 1011, 501],
  'liquids/matcha-arc': [1200, 664, 140, 140, 1070, 524],
  'liquids/strawberry-arc': [1200, 486, 125, 94, 1126, 398],
  'liquids/mango-arc': [1200, 640, 94, 123, 1098, 522],
  'fruit/strawberry/whole': [985, 900, 130, 33, 889, 869],
  'fruit/strawberry/half': [985, 900, 179, 58, 843, 847],
  'fruit/mango/cheek': [1200, 800, 87, 27, 1109, 781],
  'fruit/mango/cube': [985, 900, 103, 55, 876, 842],
  'fruit/blueberry/whole': [1200, 800, 262, 66, 938, 741],
  'fruit/blueberry/half': [985, 900, 116, 63, 865, 822],
  'fruit/vanilla/pod': [1200, 468, 26, 19, 1157, 424],
  'fruit/tea-leaf': [1200, 800, 138, 105, 1147, 733],
  'fruit/ice-cube': [1200, 800, 230, 74, 966, 739],
  'liquids/blueberry-arc': [1200, 653, 132, 146, 1085, 519],
};

// Handoff presets: how each ingredient enters while the cup travels into the studio.
// dy / dr are the residual offset (px at 1920x1080 scale) and rotation (deg) that decay to 0 as the
// boundary progress goes from `start` to 1. Different paths so the pieces visibly travel with the cup.
export const HANDOFF_PRESETS = {
  // The cream wave recedes between b 0.70 and 0.93, so the arcs arrive after it (no pile-up).
  ribbon: { dy: -35, dr: 4, start: 0.66, fade: 0.2 },
  leaf: { dy: -110, dr: 14, start: 0.55, fade: 0.22 },
  ice: { dy: 60, dr: -12, start: 0.58, fade: 0.22 },
  fruit: { dy: -55, dr: 9, start: 0.56, fade: 0.22 },
};

// Final preparation frame (public/assets/cloud-glass/frames/ezgif-frame-269.jpg, 1920x1080) versus the transparent Classic
// glass (glasses/classic.webp, 960x960 canvas): similarity fit measured offline by image registration over the glass
// silhouette. `k` = frame px per asset px, (cx, cy) = where the asset canvas centre lands in the frame, rot in degrees.
// The two renders are different generations: silhouette and wordmark coincide, the liquid swirl does not.
export const FINAL_FIT = Object.freeze({ k: 0.9752, cx: 1342.8, cy: 587.1, rot: 0.04, size: 960 });

// Transition artwork (WebP with real alpha). `vis` = visible alpha bounds [x0, y0, x1, y1] inside the canvas.
export const TRANSITION_ASSETS = Object.freeze({
  creamWave: { src: `${TRANSITION_ROOT}cream-wave.webp`, w: 1200, h: 619, vis: [191, 195, 1030, 490] },
  matchaStreak: { src: `${TRANSITION_ROOT}matcha-streak.webp`, w: 857, h: 1200, vis: [157, 190, 697, 1084] },
  creamDroplet: { src: `${TRANSITION_ROOT}cream-droplet.webp`, w: 1200, h: 751, vis: [462, 189, 700, 603] },
  matchaDroplet: { src: `${TRANSITION_ROOT}matcha-droplet.webp`, w: 1069, h: 963, vis: [184, 249, 449, 727] },
});

// Design artboard for compositions: the glass canvas (960x960, shown square) is ART.cupH design px on a 1920x1080 screen.
// A decoration's `at` is its visible centre as an offset from the glass canvas centre, `w` its visible width, both in design
// px (before rotation); `mAt`/`mW` optionally override them on phones. Everything scales with the glass size in CSS (--k).
// The glass itself spans about x -217..217 and y -257..272 (wordmark near the centre): keep decorations off that block.
export const ART = { cx: 0, cy: 0, cupH: 648 };

const d = (id, asset, at, w, rot, layer, preset, extra = {}) => ({
  id, asset, at, w, rot, layer, preset, mobile: false, flip: false, ...extra,
});
const A = (name) => `${ASSET_ROOT}${name}.webp`;

export const FLAVOURS = [
  {
    id: 'classic',
    number: '01',
    name: 'Classic Oat',
    short: 'Classic',
    headline: 'Your green, remixed.',
    description: 'Earthy matcha. Silky oat. Your daily ritual.',
    basePriceINR: 240,
    palette: { background: '#173e2b', accent: '#718258', ink: '#f4edd7' },
    ui: { selBg: '#f4edd7', selInk: '#173e2b', ctaBg: '#f4edd7', ctaInk: '#173e2b', glass: 'rgba(244,237,215,.10)', line: 'rgba(244,237,215,.34)' },
    cup: 'glasses/classic',
    thumbnail: A('thumbnails/classic'),
    cupSrc: A('glasses/classic'),
    decos: [
      d('arc', 'liquids/milk-arc', [0, 196], 770, -7, 'rear', 'ribbon', { depth: 0.45 }),
      d('sprig', 'ingredients/tea-sprig', [176, -232], 170, 8, 'front', 'leaf', { mobile: true, depth: 1.1, mAt: [128, -226], mW: 128 }),
      d('pebble', 'ingredients/ice-pebble', [252, 236], 126, -6, 'front', 'ice', { mobile: true, depth: 1, mAt: [150, 214], mW: 92 }),
      d('leaf-l', 'fruit/tea-leaf', [-292, -96], 150, 62, 'rear', 'leaf', { mobile: true, depth: 0.9, mAt: [-170, -70], mW: 96 }),
      d('leaf-r', 'fruit/tea-leaf', [316, -52], 128, -28, 'rear', 'leaf', { depth: 0.8 }),
      d('cube', 'fruit/ice-cube', [-276, 236], 112, -12, 'front', 'ice', { depth: 1.1 }),
    ],
  },
  {
    id: 'strawberry',
    number: '02',
    name: 'Strawberry Matcha',
    short: 'Strawberry',
    headline: 'Berry meets green.',
    description: 'Sweet strawberry. Earthy matcha. Silky oat.',
    basePriceINR: 270,
    palette: { background: '#d78e9b', accent: '#efbbc2', ink: '#571725' },
    ui: { selBg: '#fbeedd', selInk: '#571725', ctaBg: '#fbeedd', ctaInk: '#571725', glass: 'rgba(255,255,255,.14)', line: 'rgba(87,23,37,.34)' },
    cup: 'glasses/strawberry',
    thumbnail: A('thumbnails/strawberry'),
    cupSrc: A('glasses/strawberry'),
    decos: [
      d('arc', 'liquids/strawberry-arc', [0, 190], 790, -7, 'rear', 'ribbon', { depth: 0.45 }),
      d('fan', 'ingredients/strawberry-fan', [-258, 214], 172, -6, 'front', 'fruit', { mobile: true, depth: 1.1, mAt: [-142, 200], mW: 120 }),
      d('sprig', 'ingredients/tea-sprig', [250, 190], 150, 10, 'front', 'leaf', { mobile: true, depth: 1, mAt: [148, 176], mW: 112 }),
      d('whole-a', 'fruit/strawberry/whole', [-300, -118], 118, -14, 'rear', 'fruit', { mobile: true, depth: 0.9, mAt: [-166, -96], mW: 72 }),
      d('half', 'fruit/strawberry/half', [318, 30], 124, 58, 'front', 'fruit', { depth: 1.1 }),
      d('whole-b', 'fruit/strawberry/whole', [292, -190], 88, 18, 'rear', 'fruit', { depth: 0.8 }),
    ],
  },
  {
    id: 'mango',
    number: '03',
    name: 'Mango Matcha',
    short: 'Mango',
    headline: 'A brighter kind of green.',
    description: 'Golden mango. Earthy matcha. A tropical remix.',
    basePriceINR: 280,
    palette: { background: '#f1aa47', accent: '#ffcf77', ink: '#153a28' },
    ui: { selBg: '#fbeedd', selInk: '#153a28', ctaBg: '#fbeedd', ctaInk: '#153a28', glass: 'rgba(255,255,255,.16)', line: 'rgba(21,58,40,.30)' },
    cup: 'glasses/mango',
    thumbnail: A('thumbnails/mango'),
    cupSrc: A('glasses/mango'),
    decos: [
      d('arc', 'liquids/mango-arc', [0, 192], 790, -7, 'rear', 'ribbon', { depth: 0.45 }),
      d('crescent', 'ingredients/mango-crescent', [-262, 218], 168, -4, 'front', 'fruit', { mobile: true, depth: 1.1, mAt: [-146, 204], mW: 128 }),
      d('sprig', 'ingredients/tea-sprig', [176, -232], 170, 8, 'front', 'leaf', { mobile: true, depth: 1, mAt: [128, -226], mW: 128 }),
      d('cheek', 'fruit/mango/cheek', [286, 172], 172, 6, 'front', 'fruit', { depth: 1.1 }),
      d('cube-a', 'fruit/mango/cube', [-300, -108], 86, 16, 'rear', 'fruit', { mobile: true, depth: 0.9, mAt: [-170, -84], mW: 58 }),
      d('cube-b', 'fruit/mango/cube', [292, -92], 88, 26, 'rear', 'fruit', { depth: 0.8 }),
    ],
  },
  {
    id: 'vanilla',
    number: '04',
    name: 'Vanilla Matcha',
    short: 'Vanilla',
    headline: 'Soft sip. Green soul.',
    description: 'Warm vanilla. Earthy matcha. Smooth from the first sip.',
    basePriceINR: 260,
    palette: { background: '#f2e1c4', accent: '#fbf0db', ink: '#153a28' },
    ui: { selBg: '#153a28', selInk: '#f6ecd6', ctaBg: '#153a28', ctaInk: '#f6ecd6', glass: 'rgba(255,255,255,.22)', line: 'rgba(21,58,40,.55)' },
    cup: 'glasses/vanilla',
    thumbnail: A('thumbnails/vanilla'),
    cupSrc: A('glasses/vanilla'),
    decos: [
      d('arc', 'liquids/milk-arc', [0, 196], 770, -7, 'rear', 'ribbon', { depth: 0.45 }),
      d('pod', 'ingredients/vanilla-twist', [-262, 214], 176, -10, 'front', 'fruit', { mobile: true, depth: 1.1, mAt: [-146, 200], mW: 122 }),
      d('orchid', 'ingredients/vanilla-orchid', [250, 204], 154, 0, 'front', 'fruit', { mobile: true, depth: 1.2, mAt: [148, 192], mW: 108 }),
      d('pod-b', 'fruit/vanilla/pod', [298, -44], 200, -64, 'rear', 'fruit', { depth: 0.8 }),
      d('leaf', 'fruit/tea-leaf', [-292, -100], 140, 64, 'rear', 'leaf', { depth: 0.9 }),
      d('cube', 'fruit/ice-cube', [-286, 62], 104, 10, 'front', 'ice', { depth: 1 }),
    ],
  },
  {
    id: 'blueberry',
    number: '05',
    name: 'Blueberry Matcha',
    short: 'Blueberry',
    headline: 'A little berry unexpected.',
    description: 'Juicy blueberry. Earthy matcha. A colourful new ritual.',
    basePriceINR: 280,
    palette: { background: '#ada5d0', accent: '#d1c9e4', ink: '#351632' },
    ui: { selBg: '#fbeedd', selInk: '#351632', ctaBg: '#fbeedd', ctaInk: '#351632', glass: 'rgba(255,255,255,.14)', line: 'rgba(53,22,50,.34)' },
    cup: 'glasses/blueberry',
    thumbnail: A('thumbnails/blueberry'),
    cupSrc: A('glasses/blueberry'),
    decos: [
      d('arc', 'liquids/blueberry-arc', [0, 192], 790, -7, 'rear', 'ribbon', { depth: 0.45 }),
      d('cluster', 'ingredients/blueberry-cluster', [-256, 216], 150, -4, 'front', 'fruit', { mobile: true, depth: 1.1, mAt: [-142, 202], mW: 108 }),
      d('sprig', 'ingredients/tea-sprig', [176, -232], 170, 8, 'front', 'leaf', { mobile: true, depth: 1, mAt: [128, -226], mW: 128 }),
      d('whole-a', 'fruit/blueberry/whole', [-304, -96], 104, 0, 'rear', 'fruit', { depth: 0.9 }),
      d('whole-b', 'fruit/blueberry/whole', [316, 52], 112, 0, 'front', 'fruit', { depth: 1.1 }),
      d('half', 'fruit/blueberry/half', [272, 244], 118, 12, 'front', 'fruit', { depth: 1.2 }),
    ],
  },
];

export const FLAVOUR_BY_ID = Object.freeze(Object.fromEntries(FLAVOURS.map((f) => [f.id, f])));
export const flavourIndex = (id) => Math.max(0, FLAVOURS.findIndex((f) => f.id === id));

/** Geometry for placing an asset by its visible centre (design px, see ART). */
export function decoGeometry(deco) {
  const [cw, ch, x0, y0, x1, y1] = BOUNDS[deco.asset];
  const visW = x1 - x0;
  const make = (w) => (w * cw) / visW;
  const boxW = make(deco.w);
  const vcx = ((x0 + x1) / 2 / cw) * 100;
  const vcy = ((y0 + y1) / 2 / ch) * 100;
  const at = deco.mAt || deco.at;
  return {
    boxW, aspect: `${cw} / ${ch}`, cw, ch, vcx, vcy,
    dx: deco.at[0] - ART.cx, dy: deco.at[1] - ART.cy,
    mdx: at[0] - ART.cx, mdy: at[1] - ART.cy, mBoxW: make(deco.mW || deco.w),
  };
}

export function cupBounds(flavour) {
  const [cw, ch, x0, y0, x1, y1] = BOUNDS[flavour.cup];
  return { cw, ch, x0, y0, x1, y1 };
}
