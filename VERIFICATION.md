## Café lab: three destinations (latest; supersedes older café-lab panel notes below)
- `npm test` 65/65 and `npm run build` pass. Files outside `src/experiments` match the hashes taken before this change.
- Edge headless on 1366x768, 1920x1080, 390x844: hotspot hover/focus expansion, menu rows and CTA into the mixer, mixer sliders/capacity/reset/five colours/persistence/Save/fly-to-bag cleanup, window-seat timer (pause, resume, completion via an offset clock, restart, pause on leaving), Back/Escape focus restore, reduced motion, reload, leaving the route, no horizontal overflow, no console errors (only a missing favicon.ico).
- Limits: headless Edge cancels smooth scrolling started by a synthetic click, so the test defers it by one timer tick; smooth scroll feel, real GPU and touch devices were not verified. Not every menu CTA was clicked individually (mango and vanilla were).

## Café lab (/cafe-lab)
Edge headless; `npm test` 60 pass (9 new camera tests); `npm run build` passes.
- Original unchanged: SHA-256 of every file under `src/` (excluding `src/experiments`), `public/assets/mixing-desk`, `public/assets/cloud-glass/glasses`, `index.html`, `package.json`, `package-lock.json`, `vite.config.js` compared before/after: only `src/main.jsx` differs. Home, preparation, mixer and footer screenshots before/after: mixer and footer pixel-identical; home/prep differ by 12-16 pixels (run-to-run noise is 12-14); the studio differs by ~91k pixels, but two runs of the same build differ by ~90k (ambient animation), so that is noise.
- Lab checks passed: direct load and reload; three named hotspot buttons with 44 px targets; hotspots stay on their room points before and after the zoom (938,392 at both); Our menu (five flavours and prices, focus on its heading, body still scrolls, camera frozen, Escape and Back restore wide view, scroll position and focus on the opener); window seat copy and Back; Mix hotspot reaches the same endpoint as scrolling (within 2 px of damping rounding); a real wheel input interrupts an in-flight navigation; reverse scroll retraces the approach; mixer inert until settled; drag after zoom maps to the right ml; capacity clamp; reset during a pour; all five strip colours with empty glass (Vanilla label "Vanilla base", Classic disabled); golden Mango stream; menu to Vanilla enters the mixer with a fresh mix; recipe kept between room and mixer and across a reload (only `stir-cafe-lab:v1` written to storage); Save puts exactly one line with flavour, milk and ml into the shared bag; resize 1920/1366/1280 (knob on its rail, close-up 1100 px / 72%); reduced motion; phone stack at 390 px (no overflow, bottom-sheet menu); teardown on leaving the lab; WebGL renderer works inside the lab; no console errors.
- Honest notes: some of these checks were timing-sensitive in headless runs and were made to poll until the camera settled; one resize run showed the close-up unsettled once and could not be reproduced in later runs. Focus restore had a real race (the opener is hidden until the camera fades hotspots back in) and was fixed with a retry. Not verified: real devices, other browsers, real-GPU smoothness. The room image is 1672x941 (not 4K), hence the modest zoom; roof and walls are baked into it and are not animated. The supplied concept references were not used at runtime.

## Fly-to-bag and footer (latest)
- Mixing Desk Save: a snapshot of the actual glass (back glass, liquid, front glass) flies from the glass to the real header bag icon in about 740 ms along a short arc, then is removed and the bag icon pulses. The copy is aria-hidden with no pointer events, the main glass stays in place and filled, the destination is measured on click, and the bag updates once. Reduced motion / Pause motion: instant update, no flyer. Checked in Edge headless (Canvas renderer; the WebGL path copies the canvas in the same task).
- Footer (`src/Footer.jsx`, `src/footer.css`) replaces the thin end strip: brand and tagline, Explore links (ritual, flavours, Mix it your way, bag with count), the five flavours with demo prices that open the Mixing Desk on that flavour, a demo-content note, a Pause motion control and a bottom bar. No invented address, phone, social links or newsletter. Header turns cream on green over the footer. Checked: links, flavour shortcut, bag drawer, back to top, 1440 and 390 widths, no horizontal overflow, targets at least 40 px high.

## Mixing Desk: empty-glass bug and strip colour (latest)
- Bug: on a real GPU the glass stayed empty while the numbers rose. Cause: the liquid shader used `pow(x, 2.)` with a possibly negative `x` (undefined in GLSL; NaN on many drivers, fine on the software renderer used for earlier checks). Fixed by squaring explicitly and clamping the colour. NOT reproduced on a real GPU (none available here), so this is the most likely cause, not a confirmed one.
- Safety net: after the liquid is deeper than 30 ml the WebGL renderer reads back one pixel low in the glass; if it stays transparent for 6 frames it switches to the Canvas2D renderer automatically. Verified by patching `readPixels` to return zeros (switches to Canvas, one console warning) and with the `?mixer=glbroken` test hook; normal WebGL does not fall back.
- Fruit strip overlay and the single flavour colour map are applied again (Mango golden strip, base and stream; Blueberry purple; Strawberry rose; Vanilla ivory; Classic neutral and disabled).
- Re-run: build, 51 tests, functional, resize and strip checks pass (the 250 ml fill test needs 5 to 7 s and is timing-sensitive in headless runs).

## Mixing Desk scene update (latest)
- `npm test`: 51 pass (adds the shared flavour colour map). `npm run build` passes.
- Layout: console is 68% of the viewport at 1366x768 and capped at 1150 px at 1920x1080; the whole stage (heading, pills, console, counter, fine print) fits in the viewport at both sizes at 100% zoom. Knobs stay on their rails after resizes (0 px error at 1920, 1366, 1100 wide); liquid canvas equals the glass box; no horizontal overflow; phone keeps the stacked layout on a CSS wall and counter.
- Strip: with the five flavours at 0 ml, strip, third-channel label and liquid colours were checked at 1920, 1366 and 1100 wide: Strawberry rose, Mango gold, Blueberry purple, Vanilla ivory, Classic neutral cream and disabled with its note. The original pink is fully covered (0 of 6587 original pink pixels uncovered); a pixel scan of 15 screenshots found no pink outside Strawberry except 4 to 7 antialiased edge pixels on Blueberry, which are purple/rim blends (inspected at 5x, no pink fringe). Mango and Blueberry (real WebGL) showed golden / purple strip, base layer and stream colour (`rgb(232,173,52)` / `rgb(120,84,138)`).
- Re-run on the new layout: all slider, capacity, reversal, channel/flavour/reset-during-pour, keyboard, Save/bag payload, reduced-motion, Pause-motion, studio handoff, touch and resize checks passed.
- Not verified: other browsers, real devices, real-GPU smoothness. Note the supplied backdrop was named "Forest green arch studio backdrop.png" (there was no file called studio-background.png); I used it. Its left edge shows the botanical shadow at the window edge only.

## Mixing Desk (latest)
Edge headless; `npm test` 50 pass (15 new for recipe clamp/capacity, pour reconciler invariants and glass volume mapping); `npm run build` passes.
- Mask calibration: kit mask checked with solid debug fills at 0/25/50/75/100% over `glass-empty.webp`; the opening was raised to the back rim so the liquid's top face is not clipped; no leak through walls, rim or base seen. Debug overlays are not in the app.
- Interaction (Canvas fallback, real mouse/keyboard/touch events): empty start; every slider up and down; stop/release; knob left high does not keep filling; 250 ml clamp with the full message and other channels untouched; lowering frees room; rapid drag reversals end on the latest target; switching channels during a pour; flavour change and Reset midway through a pour return to zero with no late pour; Classic fruit disabled; Vanilla "Vanilla base"; Home/End/arrow keys; Save enabled only at 250 ml with milk and matcha and after catch-up; Save puts one line in the existing bag with flavour, milk and exact ml; reduced motion and Pause motion; studio to mixer handoff.
- Layout: 1920x1080, 1366x768, 1100x700 and resizes between them keep knobs on the plate rails (0 px error) and the liquid canvas equal to the glass box; phone 390x844 stacks controls, no horizontal overflow, tap and horizontal drag work, vertical swipe scrolls.
- WebGL: rendered through SwiftShader (software GPU); losing the context falls back to Canvas2D with the recipe intact. Frame timing under software WebGL is not representative, so real-GPU smoothness is NOT measured (Canvas mode ran at about 17 ms/frame).
- Not done / limitations: no real device or other browser; the matcha-milk seam can look slightly wispy at high zoom; fly-to-bag animation is not used for the mixer save; a vertical page swipe that starts on a phone slider track can nudge that slider (native range behaviour).

## Cloud Glass update (latest; supersedes plastic-cup notes below)
- `npm test`: 35 pass (269-frame manifest order and files, frame mapping, no stretching, no active old-plastic references, glass registration, wave covers the film glass before the glass moves, ingredient counts and fruit size). `npm run build` passes.
- Edge headless: 269 frames play in order (empty, ice, milk, matcha, finished) at 1920x1080 and 390x844; handoff frames inspected; all five flavours at 1920x1080, mango and vanilla at 1366x768, phone studio, rail tap; mid-page reload; no old plastic requests; bag, prices, fly-to-bag, pinned scroll and carousel re-run.
- Not re-run on the new glass: resize mid-handoff, reduced motion / Pause motion, blocked-image fallback, phone swipe script, real devices and GPU smoothness.

# Verification

Run on Windows 11, Node 22.23.3, Vite 8.4.1. Browser checks used headless Microsoft Edge driven over the DevTools protocol (emulated viewports, mouse, keyboard and touch events); there was no real phone, tablet or other browser engine.

## Automated
- `npm test`: 21 tests pass. The original 4 (timeline, frames, reverse determinism, cover geometry) plus 17 new: wheel pose/frames (rigid circular motion, left/right, reverse, settles exactly at rest), scroll segments with hysteresis, supplied copy and prices, asset bounds and decoration counts, every size/milk price combination, quantity clamp, bag merge/separate/edit/remove, boundary progress, cup flight start/end alignment and dock threshold, ingredient entry paths (-110/+14deg leaf, +60/-12deg ice, -35/+4deg ribbon), exit parallax.
- `npm run build`: passes (Vite 8). `vite preview` of the production build repeats the handoff and bag checks with identical results, so the relative base resolves every flavour asset.

## Browser (Edge headless) at 1920x1080, 1440x900, 1366x768, 390x844
- Visual comparison with all five previews at 1920x1080 by eye (not a pixel diff): layout, palettes, copy, ribbons/splashes mirrored to match, panel, rail and MATCHA word match closely. Differences: the supplied cup renders are narrower than in the mock-ups; ingredient positions are close but not identical; the panel is a few px taller because of the added note.
- Forward handoff sampled at 12 scroll positions; reverse after selecting Mango (preparation keeps the original Classic cup, the studio restores Mango); release at b=0.86 with the fixed layer hidden afterwards. Fixed layer vs studio cup differ by <=6 px at the swap (within the idle float).
- All five flavours via real clicks; heading, price, palette, cup and rail indicator agree. Mid-transition frames inspected. Rapid clicking (5 clicks in ~300 ms) resolves to the last click with one scene left. Same-flavour click is a no-op.
- Keyboard: arrow keys on the rail, prev/next with wrap, focus rings visible. Touch: tap, horizontal swipe changes flavour, vertical swipe scrolls without changing it, browser history swipe suppressed.
- Customiser: S 220, L 280, Almond 270, L+Almond 310, S+Almond 250, Dairy 240, sweetness/ice no surcharge, qty 1-10 bounds, choices persist across flavours.
- Bag: one add per click, identical configurations merge, distinct ones stay separate, quantity edit, remove, subtotal, Escape/focus return, rest of page inert while open. Fly-to-bag: aria-hidden, no pointer events, lands at the real bag icon, removed after, main cup untouched.
- Reduced-motion (emulated) and Pause motion: no idle animations, no parallax, no flying image, instant swaps. Pointer parallax measured at <=7.6 px / 1.5deg. Ambient animations pause offscreen and resume.
- Blocked cup/ingredient requests: warnings logged, UI still usable. Resize/orientation (1440x900 -> 900x1440 -> 390x844 -> back) and reload mid-handoff stay coherent; no horizontal overflow at any size tested.
- Console: no errors. The only message is a 404 for /favicon.ico (the project has no favicon, unchanged from before).

## Pinned scroll-through (added later), Edge headless 1440x900
- Pin lasts 3.00 screens; studio stays at top 0 throughout. Segment centres select Classic, Strawberry, Mango, Vanilla, Blueberry in order; scrolling back reverses; one scene remains after each change.
- Clicking Blueberry while pinned moved scrollY to that segment (8550 vs 8550 expected) and a further +40px scroll kept Blueberry.
- Arc frames sampled at 200/360/520 ms: the old cup moves left along the arc (x 480 -> 327 -> -28) while fading, the new cup arrives from the right (751 -> 589 -> 536). The incoming cup passes behind the glass panel while it travels.
- Re-ran handoff, switching, rapid clicks, keyboard, prices, bag, mobile tap/swipe and reduced-motion after the change; all unchanged. On mobile and with reduced motion/Pause motion there is no pin and no scroll-driven change.

## Looping carousel rail (added later)
- Only the bottom pagination rail changed. The selected thumbnail is always in the centre slot at full strength; neighbours fade with distance (50% / 24%) and at the edges, and the rail loops (Blueberry -> Classic) without a thumbnail sweeping across.
- Edge headless: mouse drag follows the pointer and snaps on release (distance-based, up to two steps); click on a faded neighbour; horizontal wheel steps the carousel; a vertical wheel over the rail leaves the flavour alone and the page scrolls natively; arrows, arrow keys, and the scroll-through-pin still work. Mobile 390x844 (touch): rail swipe, stage swipe (one step), vertical swipe scrolls the page, tap a neighbour, no horizontal overflow.
- The main stage is unchanged.

## Liquid transition (single wave), Edge headless
- `npm test`: 30 pass (wave present during the hold until the cup is placed; monotone, kink-free rise; identical path command structure; deeper than the label while crossing and surface never crossing the underside; seam split without gap or overlap; scene padding sufficient).
- Frames inspected at 1896x916, 1366x768 and 390x844 from the hold to the docked studio.
- Real-GPU smoothness has NOT been measured; an earlier headless run of a similar build showed the handoff at roughly 18-29ms per frame against 16.7ms for the pour film.
- By design: the wave spans the full width, crosses in front of the cup and covers the preparation progress bar as it rises.

## Not verified
- Scroll feel with a real mouse wheel / trackpad (the pin length and per-flavour distance are untuned guesses: 60% of a screen per flavour); real devices, Chrome/Firefox/Safari, high-DPI desktop, Windows reduced-motion toggled at the OS level (emulated instead).
- Widths 1024-1280 and heights under ~600 px, and other phone sizes (only 390x844 tested); decoration may crowd the panel near 1024 px.
- Frame-rate/jank on low-end hardware or real GPUs (the band and clip polygons are rebuilt per scrolled frame in JS, a few dozen points); the shared-cup layer is updated per frame in JS, so very fast wheel scrolling can show a one-frame lag during the flight.
- Screen-reader output (live regions are present but were not listened to).

## Known limitations
- The preparation cup and the studio cup are different 2D renders; the short crossfade can briefly show two overlapping "STIR" labels. This is not a 3D morph.
- The first selection of a flavour waits for its images to decode before the swap starts (typically 100-400 ms on first use).
- Cream toggle from the mock-ups is intentionally omitted. All prices are illustrative demo prices; the bag is in memory only and there is no checkout.
