/**
 * Generic world search index and fuzzy matcher with typo, accent, and apostrophe tolerance.
 *
 * ```js
 * const index = createWorldSearchIndex([
 *   { id: 'mill', name: 'The Old Mill', kind: 'Mill', aliases: [], spots: [{ x: 40, z: -20 }] },
 *   { id: 'inn', name: 'The Grey Goose', kind: 'Inn', aliases: ['tavern'], spots: [{ x: 4, z: 9 }] },
 * ]);
 * console.log(index.search('tavrn').matches.length + index.search('mil').matches.length);
 * ```
 *
 * Worker-safe: imports nothing of Three.js, DOM, or WebGL.
 * @level page
 * @need names found though they are misspelt or half typed
 * @module
 */
import { allowedEdits, editDistance } from '../kinds/nearest-word.js';
import { kindsOf } from '../kinds/kinds.js';

/**
 * The entries of a family of kinds, for `createWorldSearchIndex`: each named by its row's `title` and found by the words of its `also`, so
 * that a kind told to the engine is found without being listed again. A kind without a `title` is not entered.
 *
 * @param {string} family As `defineKind` (kinds.js) takes it.
 * @param {object} [options]
 * @param {Record<string, object>} [options.builtIn] The engine's own table of that family, to have its kinds too.
 * @param {import('../kinds/kinds.js').KindList} [options.kinds] The world's own list of kinds, where a page has more than one world.
 * @param {string} [options.kind=family] What sort of thing the list calls it.
 * @param {(name: string, row: object) => object[]} [options.spotsOf] Where the kind is found in the world; nowhere, by default.
 * @returns {Array<{ id: string, name: string, kind: string, aliases: string[], spots: object[] }>}
 */
export const kindEntries = (family, { builtIn, kinds, kind = family, spotsOf = () => [] } = {}) =>
  Object.entries(kindsOf(family, { builtIn, list: kinds }))
    .filter(([, { title }]) => title)
    .map(([name, row]) => ({ id: `${family}:${name}`, name: row.title, kind, aliases: row.also ?? [], spots: spotsOf(name, row) }));

const EXACT = 4;
const PLURAL = 3.7;
const PREFIX = 3;
const INSIDE = 2;
const INSIDE_MIN_LEN = 3;
const FUZZY_BASE = 1.8;
const FUZZY_STEP = 0.5;
const FIRST_LETTER_BONUS = 0.15;

const FULL_NAME_EXACT = 100;
const FULL_ALIAS_EXACT = 75;
const FULL_NAME_PREFIX = 30;
const FULL_ALIAS_PREFIX = 18;
const FULL_NAME_FUZZY = 24;
const FULL_ALIAS_FUZZY = 16;
const EXTRA_WORD_PENALTY = 0.4;
const WORLD_STANDING_BONUS = 0.5;

/**
 * Normalizes text into lowercase ASCII-folded word tokens with apostrophes removed inside words
 * so omitted apostrophes and diacritics match their canonical spelling.
 *
 * @param {string} text Raw text.
 * @returns {string[]} Normalized words.
 */
export function normalizeSearchWords(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/['’‘ʼ`]/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

function isPluralPair(a, b) {
  if (a.length < 3 || b.length < 3) return false;
  return a + 's' === b || b + 's' === a || a + 'es' === b || b + 'es' === a;
}

function scoreWord(queryWord, targetWord) {
  if (targetWord === queryWord) return EXACT;
  if (isPluralPair(queryWord, targetWord)) return PLURAL;
  if (targetWord.startsWith(queryWord)) return PREFIX + 0.4 * (queryWord.length / targetWord.length);
  if (queryWord.length >= INSIDE_MIN_LEN && targetWord.includes(queryWord)) {
    return INSIDE + 0.2 * (queryWord.length / targetWord.length);
  }
  const max = allowedEdits(queryWord.length);
  if (!max) return 0;
  let dist = editDistance(queryWord, targetWord, max);
  if (targetWord.length > queryWord.length) {
    const dPref = editDistance(queryWord, targetWord.slice(0, queryWord.length), max);
    if (dPref < dist) dist = dPref;
    if (targetWord.length > queryWord.length + 1) {
      const dPrefPlus = editDistance(queryWord, targetWord.slice(0, queryWord.length + 1), max);
      if (dPrefPlus < dist) dist = dPrefPlus;
    }
  }
  if (dist > max) return 0;
  const sameFirst = queryWord.charCodeAt(0) === targetWord.charCodeAt(0) ? FIRST_LETTER_BONUS : 0;
  return Math.max(0.2, FUZZY_BASE - FUZZY_STEP * (dist - 1) + sameFirst);
}

function scoreTokenGroup(queryWords, targetWords) {
  if (!targetWords.length) return 0;
  let sum = 0;
  for (let i = 0; i < queryWords.length; i++) {
    const queryWord = queryWords[i];
    let best = 0;
    for (let j = 0; j < targetWords.length; j++) {
      const s = scoreWord(queryWord, targetWords[j]);
      if (s > best) best = s;
    }
    if (!best) return 0;
    sum += best;
  }
  return sum;
}

function bigramDice(first, second) {
  if (first.length < 2 || second.length < 2) return first === second ? 1 : 0;
  const counts = new Map();
  for (let i = 0; i < first.length - 1; i++) {
    const bg = first.slice(i, i + 2);
    counts.set(bg, (counts.get(bg) ?? 0) + 1);
  }
  let shared = 0;
  for (let i = 0; i < second.length - 1; i++) {
    const pair = second.slice(i, i + 2);
    const left = counts.get(pair) ?? 0;
    if (left > 0) {
      shared++;
      counts.set(pair, left - 1);
    }
  }
  return (2 * shared) / (first.length - 1 + (second.length - 1));
}

function nearSimilarity(queryCompact, queryWords, rec) {
  let best = 0;
  const candidates = [rec.nameCompact, ...rec.aliasCompacts];
  for (let i = 0; i < candidates.length; i++) {
    const cand = candidates[i];
    if (!cand) continue;
    const weight = i === 0 ? 1 : 0.9;
    const maxLen = Math.max(queryCompact.length, cand.length);
    const maxBudget = Math.max(2, Math.ceil(maxLen * 0.5));
    const dist = editDistance(queryCompact, cand, maxBudget);
    const editSim = dist <= maxBudget ? 1 - dist / maxLen : 0;
    const dice = bigramDice(queryCompact, cand);
    const sameFirst = queryCompact.charCodeAt(0) === cand.charCodeAt(0) ? 0.08 : 0;
    const score = (Math.max(editSim, dice * 0.92) + sameFirst) * weight;
    if (score > best) best = score;
  }
  if (queryWords.length === 1 && queryCompact.length >= 3) {
    for (let i = 0; i < rec.nameWords.length; i++) {
      const nameWord = rec.nameWords[i];
      const maxLen = Math.max(queryCompact.length, nameWord.length);
      const maxBudget = Math.max(2, Math.ceil(maxLen * 0.5));
      const dist = editDistance(queryCompact, nameWord, maxBudget);
      const editSim = dist <= maxBudget ? (1 - dist / maxLen) * 0.9 : 0;
      const dice = bigramDice(queryCompact, nameWord) * 0.85;
      const score = Math.max(editSim, dice);
      if (score > best) best = score;
    }
  }
  return best;
}

/**
 * Creates a searchable world index from normalized entries.
 *
 * @param {Array<{ id: string, name: string, kind: string, aliases?: string[], sceneOnly?: boolean,
 *   spots: Array<object>, rank?: number }>} entries World entries; each must have at least one spot.
 * @returns {{
 *   entries: Array<object>,
 *   byId: Map<string, object>,
 *   search: (query: string, options?: { limit?: number, nearLimit?: number, defaultLimit?: number }) => {
 *     query: string, matches: Array<object>, nearest: Array<object>, total: number
 *   }
 * }}
 */
export function createWorldSearchIndex(entries) {
  const byId = new Map();
  const records = [];
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (!entry || !entry.name || !entry.spots?.length) continue;
    const nameWords = normalizeSearchWords(entry.name);
    if (!nameWords.length) continue;
    const aliasWordsList = (entry.aliases ?? []).map(normalizeSearchWords).filter(w => w.length > 0);
    const kindWords = normalizeSearchWords(entry.kind);
    const rec = {
      entry,
      nameWords,
      nameJoined: nameWords.join(' '),
      nameCompact: nameWords.join(''),
      aliasWordsList,
      aliasCompacts: aliasWordsList.map(w => w.join('')),
      kindWords,
      spotCount: entry.spots.length,
      standingBonus: entry.sceneOnly ? 0 : WORLD_STANDING_BONUS,
      rankBonus: (entry.rank ?? 0) * 0.25 + Math.min(0.45, Math.log1p(entry.spots.length) * 0.08),
    };
    records.push(rec);
    byId.set(entry.id, entry);
  }

  // Default order when the search field is opened empty: standing entries first, most prominent / widespread first.
  const browseOrder = records
    .slice()
    .sort(
      (a, b) =>
        b.standingBonus - a.standingBonus ||
        (b.entry.rank ?? 0) - (a.entry.rank ?? 0) ||
        b.spotCount - a.spotCount ||
        a.entry.name.localeCompare(b.entry.name),
    )
    .map(r => r.entry);

  function scoreRecord(queryWords, queryJoined, queryCompact, rec) {
    let score = 0;
    let matchedInName = false;
    let matchedInAlias = false;

    // 1. Exact or prefix match against full normalized name or alias.
    if (queryCompact === rec.nameCompact || isPluralPair(queryCompact, rec.nameCompact)) {
      score += FULL_NAME_EXACT;
      matchedInName = true;
    } else if (rec.nameJoined.startsWith(queryJoined) || rec.nameCompact.startsWith(queryCompact)) {
      score += FULL_NAME_PREFIX + 8 * (queryCompact.length / Math.max(1, rec.nameCompact.length));
      matchedInName = true;
    }

    for (let i = 0; i < rec.aliasCompacts.length; i++) {
      const aliasCompact = rec.aliasCompacts[i];
      if (queryCompact === aliasCompact || isPluralPair(queryCompact, aliasCompact)) {
        score = Math.max(score, FULL_ALIAS_EXACT);
        matchedInAlias = true;
        break;
      }
      if (aliasCompact.startsWith(queryCompact)) {
        score = Math.max(score, FULL_ALIAS_PREFIX + 6 * (queryCompact.length / Math.max(1, aliasCompact.length)));
        matchedInAlias = true;
      }
    }

    // 2. Per-word fuzzy scoring across name, aliases, and kind.
    const nameWordScore = scoreTokenGroup(queryWords, rec.nameWords);
    if (nameWordScore > 0) {
      score += nameWordScore * 2.2;
      matchedInName = true;
    }

    let bestAliasWordScore = 0;
    for (let i = 0; i < rec.aliasWordsList.length; i++) {
      const s = scoreTokenGroup(queryWords, rec.aliasWordsList[i]);
      if (s > bestAliasWordScore) bestAliasWordScore = s;
    }
    if (bestAliasWordScore > 0) {
      score += bestAliasWordScore * 1.7;
      matchedInAlias = true;
    }

    // Combined pool: query words split across name + alias + kind (e.g. "bison animal" or "oakhaven city").
    if (!matchedInName && !matchedInAlias) {
      let combined = 0;
      for (let i = 0; i < queryWords.length; i++) {
        const queryWord = queryWords[i];
        let best = 0;
        for (let j = 0; j < rec.nameWords.length; j++) best = Math.max(best, scoreWord(queryWord, rec.nameWords[j]) * 2);
        for (let k = 0; k < rec.aliasWordsList.length; k++) {
          for (let j = 0; j < rec.aliasWordsList[k].length; j++) {
            best = Math.max(best, scoreWord(queryWord, rec.aliasWordsList[k][j]) * 1.5);
          }
        }
        for (let j = 0; j < rec.kindWords.length; j++) best = Math.max(best, scoreWord(queryWord, rec.kindWords[j]) * 0.75);
        if (!best) {
          combined = 0;
          break;
        }
        combined += best;
      }
      if (combined > 0) score += combined;
    }

    // 3. Whole-phrase compact edit distance handles missing/extra spaces and multi-word typos.
    const compactMax = allowedEdits(queryCompact.length);
    if (compactMax > 0) {
      const nameDist = editDistance(queryCompact, rec.nameCompact, compactMax);
      if (nameDist <= compactMax) {
        const sameFirst = queryCompact.charCodeAt(0) === rec.nameCompact.charCodeAt(0) ? 1.5 : 0;
        score += Math.max(4, FULL_NAME_FUZZY - 6 * (nameDist - 1) + sameFirst);
        matchedInName = true;
      } else {
        for (let i = 0; i < rec.aliasCompacts.length; i++) {
          const aliasCompact = rec.aliasCompacts[i];
          const distance = editDistance(queryCompact, aliasCompact, compactMax);
          if (distance <= compactMax) {
            const sameFirst = queryCompact.charCodeAt(0) === aliasCompact.charCodeAt(0) ? 1 : 0;
            score += Math.max(3, FULL_ALIAS_FUZZY - 5 * (distance - 1) + sameFirst);
            matchedInAlias = true;
            break;
          }
        }
      }
    }

    if (score <= 0) return 0;

    // Penalize unmatched extra words in the entry name so exact titles outrank longer phrases containing them.
    const extraWords = Math.max(0, rec.nameWords.length - queryWords.length);
    score -= extraWords * EXTRA_WORD_PENALTY;
    score += rec.standingBonus + rec.rankBonus;
    return score > 0 ? score : 0.01;
  }

  function search(query, { limit = 50, nearLimit = 5, defaultLimit = 40 } = {}) {
    const raw = String(query ?? '').trim();
    const queryWords = normalizeSearchWords(raw);
    if (!queryWords.length) {
      return {
        query: raw,
        matches: browseOrder.slice(0, defaultLimit),
        nearest: [],
        total: browseOrder.length,
      };
    }
    const queryJoined = queryWords.join(' ');
    const queryCompact = queryWords.join('');
    const scored = [];
    for (let i = 0; i < records.length; i++) {
      const rec = records[i];
      const s = scoreRecord(queryWords, queryJoined, queryCompact, rec);
      if (s > 0) scored.push({ rec, score: s });
    }
    scored.sort(
      (a, b) =>
        b.score - a.score ||
        a.rec.nameWords.length - b.rec.nameWords.length ||
        b.rec.spotCount - a.rec.spotCount ||
        a.rec.entry.name.localeCompare(b.rec.entry.name),
    );
    if (scored.length) {
      return {
        query: raw,
        matches: scored.slice(0, limit).map(x => x.rec.entry),
        nearest: [],
        total: scored.length,
      };
    }

    // Nothing matched directly: rank nearest names for suggestions.
    const near = [];
    for (let i = 0; i < records.length; i++) {
      const rec = records[i];
      const sim = nearSimilarity(queryCompact, queryWords, rec);
      if (sim >= 0.25) near.push({ rec, sim });
    }
    near.sort(
      (a, b) =>
        b.sim - a.sim ||
        b.rec.standingBonus - a.rec.standingBonus ||
        b.rec.spotCount - a.rec.spotCount ||
        a.rec.entry.name.localeCompare(b.rec.entry.name),
    );
    return {
      query: raw,
      matches: [],
      nearest: near.slice(0, nearLimit).map(x => x.rec.entry),
      total: 0,
    };
  }

  return { entries: records.map(r => r.entry), byId, search };
}
