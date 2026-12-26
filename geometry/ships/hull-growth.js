/**
 * What the sea has set on a hull: shells in clusters along the waterline, each a small cone with its mouth open, turned as the planks under it
 * turn. They follow a ship's lines, so that they sit on her whatever her shape.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { hullShells } from 'roamwright/geometry/ships/hull-growth.js';
 * import { shipLines } from 'roamwright/geometry/ships/ship-lines.js';
 *
 * const into = new GeometryBuilder(), lines = shipLines({ L: 16, beam: 3.8, draught: 2.4, waist: 2 });
 * hullShells(into, { lines, clusters: 60, along: [-11, 11], up: [-1, 0.4] });
 * ```
 *
 * @level part
 * @need barnacles, mussels or other growth on the hull of a ship that has long been at sea
 * @module
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { dim } from '../../math/numbers/color.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { within } from '../props/craft.js';
import { writeShared } from '../props/shared-corners.js';

const FRONT = new Vector3(0, 0, 1),
  // from its foot to its mouth and down into it: how wide, how far out, how bright
  RINGS = [
    [1, 0, 0.72],
    [0.62, 0.62, 1.12],
    [0.5, 0.6, 0.9],
    [0.36, 0.2, 0.2],
  ];

/** Barnacles in clusters on both sides of a hull, thickest where the sea reaches her most; each lies as the plank under it does. No joints. */
export const hullShells = definePart(
  'hullShells',
  {
    lines: [null], // the ship's own, of `shipLines`: `ship.lines` of what `ship-meshes.js` makes
    clusters: [70, 1, 4000], // on each side
    each: [9, 1, 100],
    along: [[-11, 11]], // from where to where, metres, the bow to -z
    up: [[-1, 0.4]], // and between which heights over the water
    thick: [null], // where they stand thickest, if anywhere: `{ side: -1, at: 4.6, wide: 4.3, share: 0.46 }`
    spread: [0.41, 0.02, 4, 'm'], // across a cluster
    wide: [[0.037, 0.104]], // the least and the largest, metres across
    shell: [0xa18f73],
    pale: [0xd4c3a3], // every fourth
  },
  (into, own) => {
    const { lines, clusters, each, along, up, thick, spread, wide, shell, pale, detail, seed } = own;
    if (!lines) throw new Error('Shells need the `lines` of the hull they sit on');
    const chance = mulberry32(seed),
      sides = [7, 5, 4][detail],
      rings = RINGS.slice(0, detail > 1 ? 2 : 4),
      out = new Vector3(),
      turn = new Quaternion(),
      spot = new Vector3(),
      frame = new Matrix4(),
      side = (z, y) => lines.frame(z, lines.uAt(z, y));
    within(into, 'rock', own, builder => {
      for (const hand of [-1, 1])
        for (let i = 0; i < clusters; i++) {
          const gathered = thick?.side === hand && i < clusters * thick.share,
            z0 = gathered ? thick.at + (chance() - 0.5) * thick.wide : lerp(...along, chance()),
            y0 = lerp(...up, chance());
          for (let k = 0; k < each; k++) {
            const z = z0 + spread * (chance() - 0.5),
              y = y0 + spread * 0.7 * (chance() - 0.5),
              here = side(z, y),
              ahead = side(z + 0.1, y),
              above = side(z, y + 0.1),
              size = lerp(...wide, chance()) / 2,
              corners = [],
              triangles = [];
            // the plank's own way out, by two steps along it
            out.set(above[1] - here[1], here[0] - above[0], (here[0] - ahead[0]) * 1).normalize();
            turn.setFromUnitVectors(FRONT, out.set(out.x * hand, out.y, out.z).normalize());
            frame.compose(spot.set(hand * here[0], here[1], here[2]), turn, new Vector3(size, size, size));
            rings.forEach(([round, high, bright], ring) => {
              for (let j = 0; j < sides; j++) {
                const a = ((j + (ring % 2) * 0.5) / sides) * TAU,
                  rough = round * (1 + 0.16 * Math.sin(a * 3 + k));
                spot.set(Math.sin(a) * rough, Math.cos(a) * rough, high * 1.3).applyMatrix4(frame);
                out
                  .set(Math.sin(a) * 0.8, Math.cos(a) * 0.8, ring > 1 ? 0.3 : 0.6)
                  .applyQuaternion(turn)
                  .normalize();
                corners.push([spot.x, spot.y, spot.z, out.x, out.y, out.z, bright]);
                if (!ring) continue;
                const next = (j + 1) % sides,
                  [p, q] = [(ring - 1) * sides + j, (ring - 1) * sides + next];
                triangles.push(p, ring * sides + next, q, p, ring * sides + j, ring * sides + next);
              }
            });
            writeShared(builder, corners, triangles, dim(C(k % 4 ? shell : pale), 0.82 + 0.36 * chance()));
          }
        }
    });
    return {};
  },
);
