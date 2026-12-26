// Which films a change touches, from who imports whom: the films of each kit of files that changed, for a sampled audit of them (scene-audit.cjs) and for
// whoever picks places to look at. The world says which file is what; nothing here knows its folders.
//
//   const { changedScope, planAudit, parsePlanArgs } = createAuditPlanner({ world: async repoDir => ({ films, flyable, ... }) });
//   const { ids } = await planAudit(parsePlanArgs(['--base=main', '--max=9']));
'use strict';
const { execFileSync } = require('child_process');
const path = require('path');
const sample = require('./scene-audit-sample.cjs');
const { changedCode } = require('./same-code.cjs');

const listOf = value =>
  String(value || '')
    .split(',')
    .map(word => word.trim())
    .filter(Boolean);

function gitChangedFiles(repoDir, base, head = 'HEAD') {
  if (!repoDir || !base) return [];
  try {
    const git = (...args) => execFileSync('git', ['-C', repoDir, ...args], { encoding: 'utf8' }).trim(),
      files = git('diff', '--name-only', `${base}...${head}`).split('\n').filter(Boolean);
    return head === 'HEAD' ? changedCode(repoDir, git('merge-base', base, head), files) : files;
  } catch {
    return [];
  }
}

const adder = map => (key, value) => {
  if (!map.has(key)) map.set(key, new Set());
  map.get(key).add(value);
};

/**
 * What a world tells of itself for the plan. Files of `src/` go by their path from there.
 *
 * @typedef {object} AuditWorld
 * @property {{ id: string, space: string, land: string, sets: string[] }[]} films In the catalogue's order.
 * @property {Set<string>} flyable The spaces that are lands, whose films are told by land; those of any other space by the space.
 * @property {string[]} stopFiles Files so many lead back to that nothing is told by going through them.
 * @property {{ game: RegExp, engine: RegExp }} inert Files, from each checkout's root, that no film shows.
 * @property {(file: string, text: string) => { spaces: [string, string][], sets: [string, string][] } | null} declares The spaces and sets a file has built, each `[file that
 *   builds it, its id]`.
 * @property {(file: string) => string[] | null} landsOf The lands a file of the world is drawn in; null where that cannot be told.
 * @property {(file: string) => boolean} isWorld Whether a file builds a part of a land, a space or a set.
 * @property {(file: string) => boolean} isShared Whether a file may show in any film: figures, effects, the frame.
 * @property {(file: string) => string} kitOf The kit a changed file, from the checkout's root, belongs to.
 * @property {(file: string) => string[] | 'all' | null} filmsOf The films a changed file shows in, where the world knows without going through the imports: their
 *   ids, all of them, or null to go through them.
 */

/**
 * @param {object} options
 * @param {(repoDir: string) => Promise<AuditWorld>} options.world Reads it from a checkout.
 * @returns {{ changedScope: Function, planAudit: Function, parsePlanArgs: Function }}
 */
function createAuditPlanner({ world }) {
  /**
   * What changed files touch: the films of each changed kit, and the spaces and lands each file of the world is drawn in.
   *
   * @param {{ repoDir?: string, changed: string[], engineChanged?: string[] }} options Files relative to each checkout.
   * @returns {Promise<{ allIds: string[], kitGroups: Array<{ kit: string, ids: string[] }>,
   *   grounds: Array<{ file: string, spaces: string[], lands: string[] }> }>}
   */
  async function changedScope({ repoDir = process.cwd(), changed, engineChanged = [] }) {
    const { films, flyable, stopFiles, inert, declares, landsOf, isWorld, isShared, kitOf, filmsOf } = await world(repoDir),
      allIds = films.map(({ id }) => id),
      gameFiles = changed.filter(file => file && !inert.game.test(file)),
      engineFiles = engineChanged.filter(file => file && !inert.engine.test(file)),
      { importers, files } = sample.collectReverseImports(path.join(repoDir, 'src'), { stopFiles }),
      [spacesBy, setsBy, engineImporters, kits] = Array.from({ length: 4 }, () => new Map()),
      reachedFrom = starts => sample.resolveReachableFiles(starts, importers, { stopFiles });
    for (const [file, text] of files.entries()) {
      for (const [, module] of text.matchAll(/from\s+['"]roamwright\/([^'"]+)['"]/g)) adder(engineImporters)(module, file);
      const { spaces = [], sets = [] } = declares(file, text) ?? {};
      for (const [by, id] of spaces) adder(spacesBy)(by, id);
      for (const [by, id] of sets) adder(setsBy)(by, id);
    }

    // The films in whose space or set a file's change ends up; else those of its lands; else all, where nothing tells.
    function filmsThrough(starts) {
      const reached = [...reachedFrom(starts)],
        spaces = new Set(reached.flatMap(file => [...(spacesBy.get(file) ?? [])]).filter(id => !flyable.has(id))),
        sets = new Set(reached.flatMap(file => [...(setsBy.get(file) ?? [])]).flatMap(id => [id, `${id}Set`])),
        inside = films.filter(film => spaces.has(film.space) || film.sets.some(id => sets.has(id)));
      if (inside.length) return inside.map(({ id }) => id);
      const ofWorld = reached.filter(isWorld),
        lands = new Set(ofWorld.flatMap(file => landsOf(file) ?? [])),
        untold =
          ofWorld.some(file => !landsOf(file) && !stopFiles.includes(file)) || reached.some(file => !isWorld(file) && isShared(file));
      if (untold || !(ofWorld.length || lands.size)) return allIds;
      return films.filter(({ land }) => lands.has(land)).map(({ id }) => id);
    }

    const addKit = (kit, ids) => {
      if (!kits.has(kit)) kits.set(kit, new Set());
      for (const id of ids) kits.get(kit).add(id);
    };
    for (const file of gameFiles) {
      if (!file.startsWith('src/')) continue;
      const known = filmsOf(file),
        rel = file.slice(4);
      if (known) addKit(kitOf(file), known === 'all' ? allIds : known);
      else if (isWorld(rel)) addKit(kitOf(file), filmsThrough([rel]));
    }
    for (const file of engineFiles) {
      const direct = engineImporters.get(file);
      if (direct?.size) addKit(`engine/${file.replace(/\.js$/, '')}`, filmsThrough([...direct]));
      else addKit(`engine/${file.split('/')[0]}`, allIds);
    }

    const grounds = gameFiles
      .filter(file => file.startsWith('src/world/') || file.startsWith('src/terrain/'))
      .map(file => {
        const spaces = new Set(),
          lands = new Set();
        for (const rel of reachedFrom([file.slice(4)])) {
          for (const id of spacesBy.get(rel) ?? []) (flyable.has(id) ? lands : spaces).add(id);
          for (const land of landsOf(rel) ?? []) lands.add(land);
        }
        return { file, spaces: [...spaces], lands: [...lands] };
      });
    return { allIds, kitGroups: [...kits].map(([kit, ids]) => ({ kit, ids: [...ids] })), grounds };
  }

  /**
   * Plans a sampled audit: at most `perKit` films of each changed kit, other ones than `lastSample` and `exclude` where there are others, and every film of
   * `again` that is still in the catalogue.
   *
   * @param {object} [options] As `parsePlanArgs` reads them.
   * @returns {Promise<{ ids: string[], kits: Array<{ kit: string, poolSize: number, picked: string[] }>, perKit: number, maxTotal: number, avoided: string[], mode: string }>}
   */
  async function planAudit({
    repoDir = process.cwd(),
    base = 'main',
    head = 'HEAD',
    engineRepo = '',
    engineBase = '',
    engineHead = 'HEAD',
    changed = null,
    engineChanged = null,
    perKit = sample.DEFAULT_PER_KIT,
    maxTotal = sample.DEFAULT_MAX_SCENES,
    seed = 'default',
    avoid = [],
    lastSampleFile = '',
    exclude = [],
    again = [],
  } = {}) {
    const { allIds, kitGroups } = await changedScope({
        repoDir,
        changed: changed ?? gitChangedFiles(repoDir, base, head),
        engineChanged: engineChanged ?? (engineRepo && engineBase ? gitChangedFiles(engineRepo, engineBase, engineHead) : []),
      }),
      lastSample = [...new Set([...avoid, ...sample.readLastSample(lastSampleFile)])],
      plan = sample.sampleAuditByKit({ catalog: allIds, kitGroups, perKit, maxTotal, seed, lastSample, exclude }),
      ids = allIds.filter(id => again.includes(id) || plan.ids.includes(id));
    return { ...plan, ids, mode: ids.length ? 'sampled' : plan.mode };
  }

  /**
   * @param {string[]} argv `--repo=. --base=main --head=HEAD --engine-repo= --engine-base= --engine-head=HEAD --changed=<files> --engine-changed=<files> --per-kit=3
   *   --max=9 --seed= --avoid=<ids> --last-sample-file= --exclude=<ids> --again=<ids> --json`
   * @returns {object} What `planAudit` takes, and `json`.
   */
  function parsePlanArgs(argv) {
    const given = name => argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3),
      filesOf = name => (given(name) === undefined ? null : listOf(given(name)));
    return {
      repoDir: given('repo') || process.cwd(),
      base: given('base') || 'main',
      head: given('head') || 'HEAD',
      engineRepo: given('engine-repo') ?? '',
      engineBase: given('engine-base') ?? '',
      engineHead: given('engine-head') || 'HEAD',
      changed: filesOf('changed'),
      engineChanged: filesOf('engine-changed'),
      perKit: Number(given('per-kit')) || sample.DEFAULT_PER_KIT,
      maxTotal: given('max') === undefined ? sample.DEFAULT_MAX_SCENES : Number(given('max')),
      seed: given('seed') || 'default',
      avoid: listOf(given('avoid')),
      lastSampleFile: given('last-sample-file') ?? '',
      exclude: listOf(given('exclude')),
      again: listOf(given('again')),
      json: argv.includes('--json'),
    };
  }

  return { changedScope, planAudit, parsePlanArgs };
}

module.exports = { createAuditPlanner };
