/**
 * The night's own lights, watched for a world. Every flame that lights what is round it is a site in the world's list: a fire (`type:
 * 'fire'`, which also sends up flames and smoke) or a light alone (`type: 'light'`: a lantern, a spell's glow), each known by its
 * flame record (`createFlameSources`); and a world's street lamps may be watched as well. A few times a second the few that matter
 * most, the nearest and strongest in view, are each handed one of a small set of real point lights made once at start-up, before any
 * shader is compiled (`createLightBudget`). A light changing hands fades out and in again by intensity, and is never switched off;
 * each frame it flickers with its flame. A fire on the ground that holds no real light lays a cheap pool of light round it instead
 * (`createFirePools`), which fades as a real light takes it over, so a camp seen from the air still reads lit. Short flashes and a
 * moving spell's light take their turn among the fires.
 *
 * ```js
 * const { sourceOf, flicker, hourShare } = createFlameSources(),
 *   now = { elapsed: () => seconds, frame: () => frame, spaceId: () => 'world', ground: heightAt, openLight, direct },
 *   watch = createFireLightWatch({
 *     parent: scene,
 *     camera,
 *     sites,
 *     flameOf: site => sourceOf(site, 'fire', 0.6),
 *     flicker,
 *     hourShare,
 *     ...now,
 *   });
 * watch.build('high'); // before any shader is compiled
 * ```
 *
 * @level world
 * @need a night lit by its own fires and lamps, only the nearest of them real lights
 * @module
 */

import * as THREE from 'three';
import { createLightBudget, createShadowRedraw } from './light-budget.js';
import { createFirePools } from './fire-pools.js';

const LEAST_AMBIENT = 0.02, // the least light from the sky reckoned with, so a pool on a black night is not boundless
  SHADOW = { near: 0.25, bias: -0.004, normalBias: 0.03 }, // the first light's shadow camera's near plane (metres) and its biases
  PAST_FRAME = 0.01, // metres its near plane lies past the lamp's own frame: a foot just on the plane would still be drawn
  FLASH_REACH = { least: 4, perLight: 2 }, // metres a flash's light reaches: the least, and more by the root of its strength
  SPELL_REACH = 5, // metres: a spell's bright patch on a figure or wall spans a few; a fire's wide reach would light a whole cliff
  // how far a flame is from its day share toward its night share as its shadow starts, and is full: a camp cookfire's shadow
  // moved the frame a fifth more than by day at 0.034 of the way (17:15), so it is full by 0.03 (a fade of six seconds)
  SHADOW_DUSK = [0.005, 0.03];

/**
 * How far up a flame's point shadow is at the hour, 0 to 1. While the flame burns at its day share it has none: redrawing it as
 * people pass costs six draws of everything near it, and under the sun it is faint beside the sun's own shadow (a camp's
 * cookfire still shows it on the ground by its ring of figures). Through dusk it comes up smoothly, and is full before its
 * shadow reads any more than it does by day. A flame as strong by day as by night (a glow) keeps its shadow.
 *
 * @param {(source: object, night: number) => number} hourShare The share of its power a flame gives at the hour.
 * @param {object} source The flame's record.
 * @param {number} night 0 by day, 1 at night.
 * @param {number[]} [dusk] Where between its day share (0) and night share (1) the shadow starts, and where it is full.
 * @returns {number} The shadow's strength, for the light's `shadow.intensity` (0: none, and not redrawn).
 */
export function hourShadow(hourShare, source, night, [from, to] = SHADOW_DUSK) {
  const day = hourShare(source, 0),
    full = hourShare(source, 1);
  if (!(full - day > 1e-6)) return 1;
  const k = (hourShare(source, night) - day) / (full - day);
  if (k <= from) return 0;
  if (k >= to) return 1;
  const x = (k - from) / (to - from);
  return x * x * (3 - 2 * x);
}

/**
 * The night's lights of a world.
 *
 * @param {object} options
 * @param {THREE.Object3D} options.parent Where the lights and pools are added (the scene).
 * @param {THREE.Camera} options.camera The viewer.
 * @param {object[]} options.sites The world's effect sites (`runtime/towns/effect-sites.js`); the fires and lights among them are
 *   watched, and flashes and spells are added to it.
 * @param {(site: object) => object} options.flameOf A site's flame record (`createFlameSources`' `sourceOf`, kept on the site).
 * @param {(lamp: object) => object} [options.lampOf] A street lamp's flame record, for the lamps given to `watchLamps`.
 * @param {(source: object, t: number) => number} options.flicker A flame's flicker at clock t.
 * @param {(source: object, night: number) => number} options.hourShare The share of its power a flame gives at the hour.
 * @param {() => number} options.elapsed The clock, in seconds.
 * @param {() => number} options.frame The frame's number.
 * @param {() => string} options.spaceId The space the viewer is in: only its fires are watched, and the lamps only in `openSpace`.
 * @param {(x: number, z: number) => number} options.ground The ground's height in the viewer's space, for the pools.
 * @param {() => number} options.openLight The light on open ground from the sky and the moon, which a pool is reckoned against.
 * @param {() => number} options.direct The share of the light that falls straight (`createFirePools`' `shade`).
 * @param {object} [options.stillShadow] The first light's kept picture of what stands still (`createStaticPointShadow`): `keep(light)`
 *   and `stale()`; none to draw everything each time.
 * @param {(x: number, y: number, z: number, reach: number) => boolean} [options.stirs] Whether something moved within `reach` of
 *   the flame (`createCasterMotion`); none redraws the shadow while lit.
 * @param {number} [options.count=5] Real point lights: each adds its share to the shading of every lit surface, so few.
 * @param {number} [options.reach=70] Metres from the eye within which a flame can hold one.
 * @param {Record<string, number>} [options.shadowMaps={ low: 0, medium: 256, high: 512 }] The side of each face of the first
 *   light's shadow, by quality preset (0: none).
 * @param {number} [options.shadowEvery=2] Of how many frames that shadow is drawn anew on one.
 * @param {number} [options.shadowReach=14] Metres round its flame that the first light's shadow takes in.
 * @param {number[]} [options.shadowDusk] Where the first light's shadow starts and is full between its flame's day and night
 *   shares (`hourShadow`): by day it casts and redraws nothing; at night it is as it always was.
 * @param {Record<string, string>} [options.poolDefines] Shader defines for the pools' material.
 * @param {string} [options.openSpace='world'] The space street lamps stand in.
 * @param {string} [options.spellKind='glow'] The flame kind of a spell's moving light (as strong by day as by night).
 * @param {(preset: string) => number} [options.shadowSize=null] Texels along a side of a flame's shadow map at a preset; a table of
 *   its own when left out.
 * @returns {object} `build(preset)` makes the lights (before any shader is compiled); `fitShadow(preset)` sizes the first light's
 *   shadow for a quality preset; `update(dt, night)` each frame (night: 0 by day, 1 at night); `watchLamps(list)`; `flash(x, y, z,
 *   tint, light, life)` a short light; `spell(r, g, b, { kind, reach })` a moving light with optional flame kind and reach in
 *   metres, returning `{ move(point, power), release() }`; `soon()` chooses again
 *   in the coming frame; `cut()` chooses now, every light at once at its full, for a camera that has jumped (a film's cut); `refreshShadow()` rescans lights and forces the point shadow to redraw on the next lit frame (e.g.
 *   after a scene places new cast members into an already-lit room); and `lead`, the brightest fire light now ({ position,
 *   intensity, on }).
 */
export function createFireLightWatch({
  parent,
  camera,
  sites,
  flameOf,
  lampOf = null,
  flicker,
  hourShare,
  elapsed,
  frame,
  spaceId,
  ground,
  openLight,
  direct,
  stillShadow = null,
  stirs = null,
  count = 5,
  reach = 70,
  shadowMaps = { low: 0, medium: 256, high: 512 },
  shadowSize = null,
  shadowEvery = 2,
  shadowReach = 14,
  shadowDusk = SHADOW_DUSK,
  poolDefines = null,
  openSpace = 'world',
  spellKind = 'glow',
}) {
  let budget = null,
    pools = null,
    lamps = null,
    shadowDirty = false,
    hour = 0; // the last `night` it was told
  const lead = { position: new THREE.Vector3(), intensity: 0, on: false };
  const strength = (rec, night) => rec.power * hourShare(rec, night);
  // The shadow is six draws of what moves round the flame over the picture of what stands still: only while the light is up, at
  // most every `shadowEvery` frames (people move slowly against the time it takes), and only when something within its reach moved.
  const redrawShadow = createShadowRedraw({ every: shadowEvery, anyway: 30 }),
    stirsNear = stirs ? (x, y, z) => stirs(x, y, z, shadowReach) : () => true,
    stale = stillShadow ? stillShadow.stale : () => false;

  function build(preset) {
    budget = createLightBudget({ parent, strength, flicker, count, reach });
    const shadow = budget.lights[0].shadow;
    shadow.camera.near = SHADOW.near;
    shadow.camera.far = shadowReach;
    shadow.bias = SHADOW.bias;
    shadow.normalBias = SHADOW.normalBias;
    shadow.autoUpdate = false; // redrawn only while the light is lit, and not in every frame (update)
    stillShadow?.keep(budget.lights[0]);
    fitShadow(preset);
    pools = createFirePools({ parent, flicker, defines: poolDefines });
    pools.build();
  }
  function fitShadow(preset) {
    const light = budget.lights[0],
      size = (shadowSize ? shadowSize(preset) : shadowMaps[preset]) ?? 0;
    if (light.castShadow !== size > 0) light.castShadow = size > 0;
    if (size && light.shadow.mapSize.x !== size) {
      light.shadow.mapSize.set(size, size);
      light.shadow.map?.dispose();
      light.shadow.map = null;
    }
  }

  // Chooses the flames that hold the real lights, and those that lay pools: every fire and light of the space the eye is in, and
  // the street lamps by night.
  function choose(night) {
    budget.begin(camera);
    const { x, y, z } = camera.position,
      sid = spaceId();
    for (let i = sites.length - 1; i >= 0; i--) {
      const s = sites[i];
      if ((s.type !== 'fire' && s.type !== 'light') || s.off) continue;
      const rec = flameOf(s);
      if (rec.life && elapsed() - rec.born > rec.life) {
        sites.splice(i, 1); // a flash that has died away
        continue;
      }
      if (rec.space === sid) budget.consider(rec, x, y, z, night);
    }
    if (lamps && sid === openSpace && night > 0.02)
      for (let i = 0; i < lamps.length; i++) budget.consider(lampOf(lamps[i]), x, y, z, night);
    budget.settle();
    pools.lay(budget.pools, ground);
  }

  function soon() {
    budget?.soon();
  }

  function refreshShadow() {
    shadowDirty = true;
    budget?.soon();
  }

  // Called when the camera already stands on its new view: the very frame of the cut is lit by the new view's flames.
  function cut() {
    if (!budget) return;
    camera.updateMatrixWorld();
    shadowDirty = true;
    budget.cut();
    update(0, hour);
  }

  function update(dt, night) {
    hour = night;
    if (budget.due(dt)) choose(night);
    const t = elapsed(),
      lights = budget.lights,
      leading = budget.fadeLights(dt, t, night);
    // its shadow follows its flame's hour: none by day, a uniform's strength through dusk (no program changes), full by night
    const shadow = lights[0].shadow,
      holder = budget.held[0],
      strong = holder ? hourShadow(hourShare, holder, night, shadowDusk) : 0;
    if (strong > 0 && (!(shadow.intensity > 0) || shadowDirty)) {
      shadow.needsUpdate = lights[0].castShadow; // its picture is old or cast just arrived: draw it afresh
      shadowDirty = false;
    }
    shadow.intensity = strong;
    const near = Math.max(SHADOW.near, holder?.clear ? holder.clear + PAST_FRAME : 0); // past the frame of the lamp it burns in, which would stand in its light
    if (shadow.camera.near !== near) {
      shadow.camera.near = near;
      shadow.camera.updateProjectionMatrix();
      shadow.needsUpdate = strong > 0 && lights[0].castShadow;
    }
    if (strong > 0) redrawShadow(lights[0], frame(), stirsNear, stale);
    lead.on = leading >= 0;
    if (leading >= 0) {
      lead.position.copy(lights[leading].position);
      lead.intensity = lights[leading].intensity;
    } else lead.intensity = 0;
    pools.shade(budget.pools, night / Math.max(openLight(), LEAST_AMBIENT), t, direct());
  }

  // A short-lived light (a script's cue, a particle's impact), drawn from the same budget.
  function flash(x, y, z, tint, light, life) {
    const site = { space: spaceId(), type: 'light', kind: 'flash', x, y, z, tint, light, life, rate: 0, born: elapsed(), scene: true };
    flameOf(site).reach = FLASH_REACH.least + FLASH_REACH.perLight * Math.sqrt(light);
    sites.push(site);
    soon();
  }

  // A moving spell competes with fires for the same lights. The budget ranks on its scan interval, but a held light follows the
  // spell on every frame.
  function spell(red, green, blue, { kind = spellKind, reach = SPELL_REACH } = {}) {
    const site = { type: 'light', kind, rate: 0, space: spaceId(), x: 0, y: 0, z: 0, light: 1, tint: [red, green, blue] };
    const source = flameOf(site);
    source.moving = true;
    source.reach = reach;
    sites.push(site);
    soon();
    return {
      move(point, power) {
        source.x = point.x;
        source.y = point.y;
        source.z = point.z;
        source.power = power;
      },
      release() {
        source.power = 0;
        const index = sites.indexOf(site);
        if (index >= 0) sites.splice(index, 1);
        soon();
      },
    };
  }

  return {
    build,
    fitShadow,
    update,
    flash,
    spell,
    soon,
    cut,
    refreshShadow,
    lead,
    watchLamps(list) {
      lamps = list;
    },
  };
}
