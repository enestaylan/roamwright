/**
 * What a person wears over the body: the belt or a robe's sash, a cuirass with its pauldrons, furs, mantles and what hangs
 * from the belt (figure-skirts.js).
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { HANGS, garmentTag } from '../bodies/garment-tags.js';
import { C, TRS, plainUnitShapes } from '../builder/primitives.js';
import { loft } from './figure-sculpt.js';
import { triangle } from '../shapes/sculpt.js';
import { SMOOTH } from './cloth-folds.js';
import { ARM_L, ARM_R, CAPE_L, CAPE_R } from '../bodies/figure-bones.js';
import { BELT_Y } from './figure-trunk.js';
import { rotted, skirt, tatter } from './figure-skirts.js';

const SHAPES = plainUnitShapes();

// What a person wears over the body (figure-body.js): the belt or a robe's sash, a cuirass with its pauldrons, a fur
// mantle, a collar, and what hangs from the belt (figure-skirts.js); the cloak is figure-cloak.js's. Each lies over the trunk's
// own form at a girth of its own (figure-trunk.js). Furs (`garb: 'fur'`) are in the look's `fur`, and the mantle over the
// shoulders in its `pelt` when that is another beast's skin than the furs below (a fox's white over brown hides).

// The belt: where its edges are, how far it stands off what is under it (a share of the girth), and its buckle's size. A
// near body's sash: its folds along its length ([height, girth of the belt's]) and how dark the hollow between them is, where
// its knot is round the trunk (radians from the right side, through the front) and the knot's size, and its two ends hanging
// from the knot: how wide the pair is round the skirt (radians), how low each hangs, and how far they stand off the skirt.
const BELT = { low: 0.982, high: 1.036, off: 1.035, buckle: [0.05, 0.045, 0.012] },
  SASH = {
    folds: [
      [0.997, 1.008],
      [1.009, 0.996],
      [1.021, 1.008],
    ],
    shade: 0.72,
    at: Math.PI / 2 + 0.85,
    knot: [0.034, 0.03, 0.02],
    tails: { wide: 0.34, low: [0.77, 0.7], off: 0.006 },
  };
// A cuirass: its girth over the trunk's, where it begins, how far up the slope from the shoulders to the neck it goes, and
// the height under which it is plain plate, with no need of the trunk's finer rings.
const CUIRASS = { girth: 1.07, from: 0.97, neck: 0.55, plain: 1.2 };
// A cuirass over the chest and back, shaped to them, which the shoulders come out of, and a gorget at the neck.
function cuirass(fig) {
  const { body, trunk, metal, metalEdge } = fig,
    over = trunk.lay(CUIRASS.girth),
    hole = trunk.armhole * CUIRASS.girth,
    rings = trunk
      .rings(CUIRASS.girth, () => metal, CUIRASS.from, lerp(trunk.capTop, trunk.neckY, CUIRASS.neck))
      .filter(r => !(r.fine && r[0] < CUIRASS.plain));
  rings[0][5] = rings.at(-1)[5] = metalEdge;
  loft(body, 0, 0, 0, rings, trunk.sides, {
    joined: true,
    // The rolled rim catches light. Under each arm the overlapping plates shade the breastplate.
    tint: fig.lod ? undefined : (p, a, ring) => (ring[5] === metalEdge ? 1.14 : 1 - 0.32 * sstep(hole * 0.68, hole, Math.abs(p[0]))),
    lay: (p, a, ring) => {
      over(p, a, ring);
      if (Math.abs(p[0]) > hole) p[0] = p[0] < 0 ? -hole : hole; // the shell ends flat where the arm passes through it
    },
  });
  body.add(SHAPES.cyl16, metalEdge, TRS(0, 1.495, -0.004, Math.min(0.15 * fig.sw, 0.19), 0.05, 0.15)); // a ring round the neck's foot, inside the shoulders' slope
}
// A pauldron on each shoulder of a cuirass: a domed plate over the shoulder's cap, and a second plate hanging from under it
// over the upper arm. Each plate's rings are [angle down from its top (degrees) or height under the dome's middle (a share of
// its radius), radius (a share of the dome's)]; the dome goes part of the way with the arm, the lower plate all the way.
const PAULDRON = {
  off: 0.012, //   how far the dome stands off the cap
  flat: 0.92, //   how high it is for its width
  deep: 1.1, //    and how deep
  share: 0.6,
  dome: [8, 32, 58, 84, 102],
  rim: [0.24, 0.9], // the dome's edge turned in: how far under its middle, and its radius
  lame: [
    [0.4, 0.9],
    [0.55, 1.01],
    [1.2, 0.97],
    [1.24, 0.9],
  ],
  sides: 12,
};
function pauldrons(fig) {
  const { body, sx, trunk, metal, metalEdge } = fig,
    R = trunk.capR + PAULDRON.off,
    ring = (y, r, bone, share) => [trunk.capY + y * R, r * R, r * R * PAULDRON.deep, 0, 0, metal, bone, 0, share];
  for (const [side, arm] of [
    [-1, ARM_L],
    [1, ARM_R],
  ]) {
    const dome = PAULDRON.dome.map(deg => {
        const at = (deg * Math.PI) / 180;
        return ring(Math.cos(at) * PAULDRON.flat, Math.sin(at), arm, PAULDRON.share);
      }),
      rim = ring(-PAULDRON.rim[0], PAULDRON.rim[1], arm, PAULDRON.share),
      lame = PAULDRON.lame.map(([under, r]) => ring(-under, r, arm, 1));
    dome.at(-1)[5] = rim[5] = lame.at(-2)[5] = lame.at(-1)[5] = metalEdge;
    // the far bodies keep a dome of three rings and the lower plate's two edges
    for (const fine of [dome[1], dome[3], rim, lame[0], lame[3]]) fine.fine = true;
    loft(body, side * sx, 0, 0, [...dome, rim], PAULDRON.sides, { joined: true });
    loft(body, side * sx, 0, 0, lame, PAULDRON.sides, { joined: true });
  }
}
// A mantle over the shoulders, of fur or of the cloth a hood falls onto: its girth over the trunk's, how much wider it closes
// round the neck, how far under the shoulders' caps it hangs (and the rings of that fall), how far its hem dips before and
// behind, how far back it sits, and how much more than the cap what hangs under it goes with an arm.
const MANTLE = {
  fur: { girth: 1.12, collar: 1.16, hang: [0.11, 0.06, 0.025], dip: 0.08, back: 0.006, arm: 1.5, lift: 0.018 },
  hood: { girth: 1.06, collar: 1.12, hang: [0.13, 0.075, 0.03], dip: 0.11, back: 0.004, arm: 1.5, lift: 0.012 }, // a hood's short cape, of thinner cloth
};
// The trunk's own top from the shoulders' caps up, a little larger, so that it falls from the neck as the shoulders do (its
// collar keeps its edge off the trunk's); under the caps it hangs straight down over the arms, lower over the chest and between
// the shoulders than at the sides. It is lifted off the shoulders (`lift`, metres), whose round comes through its few flat faces
// otherwise.
// A ragged mantle (rotting furs) at ragged 1: how much longer it hangs, how much deeper its tatters are than a skirt's, and how
// far in toward the arms its hem sags, as a share of its width over the caps.
const MANTLE_RAGS = { longer: 0.5, torn: 1.8, drape: 0.16 };
function mantle(fig, kind, cloth) {
  const { body, trunk } = fig,
    cut = MANTLE[kind],
    ragged = fig.L.ragged ?? 0,
    hang = cut.hang.map(under => under * (1 + MANTLE_RAGS.longer * ragged)), // rotting furs hang lower, shapeless, over the back and arms
    k = cut.girth,
    over = trunk.lay(k),
    capY = trunk.capY,
    hemY = capY - hang[0],
    cap = trunk.ring(capY, k, cloth),
    chest = trunk.at(1.31),
    deep = Math.max(cap[2], ((chest.zf + chest.zb) / 2) * k * 1.04), // deep enough for the chest it hangs before
    rings = [...hang.map(under => [capY - under, cap[1], deep, 0, cap[4], cloth, 0]), ...trunk.rings(k, () => cloth, capY)];
  for (let i = 0; i < rings.length; i++) {
    const r = rings[i],
      collar = i >= rings.length - 2 ? cut.collar : 1;
    r[1] *= collar;
    r[2] *= collar;
    r[4] -= cut.back;
    if (ragged && i < hang.length) r[1] *= 1 - (MANTLE_RAGS.drape * ragged * (hang.length - i)) / hang.length; // hides sag in onto the arms
  }
  loft(body, 0, 0, 0, rings, trunk.sides, {
    joined: true,
    crease: kind !== 'hood' ? null : fig.lod ? SMOOTH : () => HANGS, // a near body's cape of cloth hangs in its finer folds
    relief: trunk.relief, // and lies on the cloth under it, where that stands off the body
    // what hangs over an arm goes with it more than the cap does, so that an arm swung back or out does not come through it;
    // but on the bone beside it (CAPE_L, CAPE_R), which follows an arm raised or swung forward only a little, as cloth would
    sk: (y, a, ring) => {
      const bones = trunk.bones(Math.max(y, capY), a, ring);
      if (y < capY) {
        bones[2] = Math.min(1, bones[2] * cut.arm);
        if (bones[0] === ARM_L || bones[0] === ARM_R) bones[0] = bones[0] === ARM_L ? CAPE_L : CAPE_R;
      }
      return bones;
    },
    fold: (v, a) => 1 + (1 - v) * (0.06 * Math.cos(a * 11) + 0.035 * Math.cos(a * 7 + 1)),
    lay: (p, a, ring) => {
      const y = p[1],
        s = Math.sin(a);
      p[1] = Math.max(y, capY); // under the caps the mantle keeps their round
      over(p, a, ring);
      p[1] =
        y +
        cut.lift * sstep(trunk.neckY, trunk.neckY - 0.04, y) * sstep(hemY, capY, y) -
        (cut.dip * s * s + MANTLE_RAGS.torn * tatter(fig.kit.hash, ragged, a, 2)) * sstep(capY, hemY, y);
    },
    tint: (p, a, ring) =>
      (1 - 0.14 * sstep(capY, hemY, ring[0]) * (0.5 - 0.5 * Math.cos(a * 11))) * rotted(fig.kit.hash, ragged, a, ring[0]),
  });
}
// The belt, with its buckle; a robe or a gown is girt with a sash of cloth in the look's second colour instead, which a near
// body shows folded along its length and knotted at one hip (its ends hang down the skirt, figure-skirts.js).
function girdle(fig) {
  const { body, trunk, metal, leather, c2, lod, robe } = fig,
    colour = robe ? c2 : leather,
    folded = robe && !lod,
    rings = [
      trunk.ring(BELT.low, 1, colour),
      trunk.ring(BELT.low + 0.004, BELT.off, colour),
      ...(folded ? SASH.folds.map(([y, k]) => trunk.ring(y, BELT.off * k, colour)) : []),
      trunk.ring(BELT.high - 0.004, BELT.off, colour),
      trunk.ring(BELT.high, 1, colour),
    ];
  if (folded) rings[3].hollow = true;
  loft(body, 0, 0, 0, rings, trunk.sides, {
    joined: true,
    lay: trunk.lay(BELT.off),
    tint: (p, a, ring) => (ring.hollow ? SASH.shade : 1),
    crease: robe ? SMOOTH : null, // a sash is of the garment's cloth; a belt is leather, by its colour
    kind: fig.cloth,
  });
  if (folded) {
    const [y, rx, rz, , cz] = trunk.ring(BELT_Y + 0.008, BELT.off, colour),
      [wide, tall, thick] = SASH.knot;
    body.add(SHAPES.sph, colour, TRS(Math.cos(SASH.at) * rx, y, cz + Math.sin(SASH.at) * rz, wide, tall, thick, Math.PI / 2 - SASH.at));
  } else body.box(0, BELT.low + 0.006, trunk.reach(BELT_Y + 0.01, 1, BELT.off), ...BELT.buckle, robe ? colour : metal);
}
// A band lying on the chest along a path of [metres across from the middle, height] points: the edge of one side of a robe
// wrapped over the other, a jerkin's laced front, the slit of a tunic's neck. `half` its half-width, `off` how far it stands
// off the cloth under it; its edges go down to the cloth in `shade` of its colour.
const BAND_EDGE = 1.3, // how much wider the band is at its foot than on top
  SLOPE_STEP = 0.004; // how far apart the chest is read to find its slope (metres)
function chestBand(fig, path, half, off, colour, shade = 0.6) {
  const { body, trunk } = fig,
    dark = [colour[0] * shade, colour[1] * shade, colour[2] * shade],
    z = (x, y) => trunk.reach(y, 1, 1, x),
    // a point of the band `lift` metres off the chest, with the chest's normal there
    at = (x, y, lift, tone) => {
      const nx = -(z(x + SLOPE_STEP, y) - z(x - SLOPE_STEP, y)) / (2 * SLOPE_STEP),
        ny = -(z(x, y + SLOPE_STEP) - z(x, y - SLOPE_STEP)) / (2 * SLOPE_STEP),
        l = Math.hypot(nx, ny, 1);
      return [x + (nx / l) * lift, y + (ny / l) * lift, z(x, y) + lift / l, nx / l, ny / l, 1 / l, tone];
    };
  let before = null;
  body.tv = body.tags.get(colour) ?? garmentTag(0, fig.cloth); // the garment's own stuff
  for (let i = 0; i < path.length; i++) {
    const [x, y] = path[i],
      [px, py] = path[Math.max(0, i - 1)],
      [qx, qy] = path[Math.min(path.length - 1, i + 1)],
      l = Math.hypot(qx - px, qy - py),
      ax = ((qy - py) / l) * half, // across the band
      ay = (-(qx - px) / l) * half,
      row = [
        at(x - ax * BAND_EDGE, y - ay * BAND_EDGE, -0.001, dark),
        at(x - ax, y - ay, off, colour),
        at(x + ax, y + ay, off, colour),
        at(x + ax * BAND_EDGE, y + ay * BAND_EDGE, -0.001, dark),
      ];
    if (before)
      for (let k = 0; k < 3; k++) {
        triangle(body, before[k], row[k], row[k + 1], colour, 0);
        triangle(body, before[k], row[k + 1], before[k + 1], colour, 0);
      }
    before = row;
  }
  body.tv = 0;
}
// The points of a straight band down the chest from one [across, height] to another, a point every `step` metres of height.
function downChest([x0, y0], [x1, y1], step = 0.028) {
  const n = Math.max(1, Math.ceil((y0 - y1) / step)),
    path = [];
  for (let i = 0; i <= n; i++) path.push([lerp(x0, x1, i / n), lerp(y0, y1, i / n)]);
  return path;
}
// What closes a near body's garment at the neck and down the chest, by what it is: a jerkin's standing collar, open before,
// over a front laced shut; a robe's one side wrapped over the other to the sash, its edge and collar bound in the look's
// second colour; a gown's neck bound in it to a point; a tunic's plain collar and the slit that lets the head through.
const FRONT = {
  jerkin: {
    collar: { over: 0.03, off: 0.011, open: 0.34 },
    band: [0.011, 0.0022],
    from: 0.04,
    laces: [1.345, 1.285, 1.225, 1.165],
    lace: [0.03, 0.0032, 0.0025, 0.6],
  },
  robe: { collar: { over: 0.013, off: 0.01 }, band: [0.013, 0.0026], from: [0.034, 0.012], to: [-0.5, 0.012] },
  gown: { collar: { over: 0.009, off: 0.009 }, band: [0.009, 0.002], from: [0.045, 0.01], point: 0.115 },
  tunic: { collar: { over: 0.014, off: 0.009 }, band: [0.0035, 0.0006], slit: [0.008, 0.095], shade: 0.42 },
};
const RAWHIDE = 0x8a7558; // a jerkin's lacing
function neckline(fig) {
  const { body, L: look, trunk, c1: mainColour, c2: secondColour } = fig,
    neckY = trunk.neckY,
    foot = BELT.high + 0.006; // where the belt, or the sash, takes the cloth in
  if (look.garb === 'leather') {
    const F = FRONT.jerkin,
      thong = C(RAWHIDE),
      [long, wide, thick, slant] = F.lace;
    collar(fig, F.collar, mainColour);
    chestBand(fig, downChest([0, neckY - F.from], [0, foot]), ...F.band, mainColour);
    for (const y of F.laces)
      for (const turn of [-slant, slant]) body.box(0, y, trunk.reach(y, 1) + F.band[1] + thick, long, wide, thick, thong, 0, 0, turn);
  } else if (look.garb === 'robe') {
    const F = FRONT.robe;
    collar(fig, F.collar, secondColour);
    chestBand(fig, downChest([F.from[0], neckY - F.from[1]], [F.to[0] * trunk.at(foot).rx, foot + F.to[1]]), ...F.band, secondColour);
  } else if (look.garb === 'gown') {
    const F = FRONT.gown;
    collar(fig, F.collar, secondColour);
    for (const s of [-1, 1])
      chestBand(fig, downChest([s * F.from[0], neckY - F.from[1]], [0, neckY - F.point], 0.02), ...F.band, secondColour);
  } else {
    const F = FRONT.tunic;
    collar(fig, F.collar, mainColour);
    chestBand(
      fig,
      downChest([0, neckY - F.slit[0]], [0, neckY - F.slit[1]], 0.022),
      ...F.band,
      [mainColour[0] * F.shade, mainColour[1] * F.shade, mainColour[2] * F.shade],
      1,
    );
  }
}
/**
 * The belt and what is worn below and over the trunk, before the head and arms are built.
 *
 * @param {object} fig The figure being built: its look, its builder and its measures.
 */
function dressBody(fig) {
  const { L: look, c1: mainColour, c2: secondColour, lod } = fig;
  if (look.garb === 'skin') return;
  girdle(fig);
  if (fig.robe) {
    skirt(
      fig,
      'robe',
      mainColour,
      look.garb === 'gown' ? secondColour : mainColour,
      lod ? null : { ...SASH.tails, at: SASH.at, colour: secondColour },
    );
    // the toes of the boots show under the hem
    for (const [leg, s] of [
      [fig.legView[0], -1],
      [fig.legView[1], 1],
    ])
      if (!look.legEnd) leg.add(SHAPES.sph, fig.boot, TRS(s * (0.08 - fig.lx), -0.89, 0.14, 0.09, 0.075, 0.2));
  } else if (look.garb === 'tunic' || look.garb === 'armor') skirt(fig, 'tunic', fig.mail ?? mainColour);
  else if (look.garb === 'fur') skirt(fig, 'fur', fig.fur);
  else if (look.garb === 'leather' && !lod) skirt(fig, 'jerkin', mainColour);
  if (look.garb === 'armor') {
    cuirass(fig);
    pauldrons(fig);
  } else if (look.garb === 'fur') mantle(fig, 'fur', fig.pelt);
  else if (look.hood)
    mantle(fig, 'hood', C(look.hood === true ? look.cloak || look.c1 : look.hood)); // the cape the hood falls onto
  else if (!look.bare && !lod) neckline(fig);
}
// A collar: the neck's opening of what is worn, standing a little off the neck. The neck's half-width at heights, as the head
// builds it (figure-head-features.js, neck), for a neck of girth 1; how far under the trunk's top a collar begins and how far behind
// the trunk's middle it stands. A collar of a kind goes `over` the trunk's top by so much, stands `off` the neck, and may be
// `open` before (radians to each side of the middle).
const NECK = [
    [1.498, 0.071],
    [1.532, 0.0625],
    [1.562, 0.058],
    [1.6, 0.0565],
  ],
  COLLAR = { under: 0.014, back: -0.012, sides: 20 };
function collar(fig, { over, off, open = 0 }, colour) {
  const { body, trunk, fem, w } = fig,
    top = trunk.neckY + over,
    at = NECK.findIndex(n => n[0] >= top),
    [low, high] = at < 0 ? [NECK[NECK.length - 1], NECK[NECK.length - 1]] : [NECK[Math.max(0, at - 1)], NECK[at]],
    neck = lerp(low[1], high[1], high[0] > low[0] ? (top - low[0]) / (high[0] - low[0]) : 0) * (fem ? 0.85 : 1) * (0.8 + 0.2 * w),
    edge = (y, r) => [y, r, r * 0.98, 0, COLLAR.back, colour, 0];
  loft(
    body,
    0,
    0,
    0,
    [trunk.ring(trunk.neckY - COLLAR.under, 1.03, colour), edge(top, neck + off), edge(top - 0.002, neck + 0.001)],
    COLLAR.sides,
    {
      joined: true,
      crease: SMOOTH,
      kind: fig.cloth,
      a0: Math.PI / 2 + open,
      a1: Math.PI / 2 + 2 * Math.PI - open,
      tint: (p, a, ring) => (ring[0] === top - 0.002 ? 0.7 : 1), // the shade inside it
    },
  );
}
export { CUIRASS, dressBody };
