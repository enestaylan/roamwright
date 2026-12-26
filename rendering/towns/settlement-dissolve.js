/**
 * How a settlement's blocks built in detail dissolve in over their far version, and out again when let go, batch by batch: every block
 * finished while one batch is dissolving waits and goes in together with the next. A block let go waits, drawn as it stands, for the
 * batch dissolving out before it, then is drawn in its kinds' dissolving-out materials (from a share of 1 to 0) and is let go of once
 * it is gone.
 *
 * @level place
 * @module
 */

/** Milliseconds a batch of blocks takes to dissolve in, or out. */
export const DISSOLVE_MS = 800;

/**
 * The dissolving in and out of a stream's blocks (`createQuarterStream`): its queues and the two shares its materials read.
 * @param {object} options
 * @param {{ value: number }} options.arriving - The share of their pixels the dissolving-in materials draw (0 to 1), written here.
 * @param {{ value: number }} [options.leaving] - The share the dissolving-out materials draw (1 to 0), written here.
 * @param {number} [options.ms] - Milliseconds a batch takes to dissolve ({@link DISSOLVE_MS}).
 * @returns {object} `leavingShare` (the `leaving` share); `stepLeave(now)` and `stepArrive(now)`, a frame's steps at `now`
 * milliseconds (the first before the quarters' updates, the second after them); `arrive(cell)`, a built block's turn to dissolve in;
 * `leave(quarter, pieces)`, pieces `[batch, id, kind]` of a quarter let go, to dissolve out; `forget(cell)`, a block taken from
 * the queue of those dissolving in; `endDissolve(cell, shown)`, its pieces back in their own materials, shown or hidden;
 * `replaceTown(cell, replaced)`, its town's simple houses hidden under it, or shown again.
 */
export function createBlockDissolve({ arriving, leaving = { value: 1 }, ms = DISSOLVE_MS }) {
  const dissolve = { cells: [], waiting: [], since: 0 },
    leave = { blocks: [], waiting: [], since: 0 }; // { quarter, pieces: [[batch, id, kind]] }

  // Return the pieces to their usual material after the fade, or hide them if the block is dropped midway.
  function endDissolve(cell, shown) {
    for (const [batch, id] of cell.fading) batch.setView(id);
    cell.fading = null;
    for (const [batch, id] of cell.pieces) batch.show(id, shown);
  }
  // The town's simple houses under a block give way to it, or come back
  function replaceTown(cell, replaced) {
    if (cell.replaced === replaced) return;
    cell.replaced = replaced;
    cell.quarter.town.hide(cell.ids, replaced);
  }
  // Blocks let go dissolve out: the batch that has gone is let go of, and those waiting begin
  function stepLeave(now) {
    if (leave.blocks.length) {
      leaving.value = 1 - (now - leave.since) / ms;
      if (leaving.value > 0) return;
      for (const { pieces } of leave.blocks) for (const [batch, id] of pieces) batch.remove(id);
      for (const { quarter } of leave.blocks) if (!quarter.tris) quarter.emptyBatches();
      leave.blocks.length = 0;
    }
    if (!leave.waiting.length) return;
    for (const block of leave.waiting) {
      for (const [batch, id, kind] of block.pieces) batch.setView(id, block.quarter.leavingView(kind));
    }
    const empty = leave.blocks;
    leave.blocks = leave.waiting;
    leave.waiting = empty;
    leave.since = now;
    leaving.value = 1;
  }
  function stepArrive(now) {
    if (dissolve.cells.length) {
      arriving.value = (now - dissolve.since) / ms;
      if (arriving.value < 1) return;
      for (const c of dissolve.cells) {
        endDissolve(c, true);
        replaceTown(c, true);
      }
      dissolve.cells.length = 0;
    }
    if (!dissolve.waiting.length) return;
    dissolve.cells.push(...dissolve.waiting);
    dissolve.waiting.length = 0;
    dissolve.since = now;
    arriving.value = 0;
    for (const c of dissolve.cells) for (const [batch, id] of c.fading) batch.show(id, true);
  }
  function forget(c) {
    for (const list of [dissolve.cells, dissolve.waiting]) {
      const i = list.indexOf(c);
      if (i >= 0) list.splice(i, 1);
    }
  }
  return {
    leavingShare: leaving,
    stepLeave,
    stepArrive,
    arrive: c => dissolve.waiting.push(c),
    leave: (quarter, pieces) => leave.waiting.push({ quarter, pieces }),
    forget,
    endDissolve,
    replaceTown,
  };
}
