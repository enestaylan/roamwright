/**
 * How a long bridge comes down to its banks: at each end a causeway with its parapets, falling from the bridge's deck to the ground, and the abutment it
 * lands on, with wing walls splayed into the bank. For a bridge of `buildArcadeBridge` or any other on such a frame; and the decks a visitor walks on
 * over all of it. Worker-safe.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
 * import { buildArcadeBridge } from 'roamwright/geometry/towns/arcade-bridge.js';
 * import { bridgeDecks, buildBridgeLandings } from 'roamwright/geometry/towns/bridge-landings.js';
 *
 * const stone = new GeometryBuilder(),
 *   ground = (x, z) => Math.min(0, Math.abs(x) - 40) * 0.1,
 *   frame = { x: 0, z: 0, y: 5, len: 80, w: 4, dx: 1, dz: 0 };
 * buildArcadeBridge(stone, { ...frame, px: 0, pz: 1, rot: 0 }, { ground, spans: 5 });
 * buildBridgeLandings(stone, frame, { ground, ramp: 30 });
 * console.log(bridgeDecks(frame, { ground, ramp: 30 }).length); // 3: the span and the two causeways
 * ```
 *
 * @level part
 * @need the ends of a long bridge, down to its banks
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { C, TRS, box } from '../builder/primitives.js';

const FLUSH = 0.4, // metres: a deck no higher than this over the bank needs no causeway
  STEP = 0.6, // metres of a causeway to each of its blocks, so that its top reads as a slope
  PARAPET = { high: 0.95, thick: 0.5 },
  PAVING = 0.12, // metres thick
  WINGS = { blocks: 4, long: 1.5, splay: 0.6, thick: 0.6, falls: 0.45 };

/**
 * @typedef {object} BridgeFrame
 * @property {number} x The middle of its span, metres.
 * @property {number} z
 * @property {number} y Its deck's height.
 * @property {number} len How long its span is.
 * @property {number} w Half as wide as it is.
 * @property {number} dx The way it runs, as a unit vector.
 * @property {number} dz
 */

/**
 * The decks over a bridge: its span, and the causeway at each end where the deck stands over the bank.
 *
 * @param {BridgeFrame} frame
 * @param {object} o
 * @param {(x: number, z: number) => number} o.ground The ground's height at a place.
 * @param {number} o.ramp Metres of a causeway over the ground.
 * @param {string} [o.surface='stone'] What a step on them sounds of.
 * @returns {object[]} `{ surface, x, z, hx, hz, c, s, y, k }`, the span's first: `hx` half as wide, `hz` half as long, `k` how it falls to the metre.
 */
export function bridgeDecks(frame, { ground, ramp, surface = 'stone' }) {
  const { x, z, y, len, w, dx, dz } = frame;
  const causeways = [-1, 1].map(side => {
    const at = out => [x + dx * side * out, z + dz * side * out],
      foot = ground(...at(len / 2 + ramp)),
      [middleX, middleZ] = at((len + ramp) / 2);
    if (y - foot < FLUSH) return null;
    return { surface, x: middleX, z: middleZ, hx: w, hz: ramp / 2, c: dz * side, s: dx * side, y: (y + foot) / 2, k: (foot - y) / ramp };
  });
  return [{ surface, x, z, hx: w, hz: len / 2, c: dz, s: dx, y }, ...causeways.filter(Boolean)];
}

/**
 * Lays the paving of the span and builds both landings.
 *
 * @param {import('../builder/builder.js').GB} builder Takes the stone.
 * @param {BridgeFrame} frame
 * @param {object} o
 * @param {(x: number, z: number) => number} [o.ground] The ground's height at a place; level at 0, if not said.
 * @param {number} [o.ramp=24] Metres of a causeway over the ground.
 * @param {number} [o.stone=0xb8a684] sRGB.
 * @param {number} [o.paving=0x9a8b74] The roadway's, worn darker, sRGB.
 * @param {() => number} [o.random] Deterministic random numbers in [0, 1).
 */
export function buildBridgeLandings(
  builder,
  frame,
  { ground = () => 0, ramp = 24, stone = 0xb8a684, paving: worn = 0x9a8b74, random = mulberry32(1) } = {},
) {
  const { x, z, y, len, w: half, dx, dz } = frame,
    rot = Math.atan2(-dz, dx),
    paving = C(worn, 0.04, random),
    lay = (at, under, top, long, deep, color, turn = rot) =>
      builder.add(box, color, TRS(at[0], under, at[1], long, top - under, deep, turn)),
    pave = (at, top, long) => lay(at, top - PAVING / 2, top + PAVING / 2, long, half * 2 - 0.4, paving);
  pave([x, z], y, len);
  for (const side of [-1, 1]) {
    // so far out along the bridge, and aside from its middle
    const place = (out, aside = 0) => [x + dx * side * out - dz * aside, z + dz * side * out + dx * aside],
      foot = ground(...place(len / 2 + ramp)),
      run = y - foot < FLUSH ? 0 : ramp,
      steps = Math.ceil(run / STEP),
      long = run / steps + 0.05;
    for (let i = 0; i < steps; i++) {
      const share = (i + 0.5) / steps,
        out = len / 2 + run * share,
        at = place(out),
        top = y + (foot - y) * share;
      lay(at, Math.min(ground(...at), top) - 1, top, long, half * 2 + 1, C(stone, 0.05, random));
      pave(at, top, long + 0.04); // a nose over the step below
      for (const edge of [-1, 1])
        lay(place(out, edge * (half + PARAPET.thick / 2)), top, top + PARAPET.high, long, PARAPET.thick, C(stone, 0.04, random));
    }
    const out = len / 2 + run + 1.4,
      abutment = place(out),
      top = run ? foot : y;
    lay(abutment, Math.min(ground(...abutment) - 1.6, top - 1), top + 0.15, 2.8, half * 2 + 2.2, C(stone, 0.05, random));
    for (const edge of [-1, 1]) {
      const [ahead, aside] = [Math.cos(WINGS.splay), Math.sin(WINGS.splay)],
        turn = Math.atan2(-(dz * side * ahead + dx * edge * aside), dx * side * ahead - dz * edge * aside);
      for (let i = 0; i < WINGS.blocks; i++) {
        const far = 1.4 + i * WINGS.long,
          at = place(out + ahead * far, edge * (half + 1.1 + aside * far)),
          under = ground(...at);
        lay(
          at,
          under - 1.2,
          Math.max(under + 0.25, top + 0.95 - i * WINGS.falls),
          WINGS.long + 0.1,
          WINGS.thick,
          C(stone, 0.05, random),
          turn,
        );
      }
    }
  }
}
