/**
 * The courts of the sports club and of Bilkent Park: nine for tennis on violet blue in green, group by group behind one fence, and two for basketball in the wood, pale turquoise in a border of
 * ochre. Their floors are the map's outlines (`PITCHES`) and the estate's plan.
 * @module
 */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { courtGround, courtGroup } from 'roamwright/geometry/towns/court-group.js';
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

const fence = high => ({ high, colour: GREEN, gates: [{ at: 3, open: 1.1 }] });
/** Nine tennis courts at Sports International and two ball courts in Bilkent Park. */
export const estateCourtGroups = [
  ...GROUPS.map(lines => courtGroup({ game: 'tennis', look: TENNIS, fence: fence(3.6), outlines: lines.map(readMapLine) })),
  ...COURTS.map(points => courtGroup({ game: 'basketball', look: BALL, fence: fence(4), outlines: [points] })),
];

/** @param {number[]} point `[x, z]` @returns {boolean} Whether an outline of the map that begins there is one of these. */
export const isOwnCourt = ([x, z]) => estateCourtGroups.some(({ at }) => at[0] > 1100 && Math.hypot(at[0] - x, at[1] - z) < 45);

/** @param {(x: number, z: number) => number} heightAt The bare land. @returns {{ grades: object[], areas: object[] }} The level each group lies on, and its floors and lines as areas of the ground. */
export const estateCourts = heightAt => courtGround(estateCourtGroups, heightAt);
