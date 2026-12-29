/** Who sits in the boats that cross the Golden Horn: Greeks at the oars, and those who have paid their coin. */
import { HAIR, SKINS } from './people.js';

const LINEN = 0xddd6c6,
  dressed = (nth, hose, coat, head) => ({
    ...{ h: 1, w: 1, skin: SKINS[nth % SKINS.length], hair: HAIR[nth % HAIR.length], hairStyle: 'cropped', beard: 'short' },
    wears: [{ cut: 'hose', colour: hose, wide: 1.75, hem: 0.16 }, { cut: 'shirt', colour: LINEN }, ...(coat ? [{ cut: 'waistcoat', colour: coat }] : [])],
    has: [head],
  }), // prettier-ignore
  SECOND = dressed(3, 0x30394d, 0x4a3626, ['skullcap', 0x35405a]);

/** By the kind of boat: on which thwart from the bow, what each does and wears. */
export const CREWS = Object.freeze({
  waterSkiff: [
    { thwart: 0, does: 'rowing', look: dressed(0, 0x9c8f78, 0, ['skullcap', 0x713229]) },
    { thwart: 1, does: 'rowing', look: SECOND },
    { thwart: 3, look: dressed(1, 0x30394d, 0x69352c, ['turban', LINEN]), looksAft: false },
  ],
  rowingBoat: [
    { thwart: 1, does: 'rowing', look: SECOND },
    { thwart: 2, look: dressed(2, 0x5a4a38, 0x3f4a34, ['skullcap', 0x7a4a2a]), looksAft: false },
  ],
});
