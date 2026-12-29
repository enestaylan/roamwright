/** Galata's waterfront: the stages before the gates of the harbour wall, and who is at work on them. */
import { shoreLine } from 'roamwright/geometry/ground/shore-line.js';
import { aboutLandings, planLandings } from 'roamwright/geometry/towns/landing-plan.js';
import { heightAt, OUT_ON_THE_HORN, shoreAt } from './ground.js';
import { AT_A_STAGE, HARBOUR, SEA_WALL } from './place.js';

/** Where each lies. */
export const STAGES = planLandings({ stages: HARBOUR.stages, shoreAt, heightAt, out: OUT_ON_THE_HORN, isNorth: true });
/** Who is on the quay, as rows for the world's people. */
export const ON_THE_QUAY = aboutLandings(STAGES, { gates: SEA_WALL.gates, porter: 'porter', about: AT_A_STAGE });
/** The shore itself, trodden bare from the arsenal to the last gate: a way of the land. */
export const QUAY = Object.freeze({
  line: shoreLine({ shoreAt, span: [-300, 240], away: 11, out: OUT_ON_THE_HORN, isNorth: true, every: 18 }),
  width: 17,
  soft: 5,
});

const along = away => shoreLine({ shoreAt, span: [-300, 240], away, out: OUT_ON_THE_HORN, isNorth: true, every: 18 });
/** The beach, from the water up to the harbour wall's foot: an area of the land. */
export const BEACH = Object.freeze({
  name: 'the beach',
  points: [...along(-3), ...along(19).reverse()],
  soft: 4,
  dry: 0.7,
  stony: 0.75,
  worn: 0.5,
});
const WORN = 7; // metres over which the end of a paved way is lost in the ground: they lie within the gate and under the stage
/** The paved ways from the gates to the stage nearest each. */
export const CAUSEWAYS = SEA_WALL.gates.map(gate => {
  const { x, z } = STAGES.reduce((best, stage) => (Math.abs(stage.x - gate[0]) < Math.abs(best.x - gate[0]) ? stage : best)),
    long = Math.hypot(x - gate[0], z - gate[1]),
    on = metres => [gate[0] + ((x - gate[0]) * metres) / long, gate[1] + ((z - gate[1]) * metres) / long];
  return { line: [on(-WORN), on(long + WORN)], width: 2.6, surface: 'fieldstones' };
});
