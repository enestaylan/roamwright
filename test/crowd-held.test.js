import assert from 'node:assert/strict';
import test from 'node:test';
import { createCrowdLookBuilder } from '../geometry/people/crowd-look.js';
import { createFigureBuilder } from '../geometry/people/figure-body.js';
import { TOOLS } from '../geometry/props/tool-kinds.js';
import { SHOULDERS } from '../geometry/bodies/figure-bones.js';
import { heldAt } from '../motion/people/hand-grasp.js';

const { buildBody } = createFigureBuilder(),
  buildCrowdLook = createCrowdLookBuilder({ buildBody }),
  SKIN = 2, // the palette's slot of a person's own skin (crowd-weld.js)
  SEED = 7,
  DRESSED = { person: 'human', skin: 0xededed, hair: 0x0000e7, wears: [{ cut: 'hose' }, { cut: 'boots' }, { cut: 'tunic', sleeve: 0.62 }] };

// The points of somebody's bare skin, as they are drawn near by, that lie further `out` to a side.
function armSkin({ position, aPalette }, side, out = 0.1) {
  const found = [];
  for (let i = 0; i < aPalette.length; i++)
    if ((aPalette[i] & 7) === SKIN && position[i * 3] * side > out) found.push([position[i * 3], position[i * 3 + 1], position[i * 3 + 2]]);
  return found;
}

test('whoever carries a drawn blade has the fingers round its hilt', () => {
  const { far, figures } = buildCrowdLook({ ...DRESSED, gear: ['shortsword'] }, SEED),
    [x, high] = heldAt(far.sx, 1, TOOLS.shortsword.hold.r),
    round = new Set();
  for (const [px, py, pz] of armSkin(figures[0], 1))
    if (Math.abs(pz) < 0.04 && Math.hypot(px - x, py - high) < 0.04)
      round.add(Math.floor((Math.atan2(py - high, px - x) / Math.PI + 1) * 2));
  assert.equal(round.size, 4, 'skin on every side of it');
});

test('no skin of a forearm is made where a long sleeve hides it', () => {
  const { far, figures } = buildCrowdLook(DRESSED, SEED);
  for (const side of [-1, 1]) {
    const highest = Math.max(
      ...armSkin(figures[0], side)
        .map(([, y]) => y)
        .filter(y => y < 1.2),
    );
    assert.ok(SHOULDERS - highest > 0.56, `skin from ${(SHOULDERS - highest).toFixed(3)} m down the arm`);
  }
});
