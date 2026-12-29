/**
 * The shape of mountain relief: the figures every range, escarpment and field of hills is given, and the landforms a world lays
 * out for them. `createMountainRanges` (`mountain-ranges.js`) builds a field from both.
 *
 * ```js
 * const range = { x: 200, z: -400, rx: 900, rz: 250, axis: 0.4, h: 600, rough: 0.8 };
 * const [bearing, half, wide] = ellipseAxis(range); // its long axis
 * ```
 *
 * @level part
 * @need a mountain range, an escarpment or hills where I want them on a land
 * @module
 */

/**
 * The shape of every range, escarpment and field of hills: the defaults of the `shape` option of `createMountainRanges`
 * (`mountain-ranges.js`), any of which a caller may replace. Shares and widths are as each line says; lengths are metres.
 */
export const RANGE_SHAPE = Object.freeze({
  // how broken an upland must be to begin to be a range, and to be one wholly
  rangeFrom: [0.3, 0.75],
  // where a flank's rock slope meets its apron, in flank widths from the crest
  foot: 1.15,
  // the share of a crest's height its apron stands for: the scree and wash banked against its foot
  apron: 0.13,
  // flank widths from the crest at which nothing of a range is left
  reach: 2.1,
  // and the same past a crest's end, in the lengths its end falls away over
  tailReach: 1.9,
  // the share of its width a range keeps where its crest has fallen away
  narrow: 0.4,
  // metres a crest is rounded over, so its line does not saw across the ground's cells
  crestRound: 7,
  // and the share of its flank's width a top is worn round over, where that is more, no two tops alike
  worn: [0.14, 0.36],
  // a steep top is worn over more, or it stands as a horn: metres for each metre it falls to a metre, from how steep a flank on,
  // and the most, as a share of the flank's width
  steepWorn: { metres: 11, from: 0.8, most: 0.5 },
  // a spur's crest is worn round too, over this share of the way down to the valleys beside it
  spurRound: [0.05, 0.4],
  // how far a crest dips and strays between its peaks in short broken lengths: as a share of its height, and of its half-width
  broken: { dips: 0.24, strays: 0.24, long: 0.34 },
  // peaks along a crest, in half-widths of the range ...
  peakSpacing: 0.6,
  // ... but no nearer and no farther apart than this, in metres
  peakSpan: [60, 200],
  // how pointed a peak is and how level a saddle (1: a straight line from one to the other)
  peakPoint: 1.4,
  // the most a lesser peak stands under the highest, as a share of it,
  peakDrop: 0.26,
  // and a saddle under the lower of its two peaks;
  saddleDrop: [0.05, 0.24],
  // which lies no deeper than a crest falls so steeply from its peak, metres to a metre
  crestFall: 0.75,
  // the share of the saddles that are passes, and how much lower a pass lies
  pass: [0.12, 0.2],
  // the share of its length beyond its width that an ellipse's crest holds its height over, where it is a range
  held: 0.6,
  // how much narrower than its half-width a range's steeper flank may be, and the other wider
  lop: 0.3,
  // how far a flank's slope may be bowed out or hollowed
  bow: 0.3,
  // how far a crest strays from its straight line, in half-widths
  wander: 0.28,
  // how far a range's whole shape is pulled about, in half-widths, and over what length, in peak spacings
  warp: [0.5, 3.2],
  // the share of a crest's saddles that send a short spur of their own down one side
  shoulder: 0.85,
  // how much nearer the crest a valley's floor meets the apron than a spur's toe does
  embayed: 0.32,
  // the share of a flank's height the valleys between its spurs are cut down by
  cut: 0.6,
  // and the gullies in a spur's side
  ribCut: 0.42,
  // how far a spur's own crest is notched between its knobs, as a share of the valleys' depth
  knob: 0.3,
  // metres from one such gully to the next: six cells of the ground at the least
  ribSpan: [36, 80],
  // how far broken rock roughens a flank, as a share of its height, and in metres at the most: more, over crags this long, is a spike
  crag: 0.42,
  cragMost: 85,
  // and notches a crest between its peaks, as a share of its height
  notch: 0.1,
  // the rock's hard beds: metres from one to the next, how far they step a flank into cliffs and benches, how they dip (metres to a
  // metre along +X and +Z) and how far (metres) they are warped
  beds: { thick: 21, hold: 0.34, dip: [0.05, 0.03], warp: 9 },
  // and how far they step the most broken rock at the most: at 1 a bench lies level, past it its edge would stand up as a fin
  bedsMost: 0.6,
  // and the great beds, some of these to a mountain, that break a high flank into cliffs with benches between them, but one that
  // falls more than the first of `steep` metres to a metre less and less, past the second not at all
  greatBeds: { thick: 83, hold: 0.62, most: 0.75, steep: [1, 2] },
  // the faces a flank breaks into: how far each stands nearer the crest or farther from it than the next (a share of the
  // flank's width), how much steeper or hollower it falls, how long one is, in peak spacings, and how steep, metres to a metre
  // along the flank, the step from one to the next may be
  faces: { stands: 0.62, bow: 0.5, long: 0.5, steepest: 0.35 },
  // a crest goes down from a peak in steps: how far (a share of the way), and how many of them from a peak to its saddle, where
  // there is room: none shorter than the first length in metres, all of them from the second,
  // and none steeper than so many metres to a metre
  steps: { hold: 0.95, each: 3.3, least: [7, 17], steepest: 1.5 },
  // the share of its height a crest must keep for a spur to leave it
  spurLeast: 0.1,
  // an escarpment: its face's and its dip slope's widths as shares of the half-width, how far its rim stands off the middle
  // toward its face, how far down the face its cliff reaches (in flank widths) and the share of the height it drops, how much of
  // a range's peaks and saddles its rim keeps, and how much farther than a range's crest it strays, in bays and headlands
  scarp: { face: 0.5, back: 1.3, rim: 0.55, cliff: [0.28, 0.48], level: 0.35, wander: 2.4 },
  // a field of hills: the swell they stand on as a share of its height; each hill's half-length as a share of the field's lesser
  // radius, its half-width as a share of its length, its height as a share of the field's, and how far (radians) its crest may
  // turn off the field's strike
  hill: { base: 0.3, long: [0.2, 0.5], wide: [0.35, 0.6], high: [0.4, 1], turn: 1.1 },
  // how far out a swell's foot runs, as its radius squared,
  swellReach: 3.2,
  // and how far that radius is pulled about
  swellWarp: 0.22,
});

/**
 * The shape a field is built with: {@link RANGE_SHAPE} under any figures a caller replaced (a nested one whole).
 * @typedef {typeof RANGE_SHAPE} RangeShape
 */

/**
 * @typedef {object} EllipticalUpland
 * @property {number} x - Centre X in metres.
 * @property {number} z - Centre Z in metres.
 * @property {number} rx - X radius in metres, or half-length along the supplied axis.
 * @property {number} rz - Z radius in metres, or half-width across the supplied axis.
 * @property {number} h - Height scale in metres.
 * @property {number} rough - Relief roughness from 0 for a smooth swell to 1 for a broken ridge.
 * @property {number} [axis] - Long-axis bearing in radians from +X toward +Z.
 * @property {number} [face] - Bearing toward the steep side of an escarpment, in radians.
 * @property {number} [hills] - Number of hills to scatter inside the ellipse.
 */

/**
 * @typedef {object} Ridge
 * @property {[number, number, number][]} crest - At least two distinct consecutive points, each [x, z, height multiplier].
 * @property {number} wide - Flank half-width in metres.
 * @property {number} h - Height in metres before applying each crest point’s multiplier.
 * @property {number} rough - Relief roughness from 0 to 1.
 * @property {number} [face] - Bearing toward the steep side of an escarpment, in radians from +X toward +Z.
 */

/**
 * The long axis of an upland given as an ellipse, as `[bearing, half-length, half-width]`: along `axis` when the landform has
 * one (a bearing: 0 east, clockwise seen from above), with rx then its half-length and rz its half-width; else its longer radius
 * is its length.
 * @param {EllipticalUpland} landform - The upland.
 * @returns {[number, number, number]} The bearing in radians from +X toward +Z, and the half-length and half-width in metres.
 */
export function ellipseAxis(landform) {
  return landform.axis !== undefined
    ? [landform.axis, landform.rx, landform.rz]
    : landform.rx >= landform.rz
      ? [0, landform.rx, landform.rz]
      : [Math.PI / 2, landform.rz, landform.rx];
}

/**
 * Get the crest line and flank half-width for drawing a map. An explicit ridge
 * keeps its original point array, including the third height component. An
 * ellipse yields two X/Z endpoints along its long axis.
 * @param {EllipticalUpland | Ridge} landform - Landform supplied to the range layout.
 * @returns {{ line: [number, number, number][] | [number, number][], wide: number }} The crest's points (`[x, z]` for an
 *   ellipse, `[x, z, share of the height]` for a ridge) and the flank half-width in metres.
 */
export function crestOf(landform) {
  if (landform.crest) return { line: landform.crest, wide: landform.wide };
  const [bearing, halfLength, halfWidth] = ellipseAxis(landform),
    reach = 0.8 * halfLength;
  return {
    line: [-reach, reach].map(u => [landform.x + u * Math.cos(bearing), landform.z + u * Math.sin(bearing)]),
    wide: halfWidth,
  };
}
