/**
 * The rhythm of a spoken line worked out from its text: when the mouth moves and when it rests, with no sound to go by.
 *
 * ```js
 * const line = compileSpeechCadence('The gate is shut until morning.');
 * const beat = nextSpeechStress(0.5, 0.4, 'The gate is shut until morning.', 3); // when the hand comes down
 * ```
 *
 * @level part
 * @need a mouth that moves with the words of a line, though there is no sound
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';

// The character codes of the letters, and of the apostrophes within a word.
const LETTER = Object.freeze(Object.fromEntries([...'abcdefghijklmnopqrstuvwxyz'].map((letter, i) => [letter, 97 + i]))),
  APOSTROPHE = 39,
  CURLED_APOSTROPHE = 8217;

const VOWEL_SILENT = 0,
  VOWEL_OPEN = 1,
  VOWEL_WIDE = 2,
  VOWEL_ROUND = 3,
  VOWEL_MID = 4;

const CLOSURE_SOFT = 0,
  CLOSURE_CONSTRICTED = 1,
  CLOSURE_BILABIAL = 2;

// Shape targets per vowel family: [jawOpen, lipWidth, lipRound].
const VOWEL_SHAPES = [
  [0, 0, 0],
  [0.95, 0.14, 0.05], // open ('ah', 'aa', 'ar')
  [0.56, 0.88, 0], // wide ('ee', 'eh', 'ay', 'i')
  [0.72, -0.46, 0.92], // rounded ('oh', 'oo', 'ou', 'u', 'w')
  [0.46, 0.12, 0.16], // mid / unstressed schwa
];

const CLOSURE_DIP = [0.34, 0.68, 1.0];

const DEFAULT_CAPACITY = 192;

const _cadenceOut = {
  jawOpen: 0,
  lipWidth: 0,
  lipRound: 0,
  browStress: 0,
  headNod: 0,
  speaking: 0,
};

/**
 * Creates a reusable fixed-capacity schedule buffer for {@link compileSpeechCadence}
 * so prose captions can be compiled and sampled with zero per-frame allocations.
 *
 * @param {number} [capacity=192] Maximum syllable and pause units stored.
 */
export function createSpeechSchedule(capacity = DEFAULT_CAPACITY) {
  return {
    capacity,
    count: 0,
    totalDuration: 0,
    sourceText: '',
    ends: new Float32Array(capacity),
    vowel: new Uint8Array(capacity),
    closure: new Uint8Array(capacity),
    stress: new Float32Array(capacity),
  };
}

const _autoSchedule = createSpeechSchedule(DEFAULT_CAPACITY);

function lowerAscii(code) {
  return code >= 65 && code <= 90 ? code + 32 : code;
}

function isLetter(code) {
  const c = lowerAscii(code);
  return (c >= LETTER.a && c <= LETTER.z) || code === APOSTROPHE || code === CURLED_APOSTROPHE;
}

function isVowelCode(c) {
  return c === LETTER.a || c === LETTER.e || c === LETTER.i || c === LETTER.o || c === LETTER.u || c === LETTER.y;
}

function closureForCode(code) {
  // Bilabial stops and nasals ('b', 'm', 'p') press the lips completely shut between syllables.
  if (code === LETTER.b || code === LETTER.m || code === LETTER.p) return CLOSURE_BILABIAL;
  // Labiodental, alveolar, and velar obstruents narrow the jaw crisply without sealing the lips.
  if (
    code === LETTER.f ||
    code === LETTER.v ||
    code === LETTER.s ||
    code === LETTER.z ||
    code === LETTER.t ||
    code === LETTER.d ||
    code === LETTER.n ||
    code === LETTER.k ||
    code === LETTER.g
  ) {
    return CLOSURE_CONSTRICTED;
  }
  return CLOSURE_SOFT;
}

function vowelForCluster(first, second, prevConsonant, stressed) {
  if (prevConsonant === LETTER.w) return VOWEL_ROUND; // leading 'w' rounds the following vowel
  if (first === LETTER.o || first === LETTER.u) {
    if (first === LETTER.o && second === LETTER.a) return VOWEL_ROUND;
    return first === LETTER.u && !second && !stressed ? VOWEL_MID : VOWEL_ROUND;
  }
  if (first === LETTER.a) {
    if (second === LETTER.u || second === LETTER.w) return VOWEL_ROUND;
    if (second === LETTER.i || second === LETTER.y) return VOWEL_WIDE;
    return stressed ? VOWEL_OPEN : VOWEL_MID;
  }
  if (first === LETTER.e || first === LETTER.i || first === LETTER.y) {
    if (first === LETTER.e && second === LETTER.w) return VOWEL_ROUND;
    return stressed || second === LETTER.e ? VOWEL_WIDE : VOWEL_MID;
  }
  return VOWEL_MID;
}

function pushUnit(schedule, durationSeconds, vowelKind, closureKind, stressWeight) {
  const index = schedule.count;
  if (index >= schedule.capacity) return;
  const end = schedule.totalDuration + durationSeconds;
  schedule.ends[index] = end;
  schedule.vowel[index] = vowelKind;
  schedule.closure[index] = closureKind;
  schedule.stress[index] = stressWeight;
  schedule.totalDuration = end;
  schedule.count = index + 1;
}

/**
 * Compiles a dialogue or narration line into a deterministic sequence of syllable visemes
 * and clause/sentence pauses in `out` with zero heap allocations.
 *
 * @param {string} text Input caption or dialogue string.
 * @param {ReturnType<typeof createSpeechSchedule>} [out] Optional pre-allocated schedule.
 * @returns {object} `out`.
 */
export function compileSpeechCadence(text, out = _autoSchedule) {
  out.count = 0;
  out.totalDuration = 0;
  out.sourceText = typeof text === 'string' ? text : '';
  const len = out.sourceText.length;
  if (!len) return out;

  let i = 0;
  while (i < len && out.count < out.capacity) {
    const raw = out.sourceText.charCodeAt(i);
    if (isLetter(raw)) {
      const wordStart = i;
      while (i < len && isLetter(out.sourceText.charCodeAt(i))) i++;
      const wordEnd = i;
      const wordLen = wordEnd - wordStart;
      const capitalized = raw >= 65 && raw <= 90 && wordStart > 0;
      const contentWord = wordLen >= 4 || capitalized;

      let syllablesInWord = 0;
      let prevConsonant = 0;
      let cursor = wordStart;
      while (cursor < wordEnd && out.count < out.capacity) {
        const code = lowerAscii(out.sourceText.charCodeAt(cursor));
        if (code === APOSTROPHE || code === CURLED_APOSTROPHE) {
          cursor++;
          continue;
        }
        if (!isVowelCode(code)) {
          prevConsonant = code;
          cursor++;
          continue;
        }
        // Group consecutive vowel letters into one nucleus unless this is a word-final silent 'e'.
        const nucleusStart = cursor;
        while (cursor < wordEnd && isVowelCode(lowerAscii(out.sourceText.charCodeAt(cursor)))) cursor++;
        const nucleusLen = cursor - nucleusStart;
        const trailingSilentE =
          nucleusLen === 1 && code === LETTER.e && cursor === wordEnd && syllablesInWord > 0 && prevConsonant !== LETTER.l;
        if (trailingSilentE) break;

        const second = nucleusLen > 1 ? lowerAscii(out.sourceText.charCodeAt(nucleusStart + 1)) : 0;
        const primaryStress = syllablesInWord === 0 && contentWord;
        const stress = primaryStress ? (capitalized ? 0.95 : clamp(0.55 + wordLen * 0.05, 0.55, 0.9)) : 0.22;
        const vowelKind = vowelForCluster(code, second, prevConsonant, primaryStress || nucleusLen > 1);
        const closureKind = prevConsonant ? closureForCode(prevConsonant) : CLOSURE_SOFT;
        const duration = 0.155 + (primaryStress ? 0.048 : 0.014) + (nucleusLen > 1 ? 0.024 : 0);
        pushUnit(out, duration, vowelKind, closureKind, stress);
        syllablesInWord++;
        prevConsonant = 0;
      }

      if (syllablesInWord === 0 && wordLen > 0) {
        pushUnit(out, 0.16, VOWEL_MID, closureForCode(lowerAscii(raw)), 0.3);
      }
      continue;
    }

    // Clause commas, colons, semicolons, and dashes insert brief phrasing pauses; periods/questions take a breath pause.
    if (raw === 44 || raw === 59 || raw === 58 || raw === 8212 || raw === 8211) {
      pushUnit(out, 0.23, VOWEL_SILENT, CLOSURE_CONSTRICTED, 0);
    } else if (raw === 46 || raw === 33 || raw === 63) {
      if ((raw === 33 || raw === 63) && out.count > 0) {
        out.stress[out.count - 1] = Math.min(1, out.stress[out.count - 1] + 0.3);
      }
      pushUnit(out, 0.38, VOWEL_SILENT, CLOSURE_BILABIAL, 0);
    }
    i++;
  }

  if (out.count > 0 && out.vowel[out.count - 1] !== VOWEL_SILENT && out.count < out.capacity) {
    pushUnit(out, 0.28, VOWEL_SILENT, CLOSURE_CONSTRICTED, 0);
  }
  return out;
}

function hashUnit(a, b) {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b ^ 0xc2b2ae35, 0x27d4eb2f);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
}

function evaluateUnitEnvelope(phase, vowelKind, nextVowelKind, closureKind, stressWeight, out) {
  if (vowelKind === VOWEL_SILENT) {
    out.jawOpen = 0;
    out.lipWidth = 0;
    out.lipRound = 0;
    out.browStress = 0;
    out.headNod = 0;
    out.speaking = 0;
    return out;
  }

  const shape = VOWEL_SHAPES[vowelKind];
  const nextShape = VOWEL_SHAPES[nextVowelKind];
  const dip = CLOSURE_DIP[closureKind];
  // Quick consonant release into the vowel nucleus (~38% into the syllable), then ease toward the next boundary.
  const attack = sstep(0, 0.36, phase);
  const release = 1 - dip * sstep(0.62, 1, phase);
  const floor = 1 - dip;
  const openEnvelope = lerp(floor * 0.45, 1, attack) * release;
  const coarticulate = sstep(0.55, 1, phase) * (nextVowelKind === VOWEL_SILENT ? 0.85 : 0.45);
  const emphasis = 0.82 + 0.28 * stressWeight;

  out.jawOpen = clamp(shape[0] * emphasis * openEnvelope, 0, 1);
  out.lipWidth = clamp(lerp(shape[1], nextShape[1], coarticulate) * (0.35 + 0.65 * attack), -1, 1);
  out.lipRound = clamp(lerp(shape[2], nextShape[2], coarticulate) * (0.3 + 0.7 * attack), 0, 1);
  const stressBell = Math.sin(phase * Math.PI);
  out.browStress = clamp(stressWeight * stressBell, 0, 1);
  out.headNod = clamp((stressWeight - 0.25) * 0.85 * stressBell, -0.3, 0.8);
  out.speaking = 1;
  return out;
}

// The compiled schedule of a caption, or null when there are no words to go by.
function scheduleOf(text) {
  if (!text) return null;
  if (text !== _autoSchedule.sourceText) compileSpeechCadence(text, _autoSchedule);
  return _autoSchedule.count > 0 && _autoSchedule.totalDuration > 0.05 ? _autoSchedule : null;
}
// Where in its words a speaker is: read more than once, several speakers of the same words are kept apart, by whole syllables.
function cursorIn(schedule, time, seed) {
  const seedShift = seed > 0.01 ? Math.floor(seed * schedule.count) : 0;
  const baseOffset = seedShift > 0 && time > schedule.totalDuration ? schedule.ends[seedShift - 1] : 0;
  return (time + baseOffset) % schedule.totalDuration;
}
// The syllable or pause at a place in the words.
function unitAt(schedule, cursor) {
  let lo = 0,
    hi = schedule.count - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cursor < schedule.ends[mid]) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

const STRESSED = 0.5; // the weight from which a syllable is one a hand would mark
/**
 * When the next stressed syllable is at its height: what a speaker's hand comes down on (sampleSpeechCadence's own syllables).
 *
 * @param {number} timeSeconds Seconds into the speech from which to look.
 * @param {number} seed The speaker's seed in [0, 1].
 * @param {string | null} text As sampleSpeechCadence has it.
 * @param {number} within How many seconds on to look.
 * @returns {number} Seconds into the speech, or NaN when nothing is stressed in that time.
 */
export function nextSpeechStress(timeSeconds, seed, text, within) {
  const from = Math.max(0, timeSeconds);
  const schedule = scheduleOf(text);
  if (schedule) {
    let unit = unitAt(schedule, cursorIn(schedule, from, seed));
    let at = from - cursorIn(schedule, from, seed); // when the words this unit belongs to began
    for (let i = 0; i < schedule.count; i++) {
      const start = unit > 0 ? schedule.ends[unit - 1] : 0;
      const peak = at + (start + schedule.ends[unit]) / 2;
      if (peak > from + within) return NaN;
      if (peak >= from && schedule.vowel[unit] !== VOWEL_SILENT && schedule.stress[unit] >= STRESSED) return peak;
      if (++unit === schedule.count) {
        unit = 0;
        at += schedule.totalDuration;
      }
    }
    return NaN;
  }
  const phrase = phraseAt(from, seed, _phrase);
  for (let index = phrase.index; ; index++) {
    const { began, active, syllables, stressed } = phraseOf(index, seed, _phrase);
    const peak = began + (active * (stressed + 0.5)) / syllables;
    if (peak > from + within) return NaN;
    if (peak >= from) return peak;
  }
}

// A phrase of someone whose words are not known: when it began (seconds into the speech), how long it is spoken before the
// breath, how many syllables it has and which of them is stressed.
const _phrase = { index: 0, began: 0, active: 0, syllables: 0, stressed: 0 };
function phraseOf(index, seed, out) {
  const seedKey = (seed * 65535) | 0;
  const cycleSpan = 1.62 + 0.46 * seed;
  out.index = index;
  out.began = index * cycleSpan - seed * 11.3;
  out.active = cycleSpan - 0.25 - 0.14 * hashUnit(index, seedKey ^ 17);
  out.syllables = 5 + Math.floor(hashUnit(index, seedKey ^ 31) * 4);
  out.stressed = Math.floor(hashUnit(index, seedKey ^ 97) * Math.max(1, out.syllables - 1));
  return out;
}
const phraseAt = (time, seed, out) => phraseOf(Math.floor((time + seed * 11.3) / (1.62 + 0.46 * seed)), seed, out);

/**
 * Samples deterministic speech visemes (`jawOpen`, `lipWidth`, `lipRound`, `browStress`, `headNod`, `speaking`)
 * at `timeSeconds` with zero heap allocations.
 *
 * Goes by the caption's words (compiled when they change), or with none makes up natural phrases from the seed,
 * with realistic vowel variety, bilabial closures, and clause breath pauses.
 *
 * @param {number} timeSeconds Elapsed time in seconds.
 * @param {number} [seed=0.5] Deterministic speaker seed in [0, 1].
 * @param {string | null} [text=null] The caption's words.
 * @param {typeof _cadenceOut} [out] Optional output record.
 */
export function sampleSpeechCadence(timeSeconds, seed = 0.5, text = null, out = _cadenceOut) {
  const safeTime = Math.max(0, timeSeconds);
  const schedule = scheduleOf(text);

  if (schedule) {
    const cursor = cursorIn(schedule, safeTime, seed);
    const unit = unitAt(schedule, cursor);
    const start = unit > 0 ? schedule.ends[unit - 1] : 0;
    const span = Math.max(1e-4, schedule.ends[unit] - start);
    const phase = clamp((cursor - start) / span, 0, 1);
    const nextIdx = (unit + 1) % schedule.count;
    return evaluateUnitEnvelope(phase, schedule.vowel[unit], schedule.vowel[nextIdx], schedule.closure[unit], schedule.stress[unit], out);
  }

  // Deterministic seeded phrase-and-pause fallback when no caption text is supplied.
  const seedKey = (seed * 65535) | 0;
  const { index: phraseIndex, began, active, syllables, stressed } = phraseAt(safeTime, seed, _phrase);
  const inCycle = safeTime - began;

  if (inCycle >= active) {
    return evaluateUnitEnvelope(0, VOWEL_SILENT, VOWEL_SILENT, CLOSURE_BILABIAL, 0, out);
  }

  const scaled = (inCycle / active) * syllables;
  const sylIndex = Math.min(syllables - 1, Math.floor(scaled));
  const phase = scaled - sylIndex;

  const vowelPick = hashUnit(phraseIndex * 16 + sylIndex, seedKey ^ 53);
  const nextPick = hashUnit(phraseIndex * 16 + sylIndex + 1, seedKey ^ 53);
  const closurePick = hashUnit(phraseIndex * 16 + sylIndex, seedKey ^ 79);

  const pickVowel = v => (v < 0.28 ? VOWEL_OPEN : v < 0.56 ? VOWEL_WIDE : v < 0.8 ? VOWEL_ROUND : VOWEL_MID);
  const vowelKind = pickVowel(vowelPick);
  const nextVowel = sylIndex + 1 >= syllables ? VOWEL_SILENT : pickVowel(nextPick);
  const closureKind = closurePick < 0.24 ? CLOSURE_BILABIAL : closurePick < 0.68 ? CLOSURE_CONSTRICTED : CLOSURE_SOFT;
  const stressWeight = sylIndex === stressed ? 0.88 : sylIndex === 0 ? 0.52 : 0.24;

  return evaluateUnitEnvelope(phase, vowelKind, nextVowel, closureKind, stressWeight, out);
}
