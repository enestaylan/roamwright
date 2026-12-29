/**
 * The pond below Bilkent Park: the dam with the pale track on its crown, the tracks round the water, the dry pitch, and where nothing grows. What is built and what
 * stands in the water is in `pond-deck.js`. All of it from the satellite's picture.
 * @module
 */
import { smoothRoads } from 'roamwright/geometry/ground/smooth-roads.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { LAKES } from '../data/beyond.js';

const EARTH = { surface: 'unpaved', colour: 0xb3a688, wear: 0.5, seed: 0 },
  // the crown of the dam from end to end, the way behind it to the pitch, the ways down both shores and those through the young woods
  TRACKS = [
    { width: 4.6, line: '564,-863 600,-892 651,-926 690,-958 720,-976 746,-983 772,-985 800,-984 829,-983 833,-995' },
    { width: 2.4, line: '736,-1005 754,-1007 772,-1007 789,-1005 805,-1002 820,-996 833,-995 852,-1003 862,-1013' },
    { width: 1.8, line: '829,-983 829,-958 826,-938 831,-922 841,-912 858,-905 875,-904 888,-898 895,-891 902,-878 907,-866' },
    { width: 3.4, line: '513.8,-1161.2 511,-1144 509,-1123 512,-1098 516,-1072 523,-1030 531,-989 545,-943 556,-900 564,-863' },
    { width: 5, line: '564,-863 562,-848 571,-832 583,-822 603,-812 622,-805 634,-796' },
    { width: 1.8, line: '634,-796 648,-771 659,-746 676,-718 695,-684 713,-654 730,-620 744,-592 750,-560 756,-528 763.6,-494.6' },
    { width: 1.4, line: '801,-793 813,-772 827,-746 822,-722 811,-700 812,-676 816,-654 822,-632 827,-612 836,-580' },
    { width: 2.2, line: '881,-741 880,-710 881,-679 883,-640 888,-582 900,-556 914,-540' },
  ],
  PITCH = { points: '867,-1001 913,-1010 916,-989 871.6,-979', surface: 'soil', colour: 0xa3906a, wear: 0.5, seed: 0 };

/** The map's numbers of the ways over the dam and along the western shore, which it has as roads: of earth, and laid here. For `MADE` of `outskirts.js`. */
export const POND_WAYS = [208807789, 266744654, 224917027];

/** @returns {number[][]} Its shore, `[x, z]`. */
export const shoreLine = () => readMapLine(LAKES.find(({ name }) => name === 'Bilkent Göleti').line);
// the bare slopes of the dam, and the pitch with its verge
const BARE = [
  '548,-872 600,-906 651,-940 720,-990 772,-999 829,-998 838,-975 800,-950 786,-900 778,-880 768,-957 667,-902 593,-845 570,-835 548,-850',
  '862,-1006 916,-1016 921,-985 866,-974',
].map(readMapLine);
let shore = null;

/** @param {number} x @param {number} z @returns {boolean} Whether no tree grows there: in the water and four metres from it, on the dam, on the pitch. */
export function isByPond(x, z) {
  if (x < 540 || x > 930 || z < -1020) return false;
  shore ??= shoreLine();
  if (insidePolygon(shore, x, z) || BARE.some(points => insidePolygon(points, x, z))) return true;
  return shore.some(([ax, az], i) => {
    const [bx, bz] = shore[(i + 1) % shore.length],
      [dx, dz] = [bx - ax, bz - az],
      t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - ax - dx * t, z - az - dz * t) < 4;
  });
}

let laid = null;
/** @returns {{ line: number[][], width: number }[]} The tracks as they are gone. */
export const pondTracks = () => (laid ??= smoothRoads(TRACKS.map(row => ({ ...row, line: readMapLine(row.line) }))));

/** @returns {object[]} The tracks, the landing before the bridge and the pitch as areas of the ground, the later over the earlier. */
export const pondAreas = () => [
  ...pondTracks().map(({ line, width }) => ({ ...EARTH, line, width })),
  { ...PITCH, points: readMapLine(PITCH.points), edge: { width: 0.25, colour: 0x8d8570 } },
  { surface: 'concrete', colour: 0xc4b8a2, wear: 0.55, seed: 3, points: BRIDGE_FOOT },
];

const FROM = [672.5, -902], // where the footbridge leaves the shore
  WAY = [0.474, 0.881], // the way it runs, one long
  at = (along, out) => [FROM[0] + WAY[0] * along - WAY[1] * out, FROM[1] + WAY[1] * along + WAY[0] * out],
  BRIDGE_FOOT = [at(-24, -4.5), at(-14, -2.6), at(1, -2), at(1, 2), at(-14, 2.6), at(-24, 4.5)];

/** The footbridge: `from` where it leaves the shore, `way` how it runs, and `at` a place so many metres along it and to its right. */
export const BRIDGE = { from: FROM, way: WAY, at };
