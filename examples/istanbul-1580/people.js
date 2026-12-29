/**
 * The people of Galata about 1580 as data: Turks, Greeks, Franks of Venice and Genoa, Armenians, Jews, in the dress each was known by, and where some of them
 * stand and go. By the count of 1477 and what is known of a century later, a third are Muslims, more are Greeks, and a fifth are Franks.
 */
import { CROWD_DYE as DYE } from 'roamwright/geometry/people/crowd-weld.js';
import { tailor } from 'roamwright/geometry/people/tailor.js';

const WHITE = 0xddd6c6,
  INK = 0x2a272b,
  MADDER = 0x713229,
  OCHRE = 0xa9843c,
  INDIGO = 0x30394d,
  UNDYED = 0x9c8f78,
  HIDE = 0x4a3626,
  YELLOW = 0xb58a2c, // the shoes of Muslims
  GIRT = 0.1, // how broad a sash is, metres, and the cloth it draws in
  MAN = { waist: 0.016 },
  WOMAN = { fem: true, waist: 0.05, h: 0.93 };

/** Their clothes by the names they have here, for `tailor`: metres on somebody 1.8 m tall, or times their girth. */
const CUTS = {
    shoes: { cut: 'boots', top: 0.14 },
    boots: { cut: 'boots', top: 0.5 },
    baggy: { cut: 'hose', wide: 2.05, ankle: 1.05, hem: 0.17, belted: GIRT },
    trousers: { cut: 'hose', wide: 1.4, ankle: 1.05, hem: 0.17, belted: GIRT }, // under a gown that falls straight
    hose: { cut: 'hose' },
    gown: { cut: 'robe', hem: 0.16, flare: 1.4, cuffs: false, arms: 1.2, folds: 1.6, belted: GIRT },
    tunic: { cut: 'tunic', belted: GIRT, flare: 1.6 },
    shirt: { cut: 'shirt', belted: GIRT },
    sash: { cut: 'sash', wide: GIRT },
    belt: { cut: 'belt' },
    waistcoat: { cut: 'waistcoat' },
    jack: { cut: 'jack', sleeve: 0.6 },
    kaftan: { cut: 'coat', hem: 0.13, flare: 1.5, open: [0.04, 0.07, 0.14], sleeve: 0.34, folds: 1.5 },
    cape: { cut: 'cape', hem: 0.86 },
    cloak: { cut: 'cloak' },
    // a woman's: nothing is girt, and the coat over all falls straight from the shoulders to the ground
    overcoat: { cut: 'coat', hem: 0.08, wide: 1.3, flare: 1.75, arms: 1.6, sleeve: 0.6, open: [0.01, 0.015, 0.03], folds: 1.8 },
    veil: { cut: 'cape', cloth: 'linen', hem: 1.2, wide: 1.2, flare: 1.2 },
    headscarf: { cut: 'headscarf' },
  },
  LOOSE = { belted: false, wide: 1.2, flare: 1.6 },
  GOES = ['walk', 'wait', 'talk'],
  { shoes, boots, baggy, trousers, hose, gown, tunic, shirt, sash, belt, waistcoat, jack, kaftan, cape, cloak, overcoat, veil, headscarf } =
    tailor(CUTS);

/** Who is met: what each wears, the innermost first, what is on their heads, and how often there is one. */
export const LOOKS = Object.freeze([
  { name: 'merchant', ...MAN, w: 1.14, belly: 0.05, does: GOES, weight: 2, age: 0.5, beard: 'full', hairStyle: 'cropped', wears: [shoes(YELLOW), gown(WHITE), sash(MADDER), kaftan(DYE)], has: [['turban', WHITE]] },
  { name: 'townsman', ...MAN, does: GOES, weight: 3, age: 0.4, beard: 'short', hairStyle: 'cropped', wears: [shoes(YELLOW), trousers(UNDYED), gown(DYE, { hem: 0.24 }), sash(OCHRE)], has: [['turban', WHITE, { wound: { out: 0.05, tall: 0.1, turns: 5 } }]] },
  { name: 'judge', ...MAN, h: 0.97, belly: 0.03, does: ['walk', 'talk'], weight: 0.5, age: 0.8, grey: true, beard: 'full', hairStyle: 'cropped', wears: [shoes(YELLOW), gown(WHITE), sash(WHITE), kaftan(0x2f4a3a, { sleeve: 0.6, cloth: 'silk' })], has: [['turban', WHITE, { wound: { out: 0.088, tall: 0.165, turns: 10 }, crown: { top: 1.9 } }]] },
  { name: 'janissary', ...MAN, does: ['wait'], weight: 0.6, age: 0.25, beard: 'moustache', hairStyle: 'cropped', w: 1.05, wears: [shoes(MADDER), trousers(INDIGO), gown(0x74352b, { hem: 0.4 }), sash(OCHRE), waistcoat(INDIGO)], has: [['sleeve cap', WHITE]] },
  { name: 'greek', ...MAN, h: 1.02, does: GOES, weight: 3.4, age: 0.4, beard: 'short', hairStyle: 'wavy', wears: [shoes(INK), trousers(INDIGO), gown(DYE, { hem: 0.36 }), sash(INK, { wide: 0.07 }), waistcoat(INK)], has: [['small turban', INDIGO, { inner: 0x23283a }]] },
  { name: 'greek of the harbour', ...MAN, w: 1.08, does: GOES, weight: 2, age: 0.3, beard: 'stubble', hairStyle: 'curls', wears: [shoes(HIDE), baggy(UNDYED), shirt(WHITE), sash(MADDER), waistcoat(DYE)], has: [['skullcap', MADDER], ['jug', 0x8c5238]] },
  { name: 'armenian', ...MAN, w: 1.1, h: 0.98, belly: 0.04, does: GOES, weight: 0.8, age: 0.55, beard: 'full', hairStyle: 'cropped', wears: [shoes(INK), gown(0x3a3430), sash(INDIGO), kaftan(0x4a3140)], has: [['fur cap', 0x3a2c38]] },
  { name: 'jew of spain', ...MAN, h: 0.96, w: 0.95, does: GOES, weight: 1, age: 0.6, beard: 'full', hairStyle: 'cropped', wears: [shoes(INK), gown(DYE), sash(INK), kaftan(INK)], has: [['small turban', OCHRE, { inner: MADDER, wound: { out: 0.045, turns: 5 } }]] },
  { name: 'frank', ...MAN, h: 1.03, w: 0.96, does: GOES, weight: 2, age: 0.4, beard: 'short', hairStyle: 'wavy', wears: [shoes(INK), hose(INK, { wide: 1.08, long: 1.01 }), jack(0x26211f, { hem: 0.86 }), sash(INK, { wide: 0.03 }), cape(INK)], has: [['bonnet', INK]] },
  { name: 'captain', ...MAN, w: 1.08, h: 1.04, does: ['walk', 'talk'], weight: 0.6, age: 0.5, beard: 'full', hairStyle: 'wavy', wears: [boots(HIDE), hose(MADDER, { wide: 1.5, hem: 0.5 }), jack(0x4a3a28, { hem: 0.8 }), belt(HIDE), cloak(MADDER)], has: [['round hat', INK]] },
  { name: 'porter', ...MAN, does: ['walk', 'wait'], weight: 0.8, age: 0.35, beard: 'short', hairStyle: 'cropped', w: 1.06, wears: [baggy(HIDE), tunic(UNDYED, { hem: 0.72, ragged: 0.4 }), sash(HIDE), waistcoat(HIDE)], has: [['felt cap', UNDYED, { crown: { top: 1.88 } }], ['back load', 0x8f7f62]] },
  { name: 'young porter', ...MAN, does: ['walk', 'wait'], weight: 0.7, age: 0.1, hairStyle: 'cropped', w: 0.98, h: 0.97, wears: [baggy(INDIGO), tunic(DYE, { hem: 0.66, ragged: 0.3 }), sash(OCHRE)], has: [['skullcap', MADDER], ['back load', 0x9c8c6a, { of: 'sack', wide: 0.24, high: 0.7 }]] },
  { name: 'porter of the harbour', ...MAN, does: ['walk', 'wait'], weight: 0.7, age: 0.6, beard: 'full', hairStyle: 'cropped', w: 1.12, h: 1.03, wears: [baggy(UNDYED), tunic(0x6f6a5c, { hem: 0.78, ragged: 0.4 }), sash(MADDER), waistcoat(DYE)], has: [['skullcap', UNDYED], ['back load', 0x7a6146, { of: 'cask', wide: 0.24, deep: 0.23, high: 0.68 }]] },
  { name: 'porter going back', ...MAN, does: ['walk', 'wait'], weight: 0.4, age: 0.4, beard: 'moustache', hairStyle: 'cropped', w: 1.05, wears: [baggy(INDIGO), tunic(UNDYED, { hem: 0.7, ragged: 0.4 }), sash(MADDER), waistcoat(HIDE)], has: [['felt cap', UNDYED, { crown: { top: 1.88 } }]] },
  { name: 'water seller', ...MAN, does: ['walk', 'wait'], weight: 0.6, age: 0.5, beard: 'full', hairStyle: 'cropped', wears: [shoes(HIDE), baggy(INDIGO), tunic(UNDYED, { hem: 0.7 }), sash(MADDER), waistcoat(HIDE)], has: [['small turban', WHITE, { inner: MADDER }], ['back load', 0x3c281b, { of: 'skin', wide: 0.21, deep: 0.15, high: 0.72, cords: 0 }], ['jug', 0x9a5a38]] },
  { name: 'caulker', ...MAN, does: ['wait'], weight: 0.1, age: 0.45, beard: 'full', hairStyle: 'cropped', w: 1.06, wears: [baggy(HIDE), shirt(UNDYED, { ragged: 0.4 }), sash(MADDER)], has: [['skullcap', INDIGO], ['mallet', 0x8a7050]] },
  { name: 'fisherman', ...MAN, does: ['wait'], weight: 0.1, age: 0.6, grey: true, beard: 'full', hairStyle: 'cropped', wears: [baggy(INDIGO), shirt(WHITE, { ragged: 0.3 }), sash(OCHRE), waistcoat(HIDE)], has: [['felt cap', MADDER, { crown: { top: 1.86 } }]] },
  { name: 'customs man', ...MAN, w: 1.12, belly: 0.05, does: ['wait'], weight: 0.05, age: 0.6, beard: 'full', hairStyle: 'cropped', wears: [shoes(YELLOW), gown(WHITE), sash(MADDER), kaftan(0x2f3a4a, { sleeve: 0.5 })], has: [['turban', WHITE, { wound: { out: 0.07, tall: 0.13, turns: 8 } }]] },
  { name: 'woman in the street', ...WOMAN, does: GOES, weight: 2.4, wears: [shoes(YELLOW), trousers(UNDYED), gown(WHITE, { ...LOOSE, hem: 0.5, flare: 1.3 }), overcoat(DYE), headscarf(WHITE), veil(WHITE)] },
  { name: 'greek woman', ...WOMAN, does: GOES, weight: 2, hairStyle: 'bun', wears: [shoes(INK), gown(DYE, LOOSE), overcoat(0x54402f, { sleeve: 0.34, hem: 0.3, open: [0.05, 0.08, 0.12] }), headscarf(WHITE), veil(WHITE)], has: [['hand basket', 0x97794a]] },
  { name: 'lady of pera', ...WOMAN, does: ['walk', 'talk'], weight: 0.8, hairStyle: 'bun', wears: [shoes(INK), gown(0x8a6a2c, { ...LOOSE, cloth: 'silk' }), overcoat(0x5c2f33, { open: [0.05, 0.07, 0.12] }), veil(WHITE)] },
  { name: 'boy', does: ['walk'], weight: 1.4, h: 0.72, w: 0.94, child: true, hairStyle: 'fade', wears: [baggy(UNDYED), tunic(DYE, { hem: 0.62 }), sash(MADDER, { wide: 0.05 })], has: [['skullcap', MADDER]] },
  { name: 'captive', ...MAN, does: ['wait'], weight: 0.1, age: 0.35, beard: 'stubble', hairStyle: 'cropped', w: 0.92, wears: [hose(UNDYED, { wide: 1.4, hem: 0.36, ragged: 0.7 }), shirt(0xa89c84, { ragged: 0.6 })], has: [['skullcap', UNDYED]] },
].map(Object.freeze)); // prettier-ignore

/** The dyes there were: madder, indigo, weld, walnut, and wool as it grew. */
export const DYES = Object.freeze([0x69352c, 0x35405a, 0x86704a, 0x4a3a2c, 0x7f7462, 0x3f4a34, 0x573a42, 0x9a8f7a, 0x35343a, 0x7a4a2a]);

/** Skins of the shores of the Mediterranean. */
export const SKINS = Object.freeze([0xd6a784, 0xc99a7b, 0xbd8a65, 0xc08d6b, 0xb8835f, 0xd9ab8e]);
/** Hair, mostly dark; the old have grey. */
export const HAIR = Object.freeze([0x211914, 0x2d2420, 0x36251b, 0x3a291f, 0x593e2a]);

const all = (does, rows) => rows.map(([x, z, rot, look, own]) => ({ x, z, rot, look, does, ...own }));
/** Those who have their place: `[x, z, the way they face, who]` by what they do there, and some who go to and fro. */
export const STANDING = Object.freeze([
  ...all('wait', [[-12.4, -31, 3.5, 'janissary'], [-7.6, -31.8, 3.7, 'janissary'], [44, 6.5, 0.5, 'janissary']]),
  ...all('talk', [[-6, 13.6, 0.9, 'merchant'], [-4.4, 14.8, -2.2, 'frank'], [-5.9, 15.6, 2.6, 'jew of spain'], [10, 9.4, 2.4, 'lady of pera'], [11, 8.2, -0.7, 'captain'], [-15.4, -14, 0.6, 'janissary'], [-14.2, -12.6, -2.4, 'janissary']]),
  ...all('wait', [[12.4, 9.6, 1.9, 'water seller']]),
  { x: 18, z: 10.6, look: 'water seller', walk: [[24, 6.8], [36, 5], [43, 5.4]] },
  { x: 40, z: 4.8, look: 'porter', walk: [[24, 6], [14, 13], [-6, 14]] },
  ...all('ground', [[-10, 1.6, 1.6, 'captive'], [-10.4, 0.2, 1.4, 'captive'], [-10.2, -1.4, 1.7, 'captive'], [-10, -3, 1.6, 'captive']]),
  { x: -14, z: -48, look: 'porter', walk: [[-9, -33], [-7, -20], [-13, 2]] },
  { x: -4, z: -80, look: 'townsman', walk: [[-10, -52], [-9, -33], [-8, -18]] },
  { x: 18, z: 58, look: 'porter', walk: [[33, 38], [22, 23], [14, 15]] },
  { x: 62, z: 60, look: 'greek', walk: [[62, 40], [63, 20]] },
]); // prettier-ignore
