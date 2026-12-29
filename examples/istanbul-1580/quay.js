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
