/**
 * The blades along the back of a great beast (saurian-body.js, limbed-body.js): plates of horn that have grown out of its hide, each from a broad root of the
 * hide's own colour to a worn edge. No two are of a size or stand alike; some are broken short, and where the row is tall a lower one stands to either side.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { blend, mottle, shade } from './hide-colours.js';
import { HIDE } from './hide-tags.js';
import { boneOf, onSkin } from './on-skin.js';
import { SAURIAN as S, sectionAt } from './saurian-landmarks.js';

const HOST = 1, // of one in a host the blades are wedges, and fewer
  FAR = 2,
  SHARE = [0, 0.3, 0.6, 1], // how many of them are drawn, by the detail
  ASIDE = 0.52; // radians from the ridge of the back to the lower rows

// A number from 0 to 1 that is a blade's own: `i` which it is, `of` what of it.
const own = (i, of) => {
  const v = Math.sin(i * 127.1 + of * 311.7 + 4.2) * 43758.5453;
  return v - Math.floor(v);
};

/**
 * Draws the blades along a beast's back and over its crown, the tallest between the shoulders.
 *
 * @param {import('./hide-builder.js').HideBuilder} builder The skin they are drawn into, in metres.
 * @param {object} body What `dress` is handed.
 * @param {object} body.landmarks The beast's joints by name, in hip heights.
 * @param {object} body.build Its numbers: `ridge` says how many blades there are, from where to where and how high; without one none are drawn.
 * @param {object} body.colours The colours of its hide (`hideColours`); the blades grow out of `back` and end in `crest`.
 * @param {number} body.level How much of it is drawn, 0 for a host far off to 3 near by; at 0 no blade is.
 * @param {object} body.field The flesh they are rooted in, asked for how far out the hide lies.
 * @param {string[]} [body.bones] The names of the beast's bones in its skin's order; a saurian's own if not given.
 */
function saurianRidge(builder, { landmarks, build, colours, level, field, bones }) {
  const blades = build.ridge;
  if (!blades || level < HOST) return;
  const hip = build.hip,
    root = shade(colours.back, 0.62),
    blade = (i, at, back, along, high, long, bone, wide) => {
      const broken = own(i, 1) < 0.14 ? 0.55 : 1,
        tall = high * lerp(0.62, 1.15, own(i, 2)) * broken,
        broad = long * lerp(0.8, 1.3, own(i, 3)),
        lean = lerp(0.35, 0.85, own(i, 4)),
        aside = (own(i, 5) - 0.5) * 0.5 * tall, // it leans to one side
        up = (by, off, thick, across) => [
          at[0] + back[0] * by + aside * Math.max(0, by / tall),
          at[1] + back[1] * by - along[1] * off,
          at[2] + back[2] * by - along[2] * off,
          thick,
          across,
        ];
      builder.loft(
        [
          up(-0.4 * tall, -0.1 * broad, 0.62 * broad, 0.8 * wide * broad),
          up(0.04 * tall, 0, 0.54 * broad, 0.62 * wide * broad),
          up(0.5 * tall, 0.3 * lean * broad, 0.33 * broad, 0.27 * wide * broad),
          up(tall, lean * broad * broken, lerp(0.16, 0.05, broken) * broad, lerp(0.1, 0.03, broken) * broad),
        ]
          .filter((_, n) => level > HOST || n % 3 === 0)
          .map(s => s.map(v => v * hip)),
        {
          sides: level > FAR ? 6 : 3,
          steps: 1,
          up: [1, 0, 0],
          // out of the hide's own colour, streaked, to a dry pale edge
          color: u =>
            shade(
              blend(root, colours.crest, sstep(0.15, 0.85, u)),
              lerp(0.7, 1.2, mottle(at[2] * 60 + i, at[1] * 60, u * 7)) * lerp(0.75, 1.1, u),
            ),
          hide: (u, a) => [a * 14, u * 3, HIDE.horn, 0.06],
          bones: () => [bone, 0, 1],
        },
      );
    },
    many = Math.max(3, Math.round(blades.count * SHARE[level])),
    rows = level > FAR && blades.high > 0.03 ? [0, ASIDE, -ASIDE] : [0];
  for (const [line, off] of rows.entries())
    for (let i = 0; i < many; i++) {
      const id = i + 53 * line,
        u = (i + 0.5 + (line ? 0.5 : 0) + 0.5 * (own(id, 0) - 0.5)) / many,
        z = lerp(blades.from, blades.to, u),
        { row, back } = sectionAt(build.trunk, z),
        great = 0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.95)),
        dir = [Math.sin(off), Math.cos(off) * back[0], Math.cos(off) * back[1]];
      if (line && (own(id, 6) < 0.25 || u > 0.92)) continue;
      blade(
        id,
        onSkin(field, [0, row[0], row[1]], dir, row[2]), // on the hide where the muscles have raised it
        dir,
        [0, -back[1], back[0]],
        blades.high * great * (line ? 0.42 : 1),
        (Math.abs(blades.to - blades.from) / many) * (line ? 0.85 : 1.25),
        boneOf(build, z, bones),
        line ? 0.62 : 0.36,
      );
    }
  if (!blades.skull) return;
  // and the serrated crest that parts the skull
  const { head } = build,
    cos = Math.cos(head.slope),
    sin = Math.sin(head.slope),
    out = [0, cos, sin],
    ahead = [0, -sin, cos],
    count = Math.max(3, Math.round(11 * SHARE[level]));
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5 + 0.5 * (own(i, 7) - 0.5)) / count,
      from = landmarks.head.map((v, n) => v + ahead[n] * lerp(-0.02, 0.64, u) * head.long);
    blade(
      200 + i,
      onSkin(field, from, out, 0.2 * head.long),
      out,
      ahead,
      blades.skull * head.long * (0.5 + 0.5 * Math.sin(Math.PI * (0.15 + 0.8 * u))),
      (0.7 / count) * head.long * 1.35,
      S.head,
      0.4,
    );
  }
}

export { saurianRidge };
