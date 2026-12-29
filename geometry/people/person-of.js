/**
 * Someone's face from the few words of their look: a woman's or a man's bones or a child's, their people's cast of them, a spread
 * of chances that is their own, and what the look says of them; how old they are, what weather has done to them, how their hair is cut.
 * What a world knows better of one person (a look's `person`) goes over it.
 *
 * @level part
 * @module
 */
import { TAU, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { MEASURES, measuredAs, measuresFor, toMeasure } from './face-measures.js';
import { bloodOf, everydayFace } from './face-kinds.js';
import { toProfile } from './face-profile.js';
import { HEAD_PRESETS } from './head-presets.js';
import { NEUTRAL } from './head-traits.js';

// The plain man, woman and child everyone is varied from, in head-traits.js's strengths, and the plain head of head-presets.js
// the strengths a look or a people gives are read against.
const PLAIN = {
    man: {
      traits: {
        jaw: 0.46,
        chin: 1,
        chinW: 0.97,
        nose: 1.02,
        noseW: 1,
        noseL: 1,
        bridge: 0.35,
        bridgeW: 0.1,
        brow: 0.95,
        socket: 1,
        cheek: 1.25,
        hollow: 0.15,
        lips: 0.88,
        eye: 0.98,
        slope: 0.7,
        fold: 0.85,
        neckW: 1,
        larynx: 0,
      },
      beside: HEAD_PRESETS.man,
    },
    woman: {
      traits: {
        jaw: 0.34,
        chin: 0.62,
        chinW: 0.76,
        nose: 0.9,
        noseW: 0.87,
        noseL: 0.95,
        noseTip: 0.15,
        bridge: -0.1,
        bridgeW: -0.25,
        brow: 0.02,
        browY: 0.45,
        socket: 0.8,
        cheek: 1.2,
        hollow: 0,
        lips: 1.22,
        mouthW: 0.96,
        eye: 1.04,
        slope: 0.24,
        forehead: 0.3,
        fold: 0.55,
        wide: 0.965,
        tall: 0.985,
        neckW: 1,
        larynx: 0,
      },
      beside: HEAD_PRESETS.woman,
    },
    child: {
      traits: {
        fat: 0.4,
        jaw: 0.1,
        chin: 0.5,
        chinW: 0.74,
        nose: 0.68,
        noseW: 0.82,
        noseL: 0.78,
        noseTip: 0.5,
        bridge: -0.9,
        bridgeW: -0.1,
        brow: 0,
        browY: 0.3,
        socket: 0.45,
        cheek: 0.95,
        hollow: -0.3,
        lips: 1.02,
        mouthW: 0.86,
        eye: 1.3,
        slope: 0.1,
        forehead: 0.9,
        fold: 0.2,
        wide: 0.97,
        tall: 0.95,
        lower: -24,
        neckW: 1,
        larynx: 0,
      },
      beside: HEAD_PRESETS.child,
    },
  },
  // How far people differ besides the measures of their faces (face-measures.js), of a strength: a deviation to either side. Estimates by eye,
  // set so that eighteen strangers are told apart; and what of it goes with how strongly boned someone is.
  SPREAD = {
    jaw: 0, // (the measures')
    chin: [0.26, 0.5],
    chinW: 0.1,
    nose: 0,
    noseW: 0,
    noseL: 0.03,
    noseTip: [0.42, -0.2],
    noseBase: 0.35,
    bridge: [0.8, 0.4],
    bridgeW: 0,
    brow: [0.34, 0.6],
    browY: [0.5, -0.4],
    socket: [0.24, 0.4], // (more, and the ball stands out of the face with a ring about it)
    cheek: 0.3,
    hollow: 0.1,
    lips: [0.2, -0.3],
    lipUpper: 0.4,
    lipLower: 0.4,
    mouthW: 0,
    mouthY: 0.3,
    corners: 0.17,
    muzzle: 0.35,
    eye: 0.025,
    eyeGap: 0,
    tilt: 0,
    hood: 0.45,
    slope: [0.3, 0.4],
    forehead: 0.4,
    fold: 0.18,
    wide: 0,
    tall: 0.012,
    deep: 0.012,
    neckW: [0.07, 0.4],
    larynx: 0.25,
    bags: 0.14,
    fat: 0.05,
  },
  // and those of the lids, the skull and the cheeks' bones
  SET = { boneY: 0.7, angleY: 0.8, rootDeep: 0.7, flare: 0.6, lidPeak: 0.42, lidLow: 0.55, canthus: 0.25 },
  PROFILED = 0x71c3a9, // a profile's own run of chances
  KINDS = 0x3d20c7, // and the kinds of eyes, brows and mouth it is of
  FURTHEST = 1.8, // and how many deviations of it anyone lies off the middle
  DEVIATIONS = Math.sqrt(6), // two chances added: how many deviations the furthest of them lies off the middle
  // What a face at rest has besides its bones, for women, men and children: how much soft flesh is on it (young, then old), whether its
  // corners of the mouth and inner brows lie high or low, how high over the pupil its upper lids lie (millimetres: 3.5 in the middle for a clinic's grown patients, Int. Ophthalmol. 2023, the lids of
  // the old and the heavy-lidded lower); and how far each of them differs.
  REST = {
    man: { full: [0.2, -0.1], corners: 0.15, browIn: -0.05, open: 3.5 },
    woman: { full: [0.3, 0], corners: 0.2, browIn: 0.15, open: 3.8 },
    child: { full: [1.3, 1.3], corners: 0.3, browIn: 0.3, open: 4.4 },
    spread: { full: 0.45, corners: 0.5, browIn: 0.5, open: 0.95 }, // (inner brows raised further look like grief)
  },
  // Some of any people carry more flesh than their build alone says: from which chance on, how much at most, the least breadth of body,
  // and the breadth of jaw past which they carry none
  FLESHY = { from: 0.45, most: 0.7, build: [0.98, 1.16], jaw: [1, 1.7] },
  LEAST = new Set(['hollow', 'fat', 'bags', 'fold', 'brow', 'jaw', 'hood']), // never less than none
  BROAD = [1.12, 1.45, 0.4], // from which breadth of body a face begins to be full, where it is as full as it gets, and how full: most of a broad build is bone
  AGES = { young: 0.12, grown: 0.3, spread: 0.14, old: 0.82, child: 0 },
  // The darkest skin alive still throws back some light from within (luminance, linear; the darkest measured lie near 0.03): one given
  // darker is lightened to this, its hue kept, or no lamp would find a face on it
  DARKEST = 0.027,
  // On black skin the blood does not redden a lip: it is a little lighter and warmer than the face. Beneath which lightness, and how
  LIP_ON_BLACK = { under: [0.18, 0.31], tone: [1.17, 1.02, 1.06], more: [7, 2, 4] },
  // and pale brows on it are drawn toward the skin they lie on: fine hairs with the dark between them, no white bars
  PALE_BROW = 0.68,
  // what a lip is of the skin it is in: of a fair one and of a dark one, a woman's redder
  LIPS = {
    fair: [0.92, 0.77, 0.81],
    dark: [1.04, 0.92, 0.98],
    red: [1.01, 0.95, 0.96],
    blood: [0.99, 0.66, 0.7], // and what is left of it in lips as red as any are (`lipRed` 1)
  },
  EYES = [0x4a331f, 0x3a2717, 0x5b4124, 0x6a5630, 0x59664a, 0x6b7f8a, 0x54718c], // the browns first, then hazel, green, grey and blue
  LIDS = { age: 0.8, hood: 0.35, within: [2.1, 4.7] }, // how much lower years and heavy lids draw them, and what no eye at rest goes past
  SAGS = [0.45, 1.05], // the years over which a face's flesh comes down
  MARKS = 16,
  // the cuts anyone may have whose look names none
  CUTS = {
    man: ['short', 'cropped', 'parted', 'wavy', 'shaggy', 'fringe', 'short', 'ragged'],
    woman: ['tied', 'long', 'tail', 'wavy', 'bob', 'plait', 'bun', 'tied'],
    child: ['ragged', 'short', 'shaggy', 'curly'],
  },
  // between which their brows lie (face-hair.js, BrowForm)
  BROWS = {
    // (a tail that hangs lower than this makes a face at rest a sorrowful one)
    man: { up: [-5, -1], arch: [-2.4, 1], tail: [-1.7, 1.6], apart: [-2.6, 3], long: [-5, 3], dense: [0.7, 1.25] },
    woman: { up: [-4, 0.4], arch: [-1.6, 2.4], tail: [-1.2, 2], apart: [-1, 4], long: [-6, 3], dense: [0.65, 1.1] },
  },
  THINNING = ['receding', 'balding', 'short'],
  BARE = new Set(['bald', 'none', 'shaved']);

const rgb = hex => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
const hexOf = c => c.reduce((n, v) => n * 256 + Math.round(clamp(v, 0, 255)), 0);
/**
 * How light a colour is to the eye, 0 to 1.
 *
 * @param {number} hex The colour (sRGB).
 * @returns {number} How light.
 */
const light = hex => {
  const [r, g, b] = rgb(hex);
  return (0.3 * r + 0.59 * g + 0.11 * b) / 255;
};
/**
 * Two colours mixed.
 *
 * @param {number} a One (sRGB hex).
 * @param {number} b The other.
 * @param {number} t 0 all of `a`, 1 all of `b`.
 */
const mixed = (a, b, t) => hexOf(rgb(a).map((v, k) => lerp(v, rgb(b)[k], t)));

/** A colour of skin that something lives under: none is darker than DARKEST. */
function asLives(skin) {
  const linear = rgb(skin).map(v => (v / 255) ** 2.2),
    luminance = 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  if (luminance >= DARKEST) return skin;
  const more = luminance > 1e-4 ? (DARKEST / luminance) ** (1 / 2.2) : 1;
  return luminance > 1e-4 ? hexOf(rgb(skin).map(v => v * more)) : 0x2d2a2c;
}

/** The colour of someone's lips, of their skin: `more`, how much more blood is in them than in a sculpture's, to 1; below 0 less. */
function lipsOf(skin, dark, woman, more = 0) {
  const { under, tone, more: pale } = LIP_ON_BLACK,
    black = 1 - sstep(...under, light(skin));
  return hexOf(
    rgb(skin).map((v, k) => {
      const own = lerp(1, LIPS.blood[k], more),
        red = v * lerp(LIPS.fair[k], LIPS.dark[k], dark) * (woman ? LIPS.red[k] : 1);
      return own * lerp(red, v * tone[k] + pale[k] * (woman ? 1.4 : 1), black);
    }),
  );
}

/** A colour of hair as it grows: no red or fair hair is as strong as a dye. */
const REDDEST = [0.64, 0.46]; // the most its strongest and weakest part may lie apart, as a share of the strongest: of dark or red hair, and of fair
const FAIR = [0.42, 0.7]; // between which lightness hair passes into fair
const WHITEST = 0.74; // nor is any so white as a dyed cloth: its threads shade each other
function asGrown(given) {
  const hair = light(given) > WHITEST ? mixed(0, given, WHITEST / light(given)) : given,
    [r, , b] = rgb(hair),
    most = lerp(...REDDEST, sstep(...FAIR, light(hair))),
    apart = r - b - most * r;
  if (apart <= 0) return hair;
  const grey = Math.round(light(hair) * 255);
  return mixed(hair, grey * 0x010101, apart / (r - b + most * (grey - r)));
}

// What sets a face at rest apart (REST), by chances of its own.
function setOfFace(traits, look, kind, age, chance) {
  const { full, ...rest } = REST[kind];
  traits.full = lerp(full[0], full[1], age);
  for (const [name, value] of Object.entries(rest)) traits[name] = (traits[name] ?? 0) + value;
  for (const [name, far] of Object.entries(REST.spread)) traits[name] += (chance() + chance() - 1) * far;
  // a broad jaw leaves less room for it: both at once would swell the face
  const heavier = clamp((chance() - FLESHY.from) / (1 - FLESHY.from), 0, 1) * FLESHY.most * (1 - sstep(...FLESHY.jaw, traits.jaw));
  if (kind !== 'child') traits.fat = Math.max(0, traits.fat) + heavier * sstep(...FLESHY.build, look.w ?? 1);
}

const greyed = hair => light(hair) > 0.38 && Math.max(...rgb(hair)) - Math.min(...rgb(hair)) < 26;

// (`years`: how old the grown of a people look who do not age as others do; pale hair says nothing of theirs)
function ageOf(look, chance, years) {
  if (look.child) return AGES.child;
  if (look.age !== undefined) return lerp(AGES.young, 0.95, clamp(look.age, 0, 1));
  if (years !== undefined) return clamp(years + (chance - 0.4) * AGES.spread, 0, 1);
  return greyed(look.hair ?? 0) ? AGES.old : AGES.grown + (chance - 0.4) * 2 * AGES.spread;
}

// What a look or a people says of a head, in head-presets.js's strengths, as how far each is from the plain one's.
function moved(traits, said, beside) {
  for (const [name, value] of Object.entries(said ?? {}))
    if (name in KNOWN && Number.isFinite(value)) traits[name] = (traits[name] ?? 0) + value - (beside[name] ?? (name in ONES ? 1 : 0));
}
const KNOWN = { ...NEUTRAL, open: 0 }; // what may be said of a head: every trait, and how far its lids stand open (millimetres more)
// Beyond these the bones of a head stand out as knobs, where a person's own measures, a people's and a look's all say the same.
// A nose stands out of a woman's face less than of a man's, and her jaw is narrower: past these a profile is a caricature.
const MOST = {
  man: { jaw: 1.25, cheek: 1.75, nose: 1.24, brow: 1.7 },
  woman: { jaw: 1.02, cheek: 1.75, nose: 0.99, brow: 1.1 },
  child: { jaw: 0.5, cheek: 1.5, nose: 0.82, brow: 0.35 },
};
const CROWN = [-14, 12]; // how much lower or higher than another's a skull may end (millimetres): lower yet, and a bare head is flat
const PAST = 0.15; // and what of the rest is still seen
const WITH_JAW = 0.8; // how far the flank of a cheek is drawn out with a jaw broader than a person's own measures
const ONES = { wide: 1, tall: 1, deep: 1, noseL: 1, eyeGap: 1, mouthW: 1 };

// Gives a face the measures of its kind, so far off the middle as its chances say.
const MEASURED = { man: 'men', woman: 'women', child: 'children' };
const measured = (traits, kind, own, size, broad) => toMeasure(traits, measuresFor(MEASURED[kind], own, size, broad));

function traitsOf(look, kind, own, age, chance, atRest, seed) {
  const { traits: plain, beside } = PLAIN[kind],
    traits = { wide: 1, tall: 1, deep: 1, eyeGap: 1, mouthW: 0.97, ...plain };
  // two chances for each, so that most are near the middle and a few far off it
  const off = from => (from() + from() - 1) * DEVIATIONS * (own?.spread ?? 1),
    [size, broad, boned] = [off(atRest), off(atRest), off(atRest)];
  for (const [name, spread] of Object.entries(SPREAD)) {
    const [far, share] = [spread].flat(),
      own = off(chance);
    traits[name] = (traits[name] ?? 0) + (far ?? 0) * (share ? share * boned + Math.sqrt(1 - share * share) * own : own);
  }
  for (const [name, far] of Object.entries(SET)) traits[name] = off(atRest) * far;
  measured(traits, kind, Object.fromEntries(Object.keys(MEASURES).map(name => [name, off(atRest)])), size, broad);
  setOfFace(traits, look, kind, age, atRest);
  // a people's head is itself a man's, a woman's or a heavy man's
  const jaw = traits.jaw;
  moved(traits, own, beside);
  moved(traits, look.head, beside);
  for (const [name, plainMost] of Object.entries(MOST[kind])) {
    const most = Math.max(plainMost, own?.[name] ?? 0); // (a people may be known by the ridge of their brow)
    if (traits[name] > most) traits[name] = most + PAST * (traits[name] - most);
  }
  traits.crown = clamp(traits.crown, ...CROWN);
  // the cheek goes with the angle of the jaw under it, or that would stand out alone
  traits.flank += WITH_JAW * Math.max(0, traits.jaw - jaw);
  const [from, to, most] = BROAD;
  traits.fat = (traits.fat ?? 0) + clamp(((look.w ?? 1) - from) / (to - from), 0, 1) * most + (look.belly ?? 0) * 3;
  // the form of a face goes with its years, not only its lines
  traits.age = sstep(SAGS[0], SAGS[1], age);
  traits.open = clamp(traits.open - LIDS.age * traits.age - LIDS.hood * Math.max(0, traits.hood ?? 0), ...LIDS.within);
  if (look.gaunt) {
    traits.hollow += 0.9 * look.gaunt;
    traits.full -= 1.2 * look.gaunt;
  }
  if (look.profile) {
    const off = mulberry32(seed ^ PROFILED);
    toProfile(traits, MEASURED[kind], {
      off: () => clamp((off() + off() - 1) * DEVIATIONS, -FURTHEST, FURTHEST),
      told: look.profile === true ? {} : look.profile,
    });
  }
  for (const name of LEAST) traits[name] = Math.max(0, traits[name] ?? 0);
  return traits;
}

function hairOf(look, kind, age, skin, chance) {
  const colour = asGrown(look.hair ?? 0x2b2118),
    pick = chance(),
    list = kind === 'man' && age > 0.55 && pick < 0.45 ? THINNING : CUTS[kind],
    named = look.hairStyle ?? list[Math.floor(chance() * list.length)],
    grey = greyed(colour),
    bearded = kind === 'man' && look.beard ? (typeof look.beard === 'string' ? look.beard : chance() < 0.55 ? 'short' : 'full') : null,
    stubble = look.beard === 'stubble' ? 1 : (look.stubble ?? 0.25 + 0.5 * chance());
  return {
    colour,
    // brows keep their colour longer than the head does
    browColour: grey ? mixed(colour, 0x3a342e, lerp(0.45, PALE_BROW, 1 - sstep(0.13, 0.4, light(skin)))) : colour,
    ...(BARE.has(named) ? {} : { cut: named }),
    ...(bearded && bearded !== 'stubble' ? { beard: bearded, beardColour: grey ? mixed(colour, 0xffffff, 0.06) : colour } : {}),
    ...(look.grey ? { grey: look.grey } : {}),
    ...(look.moustache ? { moustache: look.moustache } : {}),
    ...(look.fade ? { fade: look.fade } : {}),
    volume: lerp(0.8, 1.15, chance()),
    length: lerp(0.85, 1.12, chance()),
    recede: kind === 'man' ? Math.max(0, age - 0.35) * 1.4 * chance() : 0,
    brow: { man: lerp(0.65, 1.3, chance()), woman: lerp(0.45, 0.95, chance()), child: 0.5 }[kind],
    browForm: Object.fromEntries(
      Object.entries(BROWS[kind === 'man' ? 'man' : 'woman']).map(([name, [from, to]]) => [
        name,
        lerp(from, to, (chance() + chance()) / 2),
      ]),
    ),
    hairline: { peak: lerp(-5, 7, chance()), temples: lerp(-5, 7, chance()), lean: lerp(-0.07, 0.07, chance()), phase: chance() * TAU },
    lash: kind === 'man' ? 0.8 : 1.05,
    shaven: kind === 'man' ? clamp(0.35 + stubble, 0, 1) : 0,
  };
}

// An old cut across a face, where this one has it.
function scarOf(chance) {
  const side = chance() < 0.5 ? -1 : 1,
    x = side * lerp(14, 40, chance()),
    y = lerp(36, -30, chance()),
    lean = lerp(-0.5, 0.5, chance()),
    long = lerp(26, 52, chance());
  return [x, y, x + side * long * lean, y - long, lerp(0.9, 1.5, chance())];
}

/**
 * Old cuts across a face.
 *
 * @param {number} count How many.
 * @param {number} seed Which.
 * @returns {number[][]} From x, y to x, y in the head's millimetres, and how wide.
 */
function scarsOf(count, seed) {
  const chance = mulberry32(seed ^ 0x5ca45);
  return Array.from({ length: count }, () => scarOf(chance));
}

// The round welts that suckers or leeches leave: `count` rings on the cheeks, the brow and the jaw, never on the eyes or the mouth.
const WELTS = [
  [38, -4],
  [-34, -16],
  [22, 47],
  [-30, 40],
  [30, -42],
  [-14, -56],
];
const RING = 6;
function weltsOf(count, chance) {
  return WELTS.slice(0, count).flatMap(([cx, cy]) => {
    const r = lerp(6.5, 9, chance()),
      at = k => [cx + r * Math.sin((k * TAU) / RING), cy + r * Math.cos((k * TAU) / RING)];
    return Array.from({ length: RING }, (_, k) => [...at(k), ...at(k + 1), 1.5]);
  });
}

/** Two of a person's looks as one: `over`'s traits and hair one by one, the rest whole. */
const withOwn = (face, over) => ({
  ...face,
  ...over,
  traits: { ...face.traits, ...over?.traits },
  hair: { ...face.hair, ...over?.hair },
});

/**
 * @param {object} look - The look: `fem`, `child`, `features` (the head of their people: people-look.js), `w`, `belly`, `gaunt`, `age`, `skin`, `hair`, `grey` (the share of it gone grey), `eye`, `hairStyle`, `beard`, `stubble`,
 *   `moustache`, `fade` (person-hair.js, HairLook), `measures` (millimetres by the names of face-measures.js, MEASURES), `profile` (true for a natural one of their own, or what is said of it in millimetres by the names of face-profile.js, PROFILE), `weather`, `scar`, `welts` (how many round sores), `wound`, `head`, and `person`, what is known of this one's face (PersonLook) in the place of what is drawn by chance, with `lipRed`, how much redder the lips are, 0 to 1.
 * @param {number} seed - Whose face it is: the same at every hour and in all their clothes.
 * @returns {import('./person-head.js').PersonLook} Its colours as 0xrrggbb, its `hair` as person-hair.js's HairLook.
 */
function personOf(look, seed) {
  const chance = mulberry32(seed ^ 0x51ab3c7d),
    kind = look.child ? 'child' : (look.fem ?? look.garb === 'gown') ? 'woman' : 'man',
    // `spread` is the share of other people's differences that theirs have, `years` how old they look, `hair` what theirs has (HairLook),
    // `eyes` the colours theirs may be, and the rest strengths of head-traits.js
    own = look.features,
    age = ageOf(look, chance(), own?.years),
    skin = asLives(look.person?.skin ?? look.skin ?? 0xc59a7a),
    dark = clamp((0.62 - light(skin)) / 0.32, 0, 1),
    traits = traitsOf(look, kind, own, look.person?.age ?? age, chance, mulberry32(seed ^ 0x2c1b3c6d), seed),
    fairness = clamp((light(look.hair ?? 0x2b2118) - 0.16) / 0.3, 0, 1) * (1 - dark),
    eyed = chance(),
    eye =
      own?.eyes?.[Math.floor(eyed * own.eyes.length)] ??
      EYES[Math.min(EYES.length - 1, Math.floor(eyed * lerp(2.5, EYES.length, fairness)))],
    face = {
      traits,
      skin,
      lips: lipsOf(skin, dark, kind === 'woman', look.person?.lipRed),
      iris: look.eye ?? eye,
      age,
      weather: look.child ? 0.1 : clamp(0.25 + 0.55 * (look.weather ?? 0.35) + 0.2 * age - (kind === 'woman' ? 0.15 : 0), 0, 1),
      oil: lerp(0.2, 0.45, chance()),
      marks: Math.floor(chance() * MARKS),
      man: kind === 'man' ? 1 : 0,
      hair: { ...hairOf(look, kind, age, skin, chance), ...own?.hair },
      ...(look.scar || look.welts
        ? { scars: [...(look.scar ? [scarOf(chance)] : []), ...(look.welts ? weltsOf(look.welts, chance) : [])] }
        : {}),
      ...(look.wound && !look.healed ? { scars: [look.wound.slice(0, 5)], raw: true } : {}), // from x, y to x, y, and how wide, as the plain head has it
    };
  if (look.profile) {
    const own = mulberry32(seed ^ KINDS);
    everydayFace(face, MEASURED[kind], own);
    face.warmth = bloodOf(skin, own);
  }
  const whole = { ...withOwn(face, look.person), skin };
  if (look.measures) measuredAs(whole.traits, look.measures);
  return whole;
}

export { light, mixed, personOf, scarsOf };
