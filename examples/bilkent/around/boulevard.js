/**
 * Planting along Bilkent Boulevard and the fences on both boulevards. The northern wood narrows between the carriageway
 * and the service road. South of the median, the open pine trunks give way to a hedge after the car park.
 * The ends of the wire and the depths of the brush are estimates from the walks.
 * @module
 */
import { readMapLine as read } from 'roamwright/geometry/maps/map-features.js';

const neck = read('509,-1330 553,-1349 592,-1366 611,-1375 611,-1386 587,-1375 549,-1356 508,-1337'),
  grove = read('611,-1375 705,-1421 702,-1437 664,-1416 609,-1389');

/** The fence leaves both the car park and the path by the junction open. */
export const PARK_WIRE = { line: read('622.3,-1355.9 626.2,-1357.8 722.2,-1401.7'), high: 2, post: 2.6, colour: 0x48534a };

// The ivy turns in behind the security cabin and goes on along the drive (road/35). The spruces between the hall and hotel stand in the open.
// At the bend the wire passes on the street side of an older pine. The ends of the runs are estimates.
const ivy = read('1232.4,-846 1236.2,-819 1242.69,-785 1247.8,-761 1262,-697.6 1257.4,-692 1251.8,-690.5'),
  scrub = read('1291.7,-566 1320.1,-429 1356.65,-279.5 1386.7,-152.6 1390.63,-129 1392.8,-108.6 1394.2,-86.5 1394.5,-76');

/** Green chain link under the ivy, showing through the thorn and dry grass farther south. */
export const WALK_WIRE = [ivy, scrub].map(line => ({ line, high: 1.8, post: 2.8, colour: 0x495948, wear: 0.42 }));

/** Scrub grown through the mesh with a taller, uneven back among the pines. */
const PARK_HEDGE = {
  line: PARK_WIRE.line,
  width: 0,
  plants: [
    { kinds: ['wildHedge'], every: 3.25, side: 1, back: 0.85, loose: 0.045, needs: 1.4, isHedge: true, size: [1.34, 1.98] },
    { kinds: ['thicket', 'ivyBank', 'bramble'], every: 1.75, side: 1, back: 0.16, loose: 0.1, needs: 0.5, size: [0.64, 1.12] },
  ],
};

/** Fill between the avenue trees. Leave the ground under the restaurant grove mostly open. */
export const GATE_WOOD = {
  rect: { x0: 500, x1: 713, z0: -1444, z1: -1322 },
  seed: 327,
  ways: [PARK_HEDGE],
  trees: [
    { points: neck, kinds: { blackPine: 7, locust: 3 }, apart: 3.7, size: [0.78, 1.09] },
    { points: grove, kinds: { blackPine: 6, locust: 2 }, apart: 4.8, size: [0.72, 1.07], kept: 0.7 },
  ],
  shrubs: [
    { points: neck, kinds: { underwood: 5, thicket: 4, lowJuniper: 1 }, apart: 2.3, size: [0.85, 1.6], kept: 0.84 },
    { points: grove, kinds: { bunchGrass: 5, underwood: 1 }, apart: 2.9, size: [0.65, 1.15], kept: 0.53 },
  ],
};
