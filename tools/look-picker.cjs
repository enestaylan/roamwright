// Which of the changed things a lane looks at: a small random set of the films and places its changed files touch, each looked
// at once, with the seconds and spots each is looked at by. Pure: a world gives the files, what they touch and the list so far.
//   const { pickLooks, readLooked, lookedLine, splitLooks } = require('roamwright/tools/look-picker.cjs');
// A thing to look at is named by one text, as the list of what was looked at names it: a film by its id, a place by
// `location/<id>`.
'use strict';

const PLACE = 'location/';
const BURST = 5, // frames in a moment of a film
  STEP = 0.4; // seconds between them: a walking step takes about half a second

/** True when a thing to look at is a place; anything else is a film. */
const isPlace = name => name.startsWith(PLACE);

/**
 * Random numbers from 0 to 1 that come out the same for the same seed, a number or a text.
 *
 * @param {number|string} seed
 * @returns {() => number}
 */
function seededRandom(seed) {
  let state = 2166136261;
  for (const letter of String(seed)) state = Math.imul(state ^ letter.charCodeAt(0), 16777619);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Picks what to look at. What is asked for by name is always taken; the rest of the budget is drawn from what the changes
 * touch, in turns: one thing from each change in the order given (the nearest to what a visitor sees first: a film's own script
 * before a kit every film uses), a film and a place by turns where a change touches both.
 *
 * @param {object} options
 * @param {Array<{ change: string, touches: string[] }>} [options.changes=[]] Each changed file or part, and all it touches.
 * @param {string[]} [options.asked=[]] Things asked for by name.
 * @param {string[]} [options.again=[]] Things asked for a second time, whether looked at or not.
 * @param {Iterable<string>} [options.looked=[]] Things looked at already, left out.
 * @param {number} [options.most=3] The budget: how many things in all, unless more are asked for by name.
 * @param {number|string} [options.seed=1]
 * @returns {Array<{ name: string, why: string }>}
 */
function pickLooks({ changes = [], asked = [], again = [], looked = [], most = 3, seed = 1 } = {}) {
  const random = seededRandom(seed),
    seen = new Set(looked),
    picked = new Map();
  for (const name of again) picked.set(name, 'asked for again');
  for (const name of asked) if (!seen.has(name) && !picked.has(name)) picked.set(name, 'asked for');
  const draws = changes
    .map(({ change, touches }) => {
      const left = [...new Set(touches)].filter(name => !seen.has(name));
      return { change, kinds: [left.filter(name => !isPlace(name)), left.filter(isPlace)].filter(kind => kind.length) };
    })
    .filter(draw => draw.kinds.length);
  for (let left = true; left && picked.size < most; ) {
    left = false;
    for (const draw of draws) {
      if (picked.size >= most) break;
      const kind = draw.kinds.shift();
      if (!kind) continue;
      const at = kind.findIndex(name => picked.has(name));
      if (at >= 0)
        kind.splice(at, 1); // it stands for this change too
      else picked.set(kind.splice(Math.floor(random() * kind.length), 1)[0], draw.change);
      if (kind.length) draw.kinds.push(kind);
      left ||= draw.kinds.length > 0;
    }
  }
  return [...picked].map(([name, why]) => ({ name, why }));
}

/** A burst of frames at one random second in each of `n` equal parts of a film `seconds` long, off its first and last second. */
function filmMoments(seconds, n, random) {
  const from = Math.min(1, seconds / 10),
    part = (seconds - 2 * from) / n,
    span = Math.min((BURST - 1) * STEP, part * 0.8);
  return Array.from({ length: n }, (_, i) => from + part * i + (part - span) * random()).flatMap(t =>
    Array.from({ length: BURST }, (_, k) => +(t + (span * k) / (BURST - 1)).toFixed(1)),
  );
}

/** `n` random numbers from 0 to 1, each of which gives one standing spot of a place (look-paths.cjs `standingSpot`). */
const placeSpots = (n, random) => Array.from({ length: n }, () => +(random() * 0.999).toFixed(3));

/** The line that notes a thing as looked at, `<name>:<numbers>`: a film's seconds, or a place's numbers. */
const lookedLine = ({ name, numbers }) => `${name}:${numbers.join(',')}`;

/**
 * Reads the list of what was looked at.
 *
 * @param {string} text Lines of `lookedLine`.
 * @returns {Map<string, number[]>} The numbers each thing was looked at by.
 */
function readLooked(text) {
  const looked = new Map();
  for (const line of String(text).split('\n')) {
    const at = line.indexOf(':');
    if (at > 0) looked.set(line.slice(0, at).trim(), line.slice(at + 1).split(',').map(Number).filter(Number.isFinite)); // prettier-ignore
  }
  return looked;
}

/**
 * Shares the looks among at most `parts` browsers that run side by side. Things that open by the same address go together (the
 * page is opened once for them), the longest shares first, each to the browser with the least to do.
 *
 * @template {{ route: string, cost: number }} Look
 * @param {Look[]} looks Each with the address it opens by and about how long it takes.
 * @param {number} parts
 * @param {number} [opening=0] What opening an address costs, in the same measure.
 * @returns {Look[][]}
 */
function splitLooks(looks, parts, opening = 0) {
  const routes = Map.groupBy(looks, look => look.route);
  const most = Math.ceil(looks.length / parts);
  const shares = [...routes.values()]
    .flatMap(list => Array.from({ length: Math.ceil(list.length / most) }, (_, i) => list.slice(i * most, (i + 1) * most)))
    .map(list => ({ list, cost: opening + list.reduce((sum, look) => sum + look.cost, 0) }))
    .sort((a, b) => b.cost - a.cost);
  const browsers = Array.from({ length: Math.min(parts, shares.length) }, () => ({ list: [], cost: 0 }));
  for (const share of shares) {
    const least = browsers.reduce((a, b) => (b.cost < a.cost ? b : a));
    least.list.push(...share.list);
    least.cost += share.cost;
  }
  return browsers.map(browser => browser.list);
}

module.exports = { PLACE, filmMoments, isPlace, lookedLine, pickLooks, placeSpots, readLooked, seededRandom, splitLooks };
