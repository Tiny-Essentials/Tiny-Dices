# Custom renderers and development

[All guides](README.md)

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
| `existsHtml()` | Check whether the instance has an HTML container. |
| `destroy()` | Clear the area and detach the instance. Read `dice.destroyed` to check its status. |

`insertDiceElement` returns `sequence`, `stop`, `reRollDice`, `stopTimeout`
and an optional Canvas `spin` controller. The supplied result is already known.

```js
const display = dice.insertDiceElement(4, 6, false, true);
display.stop();
```

For CSS faces, `faces` contains the six face elements. Canvas uses an empty
array. See [Appearance](custom.md) for updating a face, one die or all dice.

## Build from source

Run `npm ci` and `npm run build` from the repository root. The full build
generates the Tiny Essentials modules, compiles the JS and declarations,
builds the browser bundle, generates the runtime guides and compiles Sass.
Run `npm test` against the build. The [playground guide](playground.md)
covers browser tests. The [contributor guide](../AGENTS.md) maps source files
to their responsibilities.

## Exploring a deployed build

When only the distribution is available, start with `dist/llms.txt`. Its links
are relative to the deployed folder. Read `dist/README.md` for examples,
`dist/api.json` for versioned signatures and model packs, and
`dist/index.d.mts` for the complete types. The build generates these files
alongside the JavaScript modules. Deploy the entire folder to keep the links
working. If you host it under a subpath, link to its `llms.txt` from your
site index. The local playground serves this index at
[/dist/llms.txt](http://127.0.0.1:8453/dist/llms.txt).
