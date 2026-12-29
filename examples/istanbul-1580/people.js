/**
 * The people of Galata about 1580 as data: Turks, Greeks, Franks of Venice and Genoa, Armenians, Jews, in the dress each was known by, and where some of them
 * stand and go. By the count of 1477 and what is known of a century later, a third are Muslims, more are Greeks, and a fifth are Franks.
 */
import { CROWD_DYE as DYE } from 'roamwright/geometry/people/crowd-weld.js';

const WHITE = 0xddd6c6,
  INK = 0x2a272b,
  MADDER = 0x713229,
  OCHRE = 0xa9843c,
  INDIGO = 0x30394d,
  UNDYED = 0x9c8f78,
  HIDE = 0x4a3626,
  YELLOW = 0xb58a2c, // the shoes of Muslims
  MAN = { waist: 0.016 },
  WOMAN = { fem: true, waist: 0.013, h: 0.93 };

const wear = (cut, colour, own) => ({ cut, colour, ...own }),
  shoes = colour => wear('boots', colour, { top: 0.14 }),
  baggy = colour => wear('hose', colour, { wide: 1.75, ankle: 1.05, hem: 0.16 }),
  gown = (colour, own) => wear('robe', colour, { hem: 0.16, flare: 1.4, cuffs: false, arms: 1.2, ...own }),
  sash = (colour, wide = 0.1) => wear('belt', colour, { wide, buckle: 0, thick: 0.012 }),
  kaftan = (colour, own) => wear('coat', colour, { hem: 0.13, flare: 1.5, open: [0.04, 0.07, 0.14], sleeve: 0.34, ...own }),
  GOES = ['walk', 'wait', 'talk'];

/** Who is met: what each wears, the innermost first, what is on their heads, and how often there is one. */
export const LOOKS = Object.freeze([
  { name: 'merchant', ...MAN, w: 1.14, belly: 0.05, does: GOES, weight: 2, age: 0.5, beard: 'full', hairStyle: 'cropped', wears: [shoes(YELLOW), gown(WHITE), sash(MADDER), kaftan(DYE)], has: [['turban', WHITE]] },
  { name: 'townsman', ...MAN, does: GOES, weight: 3, age: 0.4, beard: 'short', hairStyle: 'cropped', wears: [shoes(YELLOW), baggy(UNDYED), gown(DYE, { hem: 0.24 }), sash(OCHRE)], has: [['turban', WHITE, { wound: { out: 0.05, tall: 0.1, turns: 5 } }]] },
  { name: 'judge', ...MAN, h: 0.97, belly: 0.03, does: ['walk', 'talk'], weight: 0.5, age: 0.8, grey: true, beard: 'full', hairStyle: 'cropped', wears: [shoes(YELLOW), gown(WHITE), sash(WHITE), kaftan(0x2f4a3a, { sleeve: 0.6, cloth: 'silk' })], has: [['turban', WHITE, { wound: { out: 0.088, tall: 0.165, turns: 10 }, crown: { top: 1.9 } }]] },
  { name: 'janissary', ...MAN, does: ['wait'], weight: 0.6, age: 0.25, beard: 'moustache', hairStyle: 'cropped', w: 1.05, wears: [shoes(MADDER), baggy(INDIGO), gown(0x74352b, { hem: 0.4 }), sash(OCHRE), wear('waistcoat', INDIGO)], has: [['sleeve cap', WHITE]] },
  { name: 'greek', ...MAN, h: 1.02, does: GOES, weight: 3.4, age: 0.4, beard: 'short', hairStyle: 'wavy', wears: [shoes(INK), baggy(INDIGO), gown(DYE, { hem: 0.36 }), sash(INK, 0.07), wear('waistcoat', INK)], has: [['small turban', INDIGO, { inner: 0x23283a }]] },
  { name: 'greek of the harbour', ...MAN, w: 1.08, does: GOES, weight: 2, age: 0.3, beard: 'stubble', hairStyle: 'curls', wears: [shoes(HIDE), baggy(UNDYED), wear('shirt', WHITE), sash(MADDER), wear('waistcoat', DYE)], has: [['skullcap', MADDER], ['jug', 0x8c5238]] },
  { name: 'armenian', ...MAN, w: 1.1, h: 0.98, belly: 0.04, does: GOES, weight: 0.8, age: 0.55, beard: 'full', hairStyle: 'cropped', wears: [shoes(INK), gown(0x3a3430), sash(INDIGO), kaftan(0x4a3140)], has: [['fur cap', 0x3a2c38]] },
  { name: 'jew of spain', ...MAN, h: 0.96, w: 0.95, does: GOES, weight: 1, age: 0.6, beard: 'full', hairStyle: 'cropped', wears: [shoes(INK), gown(DYE), sash(INK), kaftan(INK)], has: [['small turban', OCHRE, { inner: MADDER, wound: { out: 0.045, turns: 5 } }]] },
  { name: 'frank', ...MAN, h: 1.03, w: 0.96, does: GOES, weight: 2, age: 0.4, beard: 'short', hairStyle: 'wavy', wears: [shoes(INK), wear('hose', INK, { wide: 1.08, long: 1.01 }), wear('jack', 0x26211f, { hem: 0.86, sleeve: 0.6 }), sash(INK, 0.03), wear('cape', INK, { hem: 0.86 })], has: [['bonnet', INK]] },
  { name: 'captain', ...MAN, w: 1.08, h: 1.04, does: ['walk', 'talk'], weight: 0.6, age: 0.5, beard: 'full', hairStyle: 'wavy', wears: [wear('boots', HIDE, { top: 0.5 }), wear('hose', MADDER, { wide: 1.5, hem: 0.5 }), wear('jack', 0x4a3a28, { hem: 0.8, sleeve: 0.6 }), wear('belt', HIDE), wear('cloak', MADDER)], has: [['round hat', INK]] },
  { name: 'porter', ...MAN, does: ['walk', 'wait'], weight: 0.8, age: 0.35, beard: 'short', hairStyle: 'cropped', w: 1.06, wears: [baggy(HIDE), wear('tunic', UNDYED, { hem: 0.72, ragged: 0.4 }), sash(HIDE), wear('waistcoat', HIDE)], has: [['felt cap', UNDYED, { crown: { top: 1.88 } }], ['back load', 0x8f7f62]] },
  { name: 'young porter', ...MAN, does: ['walk', 'wait'], weight: 0.7, age: 0.1, hairStyle: 'cropped', w: 0.98, h: 0.97, wears: [baggy(INDIGO), wear('tunic', DYE, { hem: 0.66, ragged: 0.3 }), sash(OCHRE)], has: [['skullcap', MADDER], ['back load', 0x7a6a50]] },
  { name: 'porter of the harbour', ...MAN, does: ['walk', 'wait'], weight: 0.7, age: 0.6, beard: 'full', hairStyle: 'cropped', w: 1.12, h: 1.03, wears: [baggy(UNDYED), wear('tunic', 0x6f6a5c, { hem: 0.78, ragged: 0.4 }), sash(MADDER), wear('waistcoat', DYE)], has: [['skullcap', UNDYED], ['back load', 0xa39270]] },
  { name: 'woman in the street', ...WOMAN, does: GOES, weight: 2.4, wears: [shoes(YELLOW), gown(WHITE), kaftan(DYE, { sleeve: 0.6, hem: 0.1, open: [0.01, 0.015, 0.03] }), wear('headscarf', WHITE)] },
  { name: 'greek woman', ...WOMAN, does: GOES, weight: 2, hairStyle: 'bun', wears: [shoes(INK), gown(DYE, { flare: 1.75 }), wear('waistcoat', MADDER), sash(OCHRE, 0.05), wear('headscarf', WHITE)], has: [['hand basket', 0x97794a]] },
  { name: 'lady of pera', ...WOMAN, does: ['walk', 'talk'], weight: 0.8, hairStyle: 'bun', wears: [shoes(INK), gown(0x6d3a3c, { flare: 1.95, cloth: 'silk' }), sash(OCHRE, 0.03), wear('waistcoat', 0x8a6a2c)] },
  { name: 'boy', does: ['walk'], weight: 1.4, h: 0.72, w: 0.94, child: true, hairStyle: 'fade', wears: [baggy(UNDYED), wear('tunic', DYE, { hem: 0.62 }), sash(MADDER, 0.05)], has: [['skullcap', MADDER]] },
  { name: 'captive', ...MAN, does: ['wait'], weight: 0.1, age: 0.35, beard: 'stubble', hairStyle: 'cropped', w: 0.92, wears: [wear('hose', UNDYED, { wide: 1.4, hem: 0.36, ragged: 0.7 }), wear('shirt', 0xa89c84, { ragged: 0.6 })], has: [['skullcap', UNDYED]] },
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
  ...all('talk', [[-6, 13.6, 0.9, 'merchant'], [-4.4, 14.8, -2.2, 'frank'], [-5.9, 15.6, 2.6, 'jew of spain'], [15, 18, 2.4, 'lady of pera'], [16.2, 17, -0.9, 'captain'], [-15.4, -14, 0.6, 'janissary'], [-14.2, -12.6, -2.4, 'janissary']]),
  ...all('sell', [[18.6, 9.6, -1.9, 'greek'], [21, 4.7, -1.7, 'armenian']]),
  ...all('buy', [[14.6, 8.2, 1.3, 'townsman'], [15, 9.4, 1.2, 'woman in the street'], [17.2, 4, 1.5, 'greek woman']]),
  ...all('ground', [[-10, 1.6, 1.6, 'captive'], [-10.4, 0.2, 1.4, 'captive'], [-10.2, -1.4, 1.7, 'captive'], [-10, -3, 1.6, 'captive']]),
  { x: -14, z: -48, look: 'porter', walk: [[-9, -33], [-7, -20], [-13, 2]] },
  { x: -4, z: -80, look: 'townsman', walk: [[-10, -52], [-9, -33], [-8, -18]] },
  { x: 18, z: 58, look: 'porter', walk: [[33, 38], [22, 23], [14, 15]] },
  { x: 62, z: 60, look: 'greek', walk: [[62, 40], [63, 20]] },
]); // prettier-ignore
