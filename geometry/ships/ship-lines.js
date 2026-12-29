/**
 * A vessel's lines from her spec, as a shipwright draws them: how high her deck and rail stand, how broad she is, how deep her keel
 * lies, the frames her planks are bent round (a floor, a turn of the bilge, sides that lean in over it, hollow ends), and the run of
 * each strake from stem to stern. Her frame: middle at the origin on the waterline, bow to -z, starboard +x, in metres. Plain
 * arithmetic, for workers and the page alike.
 *
 * ```js
 * const lines = shipLines(SHIP_PRESETS.cog);
 * const [deck, half] = [lines.deck(2), lines.half(2)]; // two metres aft of her middle
 * ```
 *
 * @level part
 * @need how high a ship's deck stands and how broad she is, anywhere along her
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';

const FLOOR = 2.6, // how flat a frame's floor lies: the higher, the fuller she is low down
  FULL = 0.55, // the share a frame amidships is drawn by: under 1 it turns a round bilge, over it it is hollow
  HOLLOW_BOW = 1.55, // and at her stem, where her planks run in hollow to the water
  HOLLOW_STERN = 1.4, // at a second stem aft
  HOLLOW_TUCK = 6.5, // and before a transom, where her planks run in under it to the sternpost
  WIDEST = 0.62, // how far up her side she is broadest amidships, as a share from keel to sheer
  TUMBLEHOME = 0.055, // the share of her breadth her side draws in over that, at a decked vessel's rail
  CASTLE_LEAN = 0.5, // and a castle's wall over it: metres in to a metre up, as a share of her tumblehome
  SHEER_CURVE = 2.4, // how late her sheer sweeps up toward her ends
  CASTLE_SHEER = 0.5, // how much of that sweep the rail of a castle takes: its deck lies flatter than the wales that run up under it
  STRAKES_UNDER = 0.3, // metres of a castle's wall that always stand over her strakes, however much they sweep
  STERN_KNUCKLE = [2.5, 1.6], // metres under the after deck between which a stern's upper works lean out over the sternpost
  BOW_KNUCKLE = [1.3, 0.1], // and under the sheer at her stem
  GIRTH_STEPS = 28; // the pieces a frame is measured along in

/**
 * A spec's lines, worked out from its numbers (see `createShipKit` for what a spec holds).
 *
 * @param {object} spec - The vessel: `L` half her length, `beam` half her breadth, `draught`, `waist` (her deck's height over the
 *   water), and optionally `rail` (1.05), `fore` and `aft` (`[z, rise]` where a raised deck begins and how much higher it stands),
 *   `sheer` (`[bow, stern]` rise of the rail toward her ends), `rake` (`[bow, stern]` lean of stem and sternpost, as shares of
 *   `L`), `stern: 'pointed'` for a double-ended hull (a flat transom otherwise), and `tuck` (1), how far her planks run in under a
 *   transom to the sternpost: 0 keeps her as broad below as above; `tumble` (0.055, none in an open boat), the share of her breadth her
 *   sides draw in from where she is broadest to her rail; `overhang` (`[bow, stern]`), how far her upper works lean out over the stem
 *   and in a counter over the sternpost; and `drift` (`[z, rise]`), where the rail of her after deck steps up once more, and by how much.
 *   Metres.
 * @returns {{ L: number, deck: (z: number) => number, top: (z: number) => number, sheer: (z: number) => number, half: (z: number) => number,
 *   keel: (z: number) => number, frame: (z: number, u: number, t?: number) => number[], uAt: (z: number, y: number) => number,
 *   inner: (z: number, y: number) => number, strakes: (z: number) => (share: number) => number, rail: number, fore: number[],
 *   aft: number[], drift: number[], pointed: boolean }}
 *   deck(z) the deck's height, top(z) the rail's, sheer(z) the height of the fair line her planks run up to (the rail where no
 *   castle stands on it; under a castle it sweeps up higher than the castle's own rail does), half(z) half her breadth, keel(z) the keel's depth, frame(z, u) a point [x, y, z] of her starboard side
 *   from the keel (u 0) to the rail (u 1), uAt(z, y) the u of a height, inner(z, y) half her breadth inside her planking at a
 *   height, strakes(z) the heights at which her strakes lie on the frame at z: a function of a strake's share of the way round her
 *   side from keel (0) to sheer (1), so that every strake narrows toward her ends as her side does.
 */
function shipLines(spec) {
  const { L: halfLength, beam, draught, waist } = spec,
    rail = spec.rail ?? 1.05,
    fore = spec.fore ?? [-Infinity, 0],
    aft = spec.aft ?? [Infinity, 0],
    [bowRise, sternRise] = spec.sheer ?? [0, 0],
    [bowRake, sternRake] = spec.rake ?? [0, 0],
    [bowOver, sternOver] = spec.overhang ?? [0, 0],
    drift = spec.drift ?? [Infinity, 0],
    pointed = spec.stern === 'pointed',
    tuck = pointed ? 0 : (spec.tuck ?? 1),
    raised = z => (z < fore[0] ? fore[1] : z > aft[0] ? aft[1] : 0),
    deck = z => waist + raised(z),
    rise = z => (z < 0 ? bowRise : sternRise) * Math.pow(Math.min(1, Math.abs(z / halfLength)), SHEER_CURVE),
    top = z => deck(z) + rail + rise(z) * (raised(z) > 0 ? CASTLE_SHEER : 1) + (z > drift[0] ? drift[1] : 0),
    sheer = z => Math.min(waist + rail + rise(z), top(z) - Math.min(raised(z), STRAKES_UNDER)),
    // a full bow drawn in to the stem; a stern that narrows to a flat transom, or to a second stem
    half = z => {
      const t = z / halfLength;
      if (t < 0) return beam * Math.pow(Math.max(0, 1 - Math.pow(-t, 2.3)), 0.72);
      return pointed ? beam * Math.pow(Math.max(0, 1 - Math.pow(t, 2.1)), 0.7) : beam * (1 - 0.4 * t * t * t);
    },
    keelRise = pointed ? 0.8 : lerp(0.25, 0.08, tuck), // a sternpost stands at the keel's full depth
    keel = z => -draught * (1 - sstep(0.72, 1, -z / halfLength) * 0.9) * (1 - keelRise * sstep(0.6, 1, z / halfLength)),
    toBow = z => sstep(0.35, 1, -z / halfLength),
    toStern = z => sstep(0.3, 1, z / halfLength),
    tumble = spec.open ? 0 : (spec.tumble ?? TUMBLEHOME),
    // the breadth of the frame at z at a share of its height from keel to sheer (over 1 in a castle's side), as a share of half(z)
    section = (z, share) => {
      const bow = toBow(z),
        stern = toStern(z),
        widest = lerp(spec.open ? 0.9 : WIDEST, 1, Math.max(bow, stern * (pointed ? 1 : 0.7))),
        aftHollow = pointed ? HOLLOW_STERN * stern : (HOLLOW_TUCK - FULL) * tuck * stern * stern,
        power = FULL + (HOLLOW_BOW - FULL) * bow + aftHollow,
        below = Math.pow(1 - Math.pow(1 - clamp(share / widest, 0, 1), FLOOR), power),
        over = clamp((share - widest) / (1.001 - widest), 0, 1);
      return below * (1 - tumble * (1 - bow) * over * Math.sqrt(over));
    },
    shareAt = (z, y) => (y - keel(z)) / (sheer(z) - keel(z)),
    // the stem leans forward and the sternpost aft as they rise, to their full rake at the rail of each end
    lean = (z, y) => {
      const end = z < 0 ? -halfLength : halfLength,
        up = Math.max(0, (y - keel(z)) / (top(end) - keel(z)));
      return z < 0
        ? -sstep(0.55, 1, -z / halfLength) *
            (bowRake * halfLength * up * up + bowOver * sstep(sheer(end) - BOW_KNUCKLE[0], sheer(end) - BOW_KNUCKLE[1], y))
        : sstep(0.7, 1, z / halfLength) *
            (sternRake * halfLength * up * up + sternOver * sstep(deck(end) - STERN_KNUCKLE[0], deck(end) - STERN_KNUCKLE[1], y));
    },
    // over the sheer a castle's wall goes on leaning in as her side does, but straight
    wallIn = (z, y) => (raised(z) > 0 ? Math.max(0, y - sheer(z)) * tumble * CASTLE_LEAN * (1 - toBow(z)) : 0),
    frame = (z, u, t = top(z)) => {
      const y = lerp(keel(z), t, u);
      return [half(z) * section(z, shareAt(z, y)) - wallIn(z, y), y, z + lean(z, y)];
    },
    uAt = (z, y) => clamp((y - keel(z)) / (top(z) - keel(z)), 0, 1),
    inner = (z, y) => Math.max(0, frame(z, uAt(z, y))[0] - 0.07),
    strakes = z => {
      const [low, high, breadth] = [keel(z), sheer(z), half(z)],
        round = [0];
      let before = 0;
      for (let i = 1; i <= GIRTH_STEPS; i++) {
        const out = breadth * section(z, i / GIRTH_STEPS);
        round.push(round[i - 1] + Math.hypot(out - before, (high - low) / GIRTH_STEPS));
        before = out;
      }
      return share => {
        const along = clamp(share, 0, 1) * round[GIRTH_STEPS];
        let i = 1;
        while (i < GIRTH_STEPS && round[i] < along) i++;
        return lerp(low, high, (i - 1 + (along - round[i - 1]) / (round[i] - round[i - 1] || 1)) / GIRTH_STEPS);
      };
    };
  return { L: halfLength, deck, top, sheer, half, keel, frame, uAt, inner, strakes, rail, fore, aft, drift, pointed };
}

/**
 * The stations a hull's shell is drawn through: closer together toward her ends, where her side turns, and doubled where a deck
 * steps so the rail steps with it.
 *
 * @param {ReturnType<typeof shipLines>} lines - Her lines.
 * @param {number} count - Spans between the stations.
 * @returns {number[]} Station z values, metres, in order bow to stern.
 */
function stations(lines, count) {
  const { L } = lines,
    places = [];
  for (let i = 0; i <= count; i++) {
    const even = (i / count) * 2 - 1;
    places.push(L * lerp(even, Math.sin((even * Math.PI) / 2), 0.55));
  }
  for (const edge of [lines.fore[0], lines.aft[0], lines.drift[0]]) if (Math.abs(edge) < L * 0.95) places.push(edge - 0.002, edge + 0.002);
  return places.sort((a, b) => a - b);
}

export { shipLines, stations as shipStations };
