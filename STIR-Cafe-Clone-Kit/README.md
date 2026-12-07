# STIR Cafe Clone Kit
This is a NEW experimental experience, not a replacement for the working mixer. Extract into project root and give Claude CLAUDE-PROMPT.md.

Assets: cafe-room is a clean architectural background with blank menu board and empty front counter; console-transparent is a separate RGBA mixer with neutral third strip. Shared glass, knob, mask, texture and ice assets are included. PNG masters plus WebP alternatives: load only one runtime version.

This is a layered fixed-camera 2.5D experience, not a 3D room model. No GLB, reverse angles, separated roof/walls or physically simulated liquid are supplied. Native room size is recorded in manifest; do not label it4K. Keep room zoom modest and hand off to the independently rendered high-resolution mixer.

Design references are approximate AI concepts: their tiny glass type, lettering, fader position and geometry are NOT authoritative. Runtime uses the actual working Cloud Glass renderer, real HTML typography and ml values. Do not use wide-concept as a runtime background because it has baked-in mixer/hotspots.

data/scene.json and geometry.json are starting anchors, not verified pixel-perfect registration. Calibrate them against assets. fruit-strip-mask.svg covers only the neutral recess interior; adjust edges without changing the original mixer. Frame remains static, selected colour is a separate overlay.

Transparent console extraction can contain faint edge pixels. Inspect compositing at actual display size; do not alter old mixer assets to fix the clone.

All new cloned code must have independent React state, refs, DOM ids, CSS scope, animation/scroll lifecycle and persistence keys. Original working component files must not be edited. A minimal route registration is the only expected existing-code change. Shared cart integration is permitted only on an explicit clone Save action.
