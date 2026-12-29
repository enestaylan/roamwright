/**
 * A house's windows chosen from its own seed, one choice to each window by where it is (face, storey, bay) and what is chosen (a
 * salt), the same in the detailed house (JavaScript) and in its far version's painted facade (GLSL): which windows a face leaves out,
 * their sizes, shutters, screens, bars, curtains and which burn at night. Both sides hash 32-bit integers the same way (Math.imul and
 * >>> wrap as GLSL's uint does) and compare whole numbers, so a far house shows exactly the windows its detailed version builds, at
 * every distance and quality. Worker-safe: no Three.js and no page.
 *
 * ```js
 * const key = dressKey(41);
 * const roll = dressRoll(key, 0, 1, 2, DRESS_SALT.skip); // the front's first floor, its third window: 0 to 255
 * ```
 *
 * @level part
 * @need windows of a house that are not all alike: some shuttered, some lit, some boarded up
 * @module
 */

/** What each roll chooses; a roll of one salt never repeats another's. */
export const DRESS_SALT = Object.freeze({
  skip: 1, // a window left out
  sideSkip: 2, // and one left out of a side face
  woodSkip: 3, // and one of a wooden house's ground floor
  width: 4,
  height: 5,
  lit: 6, // burns at night
  warm: 7, // which of the warm lights
  screen: 8, // a jutting lattice screen
  bars: 9,
  shut: 10, // shutters, where the house has them
  curtain: 11, // curtains drawn
  curtainWidth: 12,
  cloth: 13, // the curtains' cloth
  inner: 14, // an inner shutter half closed
  innerSide: 15,
  litPick: 16, // the lit window's own step
  door: 17, // a body house's door column
  shop: 18, // and its shop front
  board: 19, // a boarded front's window boarded up
});

/** The steps a share is given in: a roll of 0..255 shares as `roll >> 2` < `shareStep(p)`, whole numbers on both sides. */
export const SHARE_STEPS = 64;

// lowbias32 (C. Wellons): a full-avalanche mix of a 32-bit word.
function mix(h) {
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return h >>> 0;
}

/**
 * A house's key for its windows: 24 bits (a float holds them exactly), from its spec's seed and, for a house of several
 * blocks (wings round a court), the block.
 * @param {number} seed - The house's seed (an integer).
 * @param {number} [part=0] - The block of the house, 0 for its main block.
 * @returns {number} 0..16777215.
 */
export function dressKey(seed, part = 0) {
  return mix((seed | 0) ^ Math.imul(part + 1, 0x85ebca6b)) >>> 8;
}

/**
 * One roll of a window's choice.
 * @param {number} key - The house's key ({@link dressKey}).
 * @param {number} face - The face (0..7).
 * @param {number} storey - The storey (0..255), 0 the ground floor.
 * @param {number} bay - The bay along the face (0..255).
 * @param {number} salt - What is chosen ({@link DRESS_SALT}).
 * @returns {number} A whole number 0..255.
 */
export function dressRoll(key, face, storey, bay, salt) {
  const h = mix(key ^ Math.imul(salt + 1, 0x9e3779b9));
  return mix(h ^ ((face & 7) | ((storey & 255) << 3) | ((bay & 255) << 11))) >>> 24;
}

/**
 * A share as a whole-number threshold for {@link rollUnder}.
 * @param {number} p - The share, 0..1.
 * @returns {number} 0..64.
 */
export const shareStep = p => Math.round(Math.min(1, Math.max(0, p)) * SHARE_STEPS);

/**
 * Whether a roll falls within a share given as {@link shareStep}'s threshold.
 * @param {number} roll - A roll ({@link dressRoll}).
 * @param {number} step - The threshold.
 * @returns {boolean}
 */
export const rollUnder = (roll, step) => roll >> 2 < step;

/**
 * A roll as a fraction in (0, 1), for sizes.
 * @param {number} roll - A roll ({@link dressRoll}).
 * @returns {number}
 */
export const rollFraction = roll => (roll + 0.5) / 256;

/**
 * The window dressing of one house as rolls: `roll(face, storey, bay, salt)`, `under(face, storey, bay, salt, share)` and
 * `fraction(face, storey, bay, salt)`.
 * @param {number} key - The house's key ({@link dressKey}).
 * @returns {{ key: number, roll: Function, under: Function, fraction: Function }}
 */
export function windowDress(key) {
  const roll = (face, storey, bay, salt) => dressRoll(key, face, storey, bay, salt);
  return {
    key,
    roll,
    under: (face, storey, bay, salt, share) => rollUnder(roll(face, storey, bay, salt), shareStep(share)),
    fraction: (face, storey, bay, salt) => rollFraction(roll(face, storey, bay, salt)),
  };
}

/**
 * How a far house's facade lays its windows: `grid` (no detailed version known), as a courtyard house, as a body house, or as
 * a room on a courtyard house's roof.
 */
export const DRESS_LAYOUT = Object.freeze({ grid: 0, courtyard: 1, body: 2, room: 3 });
/**
 * A room on a courtyard house's roof: the part its rolls are keyed by (dressKey; the house's blocks and faces take 0..5), the
 * shares of its front window's screen and of its side windows left out, and the low parapet its far box stands over its walls.
 */
export const ROOF_ROOM = Object.freeze({ part: 8, screens: 0.4, sideSkip: 0.5, parapet: 0.45 });
/** No door on any face. */
export const NO_DOOR_FACE = 7;
/**
 * What a body house's ground storey is built of where it is not its walls' own material ({@link packFarDress}'s `foot`); `ashlar`
 * is a bare stone tower's whole wall, from its foot to its head, dressed as the kit's stone.
 */
export const DRESS_FOOT = Object.freeze({ walls: 0, stone: 1, rubble: 2, ashlar: 3 });
/**
 * The shape of the body a dressed wall is the outside of: a box's flat faces, or a round tower's drum of sixteen facets, whose
 * windows stand four to a storey at the facets its near build turns them to (house-kit-forms.js's kitRound).
 */
export const DRESS_SHAPE = Object.freeze({ faces: 0, drum: 1 });
/**
 * A drum's openings as its near build draws them from its house's stream (house-kit-forms.js's roundTowerOpenings), in three
 * floats a wall carries beside {@link FAR_DRESS_ATTRIBUTES} where one of them is a drum (`packDrumDress`): the first facet of
 * its lowest ring of windows, whether each of its ground storey's three windows stands, and for each storey's four windows its
 * light. To eight storeys.
 */
export const DRUM_DRESS_ATTRIBUTE = Object.freeze(['aDressDrum', 3]);
/** How a drum's window is lit, as its plan numbers it ({@link unpackDrumDress}'s `lights`): none stands, one stands dark, or one stands lit by the first, second or third lamplight. */
export const DRUM_WINDOW_LIGHT = Object.freeze({ none: 0, dark: 1, lights: 3 });
/** Where a drum's openings sit in {@link packDrumDress}'s numbers, as its GLSL reader (rendering/materials/facade-drum.js) takes them too. */
export const DRUM_DRESS_BITS = Object.freeze({
  storeys: 8, // the storeys a drum's dressing holds, three to a float (a float holds 24 bits exactly)
  first: 16, // bit 16 of the third float: the facet, four bits, the lowest ring starts from, of 16
  stands: 20, // bit 20 of the third float: whether the ground storey's windows 1..3 stand, a bit each
});
/**
 * A boarded-up front (a spec's `boarded`: house-kit-boards.js): planks nailed across the ground storey's door and across the
 * windows of its front, each window by its roll ({@link DRESS_SALT}'s `board`) under `share`; the planks' heights over the floor
 * (each `plank` metres high, to its foot) over the door and over a window, how much wider than a window they run, and across a
 * door, and their weathered colour (sRGB hex), as near and far draw them.
 */
export const BOARDS = Object.freeze({
  share: 0.6,
  door: Object.freeze([0.3, 0.85, 1.4, 1.9]),
  window: Object.freeze([1.2, 1.65, 2.1]),
  plank: 0.19,
  over: 0.4,
  doorWidth: 1.55,
  colour: 0x625240,
});

const byte = v => Math.min(255, Math.max(0, Math.round(v)));
// A linear colour channel in six bits, gamma-like so dark paints keep their steps; never 0, so a colour is told from none.
const channel = c => Math.max(1, Math.min(63, Math.round(Math.sqrt(Math.max(0, c)) * 63)));

/**
 * The instance attributes every dressed wall carries, each [name, floats]: {@link packFarDress}'s numbers in this order
 * (`aDress`, the house's key, shutters, layout, door and shares; `aDressFront`, its windows' size and heads, its front's openings,
 * its ground storey's material and boards). A drum's walls carry {@link DRUM_DRESS_ATTRIBUTE} too.
 */
export const FAR_DRESS_ATTRIBUTES = Object.freeze([
  ['aDress', 4],
  ['aDressFront', 1],
]);

/**
 * One far part's window dressing as the five floats of its instance attributes ({@link FAR_DRESS_ATTRIBUTES}; each a whole number
 * under 2^24, exact).
 * @param {object} d
 * @param {number} d.key - The house's key ({@link dressKey}).
 * @param {number} [d.layout] - {@link DRESS_LAYOUT}.
 * @param {number[] | null} [d.shutters] - The shutters' linear colour, or none.
 * @param {number} [d.floor=0] - Metres from the far part's foot up to the house's floor (to 25.5).
 * @param {number} [d.storeys=1] - Its storeys (1..8).
 * @param {number} [d.doorFace] - The face of the door (0..3), {@link NO_DOOR_FACE} for none.
 * @param {number} [d.doorBay=0] - Its bay (to 31).
 * @param {boolean} [d.shop=false] - A shop front beside the door.
 * @param {boolean} [d.wood=false] - A wooden house (a body house leaves out some ground-floor windows).
 * @param {boolean} [d.planks=false] - Its walls the kit's planks (house-kit-body.js's kit wood: a wooden house that is not of rubble stone, or whose upper storeys are framed over a rubble ground storey), drawn as boards by rendering/materials/facade-body-dress.js's `plankWallGLSL`.
 * @param {number} [d.blank=0] - A bit for each face (0..3) covered whole, with no windows.
 * @param {number} [d.lit=0.32] - The share of windows lit at night.
 * @param {number} [d.shareA=0] - A courtyard house's share of upper windows screened; a body house's side windows left out.
 * @param {number} [d.shareB=0] - A body house's windows left out on every face.
 * @param {number[] | null} [d.window] - A body house's windows, [width, height] in metres (to 2.55; none: the wall material's).
 * @param {boolean} [d.center=false] - A body house's door in the middle column of its front, which has an odd number of them.
 * @param {boolean} [d.bay=false] - Its door a loading bay's cart door, with a loft door over it in the top storey.
 * @param {boolean} [d.arch=false] - A carriage arch through its ground floor, front to back, with no windows beside it.
 * @param {boolean} [d.lite=false] - Its back and sides' windows plain: one mullion, no curtains or inner shutters.
 * @param {boolean} [d.arched=false] - Its windows round-headed (a half-round over the square lights, where the window is tall
 *   enough for one: house-kit-openings.js).
 * @param {number} [d.foot=0] - Its ground storey's material, {@link DRESS_FOOT}.
 * @param {boolean} [d.boarded=false] - Its front's ground storey boarded up ({@link BOARDS}).
 * @param {number} [d.shape=DRESS_SHAPE.faces] - The body this wall is the outside of, {@link DRESS_SHAPE}.
 * @param {boolean} [d.side=false] - A face beside the front of a house whose faces all take the front's rolls (a tower of six
 *   faces: house-kit-courtyard.js's hexBlock): a side's share of its upper windows left out, and no door.
 * @returns {number[]} [x, y, z, w, front].
 */
export function packFarDress({
  key,
  layout = DRESS_LAYOUT.grid,
  shutters = null,
  floor = 0,
  storeys = 1,
  doorFace = NO_DOOR_FACE,
  doorBay = 0,
  shop = false,
  wood = false,
  blank = 0,
  lit = 0.32,
  shareA = 0,
  shareB = 0,
  planks = false,
  window = null,
  center = false,
  bay = false,
  arch = false,
  lite = false,
  arched = false,
  foot = DRESS_FOOT.walls,
  boarded = false,
  shape = DRESS_SHAPE.faces,
  side = false,
}) {
  const colour =
    (shutters ? channel(shutters[0]) | (channel(shutters[1]) << 6) | (channel(shutters[2]) << 12) : 0) |
    ((Math.min(8, Math.max(1, storeys | 0)) - 1) << 18) |
    ((shape & 7) << 21);
  const z =
    (layout & 3) |
    ((doorFace & 7) << 2) |
    ((shop ? 1 : 0) << 5) |
    ((wood ? 1 : 0) << 6) |
    ((blank & 15) << 7) |
    (byte(floor * 10) << 11) |
    (Math.min(31, Math.max(0, doorBay | 0)) << 19);
  const shares = shareStep(lit) | (shareStep(shareA) << 7) | (shareStep(shareB) << 14) | ((side ? 1 : 0) << 21) | ((planks ? 1 : 0) << 22);
  const front =
    (window ? byte(window[0] * 100) | (byte(window[1] * 100) << 8) : 0) |
    ((center ? 1 : 0) << 16) |
    ((bay ? 1 : 0) << 17) |
    ((arch ? 1 : 0) << 18) |
    ((lite ? 1 : 0) << 19) |
    ((arched ? 1 : 0) << 20) |
    ((foot & 3) << 21) |
    ((boarded ? 1 : 0) << 23);
  return [key & 0xffffff, colour, z, shares, front];
}

/** The dressing of a far part that has no windows on any side: a parapet, a ledge under a dome. */
export const BARE_WALLS = Object.freeze(packFarDress({ key: 0, blank: 15 }));

/**
 * A far part's dressing read back from {@link packFarDress}'s floats (as the facade shader reads it).
 * @param {number[]} v - [x, y, z, w, front].
 * @returns {object} `key`, `layout`, `shutters` (linear colour or null), `storeys`, `floor`, `doorFace`, `doorBay`, `shop`, `wood`,
 * `blank`, the shares as thresholds (`litStep`, `stepA`, `stepB`), `window` ([width, height] or null), `center`, `bay`, `arch`,
 * `lite`, `arched`, `foot` and `boarded`; and `shape`, `side` and `planks`.
 */
export function unpackFarDress([x, y, z, shares, front = 0]) {
  const c = k => ((y >> (6 * k)) & 63) / 63;
  return {
    key: x,
    layout: z & 3,
    shutters: y & 0x3ffff ? [c(0) ** 2, c(1) ** 2, c(2) ** 2] : null,
    storeys: ((y >> 18) & 7) + 1,
    doorFace: (z >> 2) & 7,
    shop: !!((z >> 5) & 1),
    wood: !!((z >> 6) & 1),
    blank: (z >> 7) & 15,
    floor: ((z >> 11) & 255) / 10,
    doorBay: (z >> 19) & 31,
    litStep: shares & 127,
    stepA: (shares >> 7) & 127,
    stepB: (shares >> 14) & 127,
    window: front & 0xffff ? [(front & 255) / 100, ((front >> 8) & 255) / 100] : null,
    center: !!((front >> 16) & 1),
    bay: !!((front >> 17) & 1),
    arch: !!((front >> 18) & 1),
    lite: !!((front >> 19) & 1),
    arched: !!((front >> 20) & 1),
    foot: (front >> 21) & 3,
    boarded: !!((front >> 23) & 1),
    shape: (y >> 21) & 7,
    side: !!((shares >> 21) & 1),
    planks: !!((shares >> 22) & 1),
  };
}

/**
 * A drum's openings for a dressed wall ({@link DRUM_DRESS_ATTRIBUTE}): three whole numbers under 2^24, each exact. A storey's
 * four windows take a byte, two bits a window (its lamplight, 1 to 3, or 0 for a dark one), three storeys to each of the first
 * two and two in the third; the third also holds the facet the lowest ring of windows starts from and whether each of the
 * ground storey's other three windows stands (a 0 where one does not is no window).
 * @param {object} d
 * @param {number} d.first - The facet, of 16, the lowest ring of windows starts from (0..15).
 * @param {number[]} d.lights - Each storey's four windows, a storey at a time, to eight storeys ({@link DRUM_WINDOW_LIGHT}).
 * @returns {number[]} [x, y, z].
 */
export function packDrumDress({ first, lights }) {
  const out = [0, 0, 0];
  for (let i = 0; i < Math.min(DRUM_DRESS_BITS.storeys, lights.length / 4); i++) {
    let byte = 0;
    for (let q = 0; q < 4; q++) {
      const light = lights[i * 4 + q];
      if (light >= 2) byte |= (light - 1) << (q * 2);
      else if (light === DRUM_WINDOW_LIGHT.dark && i === 0 && q > 0) out[2] |= 1 << (DRUM_DRESS_BITS.stands + q - 1);
    }
    out[(i / 3) | 0] |= byte << ((i % 3) * 8);
  }
  out[2] |= (first & 15) << DRUM_DRESS_BITS.first;
  return out;
}

/**
 * A drum's openings read back from {@link packDrumDress}'s numbers.
 * @param {number[]} v - [x, y, z].
 * @returns {{ first: number, lights: number[] }} `first`, the facet; `lights`, eight storeys' four windows.
 */
export function unpackDrumDress([lowest, middle, highest]) {
  const lights = [];
  for (let i = 0; i < DRUM_DRESS_BITS.storeys; i++) {
    const word = i < 3 ? lowest : i < 6 ? middle : highest,
      byte = (word / 2 ** ((i % 3) * 8)) & 255;
    for (let q = 0; q < 4; q++) {
      const light = (byte >> (q * 2)) & 3;
      lights.push(
        light
          ? light + 1
          : i === 0 && (q === 0 || !((highest >> (DRUM_DRESS_BITS.stands + q - 1)) & 1))
            ? DRUM_WINDOW_LIGHT.none
            : DRUM_WINDOW_LIGHT.dark,
      );
    }
  }
  return { first: (highest >> DRUM_DRESS_BITS.first) & 15, lights };
}

/**
 * The GLSL twin of {@link dressRoll} and of {@link unpackFarDress}'s fields (GLSL ES 3.00): `dressRoll(key, face, storey,
 * bay, salt)` (uint key, ints, a DRESS_* salt) returns the roll 0..255 as a float; `dressUnder(roll, step)`; `dressFraction(roll)`;
 * and `DRESS_<SALT>` for each of {@link DRESS_SALT}.
 */
export const WINDOW_DRESS_GLSL = `/* glsl */
${Object.entries(DRESS_SALT)
  .map(([name, salt]) => `#define DRESS_${name.replace(/[A-Z]/g, c => '_' + c).toUpperCase()} ${salt}u`)
  .join('\n')}
uint dressMix(uint h) { h ^= h >> 16u; h *= 0x7feb352du; h ^= h >> 15u; h *= 0x846ca68bu; h ^= h >> 16u; return h; }
float dressRoll(uint key, int face, int storey, int bay, uint salt) {
  uint h = dressMix(key ^ ((salt + 1u) * 0x9e3779b9u));
  return float(dressMix(h ^ (uint(face & 7) | (uint(storey & 255) << 3u) | (uint(bay & 255) << 11u))) >> 24u);
}
bool dressUnder(float roll, float step) { return floor(roll * 0.25) < step; }
float dressFraction(float roll) { return (roll + 0.5) / 256.0; }
`;

// A lit window's lamplight: its warm colour with the green set to one of LIT_STEPS steps (0 <= pick < 1). The glass reads the step
// back from green over red, which the dimmer pane below the sill keeps, and lights the window when the clock's share of lit
// windows passes it, so the windows of a street come on one by one at dusk and some go dark late at night.
// A lamp seen through an open doorway (`door`) takes the steps below a window's, which the glass reads as a doorway: by day it is
// dark and dull as any doorway, where a window's pane is glass with the sky in it.
const LIT_STEPS = 11,
  LIT_G = [0.55, 0.025]; // the first step's green over red, and the step between two

/**
 * A lit window's lamplight: `warm` with its green set to one of eleven steps, which the window glass's material reads back
 * (green over red) to light the window once the hour's share of lit windows passes it. A doorway's lamp takes the steps
 * below a window's.
 * @param {number[]} warm - The lamplight, linear [r, g, b].
 * @param {number} pick - 0 <= pick < 1: which step.
 * @param {boolean} [door=false] - Whether it is seen through an open doorway.
 * @returns {number[]} The colour to give the glass.
 */
export function litAt(warm, pick, door = false) {
  const k = Math.floor(pick * LIT_STEPS) - (door ? LIT_STEPS : 0);
  return [warm[0], warm[0] * (LIT_G[0] + LIT_G[1] * k), warm[2]];
}
