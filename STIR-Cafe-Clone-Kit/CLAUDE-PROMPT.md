Build a NEW isolated STIR cafe exploration experiment using STIR-Cafe-Clone-Kit in my existing React + JavaScript + Vite + Tailwind project. Implement it fully, not just a plan.

CRITICAL: KEEP CURRENT SECTION UNCHANGED
My current mixing desk and preparation scroll work correctly. Do not edit their source, styles, assets, state, timing or layout. Do not replace them or append duplicate interactive controls to their section. Inspect git status first and preserve existing user changes. Make a separate experiment at /cafe-lab, using the existing routing approach. If there is no router, use a minimal pathname entry switch without adding a router dependency. Only minimal route registration may touch existing application entry files. No homepage link or navigation redesign is required.

Clone the current working mixer into src/experiments/cafe-lab/ or equivalent. Copy dependencies that require modification; do not refactor the original component. Keep distinct state, refs, DOM ids, CSS scope, animation contexts and localStorage keys. Prefix clone CSS with .stir-cafe-lab and generate ids with useId. Unmodified pure helpers may be imported. Do not change global CSS or intercept scroll on the original page. Keep current Vite/config/lockfile; no downgrade or --force.

READ THE KIT
Read README.md, data/manifest.json, data/scene.json and data/geometry.json. Inspect assets/cafe-room.webp and console-transparent.webp plus references/wide-concept.jpg, closeup-layout.jpg, mixer-empty-layout.jpg and mixer-pouring-layout.jpg.
Copy kit assets to public/assets/cafe-lab/, leaving original mixer assets untouched. The references are illustrative, not runtime images. In particular, the concept has an inaccurate tiny glass; use the existing Cloud Glass renderer, not a new handled/lidded cup. Use real HTML labels and actual ml tick marks.

EXPERIENCE
Start with the wide miniature cafe: curved green tiled counter, arched window seat, blank menu board, plants and floating roof. Main heading “Your pause has a place.” Supporting text “Scroll closer. Tap to explore.” Real accessible hotspot buttons: “Mix your drink”, “Our menu”, “The window seat”.
Place the separate transparent mixer layer on the front counter. Its countertop contact and shadow must look plausible. scene.json has approximate scene anchors; visually calibrate them. Do not bake mixer/UI into the room image.
This is a fixed-camera2.5D experience, not a freely rotating3D room. The roof and walls are baked into cafe-room: do not promise or fake an independent roof lift. No 3D model or alternate camera angles are supplied.

CAMERA AND SCROLL
Use one bounded sticky scene with normal native scrolling. Scene background and hotspots share a common coordinate transform, including contain/cover offsets. Do not position hotspots relative to viewport while the room transforms independently.
Scrolling through a moderate, adjustable range should pan/zoom toward the counter. Avoid an excessively long forced-scroll experience. Room zoom should remain modest, roughly1.4–1.6x: supplied raster is not4K and cannot sustain unlimited zoom.
Near the end of the approach, expand the SEPARATE mixer layer from its room position into a readable foreground close-up. Keep the same mixer subtree mounted where possible and animate its bounding box. Gently soften/fade the room behind it and transition to closeup-backdrop.webp if needed, without claiming it is another view of the exact room. Keep console width around65–75% of desktop available width, max around1100px, and fit header/flavour controls/save area within a reasonable desktop view. Do not magnify the whole room until the mixer controls are readable.
At wide view, mixer acts as one entry target; disable tiny sliders. Enable its interactive controls and keyboard tab stops only after camera settles. Do not have two visible mixers, ghost glasses or a screen-space jump during takeover.
Mix hotspot and “Enter the mixing bar” CTA must scroll to the same approach endpoint using the same timeline. Prefer deriving camera transform from scroll progress so clicks and wheel do not fight. A new scroll input must interrupt smooth navigation safely. Reverse scrolling retreats along the same path.

MENU AND WINDOW SEAT
Menu click pans toward the blank framed board and opens a readable screen-space HTML menu panel. Use the five existing flavours/prices as source of truth. Do not stretch tiny menu text as a bitmap; do not invent extra products. Selecting a menu item can enter the clone mixer with that flavour selected.
Window-seat click pans toward the bench and opens a small editorial panel: “A moment, just for you.” Supporting copy “Make a little room for your daily pause.” Include “Back to cafe”. Do not create fake reservation functionality.
Menu/seat are reversible temporary views. Freeze the scroll-driven approach while these views are open using view state, without a body-scroll lock. Dismiss them before resuming the existing scroll approach so there is no snap or competing animation.
Provide persistent “Back to cafe” in all close views and Escape for panels. Back restores wide scroll position and focus to the initiating hotspot. Preserve the cloned recipe when moving between room and mixer. On reopening, show the current recipe rather than resetting unexpectedly. Returning to another route cleans up all listeners/timelines.
Use explicit view states: wide, approach, mixing, menu, seat. Cancel previous transitions on a new navigation request. Keep one authority for camera position.

CLONED MIXER
Reuse the already working controls, target/displayed quantities, pouring, masks, glass renderer, reset and capacity rules. Do not replace successful logic with a flat finished image or a new homemade simulation.
Use console-transparent as the CLONE plate. It preserves original1672×941 coordinates but is an AI extraction; compare actual display/rail/coaster positions with the original and adjust CLONE coordinates only. Do not trim its transparent padding without remapping anchors.
All overlays, WebGL/Canvas, glass, faders, hit areas and pointer calculations scale from one local coordinate space. Pointer conversion must work during transforms; do not depend on unscaled page offsets. Once settled, use local bounding rect or inverse DOMMatrix consistently. Avoid applying extra CSS perspective to an already angled plate.
Keep heading “Mix it your way.”, flavour pills, ml values, milk selector, save button, reset, product name/price. Existing capacity250ml and recipe validation remain authoritative. If initial empty mix is required, start at zero. No separate Pour button. Knob up adds only positive delta; knob down lowers preview; stopping caps at target. At maximum, block added volume rather than overflow.

FLAVOUR COLOUR FIX IN CLONE ONLY
The separate transparent plate has a NEUTRAL third recess. Use fruit-strip-mask.svg or a calibrated equivalent to overlay selected base colour, preserving border and highlights. Do not filter the whole mixer. No residual pink under Mango/Blueberry.
Use one flavour colour map across pill, third recess, pour stream and liquid base:
Classic neutral cream, disabled fruit
Strawberry #D9697D
Mango #E8AD34
Vanilla #DFCBA1, label VANILLA BASE
Blueberry #78548A
The recess indicates ingredient identity at zero, while the glass still contains zero fruit. Update renderer uniforms/refs immediately on flavour change; no stale closures. Preserve current fresh-mix-on-flavour-change behaviour inside this clone if that is how the working mixer behaves. Demo prices only when existing product data is absent.

CART ISOLATION
Clone recipe must not change original mixer recipe or original selection. Share the existing cart only through an explicit clone Save action, with correct flavour/milk/ml payload and one item addition per intentional action. Do not create a second disconnected cart or duplicate header. Use the existing header where compatible without modifying its behaviour.

RESPONSIVE AND ACCESSIBILITY
Desktop target1366×768 and1920×1080 at100%zoom. Smaller screens: use a simpler crop/scene, accessible hotspot list, and stacked readable mixer controls. Disable cinematic pan when it makes targets unreachable; still provide all functions.
Use semantic hotspot buttons, visible focus rings and minimum44px hit targets; keep hotspot labels approximately screen-sized during room zoom. Inactive mixer descendants must be inert/not tabbable. Panels need accessible names and correct focus restore. Respect reduced-motion and existing pause preference with immediate view changes and no parallax. Never trap keyboard users in a scroll scene.
Pause rendering while offscreen, cap DPR, clean up RAF/listeners/WebGL resources and scoped animation contexts. Support resize during approach and while mixing. Avoid full React rerenders per scroll pixel.

VALIDATE
Verify original homepage/mixer unchanged using before/after screenshots and diff. Check new route refresh, wide view, all hotspots, menu-to-mixer selection, scroll approach/reverse, interrupted navigation, Back/Escape, recipe persistence, transformed pointer dragging, rapid flavour switch, five strip/stream/liquid colours, reset mid-pour, capacity, save/cart payload, mobile, reduced motion, resize and teardown on route change. Run existing build/checks and inspect console and404s. Report actual checks only, files changed, experiment URL and remaining limitations. Keep approved original files unchanged; report any unexpected change instead of silently modifying them.
