/**
 * What grows, and what is left of it: a trunk whole, sawn or snapped, standing or fallen, its boughs and roots, the plate of earth a storm
 * tears up with them, a stalk and a mushroom's cap, the bags caterpillars spin in its forks, cushions of moss. Each goes on from its joint: a bough and a root along its front, the rest upright.
 *
 * ```js
 * import { bole, bough } from 'roamwright/geometry/props/growth-parts.js';
 *
 * const { boughs, roots } = bole(into, { high: 5, thick: 0.4, boughs: 6, roots: 5, top: 'whole' });
 * for (const fits of boughs) bough(into, { at: fits.at, fits, forks: 3 });
 * ```
 *
 * @level part
 * @need a trunk, a bough, a root, a stalk, a cap, a nest of silk or cushions of moss, for a plant or a dead tree of my own
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within, withinRock } from './craft.js';
import { bentLine, limb, limbSides, ringed, unround } from './limb.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { stone } from './rock-parts.js';
import { sidesFor, turned } from './turned.js';

const BARK = 0x54463a,
  CUT = 0x9a7d58,
  EARTH = 0x55452f,
  FLUTES = 5, // swells round the foot of a trunk, where its roots begin
  BOLE_SIDES = [12, 7, 5],
  FORK = [0.45, 0.5]; // how far along a bough its fork stands, and how much further the last one does

const upright = new Vector3(0, 1, 0),
  forward = new Vector3(0, 0, 1);

// A place that looks along `out`, its up as near the sky as that allows.
function lookingAlong(at, spot, out) {
  const z = out.clone().normalize(),
    x = new Vector3().crossVectors(upright, z);
  if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
  x.normalize();
  const frame = new Matrix4().makeBasis(x, new Vector3().crossVectors(z, x), z).setPosition(...spot);
  return at ? at.clone().multiply(frame) : frame;
}

/**
 * A trunk, from under the ground up to where it was sawn, snapped or thins out. Joints: `foot`, `top`, and where others grow from it, each told
 * how thick and how long what grows there would be: `roots` round its foot, `boughs` up its sides.
 */
export const bole = definePart(
  'bole',
  {
    high: [0.6, 0.05, 60, 'm'],
    thick: [0.5, 0.02, 12, 'm'], // across, a little over its foot
    narrows: [0.6, 0, 1], // how thick it is at its top, a share of that
    flare: [0.45, 0, 2], // how much wider its foot is
    lean: [0.04, 0, 1.4, 'radians'],
    towards: [null, -7, 7, 'radians'], // which way it leans, from +z towards +x; by chance if not said
    bends: [0.12, 0, 1.5, 'radians'], // how far it strays from straight
    scars: [0, 0, 60], // rings round it, one over another, where a palm's leaves stood
    top: ['sawn'], // or 'snapped', torn off; 'whole', thinning out
    lies: [false], // felled or fallen: along x, its foot at the joint
    boughs: [0, 0, 40],
    clear: [0.35, 0, 0.95], // how much of it is bare of boughs, from its foot
    reach: [1, 0.05, 5], // how long its boughs are beside what is usual
    roots: [0, 0, 14],
    sunk: [0.12, 0, 3, 'm'], // how far it goes on under the ground
    bark: [BARK],
    cut: [CUT], // its wood where it was sawn or torn
    moss: [null], // the colour of what has grown over its foot, if anything has
    mossy: [0.2, 0, 1], // how far up that has crept
  },
  (into, own) => {
    const { high, thick, narrows, flare, lean, bends, top, lies, boughs, clear, reach, roots, bark, cut, detail, seed } = own,
      chance = mulberry32(seed),
      half = thick / 2,
      sides = BOLE_SIDES[detail],
      byChance = chance() * TAU,
      turn = own.towards ?? byChance,
      scars = detail > 1 ? 0 : Math.round(own.scars),
      rows = Math.max(2, scars * 2, Math.min([9, 5, 3][detail], Math.ceil(high / (thick * 1.6)) + 2 - detail)),
      // in the hollow under a scar or on its lip
      scarred = (share, lip, hollow) => (scars ? (Math.round(share * rows) % 2 ? lip : hollow) : 1),
      sunk = lies ? 0 : own.sunk,
      whole = top === 'whole',
      line = [[0, 0, 0], ...bentLine(chance, { long: high, steps: rows, curl: bends, yaw: turn, pitch: Math.PI / 2 - lean }).slice(1)],
      along = share => {
        const s = Math.min(rows - 1e-6, share * rows),
          i = Math.floor(s);
        return line[i].map((value, k) => lerp(value, line[i + 1][k], s - i));
      },
      // widest at the ground, soon a trunk, then slowly thinner
      girth = share =>
        half * (lerp(1, whole ? 0 : narrows, whole ? share ** 1.3 : share) + flare * Math.exp((-share * high) / (thick * 0.55))),
      fluted = unround(chance, 0.2, FLUTES),
      swollen = unround(chance, 0.05, 2),
      torn = Array.from({ length: sides }, () => chance()),
      ring = ([x, y, z], radius, foot, bright, lift = null) =>
        Array.from({ length: sides }, (_, i) => {
          const a = (i / sides) * TAU,
            r = radius * lerp(swollen(a), fluted(a), foot);
          return [x + Math.sin(a) * r, y + (lift ? lift[i] : 0), z + Math.cos(a) * r, bright * (0.9 + 0.2 * torn[(i * 5) % sides])];
        }),
      splinter = top === 'snapped' ? torn.map(share => (share - 0.35) * Math.min(thick * 1.5, high * 0.5)) : null,
      // lying, it rests on its own girth and goes along +x
      frame = lies
        ? standAt(own, [0, half * 0.86, 0])
            .at.multiply(new Matrix4().makeRotationZ(-Math.PI / 2))
            .multiply(new Matrix4().makeRotationY(turn))
        : own.at,
      placed = { ...own, at: frame },
      tone = 0.88 + 0.24 * chance();
    within(into, 'wood', placed, builder => {
      const footed = share => Math.exp((-share * high) / (thick * 0.5)),
        // moss ends in a ragged edge of its own, which the bark goes on from
        mossed = own.moss === null ? 0 : own.mossy,
        shares = Array.from({ length: rows + 1 }, (_, i) => i / rows),
        bare = mossed ? shares.findIndex(share => share > mossed) : 0,
        ringAt = (share, lift = null) =>
          ring(
            along(share),
            Math.max(girth(share) * scarred(share, 1.05, 0.95), 0.002),
            footed(share),
            (0.86 + 0.24 * share) * scarred(share, 1.08, 0.8),
            lift,
          ),
        rings = shares.map(share => ringAt(share, share === 1 ? splinter : null));
      if (bare > 0) {
        const edge = torn.map((_, i) => (torn[(i * 3 + 1) % sides] - 0.5) * Math.min(thick * 1.4, (high / rows) * 0.4));
        rings.splice(bare, 0, ringAt(Math.min(mossed, shares[bare] - 0.2 / rows), edge));
      }
      if (sunk) rings.unshift(ring([0, -sunk, 0], girth(0) * 1.04, 1, 0.7));
      if (bare > 0) {
        const edge = bare + (sunk ? 1 : 0);
        ringed(builder, rings.slice(0, edge + 1), dim(C(own.moss), tone));
        ringed(builder, rings.slice(edge), dim(C(bark), tone));
      } else ringed(builder, rings, dim(C(own.moss !== null && mossed >= 1 ? own.moss : bark), tone));
      const end = along(1),
        wood = dim(C(cut), tone),
        face = (rim, middle, shades) => {
          const heart = Array.from({ length: sides }, () => [...middle, shades[1]]);
          ringed(builder, [rim.map(([x, y, z]) => [x, y, z, shades[0]]), heart], wood);
        };
      if (top === 'sawn') {
        const rim = rings.at(-1);
        if (!detail) {
          const within = rim.map(([x, y, z]) => [lerp(end[0], x, 0.82), y + 0.002, lerp(end[2], z, 0.82), 1.06]);
          ringed(builder, [rim.map(([x, y, z]) => [x, y, z, 0.7]), within], wood);
          face(within, end, [1.06, 0.86]);
        } else face(rim, end, [0.9, 1]);
      } else if (splinter) face(rings.at(-1), [end[0], end[1] - Math.min(thick, high) * 0.25, end[2]], [1, 0.55]);
      if (lies && !roots) face([...rings[0]].reverse(), along(0), [0.8, 0.9]);
    });
    const growing = (share, out, wide, long, up) => {
        const [x, y, z] = along(share),
          pitch = new Vector3(Math.sin(out), up, Math.cos(out)),
          r = girth(share) * 0.6;
        return { at: lookingAlong(frame, [x + Math.sin(out) * r, y, z + Math.cos(out) * r], pitch), wide, long, bone: own.bone };
      },
      // what lies has none beneath it
      free = joint => !lies || forward.clone().transformDirection(joint.at).y > -0.35;
    const [x, y, z] = along(1);
    return {
      foot: {
        at: lies ? lookingAlong(frame, [0, 0, 0], new Vector3(0, -1, 0)) : standAt(own, [0, 0, 0]).at,
        wide: girth(0) * 2,
        bone: own.bone,
      },
      top: standAt(placed, [x, y, z], thick * narrows, thick * narrows),
      roots: Array.from({ length: roots }, (_, i) => {
        const joint = growing(0, (i / roots) * TAU + chance() * 0.6, thick * 0.48, (0.9 + 0.8 * chance()) * thick * 2.6, 0);
        joint.over = thick * 0.16;
        return joint;
      }),
      boughs: Array.from({ length: boughs }, (_, i) => {
        const share = lerp(clear, whole ? 0.93 : 0.97, (i + 0.6 * chance()) / boughs);
        return growing(
          share,
          turn + i * 2.4 + chance() * 0.5,
          Math.min(girth(share) * 1.4, thick * 0.5),
          high * reach * (0.24 + 0.2 * chance()) * (1.25 - share * 0.75),
          0.35 + 0.5 * chance(),
        );
      }).filter(free),
    };
  },
);

/** A bough out along its joint's front, its last wood forked. It takes its size from the trunk it grows on, if it is told none. */
export const bough = definePart(
  'bough',
  {
    long: [null, 0.02, 40, 'm'],
    thick: [null, 0.004, 6, 'm'],
    forks: [2, 0, 6],
    bends: [0.6, 0, 3, 'radians'],
    rise: [0.35, -2, 2, 'radians'], // how far it turns up on its way; under nought it hangs
    tip: [0, 0, 1], // how thick it ends: over nought it is broken short
    bark: [BARK],
  },
  (into, own) => {
    const { fits, forks, bends, rise, tip, bark, detail, seed } = own,
      long = own.long ?? fits?.long ?? 1.2,
      thick = own.thick ?? fits?.wide ?? 0.09,
      chance = mulberry32(seed),
      color = dim(C(bark), 0.85 + 0.3 * chance());
    const ends = [];
    within(into, 'wood', own, builder => {
      const grow = (from, length, across, yaw, pitch, left) => {
        const steps = left ? 4 - detail : Math.max(2, 3 - detail),
          line = bentLine(chance, { long: length, steps, curl: bends, rise, from, yaw, pitch });
        limb(builder, line, { thick: across, tip, sides: limbSides(across, detail), chance }, color);
        ends.push(line.at(-1));
        if (!left) return;
        let side = chance() < 0.5 ? -1 : 1;
        for (let i = 0; i < forks; i++, side = -side) {
          const share = FORK[0] + (FORK[1] * (i + 0.5 * chance())) / forks,
            s = Math.min(steps - 1e-6, share * steps),
            k = Math.floor(s),
            spot = line[k].map((value, axis) => lerp(value, line[k + 1][axis], s - k));
          grow(
            spot,
            length * (0.35 + 0.3 * chance()),
            across * lerp(1, 0.3, share) * 0.75,
            yaw + side * (0.45 + 0.45 * chance()),
            pitch + (chance() - 0.35) * 0.7,
            left - 1,
          );
        }
      };
      grow([0, 0, 0], long, thick, 0, 0, forks ? 1 : 0);
    });
    const tips = ends.map(end => standAt(own, end)); // its own first, then its forks'
    return { tip: tips[0], tips };
  },
);

/**
 * The bag of silk a brood of caterpillars spins in the fork of a bough, ragged and grey, thickest at the fork. It lies along its joint's front, so that it
 * goes on a trunk's `boughs`. No joints.
 */
export const silkNest = definePart(
  'silkNest',
  {
    long: [0.6, 0.03, 6, 'm'],
    wide: [null, 0.02, 4, 'm'], // half of that, if not said
    odds: [1, 0, 1], // how often a fork has one
    silk: [0xc4bb9d],
  },
  (into, own) => {
    const { long, seed, detail } = own,
      chance = mulberry32(seed + 77);
    if (chance() >= own.odds) return {};
    const size = 0.6 + 0.6 * chance(),
      wide = (own.wide ?? long / 2) * size,
      silk = C(own.silk, 0.1, chance),
      sides = detail > 1 ? 4 : 7,
      rows = detail > 1 ? 2 : 4,
      ragged = Array.from({ length: sides * (rows + 1) }, () => 0.7 + 0.6 * chance());
    within(into, 'cloth', own, builder =>
      sampleSurface(
        builder,
        sides,
        rows,
        (u, v) => {
          const side = Math.round(u * sides) % sides,
            row = Math.round(v * rows),
            around = (side / sides) * TAU,
            out = (wide / 2) * Math.sin(Math.PI * (0.12 + 0.88 * (1 - v)) ** 1.3) * ragged[row * sides + side] * (row % rows ? 1 : 0);
          return [Math.cos(around) * out * 0.7, Math.sin(around) * out - v * 0.1 * long, long * size * (v - 0.08)];
        },
        (u, v) => dim(silk, 0.7 + 0.3 * v + 0.12 * Math.sin(u * 19)),
      ),
    );
    return {};
  },
);

/** A root out along its joint's front, over the ground at first and then into it. It takes its size from the trunk's joint. */
export const root = definePart(
  'root',
  {
    long: [null, 0.05, 60, 'm'],
    thick: [null, 0.01, 8, 'm'],
    bends: [0.9, 0, 4, 'radians'],
    forks: [1, 0, 6],
    over: [null, 0, 6, 'm'], // how far over the ground its joint is
    shows: [0.75, 0, 1], // how much of it lies above ground
    torn: [false], // out of the ground, and free in the air
    groundAt: [null], // the ground's height by place, `(x, z) => y`, in the frame the whole is built in: `at` counts for it. Level if not said
    bark: [BARK],
  },
  (into, own) => {
    const { fits, bends, forks, shows, torn, groundAt, bark, detail, seed } = own,
      long = own.long ?? fits?.long ?? 1.2,
      thick = own.thick ?? fits?.wide ?? 0.12,
      over = own.over ?? fits?.over ?? thick * 0.3,
      chance = mulberry32(seed),
      color = dim(C(bark), 0.82 + 0.3 * chance()),
      at = own.at ?? new Matrix4(),
      spot = new Vector3(),
      level = spot.setFromMatrixPosition(at).y - over,
      ground = groundAt ?? (() => level),
      // on the ground: humped where it leaves the trunk, half out of the soil on its way, and gone at its tip
      settled = (line, across, from) =>
        line.map(([x, , z], i) => {
          const share = lerp(from, 1, i / (line.length - 1)),
            hump = (over - across * 0.1) * (1 - share) ** 3 + across * 0.18 * Math.sin(share * 9 + seed);
          spot.set(x, 0, z).applyMatrix4(at);
          return [spot.x, ground(spot.x, spot.z) + hump - (across / 2 + 0.03) * (share / shows) ** 4, spot.z];
        });
    within(into, 'wood', torn ? own : { bone: own.bone }, builder => {
      const grow = (from, length, across, yaw, share, left) => {
        const steps = Math.max(2, (left ? 5 : 4) - detail),
          line = bentLine(chance, { long: length, steps, curl: bends, rise: torn ? 0.3 * (chance() - 0.5) : 0, from, yaw });
        limb(builder, torn ? line : settled(line, across, share), { thick: across, sides: limbSides(across, detail), chance }, color);
        for (let i = 0; i < left; i++) {
          const k = 1 + Math.floor(chance() * (steps - 1.01)),
            here = k / steps;
          grow(
            line[k],
            length * (1 - here) * (0.6 + 0.5 * chance()),
            across * lerp(1, 0.25, here) * 0.75,
            yaw + (chance() < 0.5 ? -1 : 1) * (0.4 + 0.5 * chance()),
            lerp(share, 1, here),
            0,
          );
        }
      };
      grow([0, 0, 0], long, thick, 0, 0, detail > 1 ? 0 : forks);
    });
    return {};
  },
);

/** The plate of earth and root that comes up with a tree the wind throws, square to its joint's front. Joints: `roots`, round its rim. */
export const rootPlate = definePart(
  'rootPlate',
  {
    wide: [null, 0.1, 20, 'm'],
    thick: [0.3, 0.02, 4, 'm'],
    roots: [9, 0, 30],
    earth: [EARTH],
    clods: [12, 0, 400], // how many lumps of it stand out of its face
    strands: [0, 0, 200], // and how many thin roots wander over that, from its middle outwards
    bark: [BARK],
  },
  (into, own) => {
    const { fits, thick, roots, earth, clods, strands, detail, seed } = own,
      half = (own.wide ?? (fits?.wide ?? 0.6) * 2.4) / 2,
      chance = mulberry32(seed),
      swells = unround(chance, 0.26),
      crumbs = Array.from({ length: 24 }, () => 0.8 + 0.34 * chance()), // earth has fallen from its rim here and not there
      strays = angle => swells(angle) * crumbs[Math.floor((((angle % TAU) + TAU) / TAU) * 24 + 0.5) % 24],
      laid = standAt(own, [0, 0, 0]).at.multiply(new Matrix4().makeRotationX(Math.PI / 2)),
      profile = [
        [half * 0.42, -thick * 0.75, 0.75],
        [half * 0.92, -thick * 0.05, 0.9],
        [half * 0.8, thick * 0.5, 1.08],
        [half * 0.42, thick * 0.95, 0.9],
        [0, thick * 0.7, 0.72],
      ];
    withinRock(into, { ...own, at: laid }, builder =>
      turned(builder, detail > 1 ? profile.slice(1) : profile, { sides: [24, 13, 7][detail], drawn: strays }, C(earth)),
    );
    const least = mulberry32(seed + 1), // of its own, so that the roots stay where they are however many lumps there are
      face = share => thick * lerp(0.86, 0.3, share * share), // about how far out its face is, that share of the way to its rim
      onFace = (angle, share, out = 0) => {
        const far = half * share * strays(angle);
        return [Math.sin(angle) * far, face(share) + out, Math.cos(angle) * far];
      };
    for (let i = 0; i < clods >> detail; i++) {
      const wide = half * (0.07 + 0.15 * least() ** 2),
        [x, y, z] = onFace(i * 2.4, 0.88 * Math.sqrt(least()), -wide * 0.3),
        at = laid.clone().multiply(new Matrix4().makeRotationY(least() * TAU).setPosition(x, y, z));
      stone(into, { at, wide, made: 'field', stone: earth, mottled: 0.24, soil: 0, sunk: 0, seed: i + 1, detail: 2 });
    }
    within(into, 'wood', { ...own, at: laid }, builder => {
      for (let i = 0; i < strands; i++) {
        const from = (i / strands) * TAU,
          reach = 0.6 + 0.45 * least(),
          line = Array.from({ length: 6 }, (_, k) =>
            onFace(from + 0.3 * Math.sin(i + k * 0.9), 0.08 + (reach * k) / 5, half * 0.02 * (k % 2 ? 1.6 : 0.4)),
          );
        limb(
          builder,
          line,
          { thick: half * (0.03 + 0.04 * least()), tip: 0.25, sides: 4, chance: least },
          dim(C(own.bark), 0.8 + 0.5 * least()),
        );
      }
    });
    return {
      roots: Array.from({ length: roots }, (_, i) => {
        const a = (i / roots) * TAU + chance() * 0.5,
          out = half * strays(a) * 0.8,
          to = new Vector3(Math.sin(a), 0.25 + 0.7 * chance(), Math.cos(a)),
          at = lookingAlong(laid, [Math.sin(a) * out, thick * 0.3, Math.cos(a) * out], to);
        return { at, wide: half * (0.11 + 0.13 * chance()), long: half * (0.5 + 0.74 * chance()), bone: own.bone };
      }),
    };
  },
);

/** A stalk, bending as it rises. Joint: `top`, leaning as its end does. */
export const stalk = definePart(
  'stalk',
  {
    high: [0.09, 0.005, 12, 'm'],
    thick: [0.02, 0.001, 3, 'm'],
    narrows: [0.7, 0, 1], // how thick it ends, a share of that
    swells: [0.5, 0, 3], // how much thicker its foot is
    lean: [0.12, 0, 1.4, 'radians'],
    bends: [0.3, 0, 3, 'radians'],
    color: [0xc9bda4],
  },
  (into, own) => {
    const { high, thick, narrows, swells, lean, bends, color, detail, seed } = own,
      chance = mulberry32(seed),
      line = bentLine(chance, {
        long: high,
        steps: 4 - detail,
        curl: bends,
        rise: lean * 0.6,
        yaw: chance() * TAU,
        pitch: Math.PI / 2 - lean,
      }),
      sides = Math.min(9, sidesFor(thick / 2, detail)),
      last = line.length - 1,
      stray = unround(chance, 0.06);
    within(into, 'wood', own, builder =>
      ringed(
        builder,
        line.map(([x, y, z], i) => {
          const share = i / last,
            r = (thick / 2) * (lerp(1, narrows, share) + swells * (1 - share) ** 4);
          return Array.from({ length: sides }, (_, k) => {
            const a = (k / sides) * TAU;
            return [x + Math.sin(a) * r * stray(a), y - (i ? 0 : thick * 0.2), z + Math.cos(a) * r * stray(a), 0.78 + 0.26 * share];
          });
        }),
        C(color),
      ),
    );
    const [end, before] = [line[last], line[last - 1]],
      up = new Vector3(...end).sub(new Vector3(...before)).normalize(),
      tilt = new Matrix4().makeRotationAxis(new Vector3().crossVectors(upright, up).normalize(), upright.angleTo(up)).setPosition(...end);
    return { top: { at: own.at ? own.at.clone().multiply(tilt) : tilt, wide: thick * narrows, deep: thick * narrows, bone: own.bone } };
  },
);

// The outline of a cap from its rim to its crown, shares of its half breadth and of its height.
const CAPS = {
  dome: [[1, 0], [0.97, 0.3], [0.8, 0.66], [0.5, 0.9], [0, 1]], // prettier-ignore
  bell: [[1, 0], [0.86, 0.24], [0.66, 0.55], [0.4, 0.86], [0, 1]], // prettier-ignore
  flat: [[1, 0.35], [0.98, 0.7], [0.72, 0.96], [0.36, 1], [0, 0.94]], // prettier-ignore
  funnel: [[1, 0.94], [0.97, 1], [0.7, 0.78], [0.35, 0.5], [0, 0.4]], // prettier-ignore
};

/** A mushroom's cap, its gills under it, set on the top of a stalk or by itself. Joint: `top`. */
export const cap = definePart(
  'cap',
  {
    wide: [0.075, 0.004, 12, 'm'],
    high: [0.03, 0.002, 6, 'm'],
    shape: ['dome'], // or 'bell', 'flat', 'funnel'
    ragged: [0.06, 0, 0.5], // how far its rim strays from round
    color: [0x9a6a42],
    rim: [1.12, 0.3, 2], // how bright its rim is beside its crown
    gills: [0xb9a586],
  },
  (into, own) => {
    const { wide, high, shape, ragged, color, rim, gills, detail, seed } = own,
      half = wide / 2,
      outline = CAPS[shape];
    if (!outline) throw new Error(`cap has no shape "${shape}". It may be ${Object.keys(CAPS).join(', ')}.`);
    const drawn = unround(mulberry32(seed), ragged),
      sides = Math.max(detail ? 6 : 10, sidesFor(half, detail)),
      kept = detail ? outline.filter((_, i) => i % 2 === 0) : outline,
      [low] = outline[0].slice(1);
    within(into, 'cloth', own, builder => {
      turned(
        builder,
        kept.map(([r, y]) => [r * half, y * high, lerp(1, rim, r ** 3)]),
        { sides, drawn },
        C(color),
      );
      const under = shape === 'funnel' ? 0.05 : low + 0.22;
      turned(builder, [[half * 0.12, high * under, 0.5], [half * 0.7, high * lerp(under, low, 0.45), 0.8], [half, high * low, 1]], { sides, drawn }, C(gills)); // prettier-ignore
    });
    return { top: standAt(own, [0, high * outline.at(-1)[1], 0], wide * 0.5, wide * 0.5) };
  },
);

const PILLOW = { sides: [18, 12, 8], rows: [5, 4, 3], sunk: 0.05 }; // of one cushion: its corners by how near it is seen, and metres its edge is in the ground

/**
 * Cushions of moss: low domes, soft and lumpy, each ending in a ragged edge in the ground, together in a mat or, `ring`, round the rim of something (a pool, a
 * spring, a flagstone).
 */
export const mossCushions = definePart(
  'mossCushions',
  {
    wide: [1, 0.05, 60, 'm'], // the ground they lie on
    deep: [null, 0.05, 60, 'm'], // as wide, if not said
    count: [4, 1, 60],
    ring: [false], // round its rim, not over the whole of it
    least: [0.4, 0.05, 10, 'm'], // how wide the smallest is, and the largest
    most: [0.9, 0.05, 10, 'm'],
    tall: [0.24, 0.02, 1], // how high each stands, a share of its breadth
    ragged: [0.2, 0, 0.6], // how far its edge runs in and out, a share of its reach
    moss: [0x55603a], // one colour, or several of which each cushion has one
    groundAt: [null], // the ground's height by place, `(x, z) => y`, in the frame the whole is built in; `true`, as its site knows it. Level if not said
    stuff: ['cloth'],
  },
  (into, own) => {
    const { wide, count, ring, least, most, tall, ragged, detail, stuff } = own,
      deep = own.deep ?? wide,
      groundAt = own.groundAt === true ? into.groundAt : own.groundAt,
      frame = own.at ?? new Matrix4(),
      foot = new Vector3(),
      lies = (x, z) => {
        if (!groundAt) return 0;
        foot.set(x, 0, z).applyMatrix4(frame);
        return groundAt(foot.x, foot.z) - foot.y;
      },
      colours = [own.moss].flat(),
      chance = mulberry32(own.seed);
    within(into, stuff, own, builder => {
      for (let i = 0; i < count; i++) {
        const size = lerp(least, most, chance()),
          angle = ((i + chance() * 0.7) / count) * TAU,
          out = ring ? 0.94 + chance() * 0.16 : Math.sqrt((i + chance() * 0.6) / count) * 0.62,
          [cx, cz] = [Math.sin(angle) * out * (wide / 2), Math.cos(angle) * out * (deep / 2)],
          long = 0.75 + chance() * 0.5,
          turn = chance() * TAU,
          waves = [2, 3, 5, 9].map((times, n) => ({ times, by: chance() * TAU, far: ragged / (n + 1.6) })),
          lumps = chance() * TAU,
          tone = C(colours[i % colours.length], 0.1, chance);
        sampleSurface(
          builder,
          PILLOW.sides[detail],
          PILLOW.rows[detail],
          (u, v) => {
            const way = u * TAU,
              far = (1 + waves.reduce((sum, { times, by, far: swing }) => sum + swing * Math.sin(times * way + by), 0)) * v * (size / 2),
              [px, pz] = [Math.sin(way) * far * long, (Math.cos(way) * far) / long],
              [x, z] = [cx + px * Math.cos(turn) + pz * Math.sin(turn), cz - px * Math.sin(turn) + pz * Math.cos(turn)],
              lump = 1 + 0.16 * Math.sin((px / size) * 13 + lumps) * Math.cos((pz / size) * 11 + lumps * 2);
            return [x, lies(x, z) + tall * size * lump * Math.sqrt(Math.max(0, 1 - v ** 2.4)) - PILLOW.sunk * v ** 3, z];
          },
          // darker and wetter towards the foot
          (u, v) => dim(tone, (1.12 - 0.5 * v ** 2) * (0.92 + 0.16 * chance())),
          { blend: true },
        );
      }
    });
    return { top: standAt(own, [0, tall * most, 0], wide * 0.5, deep * 0.5) };
  },
);
