/**
 * The nostrils of a great beast (limbed-body.js, saurian-body.js): each a rim of thick bare skin that stands off the muzzle, highest over the wing of the
 * nose, and rolls in to a wet passage no light comes out of. They are drawn on the skin and not cut in it: the net of a face is broader than their edge.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { cross } from '../../math/numbers/vectors.js';
import { beastHeadFrame } from './beast-skull.js';
import { squareTo } from './creature-body.js';
import { openAt } from './creature-skin.js';
import { wayOn } from './head-frame.js';
import { shade } from './hide-colours.js';
import { HIDE, folded } from './hide-tags.js';
import { onSkin } from './on-skin.js';
import { hangs } from './saurian-head.js';
import { SAURIAN as S } from './saurian-landmarks.js';

const NEAR = 3,
  SIDES = 16,
  WITHIN = 3, // rings from here on are the passage
  // From the skin about it to the middle: how far out a ring is, of the nostril's own size; how high it stands off the muzzle, of its breadth; how light it is.
  RINGS = [
    [1.95, -0.1, 1],
    [1.55, 0.2, 0.96],
    [1.2, 0.56, 0.88],
    [0.96, 0.48, 0.4],
    [0.84, 0.28, 0.12],
    [0.6, 0.19, 0.04],
    [0, 0.18, 0.02],
  ];

/**
 * Draws both nostrils into the near skin of a beast whose nose is `open`; the farther skins keep the hollow the skull has there.
 *
 * @param {import('./hide-builder.js').HideBuilder} builder The skin they are drawn into, in metres.
 * @param {object} body
 * @param {Object<string, number[]>} body.landmarks Every bone's place in hip heights.
 * @param {{ head: import('./saurian-head.js').SaurianHead, hip: number }} body.build The beast as numbers. `head.nose.open` tells its right nostril in the
 *   head's own lengths: `at` its middle, `look` the way it opens, `r` half its length and half its breadth, `turn` how far its length is turned
 *   from level, radians, its fore end down, and `lean` how much farther from the middle that end lies than the other (0).
 * @param {(at: number[], out: number[], open?: number) => { color: number[], hide: number[] }} body.skin The hide at a point of the head, the way it
 *   faces and how open to the light it is.
 * @param {object} body.field The body's field, which says where the muzzle is.
 * @param {number} body.level 0 distant to 3 near.
 */
function beastNostrils(builder, { landmarks, build, skin, field, level }) {
  const { open } = build.head.nose;
  if (!open || level < NEAR) return;
  const { hip } = build,
    head = beastHeadFrame(hangs(landmarks), build.head),
    way = wayOn(head),
    [long, broad] = open.r.map(v => v * build.head.long);
  for (const side of [-1, 1]) {
    const out = way(side * open.look[0], open.look[1], open.look[2]),
      // along the nostril to its fore end, and across it, up to the wing
      ahead = squareTo(way(side * (open.lean ?? 0), -Math.sin(open.turn), Math.cos(open.turn)), out),
      over = cross(out, ahead).map(v => v * side * -1),
      face = way(0.3 * side, 0.3, 0.9), // its colour is asked for as the muzzle's: what faces down there is the roof of the mouth
      seat = onSkin(field, head(side * open.at[0], open.at[1], open.at[2]), out, 0),
      rows = RINGS.map(([share, high]) =>
        Array.from({ length: SIDES + 1 }, (_, i) => {
          const a = ((i % SIDES) / SIDES) * Math.PI * 2,
            wing = sstep(-0.3, 1, Math.sin(a)), // the upper lip of it is thick, and hangs a little over the opening
            x = Math.cos(a) * long * share,
            y = (Math.sin(a) * lerp(1, 0.7, sstep(1.2, 0.8, share)) - 0.2 * wing * sstep(1.3, 0.8, share)) * broad * share,
            on = onSkin(
              field,
              seat.map((v, c) => v + ahead[c] * x + over[c] * y),
              out,
              0,
            ),
            lift = high * broad * (high > 0.1 ? lerp(0.55, 1.2, wing) : 1);
          return on.map((v, c) => (v + out[c] * lift) * hip);
        }),
      );
    builder.grid(rows, {
      round: true,
      flip: side < 0,
      color: (ring, _, at) =>
        shade(
          skin(
            at.map(v => v / hip),
            face,
            openAt(
              field,
              at.map(v => v / hip),
              out,
            ),
          ).color,
          RINGS[ring][2],
        ),
      hide: ring => (ring < WITHIN ? [260 / hip, 0.4, folded(-0.35), 0.25] : [900, 0.25, HIDE.grains, 0.7]),
      bones: () => [S.head, 0, 1],
    });
  }
}

export { beastNostrils };
