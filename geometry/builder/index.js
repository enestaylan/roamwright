/** The builder everything is put together with: unit shapes, parts and wholes made of them, parts that move, colours, and copies of one model: what `roamwright` gives of them. @module */

export { assemble, definePart, inFrame, jointAt } from './assemble.js';
export { paint } from './stuff.js';
export { GeometryBuilder } from './builder.js';
export { flatNormals, padParts } from '../meshes/part-ops.js';
export { geometryOf } from '../meshes/geometry-view.js';
export { createUnitShapes, createFigureUnitShapes, goredDomeGeometry } from './primitives.js';
export { createShapeBatches, placeInstances, splitInstanceVariants } from './instances.js';
export { FAR_FORMS, farFormArrays, farFormMatrix, fitFarForm, fitKitFarForm, placeFarForm } from './far-forms.js';
export { defaultValueNoise, defaultFractalNoise } from './defaults.js';
export { layFrame, boxFacePlacer, createBuilderFrame } from './builder-frame.js';
export { HOUSE_PALETTE, tagGround, HOUSE_KEYS, KIT_KEYS, COURTYARD_PALETTE, KIT_LUMP } from './house-kit-palette.js';
export { ROOM, SIDE, SURFACE, CityFaces, OPEN_SKY, wallFrame, skyShare } from './city-surface.js';
export { loftFaces, hoop } from './city-loft.js';
export { layRing, layRound } from './city-round.js';
export { standTurned } from './city-frame.js';
export { layPlate, roundedRim, softBox, softPad } from './city-soft.js';
export { layBentBoard, layBoard, laySheet, layTube, roundLine } from './city-tube.js';
export { aimedFrame } from './aimed-frame.js';
export { cutBuilderCells } from './builder-cells.js';
export { placeBankedAt, placement, placeAt } from './placement.js';
export { whiteInstanceColor } from './instance-color.js';
export { createInstanceVisibility } from './instance-visibility.js';
export { keptSink } from './kept-sink.js';
