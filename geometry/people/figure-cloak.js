/**
 * A person's cloak: a heavy cape hanging from the shoulders on bones of its own, clear of what is worn under it.
 *
 * @level part
 * @module
 */
import { TAU, lerp, sstep } from '../../math/numbers/scalar.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { HANGS } from '../bodies/garment-tags.js';
import { C, TRS, plainUnitShapes } from '../builder/primitives.js';
import { loft } from './figure-sculpt.js';
import { SMOOTH } from './cloth-folds.js';
import { ARM_L, ARM_R, CAPE_L, CAPE_R, CLOAK, CLOAK_LOW } from '../bodies/figure-bones.js';
import { CUIRASS } from './figure-clothes.js';
import { skirtUnder } from './figure-skirts.js';

const shapes = plainUnitShapes();

// A person's cloak (figure-body.js): a heavy cape hanging from the shoulders on bones of its own, clear of what is
// worn under it.

// What a cape hangs over at height y, as far behind the body's middle as it reaches and as far to each side (figure units): the
// trunk, with its shoulder blades and seat (or a cuirass over it), or below the belt the skirt or robe worn there, at the depth
// of its pleats. Under the seat the legs are inside the seat's or the skirt's hem.
const SEAT_Y = 0.935, // where the hips and seat are widest
  BLADES = 0.5, // how far out the shoulder blades and the seat stand, of the trunk's half-width
  SKIRT_OF = { tunic: 'tunic', armor: 'tunic', fur: 'fur' };
function underAt(fig, y) {
  const { trunk, L: look } = fig,
    at = Math.max(y, SEAT_Y),
    plate = look.garb === 'armor' && at > CUIRASS.from ? CUIRASS.girth : 1,
    half = trunk.at(at).rx,
    under = {
      back: Math.max(trunk.reach(at, -1), trunk.reach(at, -1, 1, BLADES * half)) * plate,
      half: half * plate,
    },
    kind = fig.robe ? 'robe' : SKIRT_OF[look.garb];
  if (kind) skirtUnder(fig, kind, y, under);
  return under;
}
// A heavy wool cape over the shoulders, swinging on its own bone, and the clasp that holds it. From the neck down to the
// shoulders' caps it lies on the trunk's own form, a little larger. Below them it stands off the shoulder blades, falls in a
// little under them onto the seat and hangs from there, clear of what is worn under it, in a few deep folds that open
// towards the hem, its sides wrapped round the arms. Each ring that hangs says where it is (its height, or how far under the
// caps' middles), how much wider than the shoulders it is (metres), how far it stands off what is under it behind, how far it
// may come in from the ring above (or must go out), how far behind the body's middle its own middle is, how much of it goes
// with an arm, how deep its folds are (of FOLDS.deep), and the power of its section (2 an ellipse, more a rounder box: the
// back broad and flat).
const CLOAK_OPEN = 0.62, // radians past each side towards the front that the cape reaches round the arms
  CAPE = {
    girth: [1.08, 1.14], // over the trunk's, down to the caps: over cloth, and over a cuirass and its pauldrons
    lift: [0.018, 0.02], // and how far it is lifted off the shoulders there
    back: -0.012, // how far behind the trunk's middle it lies there
    hang: [
      { under: 0.08, wider: 0.012, off: 0.04, drift: 0, mid: -0.03, arm: 0.8, folds: 0.22, power: 2.1 }, // over the blades
      { y: 1.17, wider: 0.012, off: 0.025, drift: -0.01, mid: -0.035, arm: 0.85, folds: 0.38, power: 2.3, fine: true }, // the elbows
      { y: 0.95, wider: 0.006, off: 0.012, drift: -0.012, mid: -0.042, arm: 0.68, folds: 0.55, power: 2.4 }, // fallen onto the seat
      { y: 0.68, wider: -0.012, off: 0.012, drift: -0.006, mid: -0.052, arm: 0.42, folds: 0.82, power: 2.5, low: true }, // where the hands hang
      { y: 0.32, wider: -0.035, off: 0.012, drift: -0.02, mid: -0.064, arm: 0.16, folds: 1, power: 2.5, low: true }, // the hem
    ],
    hem: 0.05, //    how much lower the hem hangs behind than at its edges
    clasp: 0.05, //  how far under the trunk's top the clasp is
    // what hangs beside an arm goes with it (of each ring's `arm`), coming in between these many caps' radii inside the arm's
    // joint, so that an arm swung back or out carries the cloth instead of coming through it; what wraps before the arm goes
    // with it less (it is beside the arm, not in its way)
    beside: [3, 0.2],
    front: 0.7,
    sides: [26, 20], // near, and for the far bodies (which halve it; the light ones take 0.38 of it)
    brooch: [0.026, 0.007], // the clasp's half breadth and thickness: a round plate, that lies on what is worn under the cape
  },
  // The folds: how deep at the hem (metres either way), how many across the cape near and far (where a few broad ones read
  // better than fine ones the far bodies' sides cannot hold), and how deep the far bodies' are; how far they wander from even
  // spacing (two waves: [radians, waves across the cape]), how much less deep the shallowest are ([share, waves]), how much
  // darker their hollows are, how much lower a ridge hangs at the hem, and how far the hem wavers ([metres, waves]).
  FOLDS = {
    deep: 0.05,
    n: [5, 2.5],
    far: 0.6,
    wander: [
      [0.5, 1.3],
      [0.25, 2.7],
    ],
    vary: [0.35, 1.7],
    shade: 0.42,
    ridge: 0.008,
    waver: [0.01, 1.9],
  },
  SIDE_FOLDS = 0.25, // how much of the folds' depth the cape stands out by at its sides
  FOLD_SEED = 0x2c1b3c6d,
  capeBones = [0, 0, 0];
// A cape's folds across it (u from its left edge, 0, to its right, 1): fold(u) is how far a fold stands out (1) or in (-1),
// round and broad where it stands out and a narrow crease where it goes in, as cloth that hangs in tubes does; hem(u) is how
// far the hem wavers there. Drawn from the person's seed, so that the near and far bodies have the same folds.
function foldsOf(seed, lod) {
  const r = mulberry32(seed ^ FOLD_SEED),
    n = FOLDS.n[lod ? 1 : 0] + r() - 0.5,
    depth = lod ? FOLDS.far : 1,
    [[w0, n0], [w1, n1]] = FOLDS.wander,
    [p0, p1, p2, p3, p4] = [r() * TAU, r() * TAU, r() * TAU, r() * TAU, r() * TAU];
  return {
    fold: u => {
      const wave = Math.cos(TAU * n * u + p0 + w0 * Math.sin(TAU * n0 * u + p1) + w1 * Math.sin(TAU * n1 * u + p2)),
        shallow = FOLDS.vary[0] * (0.5 + 0.5 * Math.cos(TAU * FOLDS.vary[1] * u + p3));
      return depth * (wave > 0 ? Math.sqrt(wave) : -wave * wave) * (1 - shallow);
    },
    hem: u => FOLDS.waver[0] * Math.sin(TAU * FOLDS.waver[1] * u + p4),
  };
}
/**
 * Hangs the cloak a look names from a figure's shoulders, with its clasp and its hem.
 *
 * @param {object} fig The figure being built.
 */
function addCloak(fig) {
  const { body, L: look, sx, metal, trunk, lod, seed } = fig;
  if (!look.cloak) return;
  const cloth = C(look.cloak),
    plated = look.garb === 'armor' ? 1 : 0,
    girth = CAPE.girth[plated],
    over = trunk.lay(girth),
    capY = trunk.capY,
    wide = trunk.at(capY).rx * girth, // the shoulders' half-width under the cape
    { fold, hem } = foldsOf(seed, lod),
    firstAngle = Math.PI - CLOAK_OPEN,
    span = Math.PI + 2 * CLOAK_OPEN,
    wrap = Math.sin(CLOAK_OPEN),
    hemRow = CAPE.hang[CAPE.hang.length - 1],
    // the trunk's rings over the shoulders, near and far alike: the fine ones are left out but for the last, at the neck
    shoulders = trunk.rings(girth, () => cloth, capY, trunk.neckY - 0.001),
    top = shoulders
      .filter(r => !r.fine || r === shoulders[shoulders.length - 1])
      .reverse()
      .map(r => [r[0], r[1], r[2], 0, r[4] + CAPE.back, cloth, 0]);
  let behind = 0;
  const hung = CAPE.hang.map(row => {
    const y = row.y ?? capY - row.under,
      under = underAt(fig, y),
      folds = FOLDS.deep * row.folds; // the hollows of its folds stand off what is under it too
    behind = Math.max(under.back + row.off + folds, behind + row.drift);
    // at its sides the folds hang across the arms, not out from them: only a share of their depth widens it, or the cape stood
    // out from the arms like a board seen from the front
    const ring = [y, Math.max(wide + row.wider, under.half + row.off + SIDE_FOLDS * folds), behind + row.mid, 0, row.mid, cloth, 0];
    ring.hang = row;
    ring.fine = !!row.fine;
    return ring;
  });
  loft(body, 0, 0, 0, [...top, ...hung], CAPE.sides[lod ? 1 : 0], {
    joined: true,
    crease: lod ? SMOOTH : () => HANGS, // a near body's cape hangs in its cloth's finer folds as well
    a0: firstAngle,
    a1: firstAngle + span,
    // over the shoulders it goes with them as the trunk does; below, what hangs beside an arm goes with it, and the rest
    // swings on the cape's own bone
    sk: (y, a, ring) => {
      if (!ring.hang) return trunk.bones(y, a, ring);
      const x = Math.cos(a) * ring[1],
        s = Math.sin(a);
      // what wraps before an arm goes wholly with it; beside and behind it, only back and out, or
      // an arm swung forward carried the cape's side out like a sail
      capeBones[0] = s > 0 ? (x < 0 ? ARM_L : ARM_R) : x < 0 ? CAPE_L : CAPE_R;
      capeBones[1] = ring.hang.low ? CLOAK_LOW : CLOAK; // below the seat it folds on a bone of its own
      capeBones[2] =
        ring.hang.arm *
        sstep(sx - CAPE.beside[0] * trunk.capR, sx - CAPE.beside[1] * trunk.capR, Math.abs(x)) *
        (s > 0 ? lerp(1, CAPE.front, Math.min(1, s / wrap)) : 1);
      return capeBones;
    },
    lay: (point, a, ring) => {
      const row = ring.hang;
      if (!row) {
        over(point, a, ring);
        point[1] += CAPE.lift[plated];
        return;
      }
      // a squared section, and the folds out and in along its normal
      const c = Math.cos(a),
        s = Math.sin(a),
        k = Math.pow(Math.pow(Math.abs(c), row.power) + Math.pow(Math.abs(s), row.power), -1 / row.power),
        u = (a - firstAngle) / span,
        f = fold(u),
        nx = c * ring[2],
        nz = s * ring[1],
        out = (FOLDS.deep * row.folds * f) / (Math.hypot(nx, nz) || 1);
      point[0] = c * ring[1] * k + nx * out;
      point[2] = ring[4] + s * ring[2] * k + nz * out;
      if (row === hemRow) point[1] -= CAPE.hem * Math.max(0, -s) + FOLDS.ridge * Math.max(0, f) + hem(u);
    },
    // darker in the hollows of the folds, the deeper the darker
    tint: (p, a, ring) => (ring.hang ? 1 - FOLDS.shade * ring.hang.folds * (0.5 - 0.5 * fold((a - firstAngle) / span)) : 1),
  });
  const claspY = trunk.neckY - CAPE.clasp,
    [brooch, thick] = CAPE.brooch,
    under = plated ? CUIRASS.girth : 1,
    at = y => trunk.reach(y, 1, under),
    leans = Math.atan2(at(claspY - brooch) - at(claspY + brooch), 2 * brooch); // with the slope of the chest under it
  body.add(shapes.cyl, metal, TRS(0, claspY, at(claspY) + thick / 2, brooch, thick, brooch, 0, Math.PI / 2 - leans, 0));
}

export { addCloak };
