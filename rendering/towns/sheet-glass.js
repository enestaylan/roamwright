/**
 * Plain sheets of glass that stand in the open: the panes of a glasshouse, a bus shelter, a wind screen or a show case. One sees through them, less so the flatter one looks along them,
 * for then they mirror the sky; old ones are dim with dust and whitewash.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildGlasshouse } from 'roamwright/geometry/towns/glasshouse.js';
 * import { createSheetGlass } from 'roamwright/rendering/towns/sheet-glass.js';
 *
 * const faces = new CityFaces(),
 *   { panes } = buildGlasshouse(faces, { at: [40, -12] });
 * scene.add(createSheetGlass(panes, { uniforms })); // dim with dust, lit by the lamps
 * scene.add(createSheetGlass(panes, { dust: 0.05, colour: 0xdfeeea })); // or cleaner and greener
 * ```
 *
 * @level matter
 * @need glass one sees through out of doors: a glasshouse, a shelter, a screen
 * @module
 */
import * as THREE from 'three';
import { checkOptions } from '../../runtime/kinds/check-options.js';
import { putUnderLamps } from '../light/lamp-light.js';
import { panelGeometry } from './wire-mesh.js';

/** For {@link createSheetGlass}. */
export const SHEET_GLASS = Object.freeze({
  colour: 0xb9c2c6,
  dust: 0.34, // how much of what lies behind it hides, looked at straight, 0 to 1
  roughness: 0.16,
  uniforms: null, // the lamps' (`cityUniforms`), which light it by night
});

/**
 * @param {import('../../geometry/towns/mesh-fence.js').MeshPanel[]} panels
 * @param {Partial<typeof SHEET_GLASS>} [options]
 * @returns {THREE.Mesh} One mesh of them all.
 */
export function createSheetGlass(panels, options = {}) {
  checkOptions('createSheetGlass', options, Object.keys(SHEET_GLASS));
  const { colour, dust, roughness, uniforms } = { ...SHEET_GLASS, ...options },
    material = new THREE.MeshStandardMaterial({
      ...{ color: colour, roughness, metalness: 0, opacity: dust },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  material.onBeforeCompile = shader => {
    // Fresnel's share of the light goes over to the mirror
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float slant = 1.0 - abs(dot(normalize(vViewPosition), normal)); diffuseColor.a = mix(diffuseColor.a, 1.0, 0.8 * slant * slant * slant * slant);
      #include <opaque_fragment>`,
    );
  };
  material.customProgramCacheKey = () => 'sheet-glass';
  if (uniforms) putUnderLamps(material, uniforms);
  const mesh = new THREE.Mesh(panelGeometry(panels), material);
  mesh.receiveShadow = true;
  mesh.name = 'sheet glass';
  return mesh;
}
