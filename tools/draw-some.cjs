'use strict';

/**
 * Picks some of many, for a check that has no time for all: first those a change can reach, then others drawn by a seed, the same
 * ones wherever they are asked for.
 * @module
 */

const { createHash } = require('crypto');

/**
 * Draws some of the things a check could look at.
 * @param {{ name: string }[]} all
 * @param {{ many: number, seed: string, reached: string[] }} how How many (0: all), and words: what holds one in its name is reached.
 * @returns {{ name: string }[]} In the order they had.
 */
exports.drawSome = (all, { many, seed, reached }) => {
  if (!many) return all;
  const far = one => !reached.some(word => one.name.includes(word)),
    order = one => createHash('sha1').update(`${seed} ${one.name}`).digest('hex'),
    drawn = all.toSorted((a, b) => far(a) - far(b) || (order(a) < order(b) ? -1 : 1)).slice(0, many);
  return all.filter(one => drawn.includes(one));
};
