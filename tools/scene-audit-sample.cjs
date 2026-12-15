// Generic kit-based scene sampling and static import-graph resolution for `scene-audit.cjs`.
// Keeps visibility audits within a gate's time budget by picking at most N scenes per changed kit,
// avoiding repeats of the previous gate's sample whenever alternatives exist.
'use strict';
const { createHash } = require('crypto');
const fs = require('fs');
const path = require('path');

/** Default maximum number of scenes audited per changed kit. */
const DEFAULT_PER_KIT = 3;
/** Default ceiling on total scenes audited in a single sampled gate run. */
const DEFAULT_MAX_SCENES = 9;

const STATIC_IMPORT_RE = /(?:import|export)\s+[^'";\n]*?\sfrom\s+['"](\.\.?\/[^'"]+)['"]|import\s+['"](\.\.?\/[^'"]+)['"]/g;
const DYNAMIC_IMPORT_RE = /import\(\s*['"](\.\.?\/[^'"]+)['"]\s*\)/g;

const toPosix = filePath => filePath.split(path.sep).join('/');

/**
 * Reads previously sampled scene ids from a newline- or comma-separated file.
 *
 * @param {string} filePath Path to the last-sample state file.
 * @returns {string[]}
 */
function readLastSample(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return [];
  const raw = fs.readFileSync(filePath, 'utf8');
  return [
    ...new Set(
      raw
        .split(/[\s,]+/)
        .map(s => s.trim())
        .filter(Boolean),
    ),
  ];
}

/**
 * Persists sampled scene ids to a state file so the next gate avoids repeating them.
 *
 * @param {string} filePath Path to the last-sample state file.
 * @param {string[]} ids Scene ids from the completed sample.
 */
function writeLastSample(filePath, ids) {
  if (!filePath) return;
  const unique = [...new Set((ids || []).map(s => String(s).trim()).filter(Boolean))];
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, unique.length ? `${unique.join('\n')}\n` : '', 'utf8');
}

/**
 * Deterministically samples up to `limit` items from `pool` without replacement,
 * preferring items outside `avoid` so consecutive runs never repeat the same sample when avoidable.
 *
 * @param {string[]} pool Candidate item ids in canonical order.
 * @param {number} limit Maximum items to select.
 * @param {string} [seed='default'] Deterministic seed (for example, a commit hash).
 * @param {string} [tag='audit'] Domain separation tag for hashing.
 * @param {Iterable<string>} [avoid=[]] Previously sampled ids to avoid when alternatives exist.
 * @returns {string[]} Selected ids in `pool` order.
 */
function deterministicSample(pool, limit, seed = 'default', tag = 'audit', avoid = []) {
  const unique = [...new Set(pool)];
  if (limit <= 0 || !unique.length) return [];
  if (unique.length <= limit) return unique;
  const avoidSet = new Set(avoid || []);
  const score = id => createHash('sha1').update(`${seed}:${tag}:${id}`).digest('hex');
  const sortScored = list => [...list].sort((a, b) => (score(a) < score(b) ? -1 : score(a) > score(b) ? 1 : a.localeCompare(b)));
  const fresh = unique.filter(id => !avoidSet.has(id));
  const prior = unique.filter(id => avoidSet.has(id));
  let picked;
  if (fresh.length >= limit) {
    picked = new Set(sortScored(fresh).slice(0, limit));
  } else {
    picked = new Set([...fresh, ...sortScored(prior).slice(0, limit - fresh.length)]);
  }
  return unique.filter(id => picked.has(id));
}

/**
 * Samples scenes across changed kits: at most `perKit` scenes per kit, reusing already-selected
 * scenes that also cover later kits, bounded by `maxTotal` via round-robin across kits, and
 * avoiding `lastSample` whenever alternatives exist.
 *
 * @param {object} options
 * @param {Array<string | { id: string }>} options.catalog Ordered scene catalog.
 * @param {Array<{ kit: string, ids: string[] }>} [options.kitGroups=[]] Candidate scene ids per changed kit.
 * @param {number} [options.perKit=3] Maximum scenes sampled per changed kit.
 * @param {number} [options.maxTotal=9] Optional overall ceiling (`0` disables the ceiling).
 * @param {string} [options.seed='default'] Deterministic seed.
 * @param {Iterable<string>} [options.lastSample=[]] Scene ids from the previous gate's audit.
 * @param {Iterable<string>} [options.exclude=[]] Scene ids already covered by another check.
 * @returns {{ ids: string[], kits: Array<{ kit: string, poolSize: number, picked: string[] }>, perKit: number, maxTotal: number, avoided: string[], mode: string }}
 */
function sampleAuditByKit({
  catalog,
  kitGroups = [],
  perKit = DEFAULT_PER_KIT,
  maxTotal = DEFAULT_MAX_SCENES,
  seed = 'default',
  lastSample = [],
  exclude = [],
}) {
  const catalogIds = [...new Set((catalog || []).map(item => (typeof item === 'string' ? item : item.id)).filter(Boolean))];
  const catalogSet = new Set(catalogIds);
  const excludeSet = new Set(exclude || []);
  const avoided = [...new Set(lastSample || [])];
  const available = catalogIds.filter(id => !excludeSet.has(id));
  const limitPerKit = Math.max(1, Math.floor(perKit || DEFAULT_PER_KIT));
  const totalCap = maxTotal > 0 ? Math.floor(maxTotal) : 0;

  if (!available.length) {
    return { ids: [], kits: [], perKit: limitPerKit, maxTotal: totalCap, avoided, mode: catalogIds.length ? 'covered' : 'empty' };
  }

  let anyHadCandidates = false;
  const cleaned = [];
  for (const group of kitGroups || []) {
    if (!group || !group.kit) continue;
    const raw = [...new Set((group.ids || []).filter(id => catalogSet.has(id)))];
    if (raw.length) anyHadCandidates = true;
    const pool = catalogIds.filter(id => raw.includes(id) && !excludeSet.has(id));
    if (pool.length) cleaned.push({ kit: String(group.kit), ids: pool });
  }

  if (!cleaned.length) {
    if (anyHadCandidates) {
      return { ids: [], kits: [], perKit: limitPerKit, maxTotal: totalCap, avoided, mode: 'covered' };
    }
    cleaned.push({ kit: 'catalog', ids: available });
  }

  // Process narrower kits first so broad/shared kits can reuse already-selected scenes instead of inflating the total.
  cleaned.sort((a, b) => a.ids.length - b.ids.length || a.kit.localeCompare(b.kit));

  const pickedSet = new Set();
  const kitPicks = [];
  for (const group of cleaned) {
    const already = group.ids.filter(id => pickedSet.has(id));
    const need = Math.max(0, limitPerKit - already.length);
    let added = [];
    if (need > 0) {
      const remaining = group.ids.filter(id => !pickedSet.has(id));
      added = deterministicSample(remaining, need, seed, `kit:${group.kit}`, avoided);
      for (const id of added) pickedSet.add(id);
    }
    const covered = [...already, ...added].slice(0, limitPerKit);
    kitPicks.push({ kit: group.kit, poolSize: group.ids.length, picked: covered });
  }

  let finalSet = pickedSet;
  if (totalCap > 0 && finalSet.size > totalCap) {
    const capped = new Set();
    for (let rank = 0; rank < limitPerKit && capped.size < totalCap; rank++) {
      for (const entry of kitPicks) {
        if (capped.size >= totalCap) break;
        const id = entry.picked[rank];
        if (id) capped.add(id);
      }
    }
    finalSet = capped;
    for (const entry of kitPicks) {
      entry.picked = entry.picked.filter(id => finalSet.has(id));
    }
  }

  const ids = catalogIds.filter(id => finalSet.has(id));
  return { ids, kits: kitPicks, perKit: limitPerKit, maxTotal: totalCap, avoided, mode: 'sampled' };
}

function resolveRelativeJs(baseFile, specifier) {
  const joined = path.posix.normalize(path.posix.join(path.posix.dirname(baseFile), specifier));
  return joined.endsWith('.js') || joined.endsWith('.mjs') ? joined : `${joined}.js`;
}

/**
 * Walks `.js` modules under `rootDir` and returns reverse static/dynamic import edges keyed by POSIX path relative to `rootDir`.
 *
 * @param {string} rootDir Directory to scan (for example, a project's `src/` folder).
 * @param {object} [options]
 * @param {string[]} [options.stopFiles=[]] Relative paths whose own outgoing imports are not walked.
 * @returns {{ importers: Map<string, Set<string>>, files: Map<string, string> }}
 */
function collectReverseImports(rootDir, { stopFiles = [] } = {}) {
  const stopSet = new Set(stopFiles);
  const importers = new Map();
  const files = new Map();
  if (!rootDir || !fs.existsSync(rootDir)) return { importers, files };

  const walk = dir => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.name.endsWith('.js')) {
        const rel = toPosix(path.relative(rootDir, full));
        const text = fs.readFileSync(full, 'utf8');
        files.set(rel, text);
        if (stopSet.has(rel)) continue;
        for (const match of text.matchAll(STATIC_IMPORT_RE)) {
          const target = resolveRelativeJs(rel, match[1] || match[2]);
          if (!importers.has(target)) importers.set(target, new Set());
          importers.get(target).add(rel);
        }
        for (const match of text.matchAll(DYNAMIC_IMPORT_RE)) {
          const target = resolveRelativeJs(rel, match[1]);
          if (!importers.has(target)) importers.set(target, new Set());
          importers.get(target).add(rel);
        }
      }
    }
  };
  walk(rootDir);
  return { importers, files };
}

/**
 * Traces every module that directly or transitively imports any file in `startFiles`.
 *
 * @param {Iterable<string>} startFiles Starting relative file paths.
 * @param {Map<string, Set<string>>} importers Reverse import adjacency map from `collectReverseImports`.
 * @param {object} [options]
 * @param {string[]} [options.stopFiles=[]] Paths not traversed further once reached.
 * @returns {Set<string>}
 */
function resolveReachableFiles(startFiles, importers, { stopFiles = [] } = {}) {
  const stopSet = new Set(stopFiles);
  const seen = new Set();
  const stack = [...startFiles];
  while (stack.length) {
    const cur = stack.pop();
    if (!cur || seen.has(cur)) continue;
    seen.add(cur);
    if (stopSet.has(cur)) continue;
    const parents = importers.get(cur);
    if (!parents) continue;
    for (const parent of parents) {
      if (!seen.has(parent)) stack.push(parent);
    }
  }
  return seen;
}

module.exports = {
  DEFAULT_PER_KIT,
  DEFAULT_MAX_SCENES,
  readLastSample,
  writeLastSample,
  deterministicSample,
  sampleAuditByKit,
  collectReverseImports,
  resolveReachableFiles,
};
