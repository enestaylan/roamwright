---
title: geometry/cloth
---

# geometry/cloth

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/cloth/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## Public, without an example yet

- `geometry/cloth/banner-line.js`: Banners for a festival street: a line strung across a street between two walls or posts, sagging under the dyed cloths hung along it, and a banner hung from a short bracket on a lamp post.
- `geometry/cloth/catenary-canvas.js`: Procedural catenary-sagged canvas sheets and grounded contact-occlusion helpers for static geometry builders.
- `geometry/cloth/cloth-tags.js`: What tells the wind how a piece of cloth moves: one number to a vertex, its tag, which says what the piece hangs from and how far off (motion/weather/cloth-wind.js moves it).
- `geometry/cloth/hung-cloth.js`: Cloth as cloth, for a builder that keeps tags: sheets with folds and a hem that swings, shirts and hose pegged on a line, flags on their poles and canvas stretched over a frame, each vertex tagged with how it is held (motion/weather/cloth-wind.js) so the cloth material moves it in the wind.
