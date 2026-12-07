# STIR Flavour Studio: implementation notes

One interactive section after the approved preparation story. Five previews show alternative states of that same section; do not stack them as five pages.

## Layer order
1. CSS theme background.
2. Oversized low-opacity MATCHA typography (aria-hidden).
3. Rear ingredient wrappers: milk/puree ribbons, leaf.
4. CSS contact shadow, independently positioned beneath cup.
5. Shared cup layer, above decorations and below controls/header.
6. Foreground ingredient wrappers (small fruit/ice), away from copy.
7. HTML editorial copy, customisation panel and flavour rail.
8. Header, demo bag drawer and temporary fly-to-bag image.

Use isolation:isolate on the studio. Avoid transformed ancestors around a viewport-fixed shared cup. Never put the shared cup inside a clipping text wrapper. Pointer-events:none on decoration layers.

## Desktop composition
Reference artboards: 1920x1080. Outer safe padding ~4%; headline occupies left quarter; cup anchored around x=52%, y=43%; control card around right quarter; thumbnails below central cup. Exact measures must be adapted to existing header and viewport. Cup assets are upright; rotate the wrapper 8–12deg for the design. Use object-fit:contain and explicit image dimensions. All cup files use the same 768x1152 canvas; slight silhouette differences remain because these are generated 2D product renders.

Suggested object placement relative to product-stage bounds (x/y are percentages of stage, not whole viewport): leaf upper-left 18/24, fruit upper-left 12/32, half-fruit lower-right 83/74, ice lower-left 18/79 and upper-right 87/39; rear ribbon centred 50/55 at 105–120% stage width. Choose enough elements for balance, not every object. Keep the largest foreground fruit below 25% cup height.

Classic: leaf + ice x2 + milk ribbon; powder optional small lower accent. Strawberry: whole/half berry + milk ribbon, pink splash optional alternative rather than both giant ribbons. Mango: cheek + cube x2 + gold splash + one leaf. Vanilla: pod + orchid + milk ribbon + ice. Blueberry: whole x2 + half + purple ribbon + one leaf.

## Motion ownership
Nested transforms: scroll-position parent > flavour-swap wrapper > idle/pointer wrapper > image. Each layer owns only its transform. Scroll handoff is reversible and anchored to live layout bounds. Use local boundary progress, not guessed document pixel offsets. Do not alter approved preparation progress. Transition into this section by aligning the existing final Classic cup and new Classic cup, then a brief crossfade if shapes differ.

After handoff, flavour selection is user-controlled (click, arrows, horizontal swipe); scrolling only adds restrained parallax and enters/exits composition. Do not auto-cycle or hijack the scroll wheel.

Suggested timing: swap-out 0.30s, swap-in 0.55s, theme fade 0.60s, copy reveal 0.40s, ingredient stagger 0.05s; idle float 4.5s +/-8px; pointer tilt max2deg. Reduce or remove motion on mobile. Reduced-motion: immediate swaps, no idle/parallax/flying image.

## Mockup versus functional UI
The mockup thumbnail miniatures were AI-generated approximations; use the actual supplied thumbnails derived from the main cup assets in implementation. UI copy/controls must be HTML. Cream is decorative in some previews and deliberately omitted from the implementation specification. All prices and flavour descriptions are concept demo data. Images illustrate flavour only, not exact custom milk/size/ice/sweetness variants.
