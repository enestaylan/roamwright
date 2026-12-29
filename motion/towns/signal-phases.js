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

/**
 * Sets the lights of a plan.
 *
 * @param {ReturnType<typeof import('../../geometry/towns/street-plan.js').planStreets>} plan The plan.
 * @param {object} [options]
 * @param {typeof SIGNAL_TIMES} [options.times] How long they last.
 * @returns {{ has: (node: number) => boolean, at: (leg: number, end: number, seconds: number) => number, walk: (leg: number, end: number,
 *   seconds: number) => boolean, left: (leg: number, end: number, seconds: number) => number }} `has`: whether a junction has lights.
 *   `at`: what those before a junction show to who comes along a street, `end` 0 at the street's first junction and 1 at its last ({@link SIGNAL}; always `go` where there are
 *   none). `walk`: whether people may begin to cross that street there; `left`: seconds until its own traffic goes.
 */
export function createSignals(plan, { times = SIGNAL_TIMES } = {}) {
  const phaseOf = new Map(), // by street and end: which junction and which of its phases
    junctions = plan.nodes.map((node, number) => {
      if (node.legs.length < 3 || !node.legs.some(({ leg }) => plan.legs[leg].signals)) return null;
      const ways = node.legs.map(({ leg, reversed }) => {
          const { sections } = plan.legs[leg],
            [near, far] = reversed ? [sections.at(-1), sections.at(-2)] : [sections[0], sections[1]],
            long = Math.hypot(far.x - near.x, far.z - near.z);
          return [(far.x - near.x) / long, (far.z - near.z) / long];
        }),
        phases = [];
      node.legs.forEach(({ leg, reversed }, i) => {
        let phase = phases.find(({ ends }) => ends.some(j => ways[i][0] * ways[j][0] + ways[i][1] * ways[j][1] < -FACING));
        if (!phase) phases.push((phase = { ends: [], green: times.other }));
        phase.ends.push(i);
        if (plan.legs[leg].signals) phase.green = times.main;
        phaseOf.set(leg * 2 + (reversed ? 1 : 0), { number, phase });
      });
      let at = 0;
      for (const phase of phases) {
        phase.from = at;
        at += phase.green + times.amber + times.clear;
      }
      // junctions along a street go one after another, so that who keeps their pace meets green after green
      return { round: at, shift: (Math.abs(node.x) * 0.09 + Math.abs(node.z) * 0.11) % at };
    });
  const since = (leg, end, seconds) => {
    const { number, phase } = phaseOf.get(leg * 2 + end),
      { round, shift } = junctions[number];
    return [(((seconds + shift - phase.from) % round) + round) % round, phase, round];
  };
  return {
    has: node => junctions[node] !== null,
    at(leg, end, seconds) {
      if (!phaseOf.has(leg * 2 + end)) return SIGNAL.go;
      const [gone, phase] = since(leg, end, seconds);
      return gone < phase.green ? SIGNAL.go : gone < phase.green + times.amber ? SIGNAL.amber : SIGNAL.stop;
    },
    walk(leg, end, seconds) {
      if (!phaseOf.has(leg * 2 + end)) return true;
      const [gone, phase, round] = since(leg, end, seconds),
        begun = phase.green + times.amber + times.clear;
      return gone > begun && gone < begun + (round - begun) * times.walk;
    },
    left(leg, end, seconds) {
      if (!phaseOf.has(leg * 2 + end)) return Infinity;
      const [gone, phase, round] = since(leg, end, seconds);
      return gone < phase.green ? 0 : round - gone;
    },
  };
}
