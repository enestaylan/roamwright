/**
 * Reads the plan of a house on the page a little in each frame, among all else that the houses' kit is making: a great house takes a tenth of a second.
 *
 * @level part
 * @module
 */
import { buildingSteps } from '../../geometry/premises/building-plan.js';

const SLICE = 2; // milliseconds of it at a time

/**
 * @param {object} plan As docs/walk-in-buildings.md has it.
 * @param {{ turns: { join: () => () => Promise<void> }, awaited?: Set<object> }} kit What the houses share (walk-in-kit.js).
 * @param {{ isAwaited?: boolean, isOver?: () => boolean }} [how] Whether somebody waits for it; whether nobody wants it any more.
 * @returns {Promise<ReturnType<typeof import('../../geometry/premises/building-plan.js').readBuilding> | null>} As `readBuilding` gives it; null once it `isOver`.
 */
export async function readInTurns(plan, { turns, awaited }, { isAwaited = false, isOver = () => false } = {}) {
  const steps = buildingSteps(plan),
    turn = turns.join();
  if (isAwaited) awaited?.add(steps);
  try {
    await turn();
    for (let step = steps.next(), began = performance.now(); ; step = steps.next()) {
      if (isOver()) return null;
      if (step.done) return step.value;
      if (performance.now() - began < SLICE) continue;
      await turn();
      began = performance.now();
    }
  } finally {
    awaited?.delete(steps);
  }
}
