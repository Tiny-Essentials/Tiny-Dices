# Working on Tiny Dices

Tiny Dices is an English-language JavaScript library for numeric and text dice.
One class, `TinyDices`, supports headless rolls, CSS cubes and transparent Canvas
rendering. Start with [docs/README.md](docs/README.md) for the API guides and
[docs/runtime.md](docs/runtime.md) for the short integration guide.

Follow [SECURITY.md](SECURITY.md) for private vulnerability reporting. Keep this policy at the repository root, outside `dist/`.

## Changelog layout

For version `MAJOR.MINOR.0`, use `changelog/MAJOR/MINOR.md`. For example,
update [changelog/2/0.md](changelog/2/0.md) for v2.0.0 and use
`changelog/2/1.md` for v2.1.0. Do not create an extra directory and
`0.md` file for the zero patch number.

Check for an existing release entry before creating a file. Edit it in
place in English and preserve its Markdown style. Leave historical 1.x
paths intact.

## Find the code

See the [module map](docs/dev.md#module-map) for the generated vendor paths
and their roles in parsing, validation and rendering.

| Task | Start here | Related checks |
| --- | --- | --- |
| Options, parsing, results, skins and lifecycle | `src/index.mjs` | `test/index.mjs` |
| Canvas capability probe, projection, motion and labels | `src/canvas.mjs` | `test/checks.html` |
| Model packs, face geometry and rounded cube outline | `src/dieModels.mjs`, `src/dieSurface.mjs` | `test/models.mjs` |
| Animated images and resource cleanup | `src/faceImage.mjs` | `test/checks.html` |
| Shared layout and CSS cube animation | `src/index.scss` | `test/checks.html` |
| Browser playground | `test/canvas.html`, `test/lab.mjs`, `test/lab.css` | `test/server.mjs` |
| Module formats and browser global | `package.json`, `tsconfig.json`, `rollup.config.mjs`, `src/build.mjs`, `webpack.config.mjs` | `test/index.cjs`, `test/index.js`, `test/package.mjs` |
| Distribution guides and API index | `scripts/build-docs.mjs`, `docs/runtime.md` | `test/distribution.mjs` |

## After editing files

Only the Tiny Essentials scripts may manage JSDoc `@since` tags and Markdown
release markers. Never add, edit or remove them manually. When writing a new
JSDoc block or guide, leave the release information for the appropriate
script below. If a generated version appears incorrect, investigate the Git
history and report any unresolved discrepancy.

Run the commands that apply to each batch of edits in the order below.
If a change touches both source modules and guides, run both release tag
commands before rebuilding.

1. After editing `.mjs` files under `src/`, run `npm run check-since:fix`
   before generating declarations. It uses Git history to fill in missing
   JSDoc `@since` tags on symbols and class members. If it skips a symbol
   because it lacks a JSDoc block, document the symbol and rerun the command.
2. After adding or editing `.md` or `.markdown` guides under `docs/`, run
   `npm run check-since:fix:docs` before building the guides. It adds a
   missing first-release marker below each guide title. Root files such as
   `AGENTS.md` and changelog entries are outside this scan.
3. When adding, renaming or removing package entry points or changing their
   target paths, edit `scripts/exports.json` first. Run `npm run sync-exports`
   to regenerate `package.json#exports` before building. Review both files
   together to confirm the intended import, require and type paths.
4. After changing the export map, module formats or build output paths,
   run `npm run build` followed by `npm run check-exports` before testing or
   packing. This checks that the two maps agree and every declared target
   exists on disk. Repeat this check before publishing.

Both release tag commands scan their entire directory. Append `-- --dry-run`
to preview changes. Review the diff for unrelated edits and verify inferred
versions against release history, especially for renamed files or symbols.
The source scan includes generated `src/tiny-modules/` files. Leave those
files out of commits.

## Build and verify

Use Node.js 24 and npm with the committed lockfile. From a fresh checkout run
`npm ci`, `npm run build`, then `npm test`. Tests import the generated files.
The full build first uses Tiny Essentials to populate the ignored
`src/tiny-modules` directory. Change the dependency or the `build:essentials`
recipe for vendor updates. Local edits to generated vendor files disappear on rebuild.

- After initial setup, `npm run build:js` checks JS and JSDoc with TypeScript,
  emits ESM and declarations, builds CommonJS and the browser bundle, and
  refreshes distribution documentation. Use `npm run build:css` for Sass.
- `npm run build:docs` refreshes guides from an existing JS build.
  Edit tracked sources. The ignored `dist/` tree is generated.
- Run `npm run serve` and open http://127.0.0.1:8453/ for the playground or
  http://127.0.0.1:8453/test/checks.html for browser checks. Set PORT to change
  the port. Browser checks run separately from `npm test`.
- Use `npm pack --dry-run` to inspect the shipping files without publishing.

## Follow a roll

1. `parseRollConfig` handles lists. `parseExpression` delegates notation to
   TinySimpleDice. `rollExpression` samples once and applies modifiers to the
   same values that reach the renderer. Preserve the expression limit of 1,000 dice.
2. `roll` and `rollExpression` replace a batch. `rollDice`, `rollDices` and
   `rollText` append. Text rolls use one-based slots internally and expose
   a zero-based index. Test both headless and rendered results.
3. `#renderRoll` returns synchronously. With a DOM, `insertDiceElement`
   delegates to the custom callback or the built-in generator in
   `#insertCreateCube`. Model filters affect geometry only. CSS stays cubic.
4. `replaceDice` hands off motion by position before disposal. Preserve the
   front-facing resting pose, the peak-speed visual reveal, early stop and
   infinite spins. Check repeated rolls, renderer switches and cleanup when
   modifying animation or shared image subscriptions.

Keep code comments, documentation and playground text in English. Document
public changes in JSDoc and the integration examples. Check the emitted
`dist/index.d.mts` and add coverage for any new behavior.
