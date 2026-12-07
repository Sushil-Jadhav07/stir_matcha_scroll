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

## Liquid transition (redesigned after feedback), Edge headless
- `npm test`: 30 pass (wave present during the hold and until the cup is placed; monotone, kink-free rise; identical SVG command structure at every progress; wave thicker than the label wherever it crosses; seam split without gap or overlap; reserved scene padding sufficient at 2560x1440, 1920x1080, 390x844).
- Frames inspected at 1920x1080, 1896x916, 1366x768 and 390x844 from the hold (b=-0.3) to the docked studio: no doubled label or straw, no blank frame. Fixed during inspection: flat banding, splash showing only as two tips, a faint splash ghost under the wave, header text lost over the cream, a faint line at the top of the studio background, jagged waves on phones.
- After settling, the rendered state at b=-0.25/.12/.33/.55/.84 is identical via slow scroll, a jump, and reverse; frozen after stopping.
- Reduced motion desktop and phone: no liquid, studio background trimmed to its own box (it previously painted over the bottom of the first section in this mode). Jump back to the top and scrolling past the studio leave no cup or liquid behind. Flavour reverse, reload mid-transition, Pause motion, blocked images, flavour switching, bag, pinned scroll-through, carousel, mobile swipe and the dock seam re-checked.
- Frame timing in headless software rendering (1920x1080): pour film 16.7ms/frame; handoff about 18-29ms mean with p95 33-84ms, varying a lot between runs. Switching off the liquid, glass blur, masks and clip paths one at a time did not isolate a single cause. Real-GPU smoothness has NOT been measured.
- By design: the wave covers the full width (not just a local lower-third blob), crosses in front of the cup, and covers the preparation progress bar as it rises.

## Not verified
- Scroll feel with a real mouse wheel / trackpad (the pin length and per-flavour distance are untuned guesses: 60% of a screen per flavour); real devices, Chrome/Firefox/Safari, high-DPI desktop, Windows reduced-motion toggled at the OS level (emulated instead).
- Widths 1024-1280 and heights under ~600 px, and other phone sizes (only 390x844 tested); decoration may crowd the panel near 1024 px.
- Frame-rate/jank on low-end hardware or real GPUs (the band and clip polygons are rebuilt per scrolled frame in JS, a few dozen points); the shared-cup layer is updated per frame in JS, so very fast wheel scrolling can show a one-frame lag during the flight.
- Screen-reader output (live regions are present but were not listened to).

## Known limitations
- The preparation cup and the studio cup are different 2D renders; the short crossfade can briefly show two overlapping "STIR" labels. This is not a 3D morph.
- The first selection of a flavour waits for its images to decode before the swap starts (typically 100-400 ms on first use).
- Cream toggle from the mock-ups is intentionally omitted. All prices are illustrative demo prices; the bag is in memory only and there is no checkout.
