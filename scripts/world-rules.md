# AGENTS.md

The rules for every person and agent who works on this world.

**This is a world on [Roamwright](https://github.com/enestaylan/roamwright), and nothing more.** The engine is generic: many worlds share it. This folder holds what only this world has: its data, its words, its colors, and the few lines that hand them to the engine.

## The order of work

1. **Look in the catalogue first:** `node_modules/roamwright/docs/catalogue/README.md` lists what there is, each by what you need it for. `docs/make-a-world.md` beside it is the guide.
2. **Take a thing whole,** with nothing passed: the defaults are the best look.
3. **Else by its options:** size, age, wear, colors, seed ([what the data may hold](node_modules/roamwright/docs/catalogue/lists.md)).
4. **Else with one part swapped:** another roof on the house, another hand on the person.
5. **Else as parts for a new kind,** told once with `defineKind` and then named wherever it stands.
6. **What is still missing, and another world could use too, belongs in the engine:** ask for it there, or build it there. Never here, not even for now.

## What stands here

- **Data** says what stands where, how large, in which colors, under which name. Values only, in metres and radians; Y is up, north is `-z`, a color is `0xrrggbb`.
- **A recipe** takes data and calls the engine's parts. A comment says what the place is and why it is so.
- **Thin adapters** give the engine this world's words, keys and seed.
- **No shape, mesh, material, shader, movement or camera made by hand,** no copy of one of the engine's modules, and nothing taken from the inside of one: only what the catalogue names.
- **No downloaded models, textures or sounds:** everything is made in code.

## How it is found

- **A page for each place people look for** (`pages.js`, written by `scripts/place-pages.mjs`): its own title of at most 65 letters and description of at most 160, true words, a picture from the world, and the way in at that spot. In English; a place's local name stands beside it as a name.
- Nothing is told there that the world does not hold: a building is called open only when one can walk in.

## How it looks

- **Realistic and natural, nothing sharp or geometric:** worn edges, smooth curves, rolling ground, no facets on leaves or people.
- **No place is the end of the world:** at least 100 m of true surroundings on every side of what one comes to see, then a far background.

## Code

- Each module opens with a comment that says what it is for. Names are words; comments say why.
- One job a module. Nothing is written twice; a look or a thing used twice stands in a table.
- A fault in how something looks, moves or loads is mended in the engine, where every world gains, never by a correction here.

## Before every commit

1. `npx roamwright check`: the shape of this world, code any world could use, levels, readable code. It says what to use instead. Its lists, where there are any, only shrink.
2. `npm start`, and look at what you changed in the browser, near and far, by day and by night. `npx roamwright tool shot <name>` takes the still without a hand, and `npx roamwright tool` lists the other ready tools.
3. `npx roamwright build` before a publish. It writes `site/`: upload that, and never edit it.
