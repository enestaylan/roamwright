import { clamp, lerp, sstep } from '../math/scalar.js';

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
  return (c >= 97 && c <= 122) || code === 39 || code === 8217;
}

function isVowelCode(c) {
  return c === 97 || c === 101 || c === 105 || c === 111 || c === 117 || c === 121;
}

function closureForCode(c) {
  // Bilabial stops and nasals ('b', 'm', 'p') press the lips completely shut between syllables.
  if (c === 98 || c === 109 || c === 112) return CLOSURE_BILABIAL;
  // Labiodental, alveolar, and velar obstruents narrow the jaw crisply without sealing the lips.
  if (c === 102 || c === 118 || c === 115 || c === 122 || c === 116 || c === 100 || c === 110 || c === 107 || c === 103) {
    return CLOSURE_CONSTRICTED;
  }
  return CLOSURE_SOFT;
}

function vowelForCluster(first, second, prevConsonant, stressed) {
  if (prevConsonant === 119) return VOWEL_ROUND; // leading 'w' rounds the following vowel
  if (first === 111 || first === 117) {
    if (first === 111 && second === 97) return VOWEL_ROUND;
    return first === 117 && !second && !stressed ? VOWEL_MID : VOWEL_ROUND;
  }
  if (first === 97) {
    if (second === 117 || second === 119) return VOWEL_ROUND;
    if (second === 105 || second === 121) return VOWEL_WIDE;
    return stressed ? VOWEL_OPEN : VOWEL_MID;
  }
  if (first === 101 || first === 105 || first === 121) {
    if (first === 101 && second === 119) return VOWEL_ROUND;
    return stressed || second === 101 ? VOWEL_WIDE : VOWEL_MID;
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
        const c = lowerAscii(out.sourceText.charCodeAt(cursor));
        if (c === 39 || c === 8217) {
          cursor++;
          continue;
        }
        if (!isVowelCode(c)) {
          prevConsonant = c;
          cursor++;
          continue;
        }
        // Group consecutive vowel letters into one nucleus unless this is a word-final silent 'e'.
        const nucleusStart = cursor;
        while (cursor < wordEnd && isVowelCode(lowerAscii(out.sourceText.charCodeAt(cursor)))) cursor++;
        const nucleusLen = cursor - nucleusStart;
        const trailingSilentE = nucleusLen === 1 && c === 101 && cursor === wordEnd && syllablesInWord > 0 && prevConsonant !== 108;
        if (trailingSilentE) break;

        const second = nucleusLen > 1 ? lowerAscii(out.sourceText.charCodeAt(nucleusStart + 1)) : 0;
        const primaryStress = syllablesInWord === 0 && contentWord;
        const stress = primaryStress ? (capitalized ? 0.95 : clamp(0.55 + wordLen * 0.05, 0.55, 0.9)) : 0.22;
        const vowelKind = vowelForCluster(c, second, prevConsonant, primaryStress || nucleusLen > 1);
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

/**
 * Samples deterministic speech visemes (`jawOpen`, `lipWidth`, `lipRound`, `browStress`, `headNod`, `speaking`)
 * at `timeSeconds` with zero heap allocations.
 *
 * Accepts either a pre-compiled {@link createSpeechSchedule} schedule, a raw caption string (automatically
 * compiled and cached when the string identity changes), or `null`/`""` to synthesize seeded natural phrases
 * with realistic vowel variety, bilabial closures, and clause breath pauses.
 *
 * @param {number} timeSeconds Elapsed time in seconds.
 * @param {number} [seed=0.5] Deterministic speaker seed in [0, 1].
 * @param {string | ReturnType<typeof createSpeechSchedule> | null} [textOrSchedule=null] Caption text or compiled schedule.
 * @param {typeof _cadenceOut} [out] Optional output record.
 */
export function sampleSpeechCadence(timeSeconds, seed = 0.5, textOrSchedule = null, out = _cadenceOut) {
  const safeTime = Math.max(0, timeSeconds);
  let schedule = null;
  if (typeof textOrSchedule === 'string') {
    if (textOrSchedule.length > 0) {
      if (textOrSchedule !== _autoSchedule.sourceText) compileSpeechCadence(textOrSchedule, _autoSchedule);
      schedule = _autoSchedule;
    }
  } else if (textOrSchedule && textOrSchedule.count > 0) {
    schedule = textOrSchedule;
  }

  if (schedule && schedule.count > 0 && schedule.totalDuration > 0.05) {
    // Offset multi-speaker phase deterministically along syllable boundaries when time exceeds a single read.
    const seedShift = seed > 0.01 ? Math.floor(seed * schedule.count) : 0;
    const baseOffset = seedShift > 0 && safeTime > schedule.totalDuration ? schedule.ends[seedShift - 1] : 0;
    const cursor = (safeTime + baseOffset) % schedule.totalDuration;
    let lo = 0,
      hi = schedule.count - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cursor < schedule.ends[mid]) hi = mid;
      else lo = mid + 1;
    }
    const start = lo > 0 ? schedule.ends[lo - 1] : 0;
    const span = Math.max(1e-4, schedule.ends[lo] - start);
    const phase = clamp((cursor - start) / span, 0, 1);
    const nextIdx = (lo + 1) % schedule.count;
    return evaluateUnitEnvelope(phase, schedule.vowel[lo], schedule.vowel[nextIdx], schedule.closure[lo], schedule.stress[lo], out);
  }

  // Deterministic seeded phrase-and-pause fallback when no caption text is supplied.
  const seedKey = (seed * 65535) | 0;
  const cycleSpan = 1.62 + 0.46 * seed;
  const local = safeTime + seed * 11.3;
  const phraseIndex = Math.floor(local / cycleSpan);
  const inCycle = local - phraseIndex * cycleSpan;
  const pauseDuration = 0.25 + 0.14 * hashUnit(phraseIndex, seedKey ^ 17);
  const activeSpan = cycleSpan - pauseDuration;

  if (inCycle >= activeSpan) {
    return evaluateUnitEnvelope(0, VOWEL_SILENT, VOWEL_SILENT, CLOSURE_BILABIAL, 0, out);
  }

  const syllableCount = 5 + Math.floor(hashUnit(phraseIndex, seedKey ^ 31) * 4);
  const scaled = (inCycle / activeSpan) * syllableCount;
  const sylIndex = Math.min(syllableCount - 1, Math.floor(scaled));
  const phase = scaled - sylIndex;

  const vowelPick = hashUnit(phraseIndex * 16 + sylIndex, seedKey ^ 53);
  const nextPick = hashUnit(phraseIndex * 16 + sylIndex + 1, seedKey ^ 53);
  const closurePick = hashUnit(phraseIndex * 16 + sylIndex, seedKey ^ 79);
  const stressPeak = Math.floor(hashUnit(phraseIndex, seedKey ^ 97) * Math.max(1, syllableCount - 1));

  const pickVowel = v => (v < 0.28 ? VOWEL_OPEN : v < 0.56 ? VOWEL_WIDE : v < 0.8 ? VOWEL_ROUND : VOWEL_MID);
  const vowelKind = pickVowel(vowelPick);
  const nextVowel = sylIndex + 1 >= syllableCount ? VOWEL_SILENT : pickVowel(nextPick);
  const closureKind = closurePick < 0.24 ? CLOSURE_BILABIAL : closurePick < 0.68 ? CLOSURE_CONSTRICTED : CLOSURE_SOFT;
  const stressWeight = sylIndex === stressPeak ? 0.88 : sylIndex === 0 ? 0.52 : 0.24;

  return evaluateUnitEnvelope(phase, vowelKind, nextVowel, closureKind, stressWeight, out);
}
