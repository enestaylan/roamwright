import { paintNaturalCover } from '../geometry/land/natural-cover.js';
import { LANES, TRACKS } from '../examples/istanbul-1580/place.js';
const near = LANES.filter(({ line }) => line.some(([x, z]) => Math.hypot(x, z) < 190));
const ways = [...TRACKS, ...near.map(({ line, width }) => ({ line, width, soft: 0.6 }))];
for (const texels of [1024, 2048])
  for (let k = 0; k < 2; k++) {
    const t = performance.now();
    paintNaturalCover({ cover: { ways, seed: 1 }, span: 900, texels });
    console.log(ways.length, texels, Math.round(performance.now() - t));
  }
