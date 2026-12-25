# Contributing to Roamwright

Use the [issue tracker](https://github.com/enestaylan/roamwright/issues) for bugs and feature requests. For a rendering bug, a seed, a short reproduction and the Roamwright, Three.js and browser versions help other contributors recreate the scene. Send security-sensitive reports through [GitHub Security Advisories](https://github.com/enestaylan/roamwright/security/advisories/new).

[How Roamwright is put together](docs/architecture.md) says where a thing belongs and which rules hold everywhere. Read it before a first change.

## Set up, format, and test

Use Node.js 24, npm, `uv` for the `.venv` formatting tools (`ruff`, `shfmt`), and Python 3 for the local HTTP server. From the repository root, run `make` (or the underlying `npm` scripts):

```sh
make deps
make format
make lint
make test
npx playwright install chromium
make browser-test
make package-test
```

| Command                                      | What it checks                                                                                                                                                                                                                                                                                                                                                                |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `make format`                                | Formats Python (`ruff`), Shell (`shfmt`), and JS/MJS, Markdown, HTML, CSS, YAML, and JSON (`prettier`). Enforced automatically by `.githooks/pre-commit`.                                                                                                                                                                                                                     |
| `make lint`                                  | Verifies that `math/` and `runtime/` stay free of `three` and that no modules import one another in a cycle, that the code can be read ([below](#code-somebody-else-can-read)), checks formatting, and runs Ruff and ESLint.                                                                                                                                                  |
| `make test` (`npm test`)                     | Seeded generation, geometry buffers, player motion and worker/runtime behavior.                                                                                                                                                                                                                                                                                               |
| `make runner-tests`                          | Tests the tools that queue, send and end runs (`scripts/runner-tests.txt`), once for the files they read. No part of `make check`: a release runs it when those files, the Makefile or the locked packages have changed since it last passed.                                                                                                                                 |
| `make docs-check`                            | Builds the API pages and refuses a warning: a link that leads nowhere, a parameter described that is not there. Once for the files it reads.                                                                                                                                                                                                                                  |
| `make browser-test` (`npm run test:browser`) | GPU batching, post-processing, and every example rendered with two seeds in Chromium, on the GPU through Metal on a Mac (`BROWSER_TEST_GL=swiftshader` for software) and four pages at once (`BROWSER_TEST_WORKERS`). `BROWSER_TEST_SINCE=<revision>` runs only the pages the files changed since then reach. Set `CHROMIUM_EXECUTABLE` to use an existing Chrome executable. |
| `npm run test:pages`                         | The examples as they are published (`scripts/stage-pages.mjs`: bundled, in a folder named by its contents), opened at a desk's and a phone's size, again from a browser that kept the version before, and with their files gone. Run it when the staging or the pages' opening changes.                                                                                       |
| `make package-test` (`npm run test:package`) | Packs the working tree, installs the tarball and the selected Three.js revision into a temporary project, and builds geometry through public imports.                                                                                                                                                                                                                         |
| `make check`                                 | Runs `make lint`, `make test`, `make docs-check`, `make package-test`, and `npm pack --dry-run`.                                                                                                                                                                                                                                                                              |
| `make serve` (`npm run demo`)                | Starts the local server and prints an address for each [example](README.md#examples).                                                                                                                                                                                                                                                                                         |

Tests run on the maintainer's machine, not in CI: `make check` and `make browser-test` run before every merge and release, and each runs once per clean source tree (a pass on the same tree is not repeated; `ONCE=0` reruns). Roamwright supports only the latest Three.js release (0.187.0). When Three.js releases, the peer dependency and the development dependency move to it together, and downstream worlds update with them.

Run `npm run docs` to generate the API reference in `build/docs/`. Preview it with `python3 -m http.server --directory build/docs`. TypeDoc reads the public JavaScript modules and their source comments. A link to something in another module names the module: `{@link geometry/land/heightfield!heightfieldSampler | heightfieldSampler}`. `make test` runs every `js` example of the README, `docs/` and the comments' `@example` parts.

Every push to `main` runs `.github/workflows/pages.yml`, which generates and deploys the [API reference](https://enestaylan.github.io/roamwright/docs/) alongside the [live examples](https://enestaylan.github.io/roamwright/) from this repository. The site serves the locked Three.js build alongside the example modules.

## Code somebody else can read

`make lint` runs `scripts/readable.mjs`, which asks this of every module:

- **It opens with what it is for**, in a comment with `@module`.
- **Every export has a comment** that says more than its name: what it gives, each parameter with its unit and its default, and what it returns.
- **Names are words.** One or two letters serve only for a few lines of arithmetic (`x`, `t`, `dx`), and an exported name or option holds no shorthand.
- **No more than five parameters in a row.** Beyond that, take one object of named options.

What was written before the check is counted, file by file, in `scripts/readable-counts.yaml`. A count may only fall. Do not edit the file: a release lowers it by itself. When the check refuses your change it names the lines and says what to write. `node scripts/readable.mjs <files>` shows all that is left in a file.

A comment that only repeats the name is refused as if it were missing. Write what somebody would ask: when do I take this, what does it cost, what does it not do?

A world can run the same check over its own folders, with a list of counts of its own (`LINT_READABLE`, `scripts/lint.sh`).

## Code that belongs here

What any world could use is built here, not in a world. `npx roamwright check` holds a world to it. Its `scripts/world-code.mjs` tells it when it has written such a piece: a module that names nothing of that world and takes none of its data, a function several of its modules share that does neither, or one that stands in several modules. What was there before the check stands in a list that may only shrink. `scripts/world-settings.mjs` finds the world's folders and names, and says what a world may tell of itself in its `roamwright.yaml`.

`scripts/world-shape.mjs` tells it how thin it is: each of its modules is data, a recipe over the engine's parts, an adapter, or none of these, and the shapes, meshes, materials, shaders and movements it still makes by hand are counted. That list, too, may only shrink.

## Prepare a pull request

- Keep application content in the consumer. Pass in the seed, terrain function, camera, materials or callbacks a reusable module needs.
- Show new public behavior with a focused test or a small example. For rendering changes, compare the same scene before and after and record draw counts. For motion or geometry, compare deterministic state or buffers.
- Update the README for public API changes. For a new Three.js revision, update the peer range, lockfile and compatibility notes together.
- Include the source and license of adapted components in `licenses/`. Review `npm pack --dry-run` when changing the published file list.

## Maintainer releases

Versions follow [semantic versioning](https://semver.org), and the release script decides the number from what changed since the last tag (`node scripts/release-kind.mjs`):

| Kind      | When                                                                                                                                          |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| **major** | Something a world may use is gone or renamed: a module's path, an exported name, a documented option; or the same name now does another thing |
| **minor** | Something was added and nothing is gone                                                                                                       |
| **patch** | Neither: the same names, mended or faster                                                                                                     |

The engine keeps no old names beside new ones, so a rename is a major release, not a deprecation. `BUMP=major` (or `minor`) raises the kind when a behaviour changed under the same names; nothing lowers it. The numbers mean this from 1.0.0 on.

1. Merge the tested work into `main` and run `make release` from the maintainer checkout. It runs the checks, sets the version, tags it, pushes the commit and the tag together and creates the GitHub release.
2. The tag's push publishes the release to npm (`.github/workflows/publish.yml`). A published tag is never moved, nor a version published twice.
3. In a consumer, pin the new version and exercise what changed.
