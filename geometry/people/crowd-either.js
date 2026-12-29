/**
 * One body for all the people of a look that differ in what they wear: a look names groups of choices (`either`: braids or a shaven head,
 * a pelt or none), a body is built with each, and what they have in common is kept once. Every point says in which choices it is not
 * seen, and the crowd's vertex shader leaves those out by the person's own row (geometry/people/crowd-own.js): many figures in one draw.
 *
 * ```js
 * const look = { person: {}, either: [[{ hairStyle: 'bun' }, { hairStyle: 'cropped' }]] };
 * const bodies = looksOf(look).map(({ choice, look: one }) => [choice, one]); // the first choice whole, then the other alone
 * ```
 *
 * @level part
 * @need people of one crowd who differ in hair, hood or pelt without a body for each
 * @module
 */

import { EITHER_CHOICES, EITHER_GROUPS } from './crowd-own.js';

const SLOT = 3, // bits of the palette's slot, under those of the choices
  TINT_APART = 10, // of 255: how far two shades of one point may lie apart and be one point still
  LISTS = [
    ['position', 3],
    ['normal', 3],
    ['color', 3],
    ['aTag', 1],
    ['aJoints', 2],
    ['aWeight', 1],
    ['aSewn', 4],
    ['aCut', 4],
    ['aMore', 4],
  ];

/**
 * The look with one other of its choices.
 * @param {object} look
 * @param {number[]} choices One number for each group.
 * @returns {object}
 */
export function lookWith(look, choices) {
  const { either = [], ...plain } = look;
  return Object.assign(plain, ...either.map((group, i) => group[choices[i] ?? 0]));
}

/**
 * The looks whose bodies `mergeChoices` puts together: with the first choice of every group, then with each other choice, alone.
 * @param {object} look
 * @returns {Array<{ group: number, choice: number, look: object }>} The first has the group -1.
 */
export function looksOf(look) {
  const either = look.either ?? [];
  if (either.length > EITHER_GROUPS || either.some(({ length }) => length > EITHER_CHOICES))
    throw new Error(`A look has at most ${EITHER_GROUPS} groups of ${EITHER_CHOICES} choices`);
  const out = [{ group: -1, choice: 0, look: lookWith(look, []) }];
  either.forEach((choices, group) => {
    for (let choice = 1; choice < choices.length; choice++)
      out.push({ group, choice, look: lookWith(look, Object.assign([], { [group]: choice })) });
  });
  return out;
}

// The points of all bodies, each kept once: `add` gives a body's point its number.
function pointsKept(bodies) {
  const has = LISTS.filter(([name]) => bodies.some(body => body[name])),
    out = Object.fromEntries([...has.map(([name]) => [name, []]), ['aPalette', []]]),
    at = new Map(), // where a point lies → the last kept there
    before = []; // … and the one kept before it
  const same = (body, i, v) => {
    if (out.aPalette[v] !== body.aPalette[i]) return false;
    for (const [name, size] of has) {
      const apart = name === 'color' ? TINT_APART : 0;
      for (let k = 0; k < size; k++) if (Math.abs(out[name][v * size + k] - (body[name]?.[i * size + k] ?? 0)) > apart) return false;
    }
    return true;
  };
  const add = (body, i) => {
    const p = body.position,
      key = `${p[i * 3]},${p[i * 3 + 1]},${p[i * 3 + 2]}`;
    let v = at.get(key) ?? -1;
    while (v >= 0 && !same(body, i, v)) v = before[v];
    if (v >= 0) return v;
    v = out.aPalette.length;
    before.push(at.get(key) ?? -1);
    at.set(key, v);
    out.aPalette.push(body.aPalette[i]);
    for (const [name, size] of has) for (let k = 0; k < size; k++) out[name].push(body[name]?.[i * size + k] ?? 0);
    return v;
  };
  return { has, out, add };
}

/**
 * Puts a look's welded bodies together as one.
 * @param {ReturnType<typeof import('./crowd-weld.js').crowdArrays>[]} bodies As `looksOf` lists them.
 * @param {Array<{ group: number, choice: number }>} of `looksOf`.
 * @param {object[][]} either The look's groups of choices.
 * @returns {object} Arrays as `crowdArrays` gives them; `aPalette` holds above its three bits of slot the choices a point is hidden in, four
 *   bits to a group.
 */
export function mergeChoices(bodies, of, either) {
  if (bodies.length === 1) return bodies[0];
  const { has, out, add } = pointsKept(bodies),
    whole = either.reduce((bits, { length }, group) => bits | (((1 << length) - 1) << (group * EITHER_CHOICES)), 0),
    faces = new Map(); // a triangle, for all or for one group's choices alone → its points and the choices it is seen in
  bodies.forEach((body, b) => {
    const { group, choice } = of[b],
      points = Array.from(body.aPalette, (_, i) => add(body, i)),
      bit = 1 << (group * EITHER_CHOICES + choice);
    for (let i = 0; i < body.index.length; i += 3) {
      let [x, y, z] = [points[body.index[i]], points[body.index[i + 1]], points[body.index[i + 2]]];
      if (x === y || y === z || z === x) continue;
      while (x > y || x > z) [x, y, z] = [y, z, x];
      const key = `${x},${y},${z}`;
      if (b === 0) {
        // seen in the first choice of every group, until another choice's body has it too
        faces.set(key, { x, y, z, seen: either.reduce((bits, _, g) => bits | (1 << (g * EITHER_CHOICES)), 0) });
        continue;
      }
      const common = faces.get(key);
      if (common) {
        common.seen |= bit;
        continue;
      }
      const own = `${group}:${key}`,
        kept = faces.get(own),
        others = whole & ~(15 << (group * EITHER_CHOICES)); // what the other groups choose is nothing to it
      if (kept) kept.seen |= bit;
      else faces.set(own, { x, y, z, seen: others | bit });
    }
  });
  const points = new Map(), // a point and the choices it is hidden in → its number in the whole
    from = [],
    slots = [],
    index = [];
  for (const { x, y, z, seen } of faces.values()) {
    const hidden = whole & ~seen;
    for (const v of [x, y, z]) {
      const key = v * 4096 + hidden;
      if (!points.has(key)) {
        points.set(key, from.length);
        from.push(v);
        slots.push(out.aPalette[v] + hidden * 2 ** SLOT);
      }
      index.push(points.get(key));
    }
  }
  const made = {
    aPalette: Float32Array.from(slots),
    index: from.length > 65535 ? Uint32Array.from(index) : Uint16Array.from(index),
  };
  for (const [name, size] of has) {
    const list = new (bodies.find(body => body[name])[name].constructor)(from.length * size);
    from.forEach((v, i) => {
      for (let k = 0; k < size; k++) list[i * size + k] = out[name][v * size + k];
    });
    made[name] = list;
  }
  return made;
}
