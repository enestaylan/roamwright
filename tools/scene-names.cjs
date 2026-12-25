// Checks every name a scene's script gives against what a world has, with no browser: a prop nobody makes, a person who is not
// in the cast, a pose no body holds. A world passes a lookup for each kind of name, taken from where the world itself looks it up.
//   const { lintNames, usedNames, sceneNames } = require('roamwright/tools/scene-names.cjs');
'use strict';

const { CAST_NAMES, PROP_STEP_NAMES, SCENE_NAMES, STEP_NAMES } = require('../runtime/films/scene-step-names.js');
const { sceneActorId } = require('../runtime/films/scene-script.js');

/** How a finding speaks of a kind of name, where the kind's own word would not do. */
const SPOKEN = Object.freeze({
  cast: 'member of the cast',
  target: 'member of the cast or point',
  propVerb: 'thing to do with a prop',
  fallStart: 'start of a fall',
  strike: 'end of a blow',
  mount: 'horse action',
  joint: 'part of a body',
  height: 'place for a height',
});

function editDistance(a, b) {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++)
      current[j] = Math.min(current[j - 1] + 1, previous[j] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    previous = current;
  }
  return previous[b.length];
}

/**
 * The known name most like a word that is not one.
 * @param {string} name
 * @param {Iterable<string>} known
 * @returns {{ name: string | null, distance: number }} Its distance is in letters changed, less two where one word begins the other.
 */
function nearestName(name, known) {
  let nearest = null;
  let distance = Infinity;
  let extendsName = false;
  const sought = String(name).toLowerCase();
  for (const word of known) {
    const candidate = word.toLowerCase();
    const extendsSought = candidate.startsWith(sought) || sought.startsWith(candidate);
    // A longer form of the same word is more useful than a shorter, unrelated one a single edit closer.
    const score = editDistance(sought, candidate) - (extendsSought ? 2 : 0);
    if (score < distance || (score === distance && extendsSought && !extendsName)) {
      nearest = word;
      distance = score;
      extendsName = extendsSought;
    }
  }
  return { name: nearest, distance };
}

// A height gives its place as a name, or as [name, metres over it], or stands in the middle of a point [x, height, z].
function* heightNames(value) {
  const name = Array.isArray(value) ? value[0] : value;
  if (Array.isArray(name)) yield* heightNames(name);
  else if (typeof name === 'string' && name !== 'ground') yield { kind: 'height', word: name };
}

function* wordNames(kind, value) {
  if (kind === null || kind === undefined || value === null || value === undefined) return;
  if (typeof kind === 'object') {
    for (const field in kind) yield* wordNames(kind[field], value[field]);
  } else if (kind === 'height') yield* heightNames(value);
  else if (kind === 'target' && Array.isArray(value)) yield* heightNames(value[1]);
  else if (kind === 'target' && typeof value === 'object') return;
  else yield { kind, word: value };
}

function* wordsNames(kinds, words) {
  if (kinds.rest) for (const word of words) yield* wordNames(kinds.rest, word);
  else for (let i = 0; i < kinds.length; i++) yield* wordNames(kinds[i], words[i]);
}

function* stepNames(step, cueWords) {
  const [, verb, ...words] = step;
  yield { kind: 'verb', word: verb };
  const kinds = typeof verb === 'string' && Object.hasOwn(STEP_NAMES, verb) ? STEP_NAMES[verb] : null;
  if (!kinds) return; // a verb of the world's own, or none: its words are the world's to know
  // Without its first word a step has nobody to move, or nothing to show.
  if (kinds[0] && (words[0] === undefined || words[0] === null)) yield { kind: kinds[0], word: String(words[0]) };
  yield* wordsNames(kinds, words);
  if (verb === 'prop') {
    yield { kind: 'propVerb', word: words[1] };
    if (Object.hasOwn(PROP_STEP_NAMES, words[1])) yield* wordsNames(PROP_STEP_NAMES[words[1]], words.slice(2));
  }
  if (verb === 'cue' && Object.hasOwn(cueWords, words[0])) yield* wordsNames(cueWords[words[0]], words.slice(1));
}

/**
 * Every name a scene gives, in the order it gives them.
 * @param {object} event Scene definition (`{ cast, steps, at, space, set, camOn, carriedBy }`).
 * @param {object} [options]
 * @param {Record<string, string[]>} [options.cueWords] What the words after a cue's own name, for the cues that name things.
 * @param {(event: object) => Iterable<{ kind: string, word: string }>} [options.also] Names the world gives in fields of its own.
 * @yields {{ kind: string, word: any, t: number, step?: number, verb?: any }} `step` counts from 1.
 */
function* sceneNames(event, { cueWords = {}, also } = {}) {
  for (const name of wordNames(SCENE_NAMES, event)) yield { ...name, t: 0 };
  for (const id in event.cast ?? {}) {
    yield { kind: 'person', word: id, t: 0 };
    for (const field in CAST_NAMES) {
      const kinds = CAST_NAMES[field],
        value = event.cast[id]?.[field];
      if (value === undefined || value === null) continue;
      for (const name of Array.isArray(kinds) ? wordsNames(kinds, value) : wordNames(kinds, value)) yield { ...name, t: 0 };
    }
  }
  if (also) for (const name of also(event)) yield { t: 0, ...name };
  const steps = event.steps ?? [];
  for (let i = 0; i < steps.length; i++) {
    const [t, verb] = steps[i];
    for (const name of stepNames(steps[i], cueWords)) yield { ...name, t: typeof t === 'number' ? t : 0, step: i + 1, verb };
  }
}

/**
 * What a scene names that is not there.
 * @param {object} event Scene definition.
 * @param {object} world
 * @param {Record<string, { has: (word: string, event: object) => boolean, known?: () => Iterable<string> }>} world.names A lookup for each
 *   kind of name (`runtime/films/scene-step-names.js` lists the kinds; `person`, `verb` and `propVerb` besides, and any kind that
 *   `also` or `cueWords` gives). A kind with no lookup is not checked, but for `cast` and `target`, which look in the scene's own
 *   cast. `known` lists the names there are, for the nearest of them to be offered.
 * @param {(event: object, word: string, by: any) => string} [world.whereOf] Where a script gives a word (its file and line); `by`
 *   is the verb of the step that gives it, or for a name outside the steps its kind: one word may be a pose here and a mood there.
 * @returns {Array<{ kind: 'NAME', t: number, text: string }>}
 */
function lintNames(event, { names, whereOf, cueWords, also }) {
  const found = [],
    cast = event.cast ?? {},
    said = new Set();
  const inCast = word => Object.hasOwn(cast, word);
  const lookups = {
    ...names,
    cast: { has: inCast, known: () => Object.keys(cast) },
    target: { has: (word, ev) => inCast(sceneActorId(word)) || !!names.target?.has(word, ev), known: () => Object.keys(cast) },
  };
  for (const { kind, word, t, step, verb } of sceneNames(event, { cueWords, also })) {
    const lookup = lookups[kind];
    if (!lookup || (typeof word === 'string' && lookup.has(word, event))) continue;
    const shown = typeof word === 'string' ? word : JSON.stringify(word);
    const key = `${kind} ${shown} ${t}`;
    if (said.has(key)) continue;
    said.add(key);
    const near = typeof word === 'string' && lookup.known ? nearestName(word, lookup.known()) : { name: null },
      hint = near.name && near.distance <= Math.max(2, shown.length / 3) ? `; nearest '${near.name}'` : '',
      from = step ? ` (step ${step}, ${typeof verb === 'string' ? `'${verb}'` : 'which is no step'})` : '',
      where = whereOf?.(event, shown, step ? verb : kind);
    found.push({ kind: 'NAME', t, text: `${where ? where + ': ' : ''}there is no ${SPOKEN[kind] ?? kind} '${shown}'${hint}${from}` });
  }
  return found;
}

/**
 * Who names what, over many scenes, for a world to see what it keeps that none of them asks for.
 * @param {Iterable<object>} events Scene definitions.
 * @param {object} [options] As `sceneNames` takes them.
 * @returns {Map<string, Map<string, Set<string>>>} The ids of the scenes that give each word, by the word's kind and the word.
 */
function usedNames(events, options) {
  const used = new Map();
  for (const event of events)
    for (const { kind, word } of sceneNames(event, options)) {
      if (typeof word !== 'string') continue;
      if (!used.has(kind)) used.set(kind, new Map());
      const words = used.get(kind);
      if (!words.has(word)) words.set(word, new Set());
      words.get(word).add(event.id);
    }
  return used;
}

module.exports = { lintNames, nearestName, sceneNames, usedNames };
