/**
 * Ground that people raised or dug, laid over a land's own height: flat-topped mounds of old settlements (tels), which may
 * have a cliff on one side; barrows, cones of heaped earth; the bank a road is carried on, with a ditch down each side and
 * a flat-topped dyke beyond it; shallow hollows; and quarried pits cut in benches, with a ramp out and cuts driven into
 * their walls. Plain arithmetic over seeded noise, the same on a page and in a worker.
 *
 * A land hands its earthworks over once ({@link Earthworks.layOut}) and then asks the height at each point of its bake
 * ({@link Earthworks.heightAt}); what the earthworks made of the place is left in {@link Earthworks.work} for the land's
 * colours. The finer meshes laid over them are `land-ditches.js` and `land-mound-faces.js`.
 *
 * ```js
 * const { fbm, vnoise } = createNoise(7),
 *   earthworks = createEarthworks({ fbm, vnoise });
 * earthworks.layOut({ tels: [{ x: 0, z: 0, r: 90, h: 14 }] }, () => 20);
 * earthworks.heightAt(0, 0, 20); // the ground of twenty metres with the mound on it
 * ```
 *
 * @level part
 * @need a mound of old settlements, a barrow, a banked road or a quarry on a land's ground
 * @module
 */

import { spacedCurve } from '../../math/plane/curve.js';
import { wrapRadians } from '../../math/numbers/periodic.js';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { nearestPathPoint, pathBox } from '../ground/path-field.js';

/**
 * A mound. A `'tel'` is flat-topped, its top level at the ground under its middle lifted by `h`; any other kind is a barrow.
 * @typedef {object} Mound
 * @property {string} kind - `'tel'`, or anything else for a barrow.
 * @property {number} x - World X of its middle.
 * @property {number} z - World Z of its middle.
 * @property {number} r - Radius in metres.
 * @property {number} h - Height in metres.
 * @property {number} [cliff] - A tel's cliff side, as a bearing in radians (`atan2(dz, dx)` from its middle); none when omitted.
 * @property {boolean} [turfed] - A tel grassed over its top and flanks (`work.turf`) instead of blown bare (`work.bare`): a hill, not a heap of debris. Its turf passes `barrowTurf` on the upper slopes, to 1 at the top.
 */

/**
 * A hollow: a shallow dip to `floor`, or with `benches` a quarried pit.
 * @typedef {object} Hollow
 * @property {number} x - World X of its middle.
 * @property {number} z - World Z of its middle.
 * @property {number} rx - Radius along X in metres.
 * @property {number} rz - Radius along Z in metres.
 * @property {number} floor - Height of its floor.
 * @property {number} [benches] - A pit's steps from floor to rim.
 * @property {number} [bench] - Height of each step in metres.
 * @property {number} [inner] - The share of its radii its level floor takes.
 * @property {{ dir: [number, number], half: number, slope: number, head?: number, yard?: number }} [ramp] - A cutting that
 * climbs out along the unit bearing `dir`, `half` its road's half width, rising `slope` metres a metre, to a levelled yard
 * `yard` metres across at `head` metres from the pit's middle.
 * @property {{ id: string, from: [number, number], dir: [number, number], half: number, floor: number }[]} [cuts] - Level
 * cuts driven into the wall from `from` along `dir`.
 */

/**
 * A road carried on a bank.
 * @typedef {object} BankedRoad
 * @property {[number, number][]} pts - Its line, as X/Z points.
 * @property {number} w - Width of the road in metres.
 * @property {number} bank - Height of the bank over the ground in metres.
 * @property {number} [ditch] - Depth in metres of a ditch down each side; none when omitted.
 * @property {number} [dyke] - Height in metres of the dyke beyond each ditch.
 */

/**
 * The shape of the earthworks, in metres unless said. Pass any of these to {@link createEarthworks} to change it.
 */
export const EARTHWORK_SHAPE = {
  /** The level top of a road's bank runs this far past the road's edge. */
  bankShoulder: 2.5,
  /** A bank's side comes down to the ground over this many metres. */
  bankSlope: 13,
  /** A bank sinks to the ground over this stretch at either end. */
  bankEnds: 70,
  /** How far from a bank without ditches its shape is asked for. */
  bankReach: 40,
  /** The most a barrow's flank is turfed, 0 to 1. */
  barrowTurf: 0.75,
  /** Past the road's edge its kerb reaches: the paving ends there, and the bank's top is turf beyond it. */
  kerbOut: 0.5,
  /** The bank's side down into a ditch, and the ditch's far side up to the dyke's top. */
  ditchSide: 3.5,
  /** The ditch's level floor. */
  ditchFloor: 3,
  /** The dyke's flat top. */
  dykeTop: 7,
  /** The dyke's outer side down to the plain. */
  dykeFoot: 7,
  /** From either end of the road, where the ditches and dykes begin to rise out of the plain and where they are whole. */
  ditchEnds: [20, 90],
  /** How far a pit's wall wanders in and out, as a share of its radius. */
  pitRagged: 0.1,
  /** The share of each bench's run its face takes, from foot to brow. */
  pitFace: [0.5, 0.92],
  /** A bench's top this far under the ground's level (shares of a bench's height) is the ground's, and this far kept. */
  lastShelf: [0.35, 0.6],
  /** Over which a ramp's cutting opens out from its road to the wall it is cut through. */
  rampSide: 9,
  /** The ground is at a cut's level from this far out on the floor, */
  cutOut: 22,
  /** to this far in from its mouth, */
  cutIn: 15,
  /** and this far past its sides; */
  cutSide: 9,
  /** it rises to the wall again over this much beyond those. */
  cutEase: 4,
  /** A cut's mouth opens where the wall has risen this share of a bench. */
  cutMouth: 0.45,
  /** A cut's way in is walked this far at a time to find its mouth. */
  cutStep: 0.5,
  /** On its cliff side a tel's top ends at this share of its radius; its face comes down to the plain at the radius. */
  face: 0.94,
  /** A tel's face is steepest at the brow: s of the way up from the foot it has risen s to this power. */
  faceCurve: 1.6,
};

/**
 * @typedef {object} Earthworks
 * @property {(land: { mounds?: Mound[], hollows?: Hollow[], roads?: BankedRoad[], trenches?: import("../towns/passage-path.js").PassagePlan[] }, base: (x: number, z: number) => number) => void} layOut -
 * Takes a land's earthworks; `base` is the height of the ground without them. Roads without a `bank` are left out.
 * @property {(x: number, z: number, h: number) => number} heightAt - The ground at a place with the earthworks on it, `h` the ground without them. Fills `work`.
 * @property {{ paved: number, turf: number, bare: number, tel: number, cut: number, ditch: number }} work - What the earthworks
 * made of the place last asked about, each 0 to 1: a road's paved top, a turfed flank, ground blown bare, a tel's heaped
 * debris, quarried rock, the damp floor of a road's ditch.
 * @property {{ rise: number, share: number }} heap - Of the tel last asked about: how far up it the place lies, with (`share`) and without (`rise`) the rubble at its cliff's foot.
 * @property {() => object[]} mounds - The mounds laid out, each tel with the level of its `top`.
 * @property {() => object[]} ditchedBanks - The banked roads laid out that have ditches.
 * @property {(bank: object, at: number, d: number, h: number) => number} bankHeight - The ground of a bank `d` metres from its middle, `at` of the way along its line (in its points), over ground of height `h`.
 * @property {(bank: object, at: number) => number} plainAt - The level of the plain under a bank, evened out.
 * @property {(road: BankedRoad) => (number | null)} dykeMiddle - Metres from a road's middle to the middle of its dyke; null without ditches.
 * @property {(road: BankedRoad) => number} roadworks - Metres from a road's middle to the foot of what was built for it: its paving, or its bank, ditches and dykes.
 * @property {(x: number, z: number) => boolean} onRoadPaving - Whether a place is on a banked road's paved crown.
 * @property {(mound: object, dx: number, dz: number) => number} onCliff - How far a bearing from a tel's middle lies on its cliff side, 0 to 1.
 * @property {(mound: object, x: number, z: number, d: number, h: number, out?: number) => number} telHeight - A tel's height
 * at a place `d` metres from its middle over ground of height `h`; `out` moves its cliff's face out by so many metres. Fills `heap`.
 * @property {(pit: Hollow) => { id: string, x: number, z: number, dx: number, dz: number, half: number, floor: number }[]} pitCuts - A pit's cuts with their mouths found.
 */

/**
 * Make a land's earthworks.
 * @param {object} options
 * @param {(x: number, z: number, octaves: number, channel: number) => number} options.fbm - Seeded fractal noise, 0 to 1 (`createNoise(seed).fbm`).
 * @param {(x: number, z: number, channel: number) => number} options.vnoise - Seeded value noise, 0 to 1.
 * @param {typeof import('../towns/passage-path.js').createTrench} [options.trench] - Supply createTrench for lands with trenches, keeping the passage kit out of other land bundles.
 * @param {Partial<typeof EARTHWORK_SHAPE>} [options.shape] - Changes to {@link EARTHWORK_SHAPE}.
 * @returns {Earthworks}
 */
export function createEarthworks({ fbm, vnoise, trench, shape = {} }) {
  const {
    bankShoulder: BANK_SHOULDER,
    bankSlope: BANK_SLOPE,
    bankEnds: BANK_ENDS,
    bankReach: BANK_REACH,
    barrowTurf: BARROW_TURF,
    kerbOut: KERB_OUT,
    ditchSide: DITCH_SIDE,
    ditchFloor: DITCH_FLOOR,
    dykeTop: DYKE_TOP,
    dykeFoot: DYKE_FOOT,
    ditchEnds: DITCH_ENDS,
    pitRagged: PIT_RAGGED,
    pitFace: PIT_FACE,
    lastShelf: LAST_SHELF,
    rampSide: RAMP_SIDE,
    cutOut: CUT_OUT,
    cutIn: CUT_IN,
    cutSide: CUT_SIDE,
    cutEase: CUT_EASE,
    cutMouth: CUT_MOUTH,
    cutStep: CUT_STEP,
    face: FACE,
    faceCurve: FACE_CURVE,
  } = { ...EARTHWORK_SHAPE, ...shape };
  const near = { d: 0, t: 0, side: 1 }; // the nearest point of the path last asked about
  let mounds = [],
    hollows = [],
    banks = [],
    trenches = [];
  const mouths = new Map(); // a pit -> its cuts, with their mouths found (pitCuts)
  // What the earthworks made of the place heightAt was last asked about: how far it is a road's paved top, a mound's
  // turfed flank, bare ground blown clear, a tel's heaped debris, and rock that a pit is quarried out of.
  // `ditch`: how far it is the damp floor of a road's ditch.
  const work = { paved: 0, turf: 0, bare: 0, tel: 0, cut: 0, ditch: 0 };

  // A banked road as the ground reads it: its line, and the level of its top at each point of the line, which is the ground
  // under it evened out, lifted by the bank.
  function bankOf(road, base) {
    const line = spacedCurve(road.pts, 12),
      n = line.length,
      step = Math.hypot(line[1][0] - line[0][0], line[1][1] - line[0][1]);
    let level = line.map(([x, z]) => base(x, z));
    for (let pass = 0; pass < 12; pass++)
      level = level.map((h, i) => (level[Math.max(0, i - 1)] + 2 * h + level[Math.min(n - 1, i + 1)]) / 4);
    const plain = level; // the ground under the bank, evened out: the level the ditches are dug down from and the dykes raised over
    level = level.map((h, i) => h + road.bank * sstep(0, BANK_ENDS, Math.min(i, n - 1 - i) * step));
    const top = road.w / 2 + BANK_SHOULDER,
      ditched = !!road.ditch,
      floor = top + DITCH_SIDE,
      dyke = floor + DITCH_FLOOR + DITCH_SIDE;
    return {
      line,
      n,
      step,
      box: pathBox(line),
      level,
      plain,
      top,
      edge: road.w / 2 + KERB_OUT,
      ditch: ditched ? road.ditch : 0,
      dyke: ditched ? (road.dyke ?? 0) : 0, // a ditched road may have no dyke beyond its ditches
      // where its parts begin, in metres from the middle: the ditch's floor, its far side, the dyke's top, its outer side, the plain
      at: [floor, floor + DITCH_FLOOR, dyke, dyke + DYKE_TOP, dyke + DYKE_TOP + DYKE_FOOT],
      dug: DITCH_ENDS, // metres from either end of the road over which its ditches are dug
      reach: ditched ? dyke + DYKE_TOP + DYKE_FOOT + 1 : BANK_REACH,
    };
  }
  // The metres from a banked road's middle to the middle of the dyke beyond its ditch, where its trees stand; null for a road
  // without ditches.
  const dykeMiddle = road => (road.ditch ? road.w / 2 + BANK_SHOULDER + 2 * DITCH_SIDE + DITCH_FLOOR + DYKE_TOP / 2 : null);
  // How far from a road's middle what was built for it reaches: its paving, or the foot of its bank, ditches and dykes.
  function roadworks({ w, bank, ditch }) {
    if (!bank) return w / 2;
    const top = w / 2 + BANK_SHOULDER;
    return top + (ditch ? 2 * DITCH_SIDE + DITCH_FLOOR + DYKE_TOP + DYKE_FOOT : BANK_SLOPE);
  }
  // The ground across a banked road with ditches, d metres from its middle, whose top is at `level` over a plain at `plain`, the
  // ground beyond being h: the bank's side, the ditch, the dyke and its outer side.
  function ditchedBank(bank, distance, level, plain, height) {
    const floor = bank.at[0],
      far = bank.at[1],
      dyke = bank.at[2],
      outer = bank.at[3],
      bottom = plain - bank.ditch,
      crest = plain + bank.dyke;
    if (distance < floor) return lerp(level, bottom, sstep(bank.top, floor, distance));
    if (distance < far) return bottom;
    if (distance < dyke) return lerp(bottom, crest, sstep(far, dyke, distance));
    if (distance < outer) return crest;
    return lerp(crest, height, sstep(outer, bank.at[4], distance));
  }
  // How far banked road b's ditches are dug `at` of the way along its line (in its points): 0 near its ends, 1 between.
  const dugAt = (b, at) => (b.ditch ? sstep(b.dug[0], b.dug[1], Math.min(at, b.n - 1 - at) * b.step) : 0);
  // The level of the plain under banked road b `at` of the way along its line, evened out.
  function plainAt(b, at) {
    const i = Math.min(b.n - 2, Math.floor(at));
    return lerp(b.plain[i], b.plain[i + 1], at - i);
  }
  // The ground of banked road b, d metres from its middle and `at` of the way along its line, over ground of height h: its bank,
  // and its ditches and dykes where it has them.
  function bankHeight(b, at, d, h) {
    const i = Math.min(b.n - 2, Math.floor(at)),
      level = lerp(b.level[i], b.level[i + 1], at - i),
      banked = lerp(level, h, sstep(b.top, b.top + BANK_SLOPE, d)),
      dug = dugAt(b, at);
    return dug > 0 ? lerp(banked, ditchedBank(b, d, level, plainAt(b, at), h), dug) : banked;
  }
  // The stone crown of the banked roads laid out for this land.
  function onRoadPaving(x, z) {
    for (let i = 0; i < banks.length; i++) {
      const bank = banks[i];
      if (nearestPathPoint(bank, x, z, bank.edge, near)) return true;
    }
    return false;
  }
  // The banked roads of the land laid out that have ditches.
  const ditchedBanks = () => banks.filter(b => b.ditch);
  // A dry ravine or gorge cut down into the plain along a polyline (`q.line`): floor `q.depth` under the plain, `q.half`
  // half-wide, its walls rising to the plain over `q.wall` metres. `q.mouth` tapers the start down from the plain; `q.headwall`
  // closes the far end steeply as a blind canyon wall.
  function ravineOf(q) {
    const line = spacedCurve(q.line, 8),
      n = line.length,
      step = Math.hypot(line[1][0] - line[0][0], line[1][1] - line[0][1]);
    return { ...q, line, n, step, length: step * (n - 1), box: pathBox(line), reach: q.half + q.wall + 4 };
  }
  function ravineOn(ravine, x, z, height) {
    if (!nearestPathPoint(ravine, x, z, ravine.reach, near)) return height;
    const s = near.t * ravine.length,
      d = near.d + (ravine.wander ?? 1.4) * (vnoise(x * 0.045, z * 0.045, 383) - 0.5),
      entry = ravine.mouth ? sstep(0, ravine.mouth, s) : 1,
      head = ravine.headwall ? sstep(0, ravine.headwall, ravine.length - s) : 1,
      cut = ravine.depth * entry * head,
      side = sstep(ravine.half + ravine.wall, ravine.half, d);
    if (cut <= 0 || side <= 0) return height;
    const rim = side * entry * head;
    work.bare = Math.max(work.bare, rim * sstep(ravine.half, ravine.half + ravine.wall * 0.65, d) * 0.75);
    work.cut = Math.max(work.cut, rim * sstep(ravine.half + ravine.wall, ravine.half + ravine.wall * 0.25, d) * 0.65);
    return height - cut * side;
  }
  // Takes the earthworks of a land from its data S. base(x, z): the height of the ground without them. A tel's top is level,
  // at the ground under its middle lifted by its height.
  function layOut(S, base) {
    mounds = (S.mounds ?? []).map(m => (m.kind === 'tel' ? { ...m, top: base(m.x, m.z) + m.h } : m));
    hollows = (S.hollows ?? []).map(q => (q.line ? ravineOf(q) : q));
    banks = (S.roads ?? []).filter(r => r.bank).map(r => bankOf(r, base));
    if (S.trenches?.length && !trench) throw new TypeError('Supply createTrench to lay out trenches');
    trenches = S.trenches?.length ? S.trenches.map(trench) : [];
  }
  // How far round from the cliff side of a tel a bearing lies, 1 on the cliff and 0 clear of it.
  const onCliff = (m, dx, dz) => (m.cliff === undefined ? 0 : sstep(1.25, 0.75, Math.abs(wrapRadians(Math.atan2(dz, dx) - m.cliff))));
  // How far up tel m the place (x, z), d metres from its middle, lies: 1 on its level top, 0 on the plain round it, with its
  // fallen rubble at the foot of its cliff side counted, also noted in `heap.share`; `heap.rise` the share of it that is the heap itself. A tel's top
  // is level, its flanks gullied by rain, and on its cliff side a face with a sharp brow; `out` moves that face out by so many
  // metres (the ribs between the runnels on it, which land-mound-faces.js lays over the ground's mesh).
  const heap = { rise: 0, share: 0 };
  function telShare(m, x, z, d, out = 0) {
    const cliff = onCliff(m, x - m.x, z - m.z),
      ragged = d * (0.9 + 0.2 * vnoise(x * 0.011, z * 0.011, 371)) + 9 * cliff * (vnoise(x * 0.03, z * 0.03, 372) - 0.5) - out * cliff,
      gully = (1 - cliff) * 0.1 * m.r * (fbm(Math.atan2(z - m.z, x - m.x) * 5.5, d * 0.006, 2, 373) - 0.5),
      soft = sstep(m.r, m.r * lerp(0.62, FACE, cliff), ragged + gully),
      face = clamp((m.r - ragged) / (m.r * (1 - FACE)), 0, 1) ** FACE_CURVE,
      rise = lerp(soft, face, cliff),
      talus = 0.16 * cliff * sstep(m.r * 1.22, m.r * 0.98, ragged) * (1 - rise);
    heap.rise = rise;
    heap.share = rise + talus;
    return heap.share;
  }
  // The height of tel m at (x, z), d metres from its middle, over ground of height h: risen to its top's level by its share
  // (telShare, which notes it in `heap`), a little weathered. Where the ground under it rises (a hill at its edge) the heap climbs only to its top's level
  // and meets the hill there.
  function telHeight(m, x, z, d, h, out = 0) {
    const share = telShare(m, x, z, d, out);
    return h + Math.max(0, m.top - h) * share + 1.6 * heap.rise * (fbm(x * 0.012, z * 0.012, 3, 374) - 0.5);
  }
  // A tel over ground of height h, noting in `work` how far the place is ground blown bare (or turfed, for a `turfed` tel) and the tel's heaped debris.
  function telOn(m, x, z, d, h) {
    const y = telHeight(m, x, z, d, h);
    // a turfed tel's flank is a barrow's turf, and its upper slopes and top carry the whole of it (1, past `barrowTurf`)
    if (m.turfed) work.turf = Math.max(work.turf, lerp(BARROW_TURF * sstep(0.02, 0.25, heap.rise), 1, sstep(0.12, 0.45, heap.rise)));
    else work.bare = Math.max(work.bare, sstep(0.25, 0.8, heap.rise));
    work.tel = Math.max(work.tel, sstep(0, 0.1, heap.share));
    return y;
  }
  // A barrow over ground of height h: a cone of heaped earth, its head rounded and its foot spread by the years.
  function barrowOn(m, x, z, d, h) {
    const t = (d / m.r) * (0.94 + 0.12 * vnoise(x * 0.02, z * 0.02, 375)),
      cone = Math.max(0, 1 - Math.sqrt(t * t + 0.02)) / (1 - Math.sqrt(0.02)),
      rise = lerp(cone, cone * cone * (3 - 2 * cone), 0.35);
    work.turf = Math.max(work.turf, BARROW_TURF * sstep(0.02, 0.55, rise)); // thickening up the flank from a foot that is the plain's own, or from the air it was a disc laid on the plain
    return h + m.h * rise;
  }
  // A quarried pit (a hollow with `benches`) cut into ground of height h at (x, z): a level floor, its wall worked in `benches`
  // steps of `bench` metres, each a flat top with a sheer face, from `inner` of its radii out to its rim; and a `ramp`, a cutting
  // that climbs out of it from the floor's edge along a bearing ({ dir: [dx, dz], half: its road's half width, slope }) to its
  // `head` (metres from the pit's middle), where the ground round it is levelled to a yard `yard` metres across. Where the steps
  // stand higher than the ground round it, they are not there. Notes in `work.cut` how far the place is quarried rock.
  // Where (x, z) lies in pit q, as the share of its radii its wall follows: 1 at the top of its last bench, the rim.
  const pitShare = (q, x, z) => Math.hypot((x - q.x) / q.rx, (z - q.z) / q.rz) + PIT_RAGGED * (fbm(x * 0.012, z * 0.012, 3, 378) - 0.5);
  // How far up pit q's wall a place at share r of its radii lies, in benches from its floor.
  function pitStep(q, r) {
    const t = (Math.max(0, r - q.inner) / (1 - q.inner)) * q.benches,
      k = Math.floor(t);
    return k + sstep(PIT_FACE[0], PIT_FACE[1], t - k);
  }
  // Pit q's cuts as its ground is cut by them: { id, x, z: the mouth, dx, dz: the way in, half, floor }, each mouth found where its
  // way in first meets the wall. Worked out once for the pit, on whichever thread asks first (the page's builders ask for the same).
  function pitCuts(pit) {
    if (!mouths.has(pit))
      mouths.set(
        pit,
        (pit.cuts ?? []).map(({ id, from, dir, half, floor }) => {
          const l = Math.hypot(dir[0], dir[1]),
            dx = dir[0] / l,
            dz = dir[1] / l;
          let [x, z] = from;
          for (let k = 0; k < 2000 && pitStep(pit, pitShare(pit, x, z)) < CUT_MOUTH; k++) {
            x += dx * CUT_STEP;
            z += dz * CUT_STEP;
          }
          return { id, x, z, dx, dz, half, floor };
        }),
      );
    return mouths.get(pit);
  }
  // Pit q's ground at (x, z), lowered to its cuts' levels where they are driven into its wall.
  function cutInto(q, x, z, pit) {
    const cuts = pitCuts(q);
    for (let i = 0; i < cuts.length; i++) {
      const c = cuts[i],
        ex = x - c.x,
        ez = z - c.z,
        u = ex * c.dx + ez * c.dz, // metres in from the mouth
        w = Math.abs(ex * c.dz - ez * c.dx), //   and to the side
        side = c.half + CUT_SIDE;
      if (u < -CUT_OUT || u > CUT_IN + CUT_EASE || w > side + CUT_EASE) continue;
      pit = lerp(pit, Math.min(pit, c.floor), sstep(side + CUT_EASE, side, w) * sstep(CUT_IN + CUT_EASE, CUT_IN, u));
    }
    return pit;
  }
  function shelfHeight(q, ground, level) {
    const depth = ground - level;
    return depth > 0 ? level + depth * sstep(LAST_SHELF[1] * q.bench, LAST_SHELF[0] * q.bench, depth) : level;
  }
  function pitOn(hollow, x, z, height) {
    const dx = x - hollow.x,
      dz = z - hollow.z,
      ramp = hollow.ramp,
      from = ramp ? hollow.inner * Math.hypot(hollow.rx * ramp.dir[0], hollow.rz * ramp.dir[1]) : 0; // the floor's edge on the ramp's bearing
    if (ramp?.head) {
      const level = hollow.floor + (ramp.head - from) * ramp.slope,
        off = Math.hypot(dx - ramp.dir[0] * ramp.head, dz - ramp.dir[1] * ramp.head);
      height = lerp(level, height, sstep(ramp.yard / 2, ramp.yard * 1.5, off));
    }
    // the benches, but for a last shelf that would lie only a little under the ground's level: the face under it climbs to the
    // ground instead, so no thin, even terrace runs round the rim
    const step = pitStep(hollow, pitShare(hollow, x, z)),
      k = Math.floor(step),
      below = shelfHeight(hollow, height, hollow.floor + k * hollow.bench);
    let pit =
      below +
      (shelfHeight(hollow, height, hollow.floor + (k + 1) * hollow.bench) - below) * (step - k) +
      0.8 * (fbm(x * 0.03, z * 0.03, 3, 379) - 0.5);
    if (ramp) {
      const { dir, half, slope } = ramp,
        along = dx * dir[0] + dz * dir[1],
        side = Math.abs(dx * dir[1] - dz * dir[0]),
        road = hollow.floor + Math.max(0, along - from) * slope;
      if (along > 0) pit = Math.min(pit, lerp(road, pit, sstep(half, half + RAMP_SIDE, side)));
    }
    if (hollow.cuts) pit = cutInto(hollow, x, z, pit);
    // quarried rock wherever the pit is cut below the ground round it, up to its rim: the tops of its upper benches, a little under
    // the ground's level, are no less quarried than the deep ones
    work.cut = Math.max(work.cut, sstep(0.2, 0.8, height - pit));
    return Math.min(height, pit);
  }
  // The ground at (x, z) with the land's earthworks on it; h is the ground without them. `work` says what they made of the place.
  function heightAt(x, z, height) {
    work.paved = work.turf = work.bare = work.tel = work.cut = work.ditch = 0;
    for (const hollow of hollows) {
      if (hollow.line) {
        height = ravineOn(hollow, x, z, height);
        continue;
      }
      if (hollow.benches) {
        height = pitOn(hollow, x, z, height);
        continue;
      }
      const r = Math.hypot((x - hollow.x) / hollow.rx, (z - hollow.z) / hollow.rz);
      if (r < 1.2)
        height = lerp(
          height,
          hollow.floor + 1.2 * (fbm(x * 0.006, z * 0.006, 2, 376) - 0.5),
          sstep(1.15, 0.5, r * (0.92 + 0.16 * vnoise(x * 0.008, z * 0.008, 377))),
        );
    }
    for (const m of mounds) {
      const d = Math.hypot(x - m.x, z - m.z);
      if (d > m.r * 1.3) continue;
      height = m.kind === 'tel' ? telOn(m, x, z, d, height) : barrowOn(m, x, z, d, height);
    }
    for (const b of banks) {
      if (!nearestPathPoint(b, x, z, b.reach, near)) continue;
      const at = near.t * (b.n - 1),
        d = near.d,
        dug = dugAt(b, at),
        bottom = dug * sstep(b.top + 1, b.at[0], d) * sstep(b.at[1] + 1.5, b.at[1], d), // the ditch's floor, and a little way up its sides
        outer = lerp(b.top + BANK_SLOPE, b.at[4], dug); // where the earthworks meet the plain
      height = bankHeight(b, at, d, height);
      work.paved = Math.max(work.paved, sstep(b.edge + 1, b.edge - 1, d));
      work.turf = Math.max(work.turf, sstep(b.edge - 0.5, b.edge + 2, d) * sstep(outer + 4, outer - 3, d) * 0.8 * (1 - bottom));
      work.ditch = Math.max(work.ditch, bottom);
    }
    for (let i = 0; i < trenches.length; i++) height = trenches[i](x, z, height, work);
    work.bare = clamp(work.bare, 0, 1);
    return height;
  }

  return {
    layOut,
    heightAt,
    work,
    heap,
    mounds: () => mounds,
    ditchedBanks,
    bankHeight,
    plainAt,
    dykeMiddle,
    roadworks,
    onRoadPaving,
    onCliff,
    telHeight,
    pitCuts,
    shape: { face: FACE, faceCurve: FACE_CURVE },
  };
}
