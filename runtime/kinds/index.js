/** A world's own kinds, and the checks that tell its author what is wrong with a row or an option: what `roamwright` gives of them. @module */

export { checkOptions, partOf, tellUnknown } from './check-options.js';
export { checkRows, checkWholeRows } from './check-rows.js';
export { allowedEdits, editDistance, knownWords, nearestWord } from './nearest-word.js';
