/**
 * A lean lit program for the near surfaces of a performance-aimed preset (a phone's): the sun with a cheap shadow, the sky's
 * hemisphere and ambient light, an optional analytic sky and ground environment, dimmable point and spot lights, and the
 * material's own colour and emissive stages, drawn without the physical material's specular, image-based light, normal
 * perturbation and multi-tap shadow filtering.
 *
 * On a phone the cost of a near lit surface is its fragment program as a whole, not any one part of it: measured on the
 * iPhone simulator, leaving out any single part gained 0 to 3 frames a second, while the whole lean program, over every lit
 * mesh of a heavy beat (figures and crowds the most of it), gained 3 to 7. So the lean program is one rewrite of the stock
 * lighting, applied to a material's shader around its own patch: before it, on the stock template, so the material's colour
 * and finish (lit windows, lamp wash, cloud shade, rain) still run and its own lighting patches land in code that is never
 * reached; after it, to drop what that code would still have made the program declare.
 *
 * A material is adopted once (`createLeanLit().adopt`); the switch (`set`) picks the lean or the material's own program for
 * every adopted material and every variant made from one (`material-lod.js` reads a base's patch and key when it compiles),
 * each with a program key of its own. A desk never turns it on, so its programs keep their bytes.
 *
 * ```js
 * const lean = createLeanLit(),
 *   wall = lean.adopt(new THREE.MeshStandardMaterial());
 * lean.set(true, [scene]);
 * ```
 *
 * @level matter
 * @need the same picture lit the short way on a phone
 * @module
 */

import { withoutPointLightShadows } from '../materials/land-variants.js';
import { diffuseLocalLights, ONE_TAP_SHADOW_GLSL } from '../materials/surface-light.js';

/**
 * The lean program's parts, each a choice measured on the phone (the defaults: at a town raid's heaviest beat by day the
 * full shadow cost 3 frames a second over the one-tap and relief 4; fog cost 0 to 2 by day and by night):
 * - `shadow`: `'one-tap'` reads the sun's near shadow map once through the hardware comparison (four texels filtered), and the
 *   far map (a second shadowed directional light, `far-shadow.js`) once beyond it; `'full'` keeps `sunShadow()` (every tap of
 *   both maps; needs `installFarShadowShader`); `'none'` draws no sun shadow.
 * - `localLights`: point and spot lights as plain diffuse light, each skipped whole while dimmed to black.
 * - `relief`: keeps what a material adds to the normal (bump, procedural relief); without it the surface is lit by its
 *   geometric normal, and the compiler drops the relief's derivatives.
 * - `fog`: keeps the scene's fog on the lean program's output.
 */
export const LEAN_LIT_DEFAULTS = Object.freeze({
  shadow: 'one-tap',
  localLights: true,
  relief: false,
  fog: true,
});

const SHADOW_MODES = ['one-tap', 'full', 'none'];
const SKY_UNIFORM = 'uLeanEnvSky',
  GROUND_UNIFORM = 'uLeanEnvGround';

const SUN_VISIBILITY = {
  'one-tap': /* glsl */ `
      #ifdef LEAN_SUN_SHADOW
        if ( receiveShadow ) leanSun *= leanSunShadow();
      #endif`,
  full: /* glsl */ `
      #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0 && defined( HAS_SUN_SHADOW )
        if ( receiveShadow ) leanSun *= sunShadow();
      #endif`,
  none: '',
};

/**
 * The lean lighting block: it shades `diffuseColor` with the lights it keeps, adds the material's `totalEmissiveRadiance`,
 * tone maps, converts and fogs the result into `gl_FragColor`, and returns, so nothing of the stock lighting after it runs.
 *
 * @param {object} [options] {@link LEAN_LIT_DEFAULTS}, and:
 * @param {boolean} [options.environment=false] Adds the analytic environment (`uLeanEnvSky` toward the hemisphere's sky,
 *   `uLeanEnvGround` toward its ground) to the ambient light.
 * @param {string} [options.irradiance=''] A material's own GLSL adding to the sky's `irradiance` before the sun's (a wall's
 *   night sky, say), the same statements its matte light takes.
 * @param {boolean} [options.shadow] Whether the sun's shadow falls on it.
 * @param {boolean} [options.localLights] Whether lamps and fires light it.
 * @param {boolean} [options.fog] Whether haze covers it.
 * @param {number} [options.translucency=0] The share of the sun that comes through from behind, for leaves and cloth.
 * @returns {string} GLSL for the body of `main`, in place of `lights_physical_fragment`.
 */
export function leanLightBlock({
  shadow = LEAN_LIT_DEFAULTS.shadow,
  localLights = LEAN_LIT_DEFAULTS.localLights,
  fog = LEAN_LIT_DEFAULTS.fog,
  environment = false,
  irradiance = '',
  translucency = 0,
} = {}) {
  if (!SHADOW_MODES.includes(shadow)) throw new RangeError(`lean-lit: no shadow mode ${shadow}`);
  const backlit =
    translucency > 0
      ? `
          float leanBack = max( dot( -normal, directionalLights[ 0 ].direction ), 0.0 );
          if ( leanBack > 0.0 ) irradiance += leanBack * ${translucency.toFixed(2)} * directionalLights[ 0 ].color;`
      : '';
  return /* glsl */ `{
        vec3 irradiance = ambientLightColor;
        #if NUM_HEMI_LIGHTS > 0
          irradiance += getHemisphereLightIrradiance( hemisphereLights[ 0 ], normal );${
            environment
              ? `
          irradiance += mix( ${GROUND_UNIFORM}, ${SKY_UNIFORM}, 0.5 + 0.5 * dot( normal, hemisphereLights[ 0 ].direction ) );`
              : ''
          }
        #endif${
          environment
            ? `
        #if NUM_HEMI_LIGHTS == 0
          irradiance += ${SKY_UNIFORM};
        #endif`
            : ''
        }${
          irradiance
            ? `
        ${irradiance}`
            : ''
        }
        #if NUM_DIR_LIGHTS > 0
        {
          float leanSun = max( dot( normal, directionalLights[ 0 ].direction ), 0.0 );
          if ( leanSun > 0.0 ) {${SUN_VISIBILITY[shadow]}
            irradiance += leanSun * directionalLights[ 0 ].color;
          }${backlit}
          // a further directional light (a moon) as plain diffuse light; one dimmed to black costs a comparison
          for ( int i = 1; i < NUM_DIR_LIGHTS; i ++ ) {
            if ( directionalLights[ i ].color != vec3( 0.0 ) ) irradiance += saturate( dot( normal, directionalLights[ i ].direction ) ) * directionalLights[ i ].color;
          }
        }
        #endif${localLights ? diffuseLocalLights('irradiance') : ''}
        #ifdef OPAQUE
          diffuseColor.a = 1.0;
        #endif
        gl_FragColor = vec4( diffuseColor.rgb * irradiance * RECIPROCAL_PI + totalEmissiveRadiance, diffuseColor.a );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>${fog ? '\n        #include <fog_fragment>' : ''}
        #include <premultiplied_alpha_fragment>
        return;
      }`;
}

const STOCK_LIGHTING = '#include <lights_physical_fragment>',
  STOCK_NORMAL_MAPS = '#include <normal_fragment_maps>',
  AFTER_NORMAL_MAPS = '#include <clearcoat_normal_fragment_begin>',
  STOCK_DECLARATIONS_END = '#include <clipping_planes_pars_fragment>';

/**
 * Rewrites a standard material's stock fragment template for the lean program, before the material's own patch: the lean
 * block in place of the physical lighting (the stock lighting stays after it, unreached, for the material's patches to find),
 * its shadow function and environment uniforms declared, and, without `relief`, the normal set back to the geometric one
 * once the material's normal additions have run (so the compiler drops them). A template with no physical lighting (a Lambert
 * or unlit material) is returned unchanged.
 *
 * @param {string} text The stock fragment shader, its `#include`s unresolved.
 * @param {object} [options] {@link leanLightBlock}'s options and `relief`.
 * @returns {string}
 */
export function leanLitFragment(text, options = {}) {
  if (!text.includes(STOCK_LIGHTING)) return text;
  const { relief = LEAN_LIT_DEFAULTS.relief, environment = false } = options;
  let out = text
    .replace(
      STOCK_DECLARATIONS_END,
      `${STOCK_DECLARATIONS_END}\n${environment ? `uniform vec3 ${SKY_UNIFORM}, ${GROUND_UNIFORM};\n` : ''}${ONE_TAP_SHADOW_GLSL}`,
    )
    .replace(STOCK_LIGHTING, `${leanLightBlock(options)}\n${STOCK_LIGHTING}`);
  if (!relief && out.includes(STOCK_NORMAL_MAPS) && out.includes(AFTER_NORMAL_MAPS))
    out = out
      .replace(STOCK_NORMAL_MAPS, `vec3 leanGeometryNormal = normal;\n${STOCK_NORMAL_MAPS}`)
      .replace(AFTER_NORMAL_MAPS, `normal = leanGeometryNormal;\n${AFTER_NORMAL_MAPS}`);
  return out;
}

/** Which parts of the lean program two switches agree on, as its programs' key tells them. */
const partsKey = ({ shadow, localLights, relief, fog }) =>
  `:lean-${shadow}${localLights ? '' : '-unlit'}${relief ? '-relief' : ''}${fog ? '' : '-clear'}`;

/**
 * Makes a switch that gives adopted materials the lean program while it is on.
 *
 * @param {object} [options] {@link LEAN_LIT_DEFAULTS}, and:
 * @param {{ sky: { value: import('three').Color }, ground: { value: import('three').Color } } | null} [options.environment=null]
 *   Uniforms of an analytic sky and ground irradiance (already scaled by π) added to the ambient light, the same objects a
 *   world updates each frame; without them the lean program has only the ambient and hemisphere lights.
 * @param {boolean} [options.enabled=false] Whether the switch starts on.
 * @returns {{
 *   adopt: <M extends import('three').Material>(material: M, own?: { irradiance?: string, role?: string }) => M,
 *   set: (on: boolean, roots?: import('three').Object3D[], parts?: Partial<typeof LEAN_LIT_DEFAULTS> & { own?: string[] }) => boolean,
 *   enabled: () => boolean,
 *   key: string,
 * }} `adopt` wraps a material's patch and program key (once; a material with no physical lighting is drawn as before),
 *   with the material's own sky light (`irradiance`, see {@link leanLightBlock}), which its program key must already part, and
 *   what it is (`role`: a name of the world's choice; `surface-material.js` gives `figure`, `leaf` and `built`);
 *   `set` turns the switch and marks every adopted material and every material drawn under `roots` for a new program. With it come
 *   the parts the lean program is to have (those not named are as the switch was made) and the roles that keep their own program
 *   all the same (`own`: people and cloth, say). It says whether anything changed; `enabled` reads the switch; `key` is the suffix
 *   the lean programs' keys carry now.
 */
export function createLeanLit({ environment = null, enabled = false, ...parts } = {}) {
  const made = { ...LEAN_LIT_DEFAULTS, ...parts, environment: !!environment };
  let options = made,
    own = new Set();
  if (!SHADOW_MODES.includes(options.shadow)) throw new RangeError(`lean-lit: no shadow mode ${options.shadow}`);
  let key = partsKey(options);
  const adopted = new Set();
  let on = !!enabled;

  function adopt(material, { irradiance = '', plainColor = false, translucency = 0, role = '' } = {}) {
    if (adopted.has(material) || !material.isMeshStandardMaterial) return material;
    adopted.add(material);
    const isLean = () => on && !own.has(role);
    const ownCompile = material.onBeforeCompile,
      ownKey = material.customProgramCacheKey,
      // Capture the prototype cache key before replacing onBeforeCompile so unpatched materials keep sharing
      // Three's stock program key when the lean switch is off.
      stockKey = !Object.hasOwn(material, 'customProgramCacheKey') ? ownKey.call(material) : null;
    material.onBeforeCompile = function (shader, renderer) {
      // Bound in both programs: Three keeps for a material the uniforms of the program compiled last, and a lean one put to use
      // again would otherwise be drawn under the sky it was last seen under.
      if (environment) {
        shader.uniforms[SKY_UNIFORM] = environment.sky;
        shader.uniforms[GROUND_UNIFORM] = environment.ground;
      }
      if (!isLean()) return ownCompile.call(this, shader, renderer);
      shader.fragmentShader = leanLitFragment(shader.fragmentShader, { ...options, irradiance, translucency });
      if (plainColor) shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', '');
      ownCompile.call(this, shader, renderer);
      // the material's own lighting is never reached: what it would have made the program declare for point shadows goes
      withoutPointLightShadows(shader);
    };
    material.customProgramCacheKey = function () {
      if (!isLean()) return stockKey ?? ownKey.call(this);
      return (
        (stockKey ?? ownKey.call(this)) + key + (plainColor ? ':plain' : '') + (translucency > 0 ? `:back${translucency.toFixed(2)}` : '')
      );
    };
    return material;
  }

  function set(value, roots = [], { own: kept = [], ...changed } = {}) {
    const next = !!value,
      parted = { ...made, ...changed },
      nextKey = partsKey(parted);
    if (!SHADOW_MODES.includes(parted.shadow)) throw new RangeError(`lean-lit: no shadow mode ${parted.shadow}`);
    // while it is off, what the lean program would be is nobody's business: no program is marked for it
    const same = nextKey === key && kept.length === own.size && kept.every(role => own.has(role));
    options = parted;
    key = nextKey;
    own = new Set(kept);
    if (next === on && (same || !on)) return false;
    on = next;
    for (const material of adopted) material.needsUpdate = true;
    // variants of an adopted material (dissolving, handed over, twins) read its patch and key when they compile: mark those drawn
    for (const root of roots)
      root?.traverse(object => {
        if (!object.material) return;
        for (const material of [].concat(object.material)) if (material.isMeshStandardMaterial) material.needsUpdate = true;
      });
    return true;
  }

  return {
    adopt,
    set,
    enabled: () => on,
    get key() {
      return key;
    },
  };
}
