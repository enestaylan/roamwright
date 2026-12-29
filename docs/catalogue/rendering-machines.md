---
title: rendering/machines
---

# rendering/machines

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/machines/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## Cranes, gates, bridges or engines that work by themselves in a place of my own

`createMachines` of `rendering/machines/machines.js` ([Groups and places](place.md)). Machines that work by themselves where they stand: cranes, gates, bridges, lifts, engines of war, each by the hour, the wind or its own round (motion/machines/machine-work.js). All of one make are drawn together, each part of them once, so ten cranes cost the draws of one.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createMachines } from 'roamwright/rendering/machines/machines.js';

const works = createMachines({
  parent: scene,
  groundAt,
  machines: [
    { kind: 'jibCrane', x: 6, z: -4, options: { burden: { of: 'crate' } } },
    { kind: 'gate', x: 0, z: 12, works: state => void (state.open = state.hour > 7 ? 1 : 0) },
  ],
});
works.update(seconds, { hour: 9 }); // each frame
```

**Costs:** a draw for each part that moves and one for what stands still, however many machines of one make; more where a kit has several materials **Shown by:** [small-world-town.js](../../examples/small-world-town.js).

## What I may tell of a mill, a crane or a pump in its row

`MACHINE_FIELDS` of `rendering/machines/machine-fields.js` ([Groups and places](place.md)). What the row of a machine holds, wherever one is told: to `createMachines` (machines.js) and to `createWorld`.

```js
import { MACHINE_FIELDS } from 'roamwright/rendering/machines/machine-fields.js';

const fields = Object.keys(MACHINE_FIELDS);
```

**In `MACHINE_FIELDS`:** `kind`, `x`, `z`, `y?`, `yaw?`, `seed?`, `name?`, `options?`, `works?`, `state?`.
