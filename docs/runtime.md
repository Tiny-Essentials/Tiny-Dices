# Tiny Dices runtime guide

> 🏷️ **Since v2.0.0**

Tiny Dices rolls tabletop dice with JavaScript. TinySimpleDice handles random
values, notation and arithmetic. TinyDices adds text outcomes, skins and
animated rendering. A DOM is optional.

## Load the library

With npm, use `import TinyDices from 'tiny-dices'` or
`const TinyDices = require('tiny-dices')`. For a standalone copy, keep the
module tree together and import the entry file relative to your application.

TypeScript with NodeNext resolution selects the matching declaration file.
In a `.cts` file, use `import TinyDices = require('tiny-dices');`.

```js
import TinyDices from './index.mjs';

const dice = new TinyDices({ maxValue: 6 });
const { dice: rolls, final, steps } = dice.rollExpression('2d6 + 3');
const encounter = dice.rollText(['Quiet', 'Quiet', 'Patrol', 'Ambush']);
console.log(rolls.map(die => die.result), final, steps, encounter.result);
```

For a classic browser script, serve these files from the same directory as
the page or adjust the two asset URLs. Both renderers use the stylesheet.

```html
<link rel="stylesheet" href="./TinyDices.min.css">
<div id="dice"></div>
<script src="./TinyDices.min.js"></script>
<script>
  const dice = new window.TinyDices(document.getElementById('dice'), undefined, {
    renderer: 'auto',
    canvasPolyhedra: true
  });
  dice.roll('d6,d12,d20');
</script>
```

## Choose a method

| Goal | Example | Behavior |
| --- | --- | --- |
| Get a number | `dice.rollNumber(20)` | No rendering |
| Parse sizes | `dice.parseRollConfig('6,2d8')` | Returns `[6, 8, 8]` |
| Inspect notation | `dice.parseExpression('2d6 + 3')` | Returns sides, modifiers and expanded sizes |
| Replace the batch | `dice.roll([6, 20])` | Returns an array of dice |
| Apply arithmetic | `dice.rollExpression('2d6 + 3')` | Returns dice, final and steps |
| Append dice | `dice.rollDice(6)`, `dice.rollDices([8, 12])` | One die or an array |
| Append a text die | `dice.rollText(['Yes', 'No'])` | String result and zero-based index |
| Replay a text slot | `dice.rollText(['Yes', 'No'], false, 1)` | Selects No |
| Replace with a custom batch | `dice.replaceDice(() => dice.rollText(['Sun', 'Moon']))` | Returns the callback result |

Use `rollExpression` for totals. In a size list, a bare number represents a
die size. Repeated text entries increase their probability. Headless rolls
have an empty display sequence. The result is synchronous and readable
before any visual reveal.

## Roll now and render later

You can sample on a server and send the saved outcomes to a browser.
The same approach works locally with a headless instance.

```js
// Server
const engine = new TinyDices();
const labels = ['Quiet', 'Quiet', 'Patrol', 'Ambush'];
const saved = {
  value: engine.rollNumber(20, false),
  index: engine.rollText(labels).index,
  labels,
};
```

```js
// Browser, after receiving saved
const view = new TinyDices(document.getElementById('dice'));
view.insertDiceElement(saved.value, 20, false);
view.rollText(saved.labels, false, saved.index);
```

Both CSS and Canvas display the saved outcomes without sampling them again.
Use the original numeric range and preserve label order because the text
index counts from zero and distinguishes repeated labels.

## Register a custom Canvas model

Register a mesh on the instance that will draw it, then select its name
in `canvasModels`. Registration alone leaves the current selection intact.

```js
const dice = new TinyDices(document.getElementById('dice'), undefined, {
  renderer: 'canvas',
});
dice.registerCanvasModel('tetra', {
  vertices: [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]],
  faces: [[0, 1, 2], [0, 1, 3], [0, 2, 3], [1, 2, 3]],
});
dice.canvasModels = ['tetra', 6, 20];
dice.roll([4, 6]); // Tetrahedron and cube
dice.removeCanvasModel('tetra'); // Future rolls use [6, 20]
```

Use a closed convex solid. Each face lists zero-based XYZ vertex indices
in perimeter order. The first face displays the result. By default every
face carries a label. Set `labelCount` on the mesh to label only the first
N faces. Selection uses this count, with ties going to the first entry
in the filter. Numeric and text outcomes keep their original range.

## Rendering and lifetime

- The default renderer is `auto`. Inspect `dice.resolvedRenderer` for the
  chosen mode. CSS draws cubes. Canvas uses an alpha-enabled 2D context and
  projects 3D faces. WebGL is used for capability detection.
- Set `dice.canvasModels = TinyDices.canvasModelPacks.regular` to restrict
  shapes. Canvas selects the smallest allowed size that fits, falling back
  to the largest available. An empty list or `canvasPolyhedra = false` gives
  cubes. Model choice leaves the outcome range unchanged.
- Use `dice.bgSkin`, `dice.textSkin`, `dice.borderSkin` and `dice.setBgImg()`
  for appearance. Call `dice.updateDicesSkin()` to refresh existing dice.
- `autoResizeImages` defaults to true. Use `await dice.setBgImg(dataUrl)`
  or assign `dice.bgImg` and await `dice.bgImgReady`. Preparation starts at
  upload and survives clearing the dice area. CSS and Canvas reuse reduced
  textures. Unsupported or very large animations keep the original source.
- Drag a settled Canvas die with a mouse, pen or touch to inspect its
  other faces. Release to restore the result. Set `dice.canvasInteraction = false`
  to disable the gesture on current and future dice.
- Finite rolls default to 2,000 ms. Set `dice.stopTime` before rolling.
  Finite rolls reveal near peak speed. For an infinite spin, call
  `const die = dice.rollDice(20, false, true)` then `die.stop()`.
  Each die stops independently. Infinite spins ignore `stopTime` and have
  `stopTimeout === null`. Replacing or removing dice ends their animations.
  At rest, `die.sequence[0]` shows the outcome on a rendered die.
- For infinite Canvas rolls, `dice.canvasSpin` configures future spins.
  Use `die.spin?.set({ speed: 0.5, x: 90, y: -180, transitionMs: 300 })`
  for live changes. X and Y are signed degrees per second. Speed multiplies
  both rates. Zero pauses without revealing the outcome. Read `die.spin?.settings`
  for the target rates. A stopped or replaced controller rejects updates
  by returning false.
- `dice.clearDiceArea()` removes the current batch and releases its resources.
  Call `dice.destroy()` when disposing of the instance. This empties the host.
  Use a dedicated HTML element for the dice.
