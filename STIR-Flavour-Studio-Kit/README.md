# STIR Flavour Studio — design and animation asset kit

This is an asset/design kit for Claude Code to integrate into your existing project, not a replacement npm project.

## Included
- 5 separate desktop design previews, each 1920x1080 WebP.
- 5 transparent STIR cup renders, one per matcha flavour.
- 15 separate transparent ingredient/splash assets.
- 5 transparent small cup thumbnails derived from the main renders.
- PNG masters for all 20 cup/object assets; optimised alpha WebP production versions.
- Flavour copy, sample INR prices, palettes, options and asset manifest.
- Full Claude Code prompt and motion/layout guidance.

## Use
Extract this folder inside or alongside your existing STIR project. Give Claude Code CLAUDE-PROMPT.md (the same prompt supplied in chat). Claude should copy assets/ into public/assets/flavour-studio and update the existing receiving section. Do not run npm install inside this kit: it intentionally has no package.json.

## Files
previews/: five alternative flavour states, not five sections.
assets/cups/: upright 768x1152 renders; CSS supplies tilt.
assets/shared/: leaf, ice cube, milk ribbon, matcha powder.
assets/flavours/: fruit, pod, orchid and flavour-specific puree ribbons.
assets/thumbnails/: small consistent cup previews.
masters/: high-resolution transparent PNG originals.
data/flavours.json: concept copy/prices/options and asset mapping.
data/asset-manifest.json: web and master paths, dimensions and visible alpha bounds.
docs/asset-contact-sheet.jpg: quick visual inventory on cream.
docs/layout-and-motion.md: layer order and animation guidance.

## Notes
Generated with the built-in image generation tool. All renders are new STIR concept artwork, inspired by the supplied layout references, not copied SIP THEORY assets. Cup photography is 2D generated imagery, not a 3D model or fluid simulation. Cup assets are consistent in direction but not mathematically identical meshes. Previews originated at 1672x941 and are fitted to 1920x1080 for desktop reference; this is not native 1920 image generation. Small text in mockups is illustrative; recreate exact labels from the provided data in HTML.

Backgrounds and glass cards should be CSS so they respond to flavour changes. No screenshot should replace the interactive interface. PNG alpha and WebP alpha have been checked. Minor generated edge/clear-plastic differences can remain; test on final theme colours. Do not darken/multiply the image to fake transparency. Pricing and ingredient descriptions are illustrative demo content, not verified product claims.

The supplied shoe-component prompts were reviewed for motion ideas only. No embedded shoe base64 data or mandatory TypeScript/shadcn setup is included. Keep your working React/JavaScript/Vite/Tailwind project and current Windows-compatible toolchain.
