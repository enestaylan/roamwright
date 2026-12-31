/**
 * The Odeon's roof: the great arch over the stage, the six ribs that run back from it to the rear wall, the stretched skin and the cloths under it, the girders the lamps hang from, and
 * the net of glass between the arch and the front.
 * @module
 */
import { clothBuilder } from 'roamwright/geometry/cloth/hung-cloth.js';
import { ribbedRoof } from 'roamwright/geometry/cloth/ribbed-roof.js';
import { bowedEdge, paneCurtain } from 'roamwright/geometry/towns/pane-curtain.js';
import { layLampRig } from 'roamwright/geometry/towns/lamp-rig.js';
import { layTruss } from 'roamwright/geometry/towns/lattice-truss.js';
import { layTube } from 'roamwright/geometry/builder/city-tube.js';
import { ARCH, LEVELS, METAL, RIBS, STONE, archAt } from './figures.js';

const STEEL = { surface: 'metal', colour: METAL.steel, wear: 0.35 },
  RIB_FOOT = 18.6, // metres: where a rib leaves the cone of tubes that bears it
  WALL_TOP = 16.6,
  RIG = { x0: -15, x1: 1.5, half: 14.5, y: 15.2 }, // the square of girders
  FLAP = 45.3; // where the skin's end meets the arch

const CLOTH = { skin: 0xe4dac8, strips: 0xdcc8a2, panels: 0xd8c7a6 }; // sRGB

const mix = (a, b, share) => a + (b - a) * share;

// From its foot a rib climbs steeply and then lies flatter towards the arch.
function ribLine({ foot: [fx, fz], meets }, parts = 20) {
  const [ax, ay, az] = archAt(meets);
  return Array.from({ length: parts + 1 }, (_, i) => {
    const share = i / parts;
    return [
      mix(fx, ax - 1.4, share),
      mix(RIB_FOOT, ay - 0.5, 1 - (1 - share) ** 1.75) + 1.1 * Math.sin(Math.PI * share),
      mix(fz, az, share),
    ];
  });
}

/**
 * The arch, its ribs with the cones of tubes they stand on, and the square of girders.
 *
 * @param {ReturnType<import('./mason.js').createMason>} mason What they are built into.
 */
export function buildSteel(mason) {
  const { faces, slender, use, box } = mason,
    { half, middle, deep, wide } = ARCH,
    line = Array.from({ length: 73 }, (_, i) => archAt(middle - half + (2 * half * i) / 72));
  layTruss(faces, { ...{ laceInto: slender, line, deep, wide, bay: 3.3, chord: 0.17, lace: 0.075, sides: 8, steel: STEEL }, taper: share => 0.35 + 0.65 * Math.min(1, 9 * Math.min(share, 1 - share)) }); // prettier-ignore
  for (const z of [middle - half, middle + half])
    box(ARCH.foot - 1.7, ARCH.foot + 1.7, z - 1.6, z + 1.6, -9, ARCH.y + 0.1, {
      stuff: { ...STONE, surface: 'concrete', colour: 0xaaa59a },
    });
  for (const rib of RIBS) {
    const points = ribLine(rib),
      [x, y, z] = points[0],
      out = Math.hypot(x, z);
    layTruss(slender, { ...{ line: points, deep: 1.7, wide: 1.25, bay: 1.9, chord: 0.085, lace: 0.036, steel: STEEL }, taper: share => Math.min(1, 0.45 + share * 5) }); // prettier-ignore
    // four tubes spread from one point of the wall to bear it, stayed outward
    use(STEEL, slender);
    const foot = [x * (45.4 / out), WALL_TOP, z * (45.4 / out)],
      [ox, oz] = [x / out, z / out];
    for (const [across, along] of [
      [-1.3, -1],
      [1.3, -1],
      [-1, 1.6],
      [1, 1.6],
    ])
      // prettier-ignore
      layTube(slender, [foot, [x - oz * across - ox * along, y + 0.35 + along * 0.4, z + ox * across - oz * along]], 0.07, { sides: 6 });
    slender.turned(foot, [[0.3, -0.3], [0.3, 0.05], [0.12, 0.2]], { sides: 12 }); // prettier-ignore
    // and a stay goes down from its foot to a block in the slope behind the wall
    const held = [x + ox * 5.5, rib.ground, z + oz * 5.5];
    layTube(slender, [[x, y, z], held], 0.035, { sides: 5 });
    slender.turned(held, [[0.34, -0.6], [0.34, 0.22], [0.1, 0.3]], { sides: 12 }); // prettier-ignore
  }
  buildRig(mason);
}

// The square of girders over the first rows, on cables from the arch and the ribs.
function buildRig({ slender }) {
  const { x0, x1, half, y } = RIG;
  layLampRig(slender, {
    ...{ y, looksTo: [-3.5, LEVELS.stage + 0.5, 0], boxes: [0, 2] },
    corners: [[x0, -half], [x0, half], [x1, half], [x1, -half]], // prettier-ignore
    hangsFrom: ([x, z]) => [x + (x < -10 ? -4 : 3), x < -10 ? 25 : archAt(z)[1] - 3.6, z],
  });
}

/** @returns {{ skin: ReturnType<typeof clothBuilder>, sheets: ReturnType<typeof clothBuilder> }} The stretched skin and the cloths that hang under it, with tags the wind reads. */
export function buildCloth() {
  const [skin, sheets] = [clothBuilder(), clothBuilder()],
    end = ([fx, fz], side) =>
      Array.from({ length: 21 }, (_, i) => {
        const share = i / 20,
          [ax, ay, az] = archAt(FLAP * side);
        return [mix(fx, ax - 0.8, share), mix(RIB_FOOT, ay, share) - 0.5 * Math.sin(Math.PI * share), mix(fz, az, share)];
      }),
    lines = [end(RIBS[0].foot, 1), ...RIBS.map(rib => ribLine(rib)), end(RIBS.at(-1).foot, -1)],
    bays = lines.length - 1;
  ribbedRoof(skin, {
    ...{ ribs: lines, colour: CLOTH.skin, dip: 1.3, over: 0.25, bow: 3.4, bowEnd: 1.4, seed: 7 },
    bows: Array.from({ length: bays }, (_, i) => (i === 0 || i === bays - 1 ? 0 : 3.6)),
  });
  ribbedRoof(sheets, {
    ...{ ribs: lines.slice(1, -1), dip: 1.3, over: 0.25, bow: 3.4, seed: 11, skin: false },
    sheets: [
      // by the arch long strips hang down past its lower chord, each by its own; behind them panels in loops, row on row, as they have hung since 2021 (24, 27, 28)
      {
        rows: 5,
        from: 0.77,
        to: 0.985,
        wide: 0.75,
        long: 3.1,
        ragged: 0.5,
        gap: 0.45,
        under: 0.4,
        colour: CLOTH.strips,
        missing: 0.14,
        askew: 0.16,
      },
      {
        ...{ kind: 'festoons', rows: 10, from: 0.2, to: 0.78, wide: 2.5, long: 2.2, ragged: 0.3, gap: 0.15, under: 0.6 },
        ...{ sag: 0.5, pleats: 4, tails: 1.1, askew: 0.1, colour: CLOTH.panels, missing: 0.03 },
      },
    ],
  });
  return { skin, sheets };
}

const NODES = [-FLAP + 1, -27, -9.4, 9.4, 27, FLAP - 1]; // held by a node every eighteen metres, the net hangs up in a bow between them

/** @returns {ReturnType<typeof paneCurtain>} The net from the arch down to its free edge. */
export function glassNet() {
  const half = NODES.at(-1),
    forth = z => mix(9.6, 17.6, Math.min(1, (1 - Math.abs(z) / half) * 1.6)),
    foot = bowedEdge(NODES.map(z => [0, 15.4, z])).map(([, y, z]) => [forth(z), y, z]);
  return paneCurtain({
    foot,
    belly: [0.9, -1.1, 0],
    top: ([, , z]) => {
      const [x, y] = archAt(z);
      return [x + 1.4, y - 1.2, z];
    },
  });
}

/**
 * The cables along the net's edge and the stays that tie its nodes to the front's walls.
 *
 * @param {ReturnType<import('./mason.js').createMason>} mason What they are built into.
 */
export function buildStays(mason) {
  const { slender, use } = mason;
  const { edge } = glassNet();
  use({ surface: 'metal', colour: 0x4a4e50, wear: 0.4 }, slender);
  layTube(slender, edge, 0.045, { sides: 6 });
  for (const z of NODES.slice(1, -1)) {
    const [x, y] = edge.reduce((best, point) => (Math.abs(point[2] - z) < Math.abs(best[2] - z) ? point : best)),
      node = [x, y - 0.35, z];
    slender.turned([x, y - 0.5, z], [[0.02, 0], [0.16, 0.12], [0.16, 0.3], [0.02, 0.42]], { sides: 10 }); // prettier-ignore
    for (const to of [[10, LEVELS.stage + 12, z * 1.02], [12.5, 12.5, z + 1.6], [12.5, 12.5, z - 1.6]]) layTube(slender, [node, to], 0.03, { sides: 5 }); // prettier-ignore
  }
}
