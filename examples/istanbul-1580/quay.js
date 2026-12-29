/** Galata's waterfront: the stages before the gates of the harbour wall, and who is at work on them. */
import { shoreLine } from 'roamwright/geometry/ground/shore-line.js';
import { aboutLandings, planBerths, planLandings } from 'roamwright/geometry/towns/landing-plan.js';
import { nearestOnRoads } from 'roamwright/geometry/towns/home-rows.js';
import { strewBeside } from 'roamwright/geometry/towns/beside-line.js';
import { heightAt, OUT_ON_THE_HORN, shoreAt } from './ground.js';
import { planPoleLanterns } from 'roamwright/geometry/towns/pole-lanterns.js';
import {
  AT_A_STAGE,
  AT_WORK_THERE,
  FIRES,
  HARBOUR,
  IN_A_FILE,
  LANDED,
  ON_THE_SHORE,
  ON_THE_STRAND,
  PASSERS,
  POLES,
  PORTERS,
  SEA_WALL,
  seed,
} from './place.js';

/** Where each lies. */
export const STAGES = planLandings({ stages: HARBOUR.stages, shoreAt, heightAt, out: OUT_ON_THE_HORN, isNorth: true });
/** The coasters that are unloaded there, and the planks up to them. */
export const BERTHS = planBerths(STAGES);
const along = away => shoreLine({ shoreAt, span: [-300, 240], away, out: OUT_ON_THE_HORN, isNorth: true, every: 18 });
// Those who go from gate to gate, up and down the way there, each a stretch of his own.
const PASSING = Array.from({ length: PASSERS.count }, (_, i) => {
  const line = along(9.6 + (i % 4) * 0.9),
    from = Math.floor(((i * 0.618) % 1) * (line.length - 6)),
    walk = line.slice(from, from + 5);
  if (i % 2) walk.reverse();
  return { x: walk[0][0], z: walk[0][1], look: PASSERS.looks[i % PASSERS.looks.length], walk };
});
/** Who is on the quay, as rows for the world's people. */
export const ON_THE_QUAY = [
  ...aboutLandings(STAGES, { gates: SEA_WALL.gates, porter: PORTERS, about: AT_A_STAGE, file: IN_A_FILE, seed }),
  ...AT_WORK_THERE,
  ...PASSING,
];
/** The shore itself, trodden bare from the arsenal to the last gate: a way of the land. */
export const QUAY = Object.freeze({
  line: shoreLine({ shoreAt, span: [-300, 240], away: 11, out: OUT_ON_THE_HORN, isNorth: true, every: 18 }),
  width: 17,
  soft: 5,
});

/** The beach, from the water up to the harbour wall's foot: an area of the land. */
export const BEACH = Object.freeze({
  name: 'the beach',
  points: [...along(-3), ...along(27).reverse()],
  soft: 4,
  dry: 0.9,
  stony: 0.75,
  worn: 0.85,
});
const WORN = 7; // metres over which the end of a paved way is lost in the ground: they lie within the gate and under the stage
/** The paved ways from the gates to the stage nearest each. */
export const CAUSEWAYS = SEA_WALL.gates.map(gate => {
  const { x, z } = STAGES.reduce((best, stage) => (Math.abs(stage.x - gate[0]) < Math.abs(best.x - gate[0]) ? stage : best)),
    long = Math.hypot(x - gate[0], z - gate[1]),
    on = metres => [gate[0] + ((x - gate[0]) * metres) / long, gate[1] + ((z - gate[1]) * metres) / long];
  return { line: [on(-WORN), on(long + WORN)], width: 2.6, surface: 'fieldstones' };
});
/** The paved way along the shore, before the wall and its gates. */
export const QUAY_ROAD = Object.freeze({ line: along(12.4), width: 4.6, surface: 'fieldstones' });
/** Where the large stones lie that hold the shore, and from where what is landed is counted. */
export const EDGE = along(0.6);

/** The lanterns on poles there: along the way on the shore, and at the ends of the long stages. */
export const QUAY_LANTERNS = planPoleLanterns({ line: along(9.2), every: POLES.every, back: 0, landings: STAGES.filter(({ long }) => long >= POLES.stages), groundAt: heightAt, but: (x, z) => nearestOnRoads(CAUSEWAYS, x, z).away < 2 }); // prettier-ignore

// Where a hull is under repair, or somebody has put something down by hand.
const KEPT = [
  ...HARBOUR.moored.filter(([, , , , ashore]) => ashore).flatMap(([, x, z]) => [-6, 0, 6].map(off => ({ x: x + off, z, reach: 5 }))),
  ...[...ON_THE_SHORE.map(([, x, z]) => ({ x, z })), ...FIRES].map(({ x, z }) => ({ x, z, reach: 1.6 })),
];
/** Whether a thing or a boat may lie there without being in the way of those. @type {(x: number, z: number, wide?: number) => boolean} */
export const isLeftFree = (x, z, wide = 0) => KEPT.every(one => Math.hypot(one.x - x, one.z - z) > one.reach + wide);

// Nothing lies on a paved way, at the head of a stage or at anybody's feet.
const isFree = ({ x, z }) =>
    heightAt(x, z) > 0.35 &&
    isLeftFree(x, z, 1) &&
    nearestOnRoads([...CAUSEWAYS, QUAY_ROAD], x, z).away > 2.4 &&
    STAGES.every(stage => Math.hypot(stage.x - x, stage.z - z) > stage.wide / 2 + 2.5) &&
    ON_THE_QUAY.every(one => Math.hypot(one.x - x, one.z - z) > 1.7),
  strewn = (rows, kindOf) => rows.flatMap((row, i) => strewBeside(EDGE, { kind: '', turns: 0.35, ...row, seed: seed + i * 7 }).filter(isFree).map(place => kindOf(place, row))); // prettier-ignore
/** The heaps of goods there: `{ of, x, z, yaw, wide, deep, high }`. */
export const LOTS = strewn(LANDED, ({ x, z, yaw, pick }, { of }) => ({
  ...{ x, z, yaw, of: of[Math.floor(pick * of.length)] },
  ...{
    wide: 1.4 + ((pick * 37) % 1) * 1.7,
    deep: 1 + ((pick * 91) % 1) * 1.1,
    high: 1 + Math.floor((pick * 53) % 3),
    covered: (pick * 71) % 1 < 0.4,
  },
}));
/** And what the fishermen and the boatmen keep there: `{ thing, x, z, yaw }`. */
export const STRAND = [...strewn(ON_THE_STRAND, ({ x, z, yaw }, { thing }) => ({ thing, x, z, yaw })), ...ON_THE_SHORE.map(([thing, x, z, yaw]) => ({ thing, x, z, yaw }))]; // prettier-ignore
