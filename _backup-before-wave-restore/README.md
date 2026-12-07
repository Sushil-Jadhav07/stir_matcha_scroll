# STIR — Scroll Ritual

React + JavaScript + Vite + Tailwind CSS. A focused matcha preparation demo and ONE receiving section demonstrating the travelling cup. No complete store or backend.

## Run
Node.js `^20.19.0` or `>=22.12.0` is required (Vite 8 and `@vitejs/plugin-react` 6 enforce this in their `engines`). Verified on Node.js 22.23.3 / npm 10.9.9 on Windows 11.

```sh
npm install
npm run dev
```

The dev server runs at http://localhost:5173/.

```sh
npm run build
npm run preview
npm test
```

Toolchain: Vite 8 (Rolldown-based), `@vitejs/plugin-react` 6, Tailwind CSS 4 with `@tailwindcss/vite`, React 19.2+.

### Windows Application Control note
Vite 8 loads a native Rolldown binding (`@rolldown/binding-win32-x64-msvc`). On a locked-down Windows machine where an Application Control policy blocks unsigned native `.node` files, `npm run dev` can fail with `ERR_DLOPEN_FAILED`. Ask your administrator to allow that file rather than disabling security controls.

## Experience
**1. Preparation story (approved, unchanged).** Scroll through the supplied 10-second film, then a soft dissolve to your final product image. The transparent cup takes over from the film and is carried by the shared floating cup layer.

**2. Flavour Studio.** The studio slides over the pinned preparation stage and the cup travels into its central product position (measured from live layout and fully reversible; only one cup layer exists, and the two renders overlap only during a short crossfade). It is ONE section with five states: Classic Oat, Strawberry Matcha, Mango Matcha, Vanilla Matcha and Blueberry Matcha.

On desktop (1024px and wider, motion on) the studio then stays pinned for three more screens using native CSS `position: sticky`; scrolling through that distance moves through the flavours, one fifth each, and scrolling back reverses them. Wheel events are never intercepted. The bottom rail is a looping carousel with the selected flavour always in the centre and the others fading away to either side. You can choose a flavour by dragging or swiping the rail, a horizontal trackpad/shift+wheel, tapping a thumbnail, the arrows, the arrow keys, or a horizontal swipe on the stage; choosing by hand moves the scroll position to that flavour's segment so scrolling continues from it. On mobile the studio is a normal stacked section (no pin) and flavours change by tap or swipe only.

Each change plays a circular wheel motion: the old cup and its ingredients swing out to the left along an arc while fading, and the new ones sweep in from the right along the same arc (reversed when going back). The arc, durations and stagger live in `WHEEL` in `src/studio/handoff.js` and in `animateIn` / `animateOut` in `FlavourStudio.jsx`.

**Liquid transition (boundary between the two sections).** A cream wave front rises with the studio and carries the handoff. Everything is a pure function of scroll progress (no timers): it freezes when you stop, reverses when you scroll back, and a fast jump renders exactly the state a slow scroll would.
- The two cup renders are different artworks (different silhouette, straw, label), so they are never blended. The approved preparation cutout is shown only above the front and the studio cup only below it, with a thin cream band covering the seam; while the front crosses the label the band bulges to the label's height so the two labels can never both show as fragments. The studio cup is aligned to the preparation cup by a measured similarity fit (`CUP_FIT`: about 5deg rotation plus scale and shift), not just by bounds.
- The receiving scene (background and MATCHA word) is revealed through the front's wavy edge instead of a straight line. The edge is an SVG band whose control points are keyframed arrays interpolated coordinate by coordinate and drawn through one Catmull-Rom to cubic Bezier conversion, so the path keeps an identical command structure (`src/studio/front.js`).
- The supplied transparent images sit behind the cup: a cream swell on the front (grows under the base, widens, then recedes as the studio's own ribbon arrives), a thin matcha streak and three cream droplets plus one matcha droplet on short curved paths. On phones only the wave and two droplets are used.
- Studio copy, panel and rail reveal as the cup settles (they are inert until then). With reduced motion or Pause motion there is no liquid and no flying layer; toggling Pause motion keeps you in the same section.
- Assets: `public/assets/flavour-studio/transitions/` (WebP with real alpha; PNG masters stay in `STIR-Liquid-Transition-Add-On/`).

The cup photography is 2D generated artwork, not a 3D model: the handoff aligns the visible bounds of the preparation cup and the studio cup and uses a short overlapping crossfade. It is a designed transition, not a morph. All text, prices, glass panel and controls are real HTML/CSS.

The customiser (size S/M/L, milk Oat/Dairy/Almond, sweetness 0/50/100%, ice Light/Regular, quantity 1-10) updates the order and price only; the cup image changes for flavour only ("Flavour preview; customisations may vary"). Prices are illustrative demo prices: S -₹20, L +₹40, Almond +₹30, sweetness/ice free. The bag is an in-memory demo drawer (merges identical configurations, editable quantities, remove); there is no checkout or payment, and nothing is stored.

Reduced-motion (OS setting) and the **Pause motion** button give a static composition: no idle float, pointer parallax, flying cup or animated handoff; flavour changes are immediate.

150 WebP frames sampled from your 300-frame ZIP are rendered to canvas. Compressed frames preload with 3 workers; decoded bitmap cache is bounded to 20 frames. The original MP4 is included for reference, not autoplayed. Scroll smoothing uses requestAnimationFrame and native scroll, with no scroll hijacking.

## Files / customisation
- `src/App.jsx`: preparation story, site header, the single draw loop that owns the shared cup layer, footer.
- `src/motion.js`: pure timeline and preparation-cup geometry.
- `src/studio/data.js`: flavour copy, palettes, demo prices, option adjustments and ingredient placement (edit here to retune a composition).
- `src/studio/pricing.js`: single source of truth for prices and the bag reducer.
- `src/studio/handoff.js`: pure handoff maths (boundary progress, cup flight, ingredient paths).
- `src/studio/FlavourStudio.jsx` / `studio.css`: the studio (scenes, switch animation, ambient and pointer motion, customiser, rail, swipe, fly-to-bag).
- `src/studio/SharedCup.jsx`: the viewport-fixed shared cup layer (old art above the front, new art below), used only while the handoff is in flight.
- `src/studio/LiquidFront.jsx` / `front.js`: the liquid front (SVG band, swell, streak, droplets) and its pure maths.
- `src/studio/bag.jsx`: bag context and drawer.
- `src/styles.css`: preparation story styles, header and Tailwind import. `src/frames.json`: ordered frames.
- `public/assets/flavour-studio/`: runtime WebP assets (cups, ingredients, thumbnails) with real alpha. The PNG masters, desktop previews and docs stay in `STIR-Flavour-Studio-Kit/` as developer references and are not served or bundled.
- `public/assets/original-film.mp4`, `final-scene.webp`, `stir-cup-transparent.png`: your film, final image and the preparation cutout.

Asset URLs use the Vite base (`./`), so the site still deploys under any sub-path.

## Verification
See VERIFICATION.md for the checks actually run.

## Assets
User-supplied video / frames and STIR reference stills. Product cutout made with image generation. Local bundled Cormorant Garamond and DM Sans fonts use SIL Open Font License; license files are in `licenses/`.
