/**
 * Draws a picture at the level of quality it is told: the sun's shadow, the passes over the picture, how far one sees and the size it is
 * drawn at, all from one preset's figures. A close view, such as a film's in a courtyard, may ask for less while it lasts.
 *
 * ```js
 * const figures = { grass: 0 },
 *   quality = createPictureQuality({
 *     ...{ figures, taken: ['grass'], camera, sun, shadows: { range: 90, every: 1 }, post },
 *     apply: { resize },
 *   });
 * quality.draw({ shadow: 2048, range: 120, grass: 40, post: true }); // the sun casts, over 120 m, and figures.grass is 40
 * ```
 *
 * @level part
 * @need one level of quality put to use over a whole picture, and a close view that asks for less
 * @module
 */

const idle = () => {};

/**
 * Sets the size of a light's shadow map, or turns its shadow off.
 * @param {import('three').DirectionalLight | import('three').SpotLight | import('three').PointLight} light
 * @param {number} size Pixels a side; 0 casts none. The map in use is let go only where the size is another.
 */
export function sizeShadowMap(light, size) {
  if (light.castShadow !== size > 0) light.castShadow = size > 0;
  if (!(size > 0) || light.shadow.mapSize.x === size) return;
  light.shadow.mapSize.set(size, size);
  light.shadow.map?.dispose();
  light.shadow.map = null;
}

/**
 * How far a camera sees, shortened for a while and given back.
 * @param {import('three').PerspectiveCamera} camera
 * @returns {(far: number | null | undefined) => void} Metres; null or nothing gives back what it had before the first shortening.
 */
export function createHeldRange(camera) {
  let before = null;
  return far => {
    const next = far ?? before ?? camera.far;
    before = far == null ? null : (before ?? camera.far);
    if (camera.far === next) return;
    camera.far = next;
    camera.updateProjectionMatrix();
  };
}

/**
 * What a preset says, by what is done with it. Every figure is optional but `shadow`.
 * @typedef {object} PictureFigures
 * @property {number} shadow Pixels a side of the sun's shadow map; 0 casts none.
 * @property {number} [range] Metres about the viewer the sun's shadow covers.
 * @property {number} [shadowEvery=1] Frames from one drawing of it to the next,
 * @property {number} [shadowNightEvery] and by night; as by day.
 * @property {boolean} [post] Whether passes finish the picture.
 * @property {boolean} [aoEnabled=true] Whether corners are shaded.
 * @property {number} [bloomEvery=1] Frames from one drawing of the glow to the next,
 * @property {number} [eyeEvery=1] and from one measure of the picture's light to the next.
 * @property {number} [contact] How dark the small shadows are where things meet.
 * @property {number} [fogFar] Metres at which the haze has closed; the scene's own.
 * @property {number} [clouds] How finely the clouds are drawn.
 * @property {number} [drawScale=1] For a sized picture: the share of each side of the screen it is drawn at,
 * @property {number} [worldScale=1] of the world in it, under what is written over it,
 * @property {number} [worldLeast] and the least that may shrink to; as `worldScale`.
 * @property {boolean | object} [leanLit] Whether surfaces are lit the short way, or how.
 * @property {PictureFigures} [closeView] What a close view is drawn with; a preset without one is drawn as ever.
 */

/**
 * Makes what puts a level to use.
 *
 * @param {object} options
 * @param {Record<string, any>} options.figures The figures in use, which the builders read as they build; kept as the level says. It also takes
 *   `sceneView`, the close view while there is one, and for a sized picture `worldScale` and `worldLeast`.
 * @param {string[]} options.taken The names `figures` takes from a preset as they are.
 * @param {Record<string, any>} [options.unsaid] More names it takes, each with what it is where a preset does not say.
 * @param {string[]} [options.close] The names it takes from a preset's `closeView`; the view itself may have its own of any of them.
 * @param {import('three').PerspectiveCamera} options.camera
 * @param {import('three').DirectionalLight} options.sun
 * @param {{ range: number, every?: number, nightEvery?: number }} options.shadows What the sun's shadow is laid by.
 * @param {object} options.post The passes' settings (`aoEnabled`, `bloomEvery`, `eyeEvery`, `contact`, `scale`).
 * @param {boolean} [options.sized=false] Whether the picture may be drawn smaller than the screen, and lit the short way: a phone's.
 * @param {object} options.apply What else hears of it, each a function, and each optional but `resize`:
 *   `resize()`, `fitShadow()` once the shadow's range changed, `fogFar(metres | null)`, `farShadow(size)`, `drawScale(share)`, `clouds(detail)`,
 *   `lean(on, how)`, `passes(figures)` the pipeline, `drawn(kept)` once all is set, with whether the shading was kept, `closer()` once a close view came or went.
 * @returns {{ draw: (figures: PictureFigures, kept?: PictureFigures) => void, view: (asked: { far?: number } | null) => void,
 *   leaveView: () => void, shading: () => PictureFigures | null }}
 *   `draw` puts a level's figures to use. A level the page takes by itself, in the middle of a visit, brings its figures and keeps the shading in
 *   use (`kept`, from `shading()`): the lighting, the shadows and the passes, any of which builds nearly every shader anew and holds the picture
 *   for seconds. `view` asks for a close view, which sees `far` metres, or for none; `leaveView` puts it off until a level is drawn again.
 */
export function createPictureQuality({ figures, taken, unsaid = {}, close = [], camera, sun, shadows, post, sized = false, apply }) {
  const { resize, fitShadow = idle, fogFar = idle, farShadow = idle, drawScale = idle } = apply,
    { clouds = idle, lean = idle, passes = idle, drawn = idle, closer = idle } = apply;
  const holdFar = createHeldRange(camera);
  let inUse = null, // the figures the picture is drawn with
    shading = null,
    asked = null; // the close view wanted; `figures.sceneView` is it while the preset has close views

  // The scene can outlast the preset: its range is kept across cuts, and given back before either ends.
  function setView(view) {
    if (figures.sceneView === view) return;
    if (view) fogFar(null);
    figures.sceneView = view;
    holdFar(view?.far);
    if (!view) fogFar(inUse?.fogFar ?? null);
  }

  // Draws as the close view asks, or as the preset does without one.
  function fitView(preset) {
    setView(asked);
    const view = asked ? preset.closeView : preset;
    for (const name of close) figures[name] = asked?.[name] ?? view[name];
    shadows.range = view.range;
    figures.worldScale = view.worldScale;
  }

  // `look` is what the shading is kept of: it may have shadows and passes `preset` says nothing of, and those are then its own.
  function draw(preset, kept) {
    const look = (shading = kept ?? preset);
    inUse = preset;
    for (const name of taken) figures[name] = preset[name];
    for (const name in unsaid) figures[name] = preset[name] ?? unsaid[name];
    const shadowed = preset.shadow > 0 ? preset : look;
    castShadows(look.shadow > 0 ? shadowed.shadow : 0, shadowed);
    const finished = preset.post ? preset : look;
    post.aoEnabled = finished.aoEnabled !== false;
    post.bloomEvery = finished.bloomEvery ?? 1;
    post.eyeEvery = finished.eyeEvery ?? 1;
    fogFar(asked ? null : (preset.fogFar ?? null));
    if (sized) sizeWorld(preset, look);
    post.contact = preset.contact;
    fitShadow();
    clouds(preset.clouds);
    passes(look);
    resize();
    drawn(Boolean(kept));
  }

  function castShadows(size, { range, shadowEvery = 1, shadowNightEvery = shadowEvery }) {
    sizeShadowMap(sun, size);
    farShadow(size);
    Object.assign(shadows, { range, every: shadowEvery, nightEvery: shadowNightEvery });
    sun.shadow.autoUpdate = shadowEvery === 1;
  }

  function sizeWorld(preset, { leanLit }) {
    drawScale(preset.drawScale ?? 1);
    figures.worldScale = preset.worldScale ?? 1;
    figures.worldLeast = preset.worldLeast ?? figures.worldScale;
    if (preset.closeView && asked) fitView(preset);
    post.scale = figures.worldScale;
    lean(!!leanLit, leanLit === true ? {} : leanLit);
  }

  return {
    draw,
    view(next) {
      if (asked === next) return;
      asked = next;
      if (!inUse?.closeView) return;
      fitView(inUse);
      fitShadow();
      post.scale = figures.worldScale;
      resize();
      closer();
    },
    leaveView: () => setView(null),
    shading: () => shading,
  };
}
