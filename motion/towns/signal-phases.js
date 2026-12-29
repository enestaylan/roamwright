/**
 * Traffic lights by the clock: at each junction that has them the streets that face each other go together, one pair after another, and
 * people cross a street while its own traffic waits. What they show is read off the time, so nothing has to be kept.
 *
 * ```js
 * const signals = createSignals(planStreets({ lines: [
 *   { kind: 'avenue', points: [[-80, 0], [80, 0]] },
 *   { kind: 'street', points: [[0, -60], [0, 60]] },
 * ] }));
 * ```
 *
 * @level place
 * @need traffic lights that change in turn, and when people may cross
 * @module
 */

/** How long lights last, seconds: green for a main street and for another, amber, and all red before the next goes. */
export const SIGNAL_TIMES = Object.freeze({ main: 17, other: 12, amber: 2.6, clear: 2.2, walk: 0.55 });

/** What a light shows. */
export const SIGNAL = Object.freeze({ stop: 0, amber: 1, go: 2 });

const FACING = 0.75; // the cosine of the angle from straight across within which two streets face each other

// Without a survey, group opposite legs by their tangents at the junction.
function facingPairs(node, legs, times) {
  if (node.legs.length < 3 || !node.legs.some(({ leg }) => legs[leg].signals)) return [];
  const phases = [];
  for (const { leg, reversed } of node.legs) {
    const { sections, signals } = legs[leg],
      [near, far] = reversed ? [sections.at(-1), sections.at(-2)] : [sections[0], sections[1]],
      long = Math.hypot(far.x - near.x, far.z - near.z),
      dx = (far.x - near.x) / long,
      dz = (far.z - near.z) / long;
    let phase = phases.find(({ ways }) => ways.some(([x, z]) => x * dx + z * dz < -FACING));
    if (!phase) phases.push((phase = { ends: [], ways: [], green: times.other }));
    phase.ways.push([dx, dz]);
    phase.ends.push([leg, reversed ? 1 : 0]);
    if (signals) phase.green = times.main;
  }
  return phases;
}

function elapsed({ shift, round }, seconds) {
  return (((seconds + shift) % round) + round) % round;
}

/**
 * Sets the lights of a plan.
 *
 * @param {ReturnType<typeof import('../../geometry/towns/street-plan.js').planStreets> | {nodes: Array<{x: number, z: number, phases: Array<{ends: number[][], green: number}>}>}} plan
 *   A street plan, or mapped junctions. Each phase gives the pairs [leg, end] that go together and their green time in seconds. A divided road can use one pair for both sides of its crossing.
 * @param {object} [options]
 * @param {typeof SIGNAL_TIMES} [options.times] How long they last.
 * @returns {{ has: (node: number) => boolean, holds: (leg: number, end: number) => boolean, at: (leg: number, end: number, seconds: number) => number, walk: (leg: number, end: number,
 *   seconds: number) => boolean, left: (leg: number, end: number, seconds: number) => number }} `has`: whether a junction has lights, `holds` whether a street has at that end.
 *   `at`: what those before a junction show to who comes along a street, `end` 0 at the street's first junction and 1 at its last ({@link SIGNAL}; always `go` where there are
 *   none). `walk`: whether people may begin to cross that street there; `left`: seconds until its own traffic goes.
 */
export function createSignals(plan, { times = SIGNAL_TIMES } = {}) {
  const phaseOf = new Map(),
    junctions = plan.nodes.map(node => {
      const phases = node.phases ?? facingPairs(node, plan.legs, times);
      if (!phases.length) return false;
      const round = phases.reduce((sum, phase) => sum + phase.green + times.amber + times.clear, 0);
      // Stagger junctions so that those keeping their pace meet green after green.
      let shift = (Math.abs(node.x) * 0.09 + Math.abs(node.z) * 0.11) % round;
      for (const { green, ends } of phases) {
        const begun = green + times.amber + times.clear,
          phase = { round, shift, green, begun, until: begun + (round - begun) * times.walk };
        for (const [leg, end] of ends) phaseOf.set(leg * 2 + end, phase);
        shift -= begun;
      }
      return true;
    });
  return {
    has: node => junctions[node] === true,
    holds: (leg, end) => phaseOf.has(leg * 2 + end),
    at(leg, end, seconds) {
      const phase = phaseOf.get(leg * 2 + end);
      if (!phase) return SIGNAL.go;
      const gone = elapsed(phase, seconds);
      return gone < phase.green ? SIGNAL.go : gone < phase.green + times.amber ? SIGNAL.amber : SIGNAL.stop;
    },
    walk(leg, end, seconds) {
      const phase = phaseOf.get(leg * 2 + end);
      if (!phase) return true;
      const gone = elapsed(phase, seconds);
      return gone > phase.begun && gone < phase.until;
    },
    left(leg, end, seconds) {
      const phase = phaseOf.get(leg * 2 + end);
      if (!phase) return Infinity;
      const gone = elapsed(phase, seconds);
      return gone < phase.green ? 0 : phase.round - gone;
    },
  };
}
