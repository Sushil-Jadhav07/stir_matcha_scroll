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

## Café lab (experiment): /cafe-lab
An isolated experience at `/cafe-lab` (open `the dev server URL + `/cafe-lab``). The homepage, preparation scroll and Mixing Desk are not modified; the only existing file touched is `src/main.jsx` (it wraps `App` in a pathname switch, `src/experiments/cafe-lab/Route.jsx`, because the project has no router). Leaving the lab (the STIR link) unmounts it and returns to `/`.
- `src/experiments/cafe-lab/`: `CafeLab.jsx` (scene, camera authority, destinations, focus), `camera.js` (pure camera maths, unit-tested), `LabMixer.jsx` (a CLONE of the Mixing Desk component, same recipe/pour/glass logic with its own state, `useId` ids, `cl-*` classes and `sessionStorage` key `stir-cafe-lab:v1`), `renderer.js` (clone of the liquid renderer), `cafe-lab.css` (everything scoped under `.stir-cafe-lab`), `assets.js`, `Route.jsx`. Pure unmodified helpers (recipe, pour, glass, flavour colours, bag, pricing) are imported from the original folders.
- Assets: `public/assets/cafe-lab/` (room, transparent console, close-up backdrop, knob, glass, mask, marbling, plus `strip-mask.webp`/`strip-shade.webp` for the third recess and `glass-front.webp`). The kit's `fruit-strip-mask.svg` was too small for the recess, so a calibrated pill mask (808,720 230x44 in console coordinates) is used instead.
- Views: wide, approach, mixing (derived from scroll progress) and menu, seat (explicit). One camera loop writes the room transform, hotspots and the mixer box from the same world transform; room zoom is 1.4-1.55x, then the separate mixer layer grows into a close-up (65-75% of the width, max 1100 px). The mixer controls are `inert` until the close-up settles. While a panel is open the scroll-driven camera is frozen by view state (the body still scrolls); closing restores the saved scroll position and focus. Phones get a stacked layout with an accessible hotspot list.
- Third recess colour comes from the same flavour colour map as the pills, stream and base liquid. The mixer's Save adds to the shared bag only on the explicit Save click.

**Three destinations.** From the wide café: *Mix your drink* (scroll or tap, ending on the mixing-bar backdrop with the cloned working mixer), *Our menu* (five HTML rows inside the photographed board; one expands at a time; "Mix this flavour" opens the mixer with it selected) and *The window seat* (selected flavour on the table, optional 60-second quiet minute with pause/resume/restart; leaving pauses it). Back to café or Escape restores the scroll position and focus (Escape is ignored while a slider is focused). These are art-directed 2.5D views with cross-fades, not a 3D model. Files: `MenuView.jsx`, `SeatView.jsx`, `timer.js`, `layout.js`, `menuData.js`, `icons.jsx`.

## Mixing Desk ("Mix it your way") - current
A new section after the Flavour Studio. Three fader knobs (matcha 0-80 ml, milk 0-250 ml, fruit / vanilla base 0-80 ml, 5 ml steps) set absolute ingredient targets for a 250 ml glass; the glass responds to the knobs, there is no "Pour" button. It **replaces the Flavour Studio's old size / milk / sweetness / ice / quantity customiser** (the studio panel is now a "Create your own mix" button that opens the desk with the current flavour). The desk's **Save this mix** adds the exact recipe to the existing bag (no checkout, no payment, no separate cart).
- Files: `src/mixer/` (`MixingDesk.jsx` UI and animation loop, `recipe.js` pure recipe rules, `pour.js` target/shown reconciler, `glass.js` + `glassData.js` radius-profile volume mapping and calibrated mask, `renderer.js` WebGL liquid with Canvas2D fallback, `mixer.css`). Assets in `public/assets/mixing-desk/`: `console-plate`, `fader-knob`, `glass-empty`, `matcha-marbling`, plus `glass-front.webp`, derived from the kit's glass: its grey interior haze was removed so liquid stays clear, while reflections and the wall/rim/base are kept.
- Liquid is an art-directed 2.5D illusion (layered fruit, milk, matcha by volume; surface ellipse; marbling only where milk and matcha meet), not fluid physics. Open `/?mixer=canvas` to force the Canvas2D fallback.
- All quantities and prices are illustrative demo values.

## Cloud Glass update (current)
The product is now the open-top **Cloud Glass** (no lid, no straw). This supersedes the plastic-cup wording further down this file.
- **Preparation** scrubs the 269 supplied frames (`public/assets/cloud-glass/frames/`, explicit list in `src/frames.json`, frame = round(progress x 268)). It is scroll-controlled, not autoplay; the earlier six-still placeholder is not used. The old 150-frame plastic sequence and its files are left on disk but nothing loads them (`src/frames.plastic-legacy.json` is the old list).
- **Handoff:** the film's finished glass cannot move, so the transparent Classic glass is registered over it (`FINAL_FIT` in `src/studio/data.js`), the liquid wave covers the swap, and then the transparent glass travels to the studio. The two are different renders: silhouette and wordmark match, the liquid swirl does not.
- **Studio:** Cloud Glass renders and thumbnails (`public/assets/cloud-glass/`), plus per-flavour ingredients and fruit (`ingredients/`, `liquids/`, `fruit/`). Edit compositions in `src/studio/data.js` (`decos`, design px relative to the glass centre).
- The baked-in sparkle mark at the lower right of the supplied frames is part of the source frames.

## Experience
**1. Preparation story (approved, unchanged).** Scroll through the supplied 10-second film, then a soft dissolve to your final product image. The transparent cup takes over from the film and is carried by the shared floating cup layer.

**2. Flavour Studio.** The studio slides over the pinned preparation stage and the cup travels into its central product position (measured from live layout and fully reversible; only one cup layer exists, and the two renders overlap only during a short crossfade). It is ONE section with five states: Classic Oat, Strawberry Matcha, Mango Matcha, Vanilla Matcha and Blueberry Matcha.

On desktop (1024px and wider, motion on) the studio then stays pinned for three more screens using native CSS `position: sticky`; scrolling through that distance moves through the flavours, one fifth each, and scrolling back reverses them. Wheel events are never intercepted. The bottom rail is a looping carousel with the selected flavour always in the centre and the others fading away to either side. You can choose a flavour by dragging or swiping the rail, a horizontal trackpad/shift+wheel, tapping a thumbnail, the arrows, the arrow keys, or a horizontal swipe on the stage; choosing by hand moves the scroll position to that flavour's segment so scrolling continues from it. On mobile the studio is a normal stacked section (no pin) and flavours change by tap or swipe only.

Each change plays a circular wheel motion: the old cup and its ingredients swing out to the left along an arc while fading, and the new ones sweep in from the right along the same arc (reversed when going back). The arc, durations and stagger live in `WHEEL` in `src/studio/handoff.js` and in `animateIn` / `animateOut` in `FlavourStudio.jsx`.

**Liquid transition (boundary between the two sections).** One cream wave (narrow forward-leaning crests, wide troughs, a softer swell of the same liquid behind it) is already rolling at the bottom of the screen while the finished cup is held; it rises with the studio and dissolves under the header once the cup has landed.
- Everything derives from scroll progress, so it reverses and freezes with the scroll. The cup and wave are damped towards the scroll position (about half a second of glide); the resting frame depends only on where you stopped.
- The two cup renders are different artworks, so they are never blended: the preparation cutout shows only above the wave's seam and the studio cup only below it. While the wave crosses the label it is at least 1.22x the label's diameter, so both labels can never show.
- The wave is layered SVG with a fixed path command structure and no filters. The supplied cream splash cradles the cup base during the hold; the matcha streak and droplets follow the cup. Phones use calmer waves and two droplets.
- Tune it in `src/studio/front.js`: `surface` / `underside` (shape), `FRONT.seam` (rise), `FRONT.thickness`.
- With reduced motion or Pause motion there is no wave and no flying cup.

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

## Homepage story section
`src/story/` (`StoryAccordion.jsx`, `storyData.js`, `story.css`), images in `public/assets/stir-story/`, placed between the Mixing Desk and the footer (`#story-chapters`). Hover, focus or tap opens a chapter (no auto-cycling, no scroll binding); vertical accordion below 768px; chapter dialogs use the native `<dialog>`; "Make it yours" scrolls to `#mixer`. Captions are demo copy.

The cafe lab wide view now uses `cafe-room-matcha.webp` (converted from the supplied PNG); the mixer is painted into that photo and the live mixer fades in over it as the camera approaches.
#   s t i r _ m a t c h a _ s c r o l l  
 