# STIR Mixing Desk asset kit
Extract this folder into the existing project root. It is an asset/handoff kit, not an npm project.
Copy assets to public/assets/mixing-desk and use the included prompt.

## Runtime assets
- console-plate: clean static photographic plate; blank displays and rails. Contains coaster, spout, save-button housing and reset knob. Overlay semantic HTML controls.
- glass-empty: RGBA empty glass, common 1280 square coordinates. Generated glass reflections are approximate, not a calibrated optical render. Tune opacity/edge treatment in the implementation if they obscure liquid.
- glass-interior-mask.svg + geometry.json: hand-authored starting alignment, not pixel-perfect measured glass geometry. Calibrate with a filled overlay before final QA.
- fader-knob: separate transparent sprite, trimmed canvas.
- matcha-marbling: RGB texture for UV sampling, not transparent, not guaranteed seamless. Clamp sampling instead of assuming tiling.
- ice-pebble: transparent ice asset.
- finished-reference: five earlier transparent drinks for fallback/reference only. Their geometry differs slightly from the new empty glass; DO NOT swap them in as the completed animation.
- PNG masters and WebP runtime alternatives both included. Use one format, not duplicate downloads.

## References
Desktop mockups are visual references only, with approximate AI text/knob markings. Render all real labels and values in code. Original price can be shown alongside total ml. No production frame sequence, GLB model or physically simulated liquid is supplied.

## Animation contract
Start at zero. Each knob sets its ingredient target in ml, total <=250. Increasing target triggers only positive delta pouring; decreasing lowers the visual amount with no reverse stream. A stopped knob must not keep filling indefinitely. Release may allow a short bounded catch-up to the target. Classic disables fruit. Flavour changes reset the mix to zero, with an explicit visible note. All recipe quantities/prices are demo values.
