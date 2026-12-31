/** What surfaces look like: stone, wood, cloth, skin, hide, hair, bark and glass, in one surface material and beside it: what `roamwright` gives of them. @module */

export { createSurfaceMaterialFactory } from './surface-material.js';
export { createTimberMaterial } from './timber-material.js';
export { DEFAULT_LIVING_LOOK, livingSurface } from './living-surface.js';
export { DEFAULT_SKIN_PATTERN, skinPatternShader } from './skin-pattern.js';
export { createClothMaterial } from './cloth-material.js';
export { createFacadeGlassMaterial, DEFAULT_ROOM_SHADE } from './facade-glass-material.js';
export { createStainMaterial } from './stain-material.js';
export { landMaterialVariant, patchLandMaterial, withoutPointLights, withoutPointLightShadows } from './land-variants.js';
export { diffuseLocalLights, patchGroundPhotographicLight, patchMatteGroundLight, patchMatteSurfaceLight } from './surface-light.js';
export { worldNoiseGLSL } from './world-noise-glsl.js';
export { driftNoiseGLSL } from './drift-noise-glsl.js';
export { LEAF_CARD_SHADOW, leafCardCutout, leafShadowWind } from './leaf-card-texture.js';
export { askForPlantTextures, barkTexture, leafCardTexture, paintPlantTexturesBy, plantTexturesPainted } from './plant-textures.js';
export { paintPersonTexturesBy, personTexturesPainted } from './person-textures.js';
export { POSED_HIDE } from './creature-hide.js';
export { addFigureWound, WOUNDS } from './figure-wounds.js';
export { createBeastMaterial } from './beast-coat.js';
export { drawClothes } from './clothes-surface.js';
export { creaseTile, sewnClothes } from './sewn-clothes.js';
export { crustGLSL } from './crust.js';
export { depthFirstMesh } from './depth-first.js';
export { mappedRoom } from './interior-mapping.js';
export { litFrom } from './lit-from.js';
export {
  CHANGE_SECONDS,
  changing,
  changingOf,
  fadingOf,
  givingWayOf,
  handOverOf,
  handOverShadow,
  reachOf,
  setDissolveSharing,
  twinMaterial,
} from './material-lod.js';
export { whiteInstanceColor } from '../../geometry/builder/instance-color.js';
export { hairShown } from './person-strands.js';
export { standUnderHead } from './under-head.js';
export { quarryGlass } from './quarry-glass.js';
export { RETURNED_LIGHT_GLSL, layGroundGlow, layGroundShade, setReturnedLight } from './returned-light.js';
export { installShadowDepth, setAsShadowPass, shadowDepthFor } from './shadow-depth.js';
export { isStill, stillCastersFor } from './still-casters.js';
export { createProjectedMaterial, projectedVaryings, surfaceRelief } from './surface-projection.js';
export { createDullMaterial } from './dull-material.js';
export { wornEdgeAssign, wornEdgeDeclarations, wornEdgeVertex, wornNormal } from './worn-edges.js';
