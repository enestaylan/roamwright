# Contributing to Roamwright

Use the [issue tracker](https://github.com/enestaylan/roamwright/issues) for bugs and feature requests. For a rendering bug, a seed, a short reproduction and the Roamwright, Three.js and browser versions help other contributors recreate the scene. Send security-sensitive reports through [GitHub Security Advisories](https://github.com/enestaylan/roamwright/security/advisories/new).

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
| `make lint`                                  | Verifies that `math/` and `runtime/` stay free of `three` and that no modules import one another in a cycle, checks formatting, and runs Ruff and ESLint.                                                                                                                                                                                                                     |
| `make test` (`npm test`)                     | Seeded generation, geometry buffers, player motion and worker/runtime behavior.                                                                                                                                                                                                                                                                                               |
| `make browser-test` (`npm run test:browser`) | GPU batching, post-processing, and every example rendered with two seeds in Chromium, on the GPU through Metal on a Mac (`BROWSER_TEST_GL=swiftshader` for software) and four pages at once (`BROWSER_TEST_WORKERS`). `BROWSER_TEST_SINCE=<revision>` runs only the pages the files changed since then reach. Set `CHROMIUM_EXECUTABLE` to use an existing Chrome executable. |
| `make package-test` (`npm run test:package`) | Packs the working tree, installs the tarball and the selected Three.js revision into a temporary project, and builds geometry through public imports.                                                                                                                                                                                                                         |
| `make check`                                 | Runs `make lint`, `make test`, `make package-test`, and `npm pack --dry-run`.                                                                                                                                                                                                                                                                                                 |
| `make serve` (`npm run demo`)                | Starts the local server and prints an address for each [example](README.md#examples).                                                                                                                                                                                                                                                                                         |

Tests run on the maintainer's machine, not in CI: `make check` and `make browser-test` run before every merge and release, and each runs once per clean source tree (a pass on the same tree is not repeated; `ONCE=0` reruns). Roamwright supports only the latest Three.js release (0.187.0). When Three.js releases, the peer dependency and the development dependency move to it together, and downstream worlds update with them.

Run `npm run docs` to generate the API reference in `build/docs/`. Preview it with `python3 -m http.server --directory build/docs`. TypeDoc reads the public JavaScript modules and their source comments. Document caller-visible behavior, units and return values next to the declarations.

Every push to `main` runs `.github/workflows/pages.yml`, which generates and deploys the [API reference](https://enestaylan.github.io/roamwright/docs/) alongside the [live examples](https://enestaylan.github.io/roamwright/) from this repository. The site serves the locked Three.js build alongside the example modules.

## Prepare a pull request

- Keep application content in the consumer. Pass in the seed, terrain function, camera, materials or callbacks a reusable module needs.
- Show new public behavior with a focused test or a small example. For rendering changes, compare the same scene before and after and record draw counts. For motion or geometry, compare deterministic state or buffers.
- Update the README for public API changes. For a new Three.js revision, update the peer range, lockfile and compatibility notes together.
- Include the source and license of adapted components in `licenses/`. Review `npm pack --dry-run` when changing the published file list.

## Maintainer releases

Push tested changes as they are ready. Batch routine GitHub and npm releases into at most one per day. Check the latest registry version, its publication date and the commits since its tag before preparing a release. To try development code between releases, install a local tarball in a separate consumer checkout or pin a full Git commit SHA.

1. Choose an unused semantic version. Update the manifest and lockfile together with `npm version --no-git-tag-version patch` (or use `minor` or `major`).
2. Run the compatibility checks above, inspect `npm pack --dry-run`, and exercise the changed path in a consumer.
3. Commit on top of current `main`, create an annotated `v<version>` tag, and push the commit and tag atomically.
4. From the tagged checkout, run `npm pack`. Create the GitHub release with that tarball attached and publish the same tarball using `npm publish ./<tarball>.tgz --access public`.
5. Verify the release and the exact version's registry integrity with `npm view roamwright@<version> dist.integrity`. In a clean consumer, install that version and exercise the changed path.
