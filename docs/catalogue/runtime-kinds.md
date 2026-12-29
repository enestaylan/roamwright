---
title: runtime/kinds
---

# runtime/kinds

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `runtime/kinds/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## To tell the engine of a kind of my own, once

`defineKind` of `runtime/kinds/kinds.js` ([Parts](part.md)). Where a world tells the engine of its own kinds, once: a tool, a house, a machine, a people, a creature, a movement. The engine's own kinds stand as tables in the modules that build them and are not told here, so that a page loads only those it uses; whoever reads a kind asks for both at once.

```js
import { TOOLS } from 'roamwright/geometry/props/tool-kinds.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('tool', 'sledge', { title: 'Sledge', recipe: { ...TOOLS.hammer.recipe, head: { ...TOOLS.hammer.recipe.head, size: 1.6 } } });
```

**Shown by:** [bilkent/dress.js](../../examples/bilkent/dress.js), [bilkent/life/staff.js](../../examples/bilkent/life/staff.js).

## Public, without an example yet

- `runtime/kinds/check-options.js`: The options of a call that makes much at once: tells an author of a name that is not there, and settles what each part of a whole is: the engine's own, the engine's own by other options, the author's instead, or none.
- `runtime/kinds/check-rows.js`: Tells the author of a world what is wrong with a row of data: which call, which row, what stands there and what is allowed, in one line, at the moment the data is given and not when something later draws nothing.
- `runtime/kinds/nearest-word.js`: How far one word is from another, and which of many is the nearest: for a search that forgives a slip of the finger, and for an error that names what was meant.
