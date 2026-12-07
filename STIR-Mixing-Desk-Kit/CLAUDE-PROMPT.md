Implement the approved STIR “Mix it your way” Mixing Desk in my EXISTING React + JavaScript + Vite + Tailwind project. Inspect and implement; do not stop at a plan.

ASSETS AND SCOPE
Find STIR-Mixing-Desk-Kit in the project. Read README.md, data/geometry.json, data/manifest.json and helpers/recipe.js. Inspect references/01-empty.jpg, 02-pouring.jpg, 03-ready.jpg and original-design.jpg.
Keep the existing working preparation scroll section, header, bag and unrelated sections. Add this section after the preparation/handoff area; replace only the old customiser it supersedes, avoiding duplicate order controls. Preserve the working Vite version, config and lockfile. No TypeScript migration, --force install, bundler downgrade or security-policy changes.
Copy runtime assets into public/assets/mixing-desk/. Use WebP versions when appropriate; retain SVG mask. This kit has no GLB or ready-made fluid simulator.

DESIGN LOCK
Keep the approved layout: cream background, forest green serif headline “Mix it your way.”, subtitle “Three controls. Your kind of good.”, pistachio angled enamel console, three vertical cream faders on the left, glass on the right coaster, digital displays, Save this mix and Reset. Do not substitute a generic cards layout or change to blue.
Flavour pills above console: Classic, Strawberry, Mango, Vanilla, Blueberry.
Use console-plate as the static scene plate. Its blank windows, rails, button housing, reset knob, spout and coaster are already present. Overlay live HTML labels/buttons/values and separate fader sprites; do not duplicate their housings. All headings, ml labels, ticks, status, prices and flavour controls are HTML. Reference screenshots must not become the runtime UI.
The plate includes large top whitespace. Position heading and pills within that reserved area and use a shared aspect-ratio coordinate space for all overlays. Geometry JSON gives starting anchors in a 1672×941 coordinate system; verify them visually, do not assume they are perfect. Scale coordinates by displayed scene size. Avoid applying a second CSS perspective to an already angled image.

RECIPE AND DIRECT MANIPULATION
This is slider-driven, NOT an autoplay sequence or a separate “Pour my mix” button.
Start with empty glass and zero quantities.
Total liquid target max250ml. Example finished recipe: matcha40 + milk180 + fruit30 =250ml. These are illustrative demo values, not a verified commercial recipe or measured vessel capacity.
Ingredient maxima: matcha80ml, milk250ml, fruit80ml; step5ml. Use helpers/recipe.js as the starting pure logic. Each knob selects its absolute target quantity, not an indefinite flow rate.
When one ingredient increases, clamp it to remaining total capacity; do not silently change other sliders. Decreasing any ingredient frees capacity. Display current total /250ml and per-ingredient ml.
Replace mockup 0–10 tick labels with meaningful per-channel ml ticks. Different channels have different maxima; a 40ml matcha position need not match a 40ml milk position.
Classic disables fruit and explains why. Vanilla’s third channel is vanilla base, not literal fruit; label it appropriately. Flavour selection resets all quantities and active animation to zero, with visible helper “Changing flavour starts a fresh mix.” Milk selector Oat/Dairy/Almond is compact and updates recipe/order; do not claim exact visual distinction unless rendered.
Save becomes enabled at250ml with positive milk and matcha, after animation catches up. Reset works midway through pouring. Integrate the final recipe with existing bag state. Keep prices data-driven; use existing product prices, falling back to data/flavours.json demo prices. Saving must not silently charge or start checkout.

POURING BEHAVIOUR
Maintain separate target quantities and displayed quantities. Animate displayed amounts toward current targets with bounded speed and frame delta. Reconcile latest targets instead of queuing animation per input event.
Dragging UP: only the added amount pours from the spout and glass level increases continuously.
Stopping/releasing: finish only the short outstanding delta, narrow stream, detach last droplets and stop. No perpetual filling while knob remains high.
Dragging DOWN: reduce that ingredient’s visible volume smoothly. This is a preview adjustment, not physically draining or reverse-pouring. No upward stream.
At250ml stop additions, show “Glass is full — lower an ingredient to make room.” Do not overflow.
If another channel changes during catch-up, cancel stale stream state and serve current positive deltas one at a time through the shared spout. Totals must remain <=250 throughout. Reductions take priority. Flavour/reset cancel all outstanding pours safely.
The visible stream must start at the actual spout outlet, pass through the open rim and end at the current liquid surface. Use a curved SVG path or WebGL ribbon with width shading, subtle movement and small droplets. Clip the lower stream to glass interior and render appropriate front-rim occlusion. Do not draw a long opaque rectangle over the glass.

GLASS AND LIQUID RENDERER
Use ONE consistent glass-empty asset for every fill state and flavour. Preserve open-top double-bulb pinched-waist shape, no lid/straw/handle.
The kit includes a common1280×1280 glass canvas, approximate interior SVG path, radius profile and volumeToY helper. First build a debug solid-fill overlay at0/25/50/75/100%, align inside glass, then tune mask/profile so liquid never leaks beyond the wall/base/rim. These are artistic starting coordinates, not exact calibrated geometry. Keep debug overlays out of final UI.
Render back glass, clipped liquid, elliptical surface/ripples, optional restrained ice, front reflections/rim and tiny STIR wordmark in correct layer order. Generated empty-glass reflections may be too opaque; inspect on the actual cream plate and tune edge/reflection treatment so they do not turn milk grey or hide liquid. Do not make the whole glass opaque.
Use volume mapping from a rotational radius profile rather than linear height in this pinched vessel. Cap final fill below rim, reserving headroom. Ice is optional decoration, not an unimplemented physically accurate displacement calculation.
Prefer one small transparent WebGL canvas for liquid with an interior mask, curved shading and subtle time-based marbling. Use matcha-marbling texture only where milk and positive matcha meet, bounded by actual displayed volume. It is RGB, not seamless; clamp UVs. At0matcha show no green, at0fruit show no fruit, at0milk no ivory milk body. Never reveal the entire finished-drink texture from the bottom.
Fruit uses selected flavour colour with restrained texture; milk remains ivory; matcha remains natural green. Layer interfaces can have localized tendrils but preserve visible volume relationships. If added in a different order, maintain ingredient composition without pretending to run real fluid physics.
Finished-reference drink assets are fallback/reference ONLY. Their glass geometry differs slightly; do NOT swap to them when full, which would make the glass jump or change shape.
This is a fixed-camera2.5D illusion, not true volumetric simulation. Do not rotate the glass or claim physical simulation. WebGL failure fallback should retain functional sliders and a layered Canvas/SVG fill, not a blank scene.

RESPONSIVE AND ACCESSIBLE
Desktop match references at1366 and1920px. Touchscreen: pointer capture for faders, touch-action:none only on draggable handles/tracks, preserve page scrolling elsewhere. Use semantic range inputs with labels, keyboard arrows/Home/End, focus rings and live numeric text. Shared geometry must update after resize without misalignment.
On mobile retain the same visual identity but stack the glass preview and three readable controls; do not shrink desktop labels into illegibility. No horizontal page overflow.
Respect reduced-motion and existing pause-motion control: retain immediate quantity feedback and disable decorative ripple/flow motion. Update animations via RAF/refs/uniforms, not full React rerenders each frame; cap DPR, pause when offscreen, clean up resources and handle context loss.

EXISTING SCROLL HANDOFF
Keep approved prep scene untouched. Reuse its travelling glass if geometrically compatible. This mixer starts empty; do not morph a finished drink into an empty glass without explanation. Let the finished intro glass exit/fade, then introduce the empty mixing glass as “Create your own mix.” No duplicated cups, ghost labels or full background rectangles travelling downpage.

VALIDATION
Check actual UI against references. Test zero/full, each slider up/down, fast reversals, stopped knob, capacity clamp, switching channels/flavours during pour, reset mid-pour, all five flavours, keyboard/touch, milk selection, Save/cart payload, resize, mobile390px, reduced motion and WebGL fallback. Test mask at several heights and stream/rim alignment. Run existing build/checks; inspect console and asset404s. Report only checks actually run, files changed and remaining limitations.
