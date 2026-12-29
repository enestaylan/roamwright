/**
 * The courts of the sports club and of Bilkent Park: eight for tennis on violet blue in green, group by group behind one fence, and two for basketball in the wood, pale turquoise in a border of
 * ochre. Their floors are the map's outlines (`PITCHES`) and the estate's plan.
 * @module
 */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { courtOnOutline } from 'roamwright/geometry/towns/court-on-outline.js';
import { buildMeshFence } from 'roamwright/geometry/towns/mesh-fence.js';
import { buildPlayCourt, playCourt } from 'roamwright/geometry/towns/play-court.js';
import { hullOf } from 'roamwright/math/plane/taut-line.js';
import { COURTS } from './paths.js';

const TENNIS = { floor: 0x64639a, surround: 0x6b9474, wear: 0.4, masts: 0, benches: 1 },
  BALL = { floor: 0x9dc4ba, surround: 0xb9824f, line: 0xe2d2cc, wear: 0.6, ends: 1.9, sides: 1.9, net: null, masts: 0, benches: 1 },
  GREEN = 0x2f4a3b, // of posts and rails
  // the club's courts as they lie side by side, by the map's outlines
  GROUPS = [
    ['1188.4,-1391.4 1207.2,-1399.1 1223,-1361 1204.2,-1353.2', '1207.2,-1399.1 1226,-1406.8 1241.8,-1368.7 1223,-1361', '1226,-1406.8 1244.8,-1414.5 1260.5,-1376.4 1241.8,-1368.7'], // prettier-ignore
    ['1248,-1415.9 1261.3,-1383.6 1278.2,-1390.5 1264.9,-1422.8'],
    ['1196.3,-1401.6 1213.6,-1408.7 1199.8,-1442.1 1182.5,-1435', '1213.6,-1408.7 1230.9,-1415.8 1217.1,-1449.2 1199.8,-1442.1'],
    ['1233.8,-1417 1252.6,-1424.8 1238.9,-1458.1 1220.1,-1450.4', '1252.6,-1424.8 1271.4,-1432.5 1257.7,-1465.8 1238.9,-1458.1'],
    ['1252.7,-1477.9 1269.8,-1484.9 1283.3,-1452.3 1266.1,-1445.3'],
  ];

const groups = [
  ...GROUPS.map(lines => ({ game: 'tennis', look: TENNIS, high: 3.6, outlines: lines.map(readMapLine) })),
  ...COURTS.map(points => ({ game: 'basketball', look: BALL, high: 4, outlines: [points] })),
].map(({ game, look, high, outlines }) => {
  const courts = outlines.map(points => playCourt({ ...courtOnOutline(points, game), ...look, fence: null })),
    line = hullOf(courts.flatMap(({ points }) => points)),
    [x, z] = [0, 1].map(axis => line.reduce((sum, point) => sum + point[axis] / line.length, 0));
  // `fence` is the group's, none round each court
  return { line, high, at: [x, z], courts };
});

/** @param {number[]} point `[x, z]` @returns {boolean} Whether an outline of the map that begins there is one of these. */
export const isOwnCourt = ([x, z]) => groups.some(({ at }) => at[0] > 1100 && Math.hypot(at[0] - x, at[1] - z) < 45);

/** @param {(x: number, z: number) => number} heightAt The bare land. @returns {{ grades: object[], areas: object[] }} The level each group lies on, and its floors and lines as areas of the ground. */
export const estateCourts = heightAt => ({
  grades: groups.flatMap(group => group.courts.map(({ grade }) => ({ ...grade, y: heightAt(...group.at) }))),
  areas: groups.flatMap(({ courts }) => courts.flatMap(({ areas }) => areas)),
});

/**
 * What stands on them.
 * @param {import('roamwright/geometry/builder/city-surface.js').CityFaces} faces What it is added to.
 * @param {(x: number, z: number) => number} heightAt The bare land.
 * @returns {{ panels: object[], nets: object[], solids: object[] }} The mesh of the fences and the nets, for `createWireMesh`, and what one cannot walk through.
 */
export function buildEstateCourts(faces, heightAt) {
  const built = groups.map(group => {
    const y = heightAt(...group.at),
      fence = buildMeshFence(faces, { line: group.line, closed: true, high: group.high, colour: GREEN, gates: [{ at: 3, open: 1.1 }], heightAt: () => y }), // prettier-ignore
      stands = group.courts.map(court => buildPlayCourt(faces, court, { y }));
    return { panels: fence.panels, nets: stands.flatMap(({ nets }) => nets), solids: [fence, ...stands].flatMap(({ solids }) => solids) };
  });
  return {
    panels: built.flatMap(({ panels }) => panels),
    nets: built.flatMap(({ nets }) => nets),
    solids: built.flatMap(({ solids }) => solids),
  };
}
