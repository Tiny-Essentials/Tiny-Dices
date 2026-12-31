# Custom renderers and development

> 🏷️ **Since v1.0.6**

[All guides](README.md)

## Module map

The public package exports the default `TinyDices` class. The following paths
are relative to `src/`. Use the package entry point in application code.

| File | Responsibility |
| --- | --- |
| `index.mjs` | Public class, options, roll orchestration, DOM lifecycle and JSDoc types |
| `build.mjs` | Named export used by Webpack to publish `window.TinyDices` |
| `index.scss` | Shared dice layout, CSS cube faces, selection styles and keyframes |
| `canvas.mjs` | Capability detection, projection, spin controllers and pointer interaction |
| `dieModels.mjs` | Model packs, cached face geometry and vector rotation |
| `dieSurface.mjs` | Rounded outline of the Canvas cube |
| `faceImage.mjs` | Upload preparation, shared animation frames and native playback fallback |
| `tiny-modules/libs/math/TinySimpleDice.mjs` | Random rolls, expression parsing and modifier evaluation |
| `tiny-modules/libs/color/TinyColorValidator.mjs` | Color validation for skin properties |
| `tiny-modules/basics/objChecker.mjs` | Object checks used by element registration and the dice engine |

The build generates `tiny-modules/`, including its LICENSE, from Tiny Essentials.
Run `npm run build:essentials` to refresh those files. The package maps
ES modules to `dist/index.mjs`, CommonJS to `dist/index.cjs` and TypeScript
declarations to `dist/index.d.mts` and `dist/index.d.cts` respectively.
`scripts/build-docs.mjs` generates the CommonJS declaration from the ES module
class so both formats share the same instance and constructor types.

## Custom renderer contract

The second constructor argument accepts a synchronous callback that creates
a die. It takes precedence over the built-in [renderers](rendering.md).

```js
function createDie(result, max, canZero, rollInfinity, labels) {
  const cube = document.createElement('div');
  const sequence = [result];
  const stop = () => {
    cube.textContent = labels?.[result - 1] ?? String(result);
  };
  if (rollInfinity) cube.textContent = '…';
  else stop();
  return { cube, sequence, stop, stopTimeout: null, reRollDice: () => sequence };
}

const dice = new TinyDices(container, createDie);
const die = dice.rollText(['Hit', 'Miss'], true);
die.stop();
```

This minimal renderer displays one value. The callback controls its own
animation and timers. For text rolls, `result` is a one-based slot and
`labels` holds the strings. Keep the returned sequence numeric internally.
The library appends `cube` to the dice area.

## Manage the display

| API | Behavior |
| --- | --- |
| `insertDiceElement(result, max, canZero, rollInfinity, labels)` | Append a specified outcome to an HTML instance and return display controls. |
| `addCubeId()` | Return the current stacking counter, then increment it. |
| `addElement({ faces, container, wrapper })` | Register a DOM entry. Returns a boolean indicating success. |
| `replaceDice(render)` | Replace a batch and return the synchronous callback result. |
| `clearDiceArea()` | Remove dice, release active resources and reset the stacking counter. |
| `existsHtml()` | Check whether the instance holds an HTML element, even if detached from the document. |
| `destroy()` | Clear the area and detach the instance. Read `dice.destroyed` to check its status. |

The browser constructor adds the `tiny-dices-body` class to the supplied
host and appends a `.dice-area` element accessible as `dice.diceArea`.
Headless instances have a null dice area. The separate `dice.container`
field starts as null. If assigned, its contents are also cleared by
`destroy()`. Use a dedicated host because destruction empties the whole
host, including unrelated children. Headless calculations remain possible.

`insertDiceElement` requires an HTML host. If you supply `labels`, pass
`canZero = false`, one non-empty string per outcome, and a one-based
`result` in the range 1 through `max`.

`insertDiceElement` returns `sequence`, `stop`, `reRollDice`, `stopTimeout`
and an optional Canvas `spin` controller. The supplied result is already known.

```js
const display = dice.insertDiceElement(4, 6, false, true);
display.stop();
```

When registering an element manually, pass an array for `faces` and HTML
elements for both `container` and `wrapper`. An optional `dispose` callback
runs when the registered element is cleared or replaced.
For CSS faces, `faces` contains the six face elements. Canvas uses an empty
array. See [Appearance](custom.md) for updating a face, one die or all dice.

## Build from source

Run `npm ci` and `npm run build` from the repository root. The full build
generates the Tiny Essentials modules, compiles the JS and declarations,
builds the browser bundle, generates the runtime guides and compiles Sass.
Run `npm test` against the build. The [playground guide](playground.md)
covers browser tests. The [contributor guide](../AGENTS.md) maps source files
to their responsibilities.

## Release maintenance

Run `npm run check-since` to find missing JSDoc release tags in source
modules and class members. The Tiny Essentials binaries scan all `.mjs`
files under `src`, including generated files in `src/tiny-modules` when present.
Use `npm run check-since:fix` for source files and
`npm run check-since:fix:docs` for Markdown guides. Both use Git history.
To clear release tags, run `npm run remove-since` or
`npm run remove-since:docs`. Append `-- --dry-run` to preview edits.

Edit `scripts/exports.json` and run `npm run sync-exports` to update
`package.json`. After building, run `npm run check-exports` to verify
that the map is synchronized and all export targets exist.

## Exploring a deployed build

When only the distribution is available, start with `dist/llms.txt`. Its links
are relative to the deployed folder. Read `dist/README.md` for examples,
`dist/api.json` for versioned signatures and model packs, and
`dist/index.d.mts` for the complete types. The build generates these files
alongside the JavaScript modules. Deploy the entire folder to keep the links
working. If you host it under a subpath, link to its `llms.txt` from your
site index. The local playground serves this index at
[/dist/llms.txt](http://127.0.0.1:8453/dist/llms.txt).
