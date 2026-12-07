Update my existing STIR React/JavaScript/Vite/Tailwind project. Implement a scroll-controlled creamy liquid transition under and behind the travelling cup between the approved preparation section and the existing Flavour Studio. Complete and verify the changes, not just a plan.

Inspect current source, project instructions, shared cup layer and timeline first. Locate assets/transitions from the STIR-Liquid-Transition-Add-On. These files are an incremental addition to my existing STIR-Flavour-Studio-Kit. Copy them into public/assets/flavour-studio/transitions without replacing the existing flavour assets. Use applicable available frontend/motion skills. Preserve the current working Vite version and lockfile, JavaScript and Tailwind. Do not migrate to TypeScript, change bundlers or use --force.

SCOPE
Keep the approved first preparation/pour sequence and working Flavour Studio design, controls, flavours and bag. Change only their boundary transition and fix cup duplication there. Do not rebuild the homepage.

FIX DOUBLE CUP FIRST
My screenshot shows two overlapping STIR labels/straws during the handoff. Audit the preparation canvas/final still, outgoing cutout, incoming studio cup and any duplicated fixed layers. Prefer one shared rendered cup image across the boundary. Measure source and destination visible cup bounds, including image padding; use these to interpolate centre/scale/rotation. Keep each transform under one owner using nested wrappers for scroll, swap and idle effects.

If two different artworks require a swap, align them and make a brief coordinated handoff. Never leave both at substantial opacity while their labels/straws are misaligned. Complementary fades alone do not solve different silhouettes. If alignment is insufficient, use the liquid briefly as a local transition veil while replacing the cup image at the same anchor, then reveal the new cup. Avoid a persistent ghost label, doubled straw, flashing empty stage or product teleport. Reverse scrolling must restore the original Classic preparation cup, even after a fruit flavour was selected. Restore the chosen flavour on entering the studio again.

LIQUID DESIGN
Use a hybrid effect: an animated inline SVG wave/mask for changing shape, with the supplied transparent photoreal images as texture accents. Do not just stretch a static image and call it fluid simulation. This is an art-directed 2D liquid transition, not a WebGL physics simulation.

Assets:
- cream-wave.webp: broad warm-ivory milk sweep below the cup.
- matcha-streak.webp: thin glossy green liquid accent behind the cup.
- cream-droplet.webp: repeat for 2–3 separate small drops.
- matcha-droplet.webp: one small green drop.

All files have actual alpha; use normal compositing, never screen/multiply to hide a background. Keep label and glass front clear. Keep the cream wave normally beneath/behind the cup; only a short local veil may cross the base during an unavoidable artwork swap. No liquid coming out of the sealed cup. It is a graphic scene transition flowing with the product. No glow, fog or random particle system.

TIMELINE
Use local progress p=0..1 for the existing section boundary; do not change approved preparation timing. Suggested choreography, adjustable to existing layout:
0–0.15: final drink completes, decorative liquid invisible.
0.15–0.40: cup begins moving toward studio anchor; a small cream tongue grows beneath its base, green accent follows slightly behind.
0.40–0.70: cream sweep travels down and widens; SVG leading edge undulates smoothly as it reveals the receiving section's actual theme. Three or four small drops follow different short curved paths. Keep cream coverage local, around the lower third, rather than covering the full interface.
0.70–0.90: cup settles into studio; liquid recedes into a rear ribbon; ingredient layers and studio copy reveal.
0.90–1: transition veil/extra drops fade, pointer events restored to controls, studio idle motion continues. Keep only the existing studio ribbon or the new ribbon, not duplicate milk splashes piled together.

The SVG mask reveals the actual receiving scene layer; do not mask the shared cup or global header. Avoid a hard horizontal seam between dark green sections. Morph compatible SVG paths using the same command/point structure and interpolate their coordinates directly, or use the existing animation library's appropriate capability. Do not introduce a paid morph plugin or assume incompatible paths interpolate. Use a responsive viewBox and recompute anchor geometry on resize. The green streak should be restrained, not a giant painted stripe.

Every transition property must derive from scroll progress. Stopping scroll freezes it, reversing scroll reverses it, fast scrolling renders the correct state without queued animation. No independent autoplay transition. Keep images at natural aspect ratio; reveal via masks and translate/rotate with modest scale. Separate wrappers prevent scroll transforms fighting with idle float or flavour-swap transforms.

ENGINEERING
Use existing animation infrastructure; avoid a second smooth-scroll engine or duplicate RAF loop. Decorations are pointer-events:none and aria-hidden. Keep header and controls above decorative layers. Avoid clipping the straw and avoid transformed ancestors breaking fixed positioning. Pause idle effects offscreen, clean up listeners/timelines in Strict Mode, handle restored mid-page scroll and image loading. Predecode transition assets. No PNG masters at runtime.

On mobile simplify to the SVG wave and two small drops. Preserve ordinary vertical scrolling. Reduced-motion uses a simple aligned handoff without moving waves, droplets or parallax. A Pause motion control, if present, must also stop ambient effects without breaking scroll placement. The section remains usable with effects disabled.

VERIFICATION
Run existing relevant checks and production build. When browser access is available check 1920x1080, 1366x768 and 390x844. Test slow/fast forward and reverse scroll, pause at intermediate points, changed flavour then reverse, resize mid-transition, reduced-motion and existing flavour/customiser/bag functionality. Inspect frame-by-frame around the handoff for duplicated labels/straws, blank frames, hard background seams, clipping, console errors and missing assets. Fix observed issues. Report commands actually run, changes made and any checks unavailable. Do not claim verified photoreal fluid physics or browser tests that were not performed.
