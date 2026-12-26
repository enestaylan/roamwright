/**
 * What goes on round a mirror's own pass, and when it may change hands. The mist over water is lowered to where the light's folded path
 * sees it and the picture's depth softening is let go, so the reflection is as sharp as the thing reflected; and in a scene the mirror
 * stays with the water it was given to until a cut, so that a held shot never shows its reflection changing hands.
 *
 * ```js
 * import { mirrorTurns, withoutMist } from 'roamwright/rendering/mirrors/mirror-pass.js';
 *
 * const aroundRender = withoutMist({ mistNow: () => ({ level: 0, depth: 12, thick: 0.4 }), setMist, softness: sceneDepth.uSoft });
 * // the reflection is made with { aroundRender }, and drawn once a frame:
 * const render = mirrorTurns({ render: renderMirror, cuts, now: () => ({ space: 'harbour', enabled: true, frame }) });
 * ```
 *
 * @level world
 * @need a reflection on misty water that stays sharp, and does not jump between two waters in a held shot
 * @module
 */

/** The share of the eye's height above the water, down from its level, at which the mirrored mist lies. */
export const MIST_DROP = 0.8;

/**
 * Makes the wrapper of the mirror's pass; all is put back as soon as the pass is over, whatever happens in it.
 * @param {object} options
 * @param {() => ({ level: number, depth: number, thick: number } | null)} options.mistNow - The mist that lies on the water now, or null.
 * @param {(level: number, depth: number, thick: number) => void} options.setMist - Lays the mist.
 * @param {{ value: number }} options.softness - The uniform of the picture's depth softening.
 * @param {number} [options.drop=MIST_DROP] - Changes {@link MIST_DROP}.
 * @returns {(eyeAboveWater: number, render: () => void) => void} The reflection's `aroundRender`.
 */
export function withoutMist({ mistNow, setMist, softness, drop = MIST_DROP }) {
  return function aroundMirrorRender(eyeAboveWater, render) {
    const mist = mistNow(),
      soft = softness.value;
    if (mist) setMist(mist.level - drop * eyeAboveWater, mist.depth, mist.thick);
    softness.value = 0;
    try {
      render();
    } finally {
      softness.value = soft;
      if (mist) setMist(mist.level, mist.depth, mist.thick);
    }
  };
}

/**
 * Makes the mirror's drawing once a frame: the mirror is offered to the water that fills most of the view; in a scene it changes hands
 * only at a cut, or when the visitor moves to another space, and shows the scene's effects as well.
 * @param {object} options
 * @param {(turn: object) => void} options.render - The reflection's own `renderMirror`.
 * @param {{ poll: () => boolean, inScene: boolean }} options.cuts - A watch for cuts of its own (`createShotCuts`): a reflection seen from the wrong place is noticed at once, so a jump of a few metres is another view already.
 * @param {() => { space: string, enabled: boolean, frame: number }} options.now - The space the visitor is in, whether the mirror may be drawn, and the frame's number.
 * @returns {() => void} Draws the mirror; call it once a frame before the picture.
 */
export function mirrorTurns({ render, cuts, now }) {
  let lastSpace = null;
  return function renderTurn() {
    const cut = cuts.poll(),
      { space, enabled, frame } = now(),
      moved = space !== lastSpace,
      inScene = cuts.inScene;
    lastSpace = space;
    render({
      ...{ activeSpace: space, enabled, frame },
      ...{ skipLowGroundFade: inScene, boostPriority: inScene, reflectExtraLayer: inScene, reflectFx: inScene },
      allowSwitch: !inScene || moved || cut,
    });
  };
}
