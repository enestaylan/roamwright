/**
 * A prop whose parts go from one place to another when they are told to, and not by the clock: a box that is lifted, tipped and set down as a scene's cues say
 * so, a lid somebody takes off, a gate that is let fall. The places have names; a part goes to a named one in its own time, from wherever it is.
 *
 * ```js
 * import { MeshStandardMaterial, Scene } from 'three';
 * import { createPosedProp } from 'roamwright/rendering/props/posed-prop.js';
 *
 * const box = createPosedProp(
 *   [
 *     { name: 'box', build: [{ thing: 'crate' }], poses: { up: { y: 0.8 }, tipped: { y: 0.8, roll: 2 } }, takes: 0.7 },
 *     { name: 'lid', build: [{ thing: 'mapSheet' }], at: [0, 0.5, 0], poses: { off: { x: 0.9, y: -0.5 } }, takes: 0.5, arcs: 0.2 },
 *   ],
 *   { material: new MeshStandardMaterial({ vertexColors: true }) },
 * );
 * new Scene().add(box.group);
 * box.go('off', 'lid'); // when its cue comes
 * box.update(1 / 60); // every frame
 * box.set('rest'); // as it stood
 * ```
 *
 * @level whole
 * @need a prop that is moved by a scene's cues: lifted, tipped, opened, set down again
 * @module
 */
import { Group } from 'three';
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { standPart } from './moving-prop.js';

const WAYS = ['x', 'y', 'z', 'turn', 'tip', 'roll'];

function numbered(pose, name) {
  for (const word in pose) if (!WAYS.includes(word)) throw new Error(`The pose "${name}" goes by ${WAYS.join(', ')}, not "${word}"`);
  return WAYS.map(word => pose[word] ?? 0);
}

/**
 * @param {object[]} parts Each as a part of `createMovingProp` is told (`build`, `at`, `faces`), with these besides: `name`; `poses`, by their names,
 *   `{ x, y, z, turn, tip, roll }` from where it stands, what is not said being nought, and `rest` where it stands if that is not told otherwise; `takes`, the
 *   seconds it is on its way; `arcs`, how much higher it goes on the way than straight, metres.
 * @param {{ material?: object, shadow?: boolean, houses?: object }} [options] As `createMovingProp` takes them.
 * @returns {{ group: Group, parts: Object<string, Group>, go: (pose: string, part?: string) => void, set: (pose: string, part?: string) => void, update: (dt: number) => void }}
 *   `go` sends a part to a pose, every part that has it if none is named; `set` puts it there at once; `update` moves them, and makes nothing.
 */
export function createPosedProp(parts, options) {
  const group = new Group(),
    made = parts.map(({ name, poses, takes = 0.7, arcs = 0, ...part }) => ({
      ...{ name, takes, arcs, left: 0, moves: standPart(group, part, options) },
      poses: Object.fromEntries(Object.entries({ rest: {}, ...poses }).map(([key, pose]) => [key, numbered(pose, key)])),
      ...{ now: WAYS.map(() => 0), from: WAYS.map(() => 0), to: null },
    }));

  function lay({ now, moves }, up = 0) {
    moves.position.set(now[0], now[1] + up, now[2]);
    moves.rotation.set(now[4], now[3], now[5]);
  }
  const having = (pose, part) => {
    const them = made.filter(({ name, poses }) => poses[pose] && (part === undefined || part === name));
    if (!them.length) throw new Error(`No part${part === undefined ? '' : ` "${part}"`} has a pose "${pose}"`);
    return them;
  };
  function go(pose, part) {
    for (const one of having(pose, part)) {
      one.now.forEach((value, k) => (one.from[k] = value));
      [one.to, one.left] = [one.poses[pose], one.takes];
    }
  }
  function set(pose, part) {
    for (const one of having(pose, part)) {
      one.poses[pose].forEach((value, k) => (one.now[k] = value));
      one.left = 0;
      lay(one);
    }
  }
  function update(dt) {
    for (const one of made) {
      if (!(one.left > 0)) continue;
      one.left = Math.max(0, one.left - dt);
      const share = sstep(0, 1, 1 - one.left / one.takes);
      for (let k = 0; k < WAYS.length; k++) one.now[k] = lerp(one.from[k], one.to[k], share);
      lay(one, Math.sin(Math.PI * share) * one.arcs);
    }
  }
  set('rest');
  return { group, parts: Object.fromEntries(made.map(({ name, moves }) => [name, moves])), go, set, update };
}
