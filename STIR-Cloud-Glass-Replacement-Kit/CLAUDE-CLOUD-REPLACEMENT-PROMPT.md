Update my EXISTING STIR React + JavaScript + Vite + Tailwind website using STIR-Cloud-Glass-Replacement-Kit. Complete the replacement and verification, not just a plan.

DECISION AND SCOPE
The approved new vessel is option02 CLOUD GLASS: short wide clear glass, rounded upper/lower bowls, softly pinched waist, thick base, OPEN TOP, visible ice, small forestgreen STIR wordmark. No plastic cup, dome lid, straw or round sticker. This decision supersedes earlier instructions to preserve plastic-cup imagery. Keep the existing website structure, editorial styling, preparation story, glass customiser, scroll interaction, flavour controls and bag; replace product imagery and decorative assets everywhere they appear. Do not add unselected sections.

INSPECT FIRST
Read project instructions, package.json, current source, media manifests, shared cup animation and flavour data. Find this extracted kit. Inspect the five desktop previews, glass-and-ingredients-contact-sheet.jpg and preparation-contact-sheet.jpg. Read data/asset-manifest.json, data/flavours.json and data/preparation.json. Use applicable frontend/motion skills if available. My Windows project already runs Vite8 successfully: retain the current working toolchain, lockfile and JavaScript/JSX. Do not migrate to TypeScript, initialise shadcn, downgrade Vite or install with --force.

COPY ASSETS
Copy the kit's assets/ contents into public/assets/cloud-glass/. Keep relative subdirectories. Prefix data paths with /assets/cloud-glass/ after removing their leading assets/. Use optimised alpha WebP at runtime, PNG masters only for source/reference. Do not flatten the interface into the preview images. All UI text and controls stay HTML. No image hotlinks or base64 blobs.

COMPLETE REPLACEMENT AUDIT
Find references in preparation frames/video, final poster, fallback poster, floating cutout, studio flavours, thumbnails, cards, bag drawer, fly-to-bag clone, mobile layouts, reduced-motion alternatives and preload lists. Replace ALL runtime plastic-cup imagery. Stop preloading unused old frame sequences. Do not delete unrelated media or user files; unused legacy files can stay unreferenced. Preserve filenames outside this new namespace to allow easy rollback.

PREPARATION MEDIA: IMPORTANT LIMIT
The old video has the plastic vessel baked into it; swapping an img src cannot change that video. This kit contains SIX generated STILL KEYFRAMES, not a new continuous rendered video or a 150-frame fluid simulation:
01 empty -> 02 ice -> 03 milk-half -> 04 milk-full -> 05 matcha-pour -> 06 finished.
Use data/preparation.json to build a polished scroll-controlled staged reveal for the current demo. Preserve the existing preparation section layout, copy rhythm and native scrolling, but replace its obsolete media rendering. Use the common image canvas and fixed glass anchor, short controlled aligned masks/crossfades between states, and modest independently animated ice/pour accents when appropriate. Do not invent 150 unique frames by repeating these six files or claim true fluid motion. Do not overlay extra falling ice on the ice-stage's already visible suspended cube. The matcha-pour still already includes a green stream; don't duplicate it.

Small glass-edge/reflection differences exist between generated stills. Align visible rim/base and wordmark; avoid a long crossfade that doubles the silhouette. Only two adjacent states may participate in a transition; clean their opacity outside the interval. Reversing scroll reverses the sequence. Use the exact glasses/classic.webp as the final preparation glass: preparation/06-finished.webp is byte-identical to it. If a new rendered Cloud Glass video is later supplied, support replacing this staged renderer with scroll-scrubbed media without redesigning the rest of the website. GOOGLE-FLOW-OPTIONAL-PROMPT.txt is a separate manual video-generation brief, not a video asset.

COMPOSITION AND SCALE
Cloud Glass is shorter and wider than the old cup. Recalculate desktop and mobile width/height constraints, object-fit:contain, anchors, animation keyframes, shadow width, ingredient placement and thumbnail sizes. Do not force the new asset into tall straw-based dimensions or stretch it vertically. Preserve the full rim and thick base. Use roughly 38–48vw for the complete central stage and tune glass height around 42–55vh on desktop, depending on viewport, with room for copy, rail and header. Use the previews as direction; choose one consistent layout across flavours (left copy, centre glass, right panel, rail underneath). The classic preview's rail placement is an alternative; do not jump rail layout on selection. Use responsive grid/clamp values, not fixed screenshot pixel positions.

FLAVOURS AND NEW DECORATIONS
Keep existing flavour identities and working prices/options. Defaults in data are demo values; don't overwrite valid existing user configuration.
Classic: new tea sprig, ice pebble, milk/matcha arc.
Strawberry: new strawberry fan, tea sprig, red puree arc.
Mango: new crescent mango slice, tea sprig, golden arc.
Vanilla: split curved pod, side-facing orchid, milk arc.
Blueberry: new berry cluster, tea sprig, violet arc.

Use only these new ingredient assets for active flavour compositions. Do not mix in the old fruit cutouts or old giant milk ribbon. Each image is an independent object for animation, except the fan/cluster and a few small droplets that are baked into their asset. Keep 3–5 objects visible and make fruit about 18–30% of glass height. Put the crescent liquid behind and slightly below the glass, not through its wordmark. Use real CSS background colours, translucent panel and CSS contact shadow. Avoid glow, giant background typography, excessive particles and clutter.

ANIMATION CONTINUITY
Retain one shared product layer travelling from preparation into studio. The final preparation and Classic studio image are identical, so use the same rendered image where possible instead of fading between two separate cups. Measure anchors and account for transparent padding. Separate nested transform owners for scroll movement, flavour swap and idle float. No duplicate STIR wordmark, doubled glass rim, flash, teleport or fixed image leaking over later content.

During the transition, new arcs/tea/fruit enter at different shallow offsets. Keep the existing liquid reveal if already implemented, update its texture sources and scale to this glass; SVG shape/mask movement stays tied to scroll. Don't simulate spillage from the open vessel by tilting the glass dramatically: limit roll to about 3–6deg. Reversing into preparation always returns to Classic; preserve the selected flavour for studio re-entry.

Flavour selection changes the entire supplied glass image, matching new ingredients, palette, title, price and thumbnail together. Decode before revealing; replace stale animations on rapid input. Use ~300ms exit, ~500ms entry, ~600ms palette transition and a subtle 4–6px idle float, optional pointer tilt no more than2deg. Do not use hue filters on glasses to create variants. Keep horizontal swipe deliberate and allow normal vertical scroll.

CUSTOMISER AND BAG
Keep size/milk/sweetness/ice/quantity functionality, calculations, option persistence, keyboard access and bag behaviour. Only flavour changes the rendered drink; other options update the order, not a fabricated visual. Preserve/add a subtle 'Flavour preview; customisations may vary' note.
Replace thumbnails with the supplied glass thumbnails. Replace bag images and temporary fly-to-bag product clone too; measure the destination on click, keep main glass in place, remove animation clone afterwards, aria-hide the clone. Identical configurations merge, different configurations stay separate. No fake payment workflow.

MOBILE / REDUCED MOTION
Use a shorter wider glass container and 1–2 decoration accents on mobile. Keep all controls visible in normal flow, no overflow or clipping. Reduced-motion uses simple clean state changes without parallax/idle/flying motion. Maintain pause-motion behaviour if present. Pause idle animation offscreen and clean up timelines/listeners in React Strict Mode. Handle resize, restored mid-page scroll, image loading and failed-image fallback using the new Classic glass.

VERIFY
Run relevant existing checks and production build. If browser testing is available inspect 1920x1080, 1366x768 and390x844: all six preparation states, no old plastic images anywhere, forward/reverse handoff, all five flavours, fast switching, resize mid-scroll, keyboard, customiser, bag image/clone and reduced-motion. Compare against new previews using the real supplied thumbnails (AI preview miniatures are approximate). Check glass transparency on dark/cream/pink backgrounds, no doubled wordmarks/rims, no clipping, no missing assets or console errors. Fix observed issues and report files changed, commands actually run, results and limitations honestly. Explicitly note the staged-still preparation until a new rendered video is supplied.
