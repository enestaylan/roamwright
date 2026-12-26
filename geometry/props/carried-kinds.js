/**
 * The recipes of what people have in their hands in a film: a waterskin, a phial, a grenade of clay, a whistle, a shell, a brick, a card, a child,
 * and what stands and lies about where they are: a door's leaf, a heap of chain, a throne of bones, a coin.
 *
 * @level whole
 * @module
 */
import { blanketOver } from './blanket-over.js';
import { boneThrone } from './bone-throne.js';
import { boundCloth } from './bound-cloth.js';
import { boardBox, ironBands, lid } from './box-parts.js';
import { breachingCharge, boneWhistle, carriedChild, clayBomb, eel, swaddledChild } from './carried-parts.js';
import { chainHeap } from './chain-heap.js';
import { struckCoin } from './coin-parts.js';
import { plankLeaf } from './door-leaf.js';
import { knucklebone } from './game-parts.js';
import { dressed } from './dressed-parts.js';
import { cuirass } from './arms-parts.js';
import { meatOnBone } from './meal-parts.js';
import { spreadWings } from './ornament-parts.js';
import { marchPack } from './pack-parts.js';
import { cardDeck, paintedCard } from './painted-card.js';
import { quiver } from './quiver-part.js';
import { rope } from './rope-parts.js';
import { fanShell, whorledShell } from './shell-parts.js';
import { rodThrough, strapThrough } from './strap-part.js';
import { bail, vessel } from './vessel-parts.js';
import { loopHandle, panHandle, stopper } from './ware-parts.js';

const HELD = { wide: null, high: null }; // a part as large as what it stands on allows

/** @type {Object<string, { title: string, usual?: object, recipe: object }>} The kinds by the names a row calls them (`thing`), from a waterskin to a deck of cards; `THINGS` holds them. */
export const CARRIED = {
  heldWaterskin: {
    title: 'Waterskin held up',
    usual: { wide: 0.19, high: 0.27, color: 0x6a4a2e },
    // sewn of one hide, flat as it hangs, its neck of horn
    recipe: {
      body: {
        part: vessel,
        outline: [[0.1, 0], [0.5, 0.02], [0.86, 0.1], [1, 0.26], [0.99, 0.44], [0.86, 0.66], [0.6, 0.86], [0.3, 0.97], [0.17, 1]],
        flat: 0.46,
        closed: true,
        wear: 0.7,
      }, // prettier-ignore
      neck: { part: vessel, on: 'body.rim', wide: 0.036, high: 0.05, outline: [[0.86, 0], [0.8, 0.3], [0.84, 0.8], [1, 0.9], [0.96, 1]], closed: true, color: 0xb8a888 }, // prettier-ignore
      stopper: { part: stopper, on: 'neck.rim', wide: 0.026, high: 0.03, knob: 0.02, color: 0x5a3e24 },
      sling: { part: loopHandle, on: 'body.wall', count: 2, from: 0.74, to: 0.9, out: 0.012, thick: 0.007, of: 'cloth', color: 0x3e2a1a },
    },
  },
  phial: {
    title: 'Phial',
    usual: { wide: 0.038, high: 0.085, color: 0x3d8f66 },
    recipe: {
      body: { part: vessel, outline: [[0.8, 0], [0.98, 0.03], [1, 0.4], [0.96, 0.62], [0.62, 0.74], [0.42, 0.8], [0.42, 0.97], [0.56, 1]], of: 'clear', thick: 0.002, wear: 0 }, // prettier-ignore
      collar: { part: vessel, on: 'body.rim', wide: 0.022, high: 0.006, outline: [[0.9, 0], [1, 0.3], [0.9, 1]], closed: true, of: 'iron', color: 0xb89652 }, // prettier-ignore
      cork: { part: stopper, on: 'collar.rim', wide: 0.015, high: 0.014, sunk: 0.1, color: 0x6e4e34 },
    },
  },
  gourd: {
    title: 'Gourd',
    usual: { wide: 0.16, high: 0.27, color: 0xa8803f },
    recipe: {
      body: { part: vessel, outline: [[0.3, 0], [0.74, 0.05], [0.98, 0.2], [1, 0.32], [0.84, 0.47], [0.46, 0.62], [0.3, 0.76], [0.25, 0.92], [0.28, 0.985], [0.16, 1]], closed: true, wear: 0.5 }, // prettier-ignore
    },
  },
  gourdFunnel: {
    title: 'Funnel cut from a gourd',
    usual: { wide: 0.155, high: 0.24, color: 0xa8803f },
    recipe: {
      body: { part: vessel, outline: [[0.17, 0], [0.2, 0.3], [0.24, 0.46], [0.42, 0.58], [0.82, 0.76], [1, 0.91], [0.98, 1]], thick: 0.006, full: 0.52, drink: 0x2a1c0e, wear: 0.5 }, // prettier-ignore
    },
  },
  gourdLadle: {
    title: 'Half a gourd for a ladle',
    usual: { wide: 0.2, high: 0.09, color: 0xb48c50 },
    recipe: {
      body: {
        part: vessel,
        outline: [
          [0.12, 0],
          [0.5, 0.06],
          [0.82, 0.32],
          [0.97, 0.68],
          [1, 1],
        ],
        thick: 0.006,
        wear: 0.5,
      },
      handle: { part: panHandle, on: 'body.wall', from: 0.86, rise: 0.12, long: 0.17, broad: 0.034, of: 'wood' },
    },
  },
  acorn: {
    title: 'Acorn',
    usual: { wide: 0.019, high: 0.026, color: 0x96532a },
    recipe: {
      nut: {
        part: vessel,
        outline: [
          [0.04, 0],
          [0.24, 0.05],
          [0.8, 0.2],
          [1, 0.48],
          [0.98, 0.8],
          [0.7, 1],
        ],
        closed: true,
        of: 'wood',
        wear: 0.2,
      },
      cup: { part: vessel, on: 'nut.rim', wide: 0.0225, high: 0.009, outline: [[0.96, 0], [1, 0.16], [0.86, 0.55], [0.4, 0.85], [0.12, 0.88], [0.09, 1]], closed: true, of: 'wood', color: 0x59412b, wear: 0.8 }, // prettier-ignore
    },
  },
  coin: { title: 'Coin', recipe: { coin: { part: struckCoin } } },
  legOfMeat: { title: 'Leg of roast meat', recipe: { meat: { part: meatOnBone } } },
  cutOfMeat: {
    title: 'Cut of meat on its bone',
    usual: { long: 0.2, wide: 0.1, high: 0.07, thickest: 0.5 },
    recipe: { meat: { part: meatOnBone } },
  },
  breastplate: { title: 'Breastplate', recipe: { plate: { part: cuirass } } },
  shoulderPiece: {
    title: 'Shoulder piece',
    usual: { wide: 0.2, long: 0.24, high: 0.1, neck: 0, straps: 0, dents: 1, color: 0x4a3322, of: 'cloth' },
    recipe: { plate: { part: cuirass } },
  },
  spreadWings: { title: 'Pair of wings', recipe: { wings: { part: spreadWings } } },
  clayBomb: { title: 'Clay bomb', recipe: { bomb: { part: clayBomb } } },
  breachingCharge: { title: 'Two bombs lashed over their spikes', recipe: { charge: { part: breachingCharge } } },
  boneWhistle: { title: 'Bone whistle', recipe: { whistle: { part: boneWhistle } } },
  fanShell: { title: 'Fan shell', recipe: { shell: { part: fanShell } } },
  conch: { title: 'Conch', recipe: { shell: { part: whorledShell } } },
  eel: { title: 'Eel', recipe: { eel: { part: eel } } },
  carriedChild: { title: 'Child in the arms', recipe: { child: { part: carriedChild } } },
  swaddledChild: { title: 'Child in its wrappings', recipe: { child: { part: swaddledChild } } },
  knucklebone: { title: 'Knucklebone', recipe: { bone: { part: knucklebone } } },
  doorLeaf: { title: 'Leaf of a door by itself', recipe: { leaf: { part: plankLeaf } } },
  brick: {
    title: 'Brick',
    usual: { wide: 0.215, deep: 0.104, high: 0.064, stone: 0x8e4b38 },
    recipe: {
      brick: { part: dressed, ease: 0.006, mottled: 0.09 },
      mortar: { part: dressed, on: 'brick.top', wide: 0.14, deep: 0.07, high: 0.01, many: 2, ease: 0.003, stone: 0xa89e8c }, // prettier-ignore
    },
  },
  hideBundle: { title: 'Something wrapped in hides', usual: { long: 0.36, wide: 0.13, high: 0.11, cloth: 0x6b5843, cord: 0x2e2219 }, recipe: { hides: { part: boundCloth, shape: 'roll' } } }, // prettier-ignore
  slungPack: {
    title: 'Pack hanging by its strap',
    usual: { wide: 0.36, high: 0.32, deep: 0.17, leather: 0x6b5a3c, lid: 0x57482f, strap: 0x33261a },
    recipe: { pack: { part: marchPack, flap: 0.5, straps: 0 }, strap: { part: strapThrough, on: 'pack.top', leather: 0x33261a, broad: 0.028, through: [[-0.17, -0.04, 0], [-0.12, 0.14, 0], [-0.008, 0.26, 0], [0.008, 0.26, 0], [0.12, 0.14, 0], [0.17, -0.04, 0]], out: [0, 0, 1] } }, // prettier-ignore
  },
  handledCrate: {
    title: 'Crate with a handle',
    usual: { wide: 0.48, deep: 0.33, high: 0.24, wood: 0x9b805f, iron: 0x695d51 },
    recipe: {
      case: { part: boardBox, thick: 0.016, shut: true, rows: 3 },
      lid: { part: lid, on: 'case.hinge', thick: 0.016, over: 0.004 },
      bands: { part: ironBands, on: 'case.foot', ...HELD, deep: null, lock: false },
      handle: { part: bail, on: 'lid.top', wide: 0.12, rise: 0.055, thick: 0.012, color: 0x695d51 },
    },
  },
  blanketOver: { title: 'Blanket over a sleeper', recipe: { blanket: { part: blanketOver } } },
  rope: { title: 'Rope', recipe: { rope: { part: rope } } },
  leatherStrap: { title: 'Strap laid where one says', recipe: { strap: { part: strapThrough } } },
  bentRod: { title: 'Rod bent where one says', recipe: { rod: { part: rodThrough } } },
  boneThrone: { title: 'Throne of bones', recipe: { throne: { part: boneThrone } } },
  quiver: { title: 'Quiver of arrows', recipe: { quiver: { part: quiver } } },
  chainHeap: { title: 'Heap of chain', recipe: { heap: { part: chainHeap } } },
  paintedCard: { title: 'Painted card', recipe: { card: { part: paintedCard } } },
  cardDeck: { title: 'Pack of painted cards', recipe: { deck: { part: cardDeck } } },
};
