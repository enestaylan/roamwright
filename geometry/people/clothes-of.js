/**
 * What someone wears, as the pieces their clothes are cut in (wardrobe.js), from the words of their look: what kind of clothes they
 * are (`garb`), their colours, and what goes with them. The cuts that are chosen are few, so that a street of people shares them
 * and each still differs from the next.
 *
 * @level whole
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { mixed } from './person-of.js';
import { toldKind } from '../../runtime/kinds/kinds.js';

const LINEN = 0x8c8372, // undyed
  HIDE = 0x4b3a2b,
  BELT = 0x33261a,
  RINGS = 0x5d5a55, // of mail
  SMOKED = 0x2a2724; // what iron is darkened toward by soot and oil

const pick = (chance, list) => list[Math.floor(chance() * list.length)];

// The shirt or tunic over the trunk, the legs and the feet, which most clothes have.
function legsAndFeet(look, chance, { high = [0.3, 0.38], cloth } = {}) {
  const c2 = look.c2 ?? 0x33302c,
    boot = look.boot ?? 0x2a221c,
    barefoot = look.barefoot || (look.boot !== undefined && look.boot !== null && look.boot === look.skin),
    out = [];
  if (look.legs !== 'bare') out.push({ cut: 'hose', colour: c2, ...(look.legs === 'leather' || cloth ? { cloth: 'leather' } : {}) });
  if (!barefoot) out.push({ cut: 'boots', colour: boot, top: pick(chance, high) });
  return out;
}

const cloakOf = (look, chance) => {
  const hooded = look.hood && look.hood !== true ? look.hood : null,
    colour = look.cloak || hooded || (look.hood ? look.c1 : null);
  if (!colour) return [];
  const long = look.cloak
    ? [
        {
          cut: 'cloak',
          colour,
          open: pick(chance, [
            [0.26, 1.7, 1.75],
            [0.3, 1.75, 1.6],
            [0.4, 0.95, 1],
          ]),
        },
      ]
    : [];
  // what a hood falls onto
  return look.hood && !look.cloak ? [{ cut: 'cape', colour: hooded ?? colour }] : long;
};

/** Each kind of clothes by a look's `garb`: from the look and its chances, the pieces it is made of (as a look's `wears`), innermost first. */
const GARBS = {
  tunic: (look, chance) => [
    ...legsAndFeet(look, chance),
    {
      cut: 'tunic',
      colour: look.c1 ?? 0x6b6152,
      cloth: look.cloth ?? 'wool',
      hem: look.fem ? pick(chance, [0.6, 0.52]) : pick(chance, [0.74, 0.66]),
      sleeve: pick(chance, [0.62, 0.62, 0.36]),
    },
    { cut: 'belt', colour: BELT },
  ],
  leather: (look, chance) => {
    const c1 = look.c1 ?? HIDE;
    return [
      ...legsAndFeet(look, chance, { cloth: 'leather' }),
      { cut: 'shirt', colour: look.shirt ?? mixed(c1, LINEN, 0.5), cloth: look.cloth === 'silk' ? 'silk' : 'linen' },
      { cut: 'jack', colour: c1, hem: pick(chance, [0.84, 0.76]), ...(chance() < 0.3 ? { studs: 0x5b564e } : {}) },
      { cut: 'belt', colour: BELT },
      ...(chance() < 0.5 ? [{ cut: 'bracers', colour: mixed(c1, 0x2a1d13, 0.5), to: 0.635 }] : []),
    ];
  },
  armor: (look, chance) => {
    const c1 = look.c1 ?? 0x4d4a42,
      iron = mixed(look.metal ?? 0x6a6d70, SMOKED, 0.4),
      // iron or boiled hide over mail, mail alone, or hide alone; a breastplate moulded on a woman's form is no armour, so she wears the mail
      kind = look.fem ? 1 : look.mail ? 0 : pick(chance, [0, 1, 2]);
    return [
      ...legsAndFeet(look, chance, { high: [0.38, 0.44] }),
      { cut: 'tunic', colour: c1, hem: 0.66, sleeve: 0.62, belted: false },
      ...(kind < 2 ? [{ cut: 'hauberk', colour: mixed(RINGS, look.metal ?? RINGS, 0.3), sleeve: kind ? 0.34 : 0.27 }] : []),
      ...(kind === 1 ? [] : [{ cut: 'cuirass', colour: kind ? mixed(c1, HIDE, 0.6) : iron, cloth: kind ? 'leather' : 'plate' }]),
      ...(kind === 1 ? [] : [{ cut: 'pauldrons', colour: kind ? mixed(c1, HIDE, 0.6) : iron, cloth: kind ? 'leather' : 'plate' }]),
      { cut: 'belt', colour: BELT },
      { cut: 'bracers', colour: mixed(HIDE, BELT, 0.4), to: 0.635 },
    ];
  },
  robe: (look, chance) => [
    ...legsAndFeet({ ...look, legs: 'bare' }, chance, { high: [0.2] }),
    { cut: 'robe', colour: look.c1 ?? 0x5a5a5a, cloth: look.cloth ?? 'wool', drop: 0.03, hem: pick(chance, [0.17, 0.21]) },
    { cut: 'belt', colour: mixed(look.c2 ?? BELT, BELT, 0.35), wide: 0.035 },
  ],
  gown: (look, chance) => [
    ...legsAndFeet({ ...look, legs: 'bare' }, chance, { high: [0.2] }),
    { cut: 'robe', colour: look.c1 ?? 0x5a5a5a, cloth: look.cloth ?? 'linen', drop: 0.045, flare: 1.85, hem: 0.17, cuffs: false },
    { cut: 'belt', colour: mixed(look.c2 ?? BELT, BELT, 0.2), wide: 0.03, buckle: 0 },
  ],
  fur: (look, chance) => {
    const fur = look.fur ?? 0x5a4632;
    return [
      ...legsAndFeet(look, chance, { cloth: 'leather' }),
      ...(look.bare && !look.fem
        ? [{ cut: 'kilt', colour: fur, cloth: look.cloth ?? 'fur' }]
        : [{ cut: 'tunic', colour: fur, cloth: look.cloth ?? 'leather', hem: 0.66, sleeve: 0.36, cuffs: false, ragged: 1 }]),
      { cut: 'belt', colour: BELT },
      { cut: 'cape', colour: look.pelt ?? mixed(fur, 0x2a2018, 0.25), cloth: 'fur', thick: 0.012, ragged: 1 },
    ];
  },
  skin: L => [
    { cut: L.fem ? 'tunic' : 'kilt', colour: L.c2 ?? 0x5a4a3a, cloth: 'leather', hem: 0.74, ...(L.fem ? { sleeve: 0, cuffs: false } : {}) },
  ],
};

// Which pieces stay on somebody bare to the waist.
const BELOW = new Set(['hose', 'boots', 'belt', 'kilt', 'bracers', 'cloak', 'cape', 'tassets']);
// Which cover the hips; over bare legs somebody with none of them wears a kilt of what they would have worn above.
const HIPS = new Set(['hose', 'kilt']);
const OVER = ['tunic', 'robe', 'jack', 'shirt'];
const WITH_CHILD = 0.08, // metres of belly a woman's clothes fall loose over, with no belt
  LOOSENED = new Set(['tunic', 'robe']);
const TORN = new Set(['tunic', 'robe', 'shirt', 'cloak', 'cape', 'hose', 'kilt', 'coat']);

// Somebody bare to the waist: a man keeps what he wears below it, a woman her clothes with no sleeves; nobody is left with bare hips.
function bareTo(look, own) {
  if (look.fem)
    return own.map(piece =>
      piece.sleeve !== undefined || piece.cut === 'tunic' || piece.cut === 'shirt' ? { ...piece, sleeve: 0, cuffs: false } : piece,
    );
  const kept = own.filter(({ cut }) => BELOW.has(cut));
  if (kept.some(({ cut }) => HIPS.has(cut))) return kept;
  const { colour, cloth = 'wool' } = OVER.map(cut => own.find(piece => piece.cut === cut)).find(Boolean) ?? { colour: look.c1 ?? HIDE },
    belt = kept.findIndex(({ cut }) => cut === 'belt');
  kept.splice(belt < 0 ? kept.length : belt, 0, { cut: 'kilt', colour, cloth, hem: 0.74 });
  return kept;
}

// What a garment closes of those under it, as a tie its shirt's collar, is closed unless it says how far it is open.
function closed(wears, kinds) {
  const shut = new Set(wears.flatMap(({ cut }) => toldKind('garment', cut, kinds)?.closes ?? []));
  return shut.size ? wears.map(worn => (shut.has(worn.cut) && worn.open === undefined ? { ...worn, open: false } : worn)) : wears;
}

/**
 * @param {object} look - The look: its `wears`, if it lists them piece by piece, or else its `garb`, `c1`, `c2`, `metal`, `cloak`, `hood`, `mail`,
 *   `bare`, `legs`, `boot`, `barefoot`, `cloth`, `fur`, `pelt`, `shirt` and `ragged`.
 * @param {number} seed - Whose: which cut of several they have.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [kinds] - The world's own list of kinds, where a page has more than one world: its
 *   kinds of clothes are rows like GARBS's, told by `defineKind('garb', name, row)`.
 * @returns {object[]} As a look's `wears`, the innermost first.
 */
function clothesOf(look, seed = 0, kinds) {
  if (look.wears) return closed(look.wears, kinds);
  const chance = mulberry32(seed ^ 0x2c7e91b5),
    own = (toldKind('garb', look.garb, kinds) ?? GARBS[look.garb] ?? GARBS.tunic)(look, chance),
    kept = look.bare ? bareTo(look, own) : own,
    over = look.mail && look.garb !== 'armor' && !look.bare ? [{ cut: 'hauberk', colour: RINGS, sleeve: 0.27 }] : [],
    belt = kept.findIndex(({ cut }) => cut === 'belt'),
    round = look.fem && look.belly > WITH_CHILD,
    all = [...kept.slice(0, belt < 0 ? kept.length : belt), ...over, ...(belt < 0 ? [] : kept.slice(belt)), ...cloakOf(look, chance)];
  return all
    .filter(({ cut }) => !(round && cut === 'belt'))
    .map(piece => ({
      ...piece,
      ...(look.ragged && TORN.has(piece.cut) ? { ragged: 1 } : {}),
      ...(round && LOOSENED.has(piece.cut) ? { belted: false } : {}),
    }));
}

export { GARBS, clothesOf };
