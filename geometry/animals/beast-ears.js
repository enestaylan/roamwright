/**
 * Where a beast's two ears stand on its skull, from the table of its head (beast-skull.js), in the shape `earShell` (animal-ear.js) draws them.
 *
 * @level part
 * @module
 */
import { cross, unit } from '../../math/numbers/vectors.js';
import { squareTo } from './creature-body.js';

/**
 * @param {import('./beast-skull.js').BeastHead} table The head; its `ear` says where they stand and how they are made.
 * @param {(x: number, up: number, along: number) => number[]} head Where a point of the head is on the body (`beastHeadFrame`).
 * @returns {[number, object][]} For each side, 1 and -1, the ear as `earShell` takes it, without its colours, its bone and its grid.
 */
function earsOf(table, head) {
  const { at, shell } = table.ear,
    k = table.long,
    o = head(0, 0, 0),
    way = (x, up, along) => unit(head(x, up, along).map((v, i) => v - o[i]));
  return [1, -1].map(side => {
    const up = way(side * shell.up[0], shell.up[1], shell.up[2]),
      front = squareTo(way(side * shell.front[0], shell.front[1], shell.front[2]), up);
    return [
      side,
      {
        ...shell,
        base: head(side * at[0], at[1] + (shell.sunk ?? -0.02), at[2]),
        up,
        across: cross(front, up),
        front,
        height: shell.height * k,
        width: shell.width * k,
        thick: shell.thick * k,
        slope: 0.4 * side * shell.slope,
        tilt: -side * shell.tilt,
        root: shell.root ?? 0.86,
        ease: 1.4,
      },
    ];
  });
}

export { earsOf };
