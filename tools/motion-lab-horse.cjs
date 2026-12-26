// The bench of a rider and a horse (motion-lab.cjs): it rears, bolts, is led and stamps with its rider beside it, throws one who rides it
// into a blow, and goes on with a body in the saddle.
//
//   const { createHorseScenarios } = require('roamwright/tools/motion-lab-horse.cjs');
//   const scenarios = createHorseScenarios({ rider: 'mara', leader: 'bram' });
'use strict';

const SETTLE = 0.75; // seconds before anything moves, in which rider and horse come to stand

/**
 * @param {object} options
 * @param {string} options.rider Someone the world gives a mount.
 * @param {string} options.leader Who leads the horse, and strikes the rider.
 * @returns {Record<string, object>} Scenarios, as `createStandardScenarios` gives them.
 */
function createHorseScenarios({ rider, leader }) {
  const horseView = { follow: rider, mount: true, from: [0.4, 1.9, 6.5], look: [0, 1.08, 0], fov: 43 },
    mounted = { [rider]: { p: [0, 0], face: [3, 0] } },
    onFoot = { [rider]: { ...mounted[rider], afoot: 'beside' } },
    scenarios = {
      'horse-rear': {
        cast: onFoot,
        steps: [[0.4, 'horse', rider, 'rear']],
        dur: 2.9,
        every: 0.16,
        view: horseView,
      },
      'horse-bolt': {
        cast: onFoot,
        steps: [[0.4, 'horse', rider, 'bolt', { to: [22, -0.12] }]],
        dur: 4.2,
        every: 0.24,
        view: horseView,
      },
      'horse-lead': {
        cast: { ...onFoot, [leader]: { p: [1.35, -1.25], face: [5, -1.25] } },
        steps: [
          [0.2, 'horse', rider, 'lead', { leader }],
          [0.45, 'move', leader, 6.2, -1.25, 4],
        ],
        dur: 5,
        every: 0.24,
        view: { ...horseView, from: [2.8, 2.0, 6.5], look: [0.9, 1.1, 0], fov: 46 },
      },
      'horse-founder': {
        cast: mounted,
        steps: [
          [0.1, 'move', rider, 3, 0, 1.7],
          [1.4, 'horse', rider, 'founder', { outcome: 'crouch' }],
        ],
        dur: 3.5,
        every: 0.19,
        view: horseView,
      },
      'horse-throw': {
        cast: { ...mounted, [leader]: { p: [4.4, -1.25], face: [0, 0] } },
        steps: [
          [0.1, 'move', rider, 6, 0, 1.75],
          [0.95, 'horse', rider, 'throw', { to: [22, 0], side: 1 }],
          [0.96, 'attack', leader, rider, 'kill'],
        ],
        dur: 4,
        every: 0.17,
        view: { ...horseView, mount: false, from: [2.2, 2.4, -8], look: [1.5, 0.8, 0], fov: 48 },
      },
      'horse-body': {
        cast: { ...mounted, [leader]: { p: [0, 1.1], face: [0, 0] } },
        steps: [
          [0.4, 'horse', rider, 'body', { to: [20, 0] }],
          [0.42, 'attack', leader, rider, 'kill'],
        ],
        dur: 4,
        every: 0.18,
        view: horseView,
      },
      'horse-stamp': {
        cast: onFoot,
        steps: [[0.4, 'horse', rider, 'stamp']],
        dur: 1.25,
        every: 0.06,
        view: horseView,
      },
    };
  return Object.fromEntries(
    Object.entries(scenarios).map(([name, scenario]) => [
      name,
      {
        ...scenario,
        cols: 4,
        tile: [450, 350],
        from: SETTLE,
        to: scenario.dur + SETTLE,
        dur: scenario.dur + SETTLE,
        steps: scenario.steps.map(([time, ...cue]) => [time + SETTLE, ...cue]),
      },
    ]),
  );
}

module.exports = { createHorseScenarios };
