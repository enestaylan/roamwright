---
title: runtime/towns
---

# runtime/towns

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `runtime/towns/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## The fires, smokes and mists of a town, only those near by at work

`fireOnCoals` of `runtime/towns/effect-sites.js` ([Parts](part.md)). The places effects come from: sites that a world's builders register (a mist over a marsh, a column of smoke, a fire, a lamp), each `{ type, x, y, z, rate, space?, far?, hearth?, ... }`, and the schedule that each frame lets the sites near the viewer send up their particles. And the vertical room a particle has in an enclosed space. No Three.js and no page: a worker or a test can run it.

```js
import { createSiteSchedule, fireOnCoals } from 'roamwright/runtime/towns/effect-sites.js';

const sites = [fireOnCoals({ x: 0, y: 0.6, z: 0 })],
  schedule = createSiteSchedule();
```

**Gives back:** The site, for the world's list. **Shown by:** [istanbul-1580/world.js](../../examples/istanbul-1580/world.js).

## Public, without an example yet

- `runtime/towns/building-bodies.js`: Buildings as solids a visitor can go into: the body of each, from the outline its builder set down or from its plan, and the rule that tells a visitor who goes in on purpose from one who brushes along a wall, skims a roof or is set down beside it.
- `runtime/towns/district-condition.js`: Occupancy, access and isolated fires on one district clock.
- `runtime/towns/district-fire.js`: Absolute-time district fires.
- `runtime/towns/settlement-reach.js`: Which kinds of a house kit a settlement's block is built in, kept in, or let go of, by how far it is from the viewer: the choices of a quarter's stream (`createQuarterStream`), apart from what draws them.
- `runtime/towns/stall-notes.js`: Worker-safe ledger of market-stall placements `[x, y, z, yaw]` recorded while a town or region pass builds stalls in a kit frame.
