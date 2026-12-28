/**
 * What the town is: its seed, its river, what stands out of its houses, the best places to stand in it, by their keys, and what its map names.
 * @module
 */
import { buildSuspensionBridge, bridgeSolids } from 'roamwright/geometry/towns/landmark-bridge.js';
import { buildDomedHall } from 'roamwright/geometry/towns/landmark-hall.js';
import { buildSteppedTower } from 'roamwright/geometry/towns/landmark-tower.js';

/** Its streets, plots and houses all come of this number. */
export const SEED = 7;

/** The river: how broad it is and how high it stands against the streets, metres. */
export const RIVER = { wide: 190, level: -4.2 };

/** Where the ferry lands along the quay, metres. */
export const FERRY = -59;

/** The x at which stairs lead down from the quay to the water, metres. */
export const STAIRS = [-177, -105, 15, 137];

/** What stands out of the houses; the bridge goes on from the end of a street, over the river. */
export const landmarks = [
  { make: buildDomedHall, near: [-139, -32], size: [47, 47], height: 36 },
  { make: buildSteppedTower, near: [30, -174], size: [29, 29], height: 104 },
  { make: buildSuspensionBridge, solids: bridgeSolids, at: [97.5, 102.5], yaw: Math.PI / 2, size: [RIVER.wide, 7], height: 17 },
];

/** Where one stands and what one looks at, `[x, metres over the ground there, z]`; the keys 1 to 9 lead there. The visit opens at the first. In a
 * street the camera drifts less than it would, for there are walls and trees beside it. */
export const views = [
  { name: 'quay', eye: [-38.8, 1.7, 6.1], look: [-112, 7.5, 0.5], hour: 17.4, drift: 0.3 },
  { name: 'street', eye: [-173.3, 1.7, -69.3], look: [-142.1, 4.6, -67], hour: 16.8, drift: 0.5 },
  { name: 'front', eye: [-31.2, 1.7, -3.9], look: [-52, 2.6, -8.4], hour: 16.2, drift: 0.5 },
  { name: 'avenue', eye: [9.5, 1.7, -75], look: [-3, 8, -150], hour: 16.6, drift: 0.3 },
  { name: 'carrier', eye: [-25, 1.4, -69.2], look: [-28.5, 0.8, -65.9], hour: 13 },
  { name: 'roofs', eye: [152, 44.4, -37.1], look: [102, 28.4, -85.1], hour: 17.3, fly: true },
  { name: 'river', eye: [-149.1, 5.4, 85.5], look: [-39.1, 19, -40], hour: 17.6, fly: true },
  { name: 'ferry', eye: [-95.1, 1.7, 6.1], look: [-51.1, -1.6, 19.5], hour: 17 },
  { name: 'air', eye: [-229.1, 150, 190], look: [10.9, 12, -120], hour: 16.5, fly: true },
];

/** What the map names, and a tap or a long look tells of. */
export const places = [
  { name: 'The domed hall', x: -139.9, z: -32.4, h: 40, reach: 30, kind: 'landmark', desc: 'Under its dome the quarter meets.' },
  { name: 'The stepped tower', x: 29.2, z: -173.9, h: 108, reach: 20, kind: 'landmark', desc: 'The highest roof of the quarter.' },
  { name: 'The footbridge', x: 97.5, z: 102.5, h: 21, reach: 14, kind: 'landmark', desc: 'It hangs over the river from two towers.' },
  { name: 'The ferry stage', x: FERRY, z: 7.5, h: 9, reach: 12, kind: 'landmark', desc: 'The ferry lands here and crosses again.' },
  { name: 'The old street', x: -139.5, z: -66.7, kind: 'district', desc: 'Terraces and shops.' },
  { name: 'The avenue', x: -1.3, z: -140.5, kind: 'district', desc: 'Trees, trams and offices.' },
  { name: 'The quay', x: 60, z: 0, kind: 'district', desc: 'The tram runs along it, and one sits by the water.' },
];
