/**
 * What stands where a side drive leaves a street of today: the moulded cabin its guard sits in, brought whole on a lorry, the flexible posts that keep a mouth free, and the guide sign of those behind it. The guard house that is
 * built on the spot is `guardHouse` (guard-house.js), the barrier `boom` (parking-boom.js), the cones `cones`. Each is a fitting, made by its name with `buildFitting` (street-fittings.js). Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { DRIVE_THINGS } from 'roamwright/geometry/towns/drive-things.js';
 *
 * const faces = new CityFaces();
 * DRIVE_THINGS.guardCabin(faces, { text: 'SECURITY', door: 1.9 }); // its door stands open
 * // or by its name, where it stands: buildFitting(faces, { kind: 'flexPosts', x: 6, y: 0, z: 0, ax: 1, az: 0, pick: 0.5, count: 5, apart: 1.5 });
 * ```
 *
 * @level part
 * @need a prefabricated security cabin at a side gate, red and white flexible posts along a kerb, a guide pylon at an entrance
 * @module
 */
import { softBox } from '../builder/city-soft.js';
import { GLOSS, SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { rectangleCorners } from '../../math/plane/rectangles.js';
import { roundOutline } from '../ground/basin.js';
import { boomSolids } from './parking-boom.js';
import { layWriting, textWidth } from './sign-letters.js';

const SKID = 0.12, // metres of the feet it was set down on
  STEEL = 0x3b3e40,
  INSIDE = 0x30312f, // the dark behind an open door
  FOOTING = 0x8d8a84,
  RUBBER = 0x26282a;

/** Fittings, each `(faces, row)` in the frame that is set, metres and sRGB colours. */
export const DRIVE_THINGS = Object.freeze({
  /**
   * A cabin of moulded shells: soft corners, a rib round its middle, a window over the whole front and one in either side, the word under the front one.
   * @param {import('../builder/city-surface.js').CityFaces} faces
   * @param {object} [row]
   * @param {number} [row.wide=2.5] @param {number} [row.deep=1.7] @param {number} [row.high=2.4] Over its feet.
   * @param {number} [row.round=0.16] How far its corners are rounded. @param {number} [row.colour=0xeeefec] @param {number} [row.wear=0.35] 0 to 1.
   * @param {number[]} [row.window=[1.12, 1.86]] The sill and the head of its windows, over its floor. @param {number} [row.glass=0x2b3436] @param {number} [row.frame=0xd9dbd8]
   * @param {string} [row.text] What is lettered on its front. @param {number} [row.ink=0x24282b] @param {number} [row.letters=0.15] How high the letters are.
   * @param {number | null} [row.door=0] The door in its left side as one faces it: how far it stands open, radians; null for none there.
   */
  guardCabin(faces, form = {}) {
    const { wide = 2.5, deep = 1.7, high = 2.4, round = 0.16, colour = 0xeeefec, wear = 0.35, door = 0 } = form,
      { window: [sill, head] = [1.12, 1.86], glass = 0x2b3436, frame = 0xd9dbd8, text = '', ink = 0x24282b, letters = 0.15 } = form,
      [half, front] = [wide / 2, deep / 2],
      top = SKID + high,
      shell = () => faces.use(SURFACE.paint, C(colour), wear);
    faces.use(SURFACE.metal, C(STEEL), 0.6);
    for (const u of [-half + 0.35, half - 0.35])
      faces.slab([u - 0.06, u + 0.06], [-0.15, SKID + 0.02], [-front + 0.08, front - 0.08], SIDE.all);
    shell();
    softBox(faces, { wide, deep, from: SKID, to: top, round, lip: 0.1, under: true, steps: 5 });
    // the shells meet in a rib, and the roof stands out a little over both
    softBox(faces, {
      wide: wide + 0.05,
      deep: deep + 0.05,
      from: SKID + sill - 0.16,
      to: SKID + sill - 0.08,
      round,
      lip: 0.02,
      under: true,
      steps: 5,
    });
    softBox(faces, {
      wide: wide + 0.09,
      deep: deep + 0.09,
      from: top - 0.2,
      to: top + 0.02,
      round: round + 0.02,
      lip: 0.07,
      under: true,
      steps: 5,
    });
    const pane = (from, to, lay, bars) => {
        faces.use(SURFACE.paint, C(frame), 0.3);
        lay([from - 0.05, to + 0.05], [SKID + sill - 0.05, SKID + head + 0.05], [0, 0.018]);
        faces.use(SURFACE.metal, C(glass), 0.05, GLOSS);
        const step = (to - from) / bars;
        for (let i = 0; i < bars; i++)
          lay([from + i * step + 0.02, from + (i + 1) * step - 0.02], [SKID + sill, SKID + head], [0.018, 0.026]);
      },
      onFront = (u, v, [a, b]) => faces.slab(u, v, [front + a, front + b], SIDE.all - SIDE.back),
      onSide =
        way =>
        (out, v, [a, b]) =>
          faces.slab(way > 0 ? [half + a, half + b] : [-half - b, -half - a], v, out, SIDE.all);
    pane(-half + round + 0.14, half - round - 0.14, onFront, 2);
    pane(-front + round + 0.12, front - round - 0.12, onSide(1), 1);
    if (text) {
      const long = textWidth(text) * letters;
      faces.use(SURFACE.paint, C(ink), 0.3);
      layWriting(faces, text, { u: -long / 2, v: SKID + sill - 0.45, high: letters, out: front + 0.006 });
    }
    if (door === null) return;
    const [from, to] = [-front + round, Math.min(front - round, -front + round + 0.74)],
      [low, over] = [SKID + 0.08, top - 0.3];
    if (door > 0) {
      faces.use(SURFACE.paint, C(INSIDE), 0.6);
      onSide(-1)([from, to], [low, over], [0, 0.012]); // the dark inside
    }
    // It hangs at the back: shut it lies along the side, open it stands out from it.
    const leaf = to - from,
      [across, along] = [Math.sin(door), Math.cos(door)],
      at = (d, v, thick) => [-half - 0.02 - across * d - along * thick, v, from + along * d - across * thick],
      board = (d0, d1, v0, v1, t0, t1) => {
        faces.face([at(d0, v0, t1), at(d1, v0, t1), at(d0, v1, t1), at(d1, v1, t1)]);
        faces.face([at(d1, v0, t0), at(d0, v0, t0), at(d1, v1, t0), at(d0, v1, t0)]);
        faces.face([at(d1, v0, t1), at(d1, v0, t0), at(d1, v1, t1), at(d1, v1, t0)]);
        faces.face([at(d0, v1, t1), at(d1, v1, t1), at(d0, v1, t0), at(d1, v1, t0)]);
      };
    shell();
    board(0, leaf, low, over, 0, 0.035);
    faces.use(SURFACE.metal, C(glass), 0.05, GLOSS);
    board(0.12, leaf - 0.12, SKID + sill, SKID + head, -0.004, 0.039);
    faces.use(SURFACE.metal, C(STEEL), 0.3);
    board(leaf - 0.1, leaf - 0.05, SKID + 1, SKID + 1.04, -0.03, 0.065);
  },
  /**
   * The guide sign at an entrance: a broad stem that is read along the road, a long head standing out from it to the left with a round end, and the panels of the houses behind it under one another.
   * @param {import('../builder/city-surface.js').CityFaces} faces
   * @param {object} [row]
   * @param {number} [row.high=6] @param {number} [row.wide=1.4] The stem, metres. @param {number} [row.deep=0.42] @param {number} [row.colour=0xf0f0ed] @param {number} [row.wear=0.25] 0 to 1.
   * @param {number[]} [row.head=[2.3, 1.25]] How far the head stands out from the stem and how high it is. @param {string} [row.text] The mark at its free end. @param {number} [row.ink=0xc2453f]
   * @param {number} [row.panels=4] @param {number} [row.panel=0xdfe1e0] The panels' colour.
   */
  guidePylon(faces, form = {}) {
    const { high = 6, wide = 1.4, deep = 0.42, colour = 0xf0f0ed, wear = 0.25, head: [out, tall] = [2.3, 1.25] } = form,
      { text = '', ink = 0xc2453f, panels = 4, panel = 0xdfe1e0 } = form,
      [half, front] = [wide / 2, deep / 2],
      [low, over] = [high - 0.35 - tall, high - 0.35],
      [bend, thick, end] = [Math.min(0.3, tall / 3), front * 0.86, -half - out];
    faces.use(SURFACE.concrete, C(FOOTING), 0.6);
    faces.slab([-half - 0.12, half + 0.12], [-0.3, 0.06], [-front - 0.12, front + 0.12], SIDE.all);
    faces.use(SURFACE.paint, C(colour), wear);
    softBox(faces, { wide, deep, from: 0.06, to: high, round: 0.03 });
    faces.slab([end + bend, -half], [low, over], [-thick, thick], SIDE.all - SIDE.left - SIDE.right);
    // its round end, in upright strips from the tip inwards
    const steps = 6,
      strip = Array.from({ length: steps + 1 }, (_, i) => {
        const angle = (i / steps) * (Math.PI / 2);
        return [end + bend - Math.cos(angle) * bend, Math.sin(angle) * bend];
      });
    faces.slab([end, end], [low + bend, over - bend], [-thick, thick], SIDE.left);
    for (let i = 0; i < steps; i++) {
      const [[u0, r0], [u1, r1]] = [strip[i], strip[i + 1]],
        [foot0, foot1, top0, top1] = [low + bend - r0, low + bend - r1, over - bend + r0, over - bend + r1];
      faces.face([[u0, foot0, thick], [u1, foot1, thick], [u0, top0, thick], [u1, top1, thick]]); // prettier-ignore
      faces.face([[u1, foot1, -thick], [u0, foot0, -thick], [u1, top1, -thick], [u0, top0, -thick]]); // prettier-ignore
      faces.face([[u0, top0, thick], [u1, top1, thick], [u0, top0, -thick], [u1, top1, -thick]]); // prettier-ignore
      faces.face([[u0, foot0, -thick], [u1, foot1, -thick], [u0, foot0, thick], [u1, foot1, thick]]); // prettier-ignore
    }
    if (text) {
      const letters = tall * 0.56;
      faces.use(SURFACE.paint, C(ink), 0.3);
      layWriting(faces, text, { u: end + 0.36, v: low + (tall - letters) / 2, high: letters, out: thick + 0.006 });
    }
    const room = (low - 1.5) / Math.max(panels, 1);
    faces.use(SURFACE.paint, C(panel), 0.3);
    for (let i = 0; i < panels; i++)
      for (const lies of [[front, front + 0.012], [-front - 0.012, -front]]) // prettier-ignore
        faces.slab([-half + 0.16, half - 0.16], [1.4 + i * room, 1.4 + (i + 1) * room - 0.12], lies, SIDE.all);
  },
  /**
   * One of the stone posts beside a gate, a flat cap on it.
   * @param {import('../builder/city-surface.js').CityFaces} faces
   * @param {object} [row]
   * @param {number} [row.high=1.25] To its cap, metres. @param {number} [row.thick=0.48] @param {string} [row.surface='stone'] A name of `SURFACE`. @param {number} [row.colour=0xc9c0ae]
   * @param {number} [row.wear=0.5] 0 to 1. @param {number} [row.cap=0.09] How high its cap is. @param {number} [row.capColour=0xb9b2a4]
   */
  gatePost(faces, { high = 1.25, thick = 0.48, surface = 'stone', colour = 0xc9c0ae, wear = 0.5, cap = 0.09, capColour = 0xb9b2a4 } = {}) {
    faces.use(SURFACE[surface], C(colour), wear);
    softBox(faces, { wide: thick, deep: thick, from: -0.4, to: high, round: 0.02 });
    faces.use(SURFACE[surface], C(capColour), wear);
    softBox(faces, { wide: thick + 0.1, deep: thick + 0.1, from: high, to: high + cap, round: 0.025, under: true });
  },
  /**
   * A row of posts that give way to a wheel: a broad foot screwed to the asphalt, a round red stem with white bands.
   * @param {import('../builder/city-surface.js').CityFaces} faces
   * @param {object} [row]
   * @param {number} [row.count=1] @param {number} [row.apart=1.5] Metres from one to the next, the row's middle where the thing stands.
   * @param {number} [row.high=0.75] @param {number} [row.thick=0.04] Half of a stem. @param {number} [row.colour=0xc8402f] @param {number} [row.band=0xe9e6df] @param {number} [row.bands=2]
   * @param {number} [row.wear=0.45] 0 to 1. @param {number} [row.pick=0.5] Which of them lean a little, 0 to 1.
   */
  flexPosts(
    faces,
    { count = 1, apart = 1.5, high = 0.75, thick = 0.04, colour = 0xc8402f, band = 0xe9e6df, bands = 2, wear = 0.45, pick = 0.5 } = {},
  ) {
    for (let i = 0; i < count; i++) {
      const u = (i - (count - 1) / 2) * apart,
        lean = Math.sin((i + 1) * 12.9 + pick * 78.2) * 0.05, // metres at its head: each has been run over
        point = share => [u + lean * share * share, high * share, lean * 0.6 * share * share];
      faces.use(SURFACE.paint, C(RUBBER), 0.6);
      faces.turned([u, 0, 0], [[0.11, 0], [0.1, 0.03], [thick * 1.2, 0.055], [thick, 0.06]]); // prettier-ignore
      const stops = [0.06, ...Array.from({ length: bands * 2 }, (_, k) => 0.5 + (0.44 * k) / (bands * 2 - 1)), 1];
      for (let k = 0; k + 1 < stops.length; k++) {
        faces.use(SURFACE.paint, C(k % 2 ? band : colour), wear);
        const [a, b] = [point(stops[k]), point(stops[k + 1])];
        faces.drum([(a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2], b[1] - a[1], [thick, thick], { capped: k + 2 === stops.length });
      }
    }
  },
});

/**
 * Stands the things of a gate and tells what one cannot walk through: what its row's `solid` says, and of a barrier without one its cabinet and its arm.
 *
 * @param {object[]} rows Rows of `buildFitting`; `solid` is half its breadth, half its depth and its height, metres, where it stops one.
 * @param {(row: object) => object} stand Stands one and gives it back with its height, as `standFitting` does.
 * @returns {{ points: number[][], y0: number, y1: number }[]}
 */
export const standWithSolids = (rows, stand) =>
  rows.flatMap(({ solid, ...row }) => {
    const stood = stand(row);
    if (!solid) return row.kind === 'boom' ? boomSolids(stood) : [];
    const [wide, deep, high] = solid,
      points = rectangleCorners(stood.x, stood.z, wide * 2, deep * 2, Math.atan2(-row.az, row.ax));
    return [{ points, y0: stood.y - 0.5, y1: stood.y + high }];
  });

/**
 * Where nothing may be planted, so that the things of a gate have room and who drives in sees them.
 *
 * @param {object[]} rows As {@link standWithSolids} takes them; what stops nobody needs no room. @param {number} [room=4] Metres round each, unless its row has a `room` of its own.
 * @returns {number[][][]} Outlines `[x, z]`, that of a barrier round its whole arm.
 */
export const roomAround = (rows, room = 4) =>
  rows
    .filter(({ kind, solid }) => solid || kind === 'boom')
    .map(({ x, z, ax, az, long = 0, room: own = room }) => roundOutline(x + (ax * long) / 2, z + (az * long) / 2, long / 2 + own));
