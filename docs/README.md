# Tiny Dices documentation

> 🏷️ **Since v1.0.6**

[Project overview](../README.md) · [Runtime guide](runtime.md) · [Security policy](../SECURITY.md)

## Guides

| Task | Guide |
| --- | --- |
| Roll numeric or text dice, parse notation and calculate totals | [Rolling dice](roll.md) |
| Choose CSS or Canvas, filter 3D models and inspect faces | [Rendering](rendering.md) |
| Change spin speed, reverse axes, pause and stop individual dice | [Animation](animation.md) |
| Style dice, upload animated images and refresh skins | [Appearance](custom.md) |
| Compare renderers, try presets and run browser checks | [Playground](playground.md) |
| Write a custom renderer, manage the DOM or build the package | [Development](dev.md) |

## Quick start

Install the package with `npm install tiny-dices`. Use the default export
with ES modules or `const TinyDices = require('tiny-dices')` with CommonJS.

TypeScript with NodeNext resolution selects the matching declaration file.
In a `.cts` file, use `import TinyDices = require('tiny-dices');`.

```js
import TinyDices from 'tiny-dices';

const dice = new TinyDices({ maxValue: 20 });
console.log(dice.rollNumber());
console.log(dice.rollExpression('2d6 + 3').final);
```

### Browser

Copy `TinyDices.min.js` and `TinyDices.min.css` from the package's `dist/`
directory into your site's assets. Adjust the URLs to match your deployment.
Both built-in renderers use the stylesheet.

```html
<link rel="stylesheet" href="./assets/TinyDices.min.css">
<div id="dice"></div>
<script src="./assets/TinyDices.min.js"></script>
<script>
  const container = document.getElementById('dice');
  const dice = new TinyDices(container);
  dice.roll('d6,d12,d20');
</script>
```

## Constructor options

Use `new TinyDices(options)` for headless rolls. For a browser container,
pass `new TinyDices(container, undefined, options)`. The second argument
accepts a [custom renderer](dev.md#custom-renderer-contract).

| Option | Default | Purpose |
| --- | --- | --- |
| `maxValue` | `0` | Inclusive maximum when no die size is supplied |
| `allowZero` | `false` | Include zero among possible outcomes |
| `renderer` | `'auto'` | Choose automatically or request `'css'` or `'canvas'` |
| `canvasPolyhedra` | `true` | Enable model selection |
| `canvasModels` | All 18 | Restrict the available shapes |
| `canvasInteraction` | `true` | Drag a stopped Canvas die to inspect other faces |
| `canvasSpin` | Random axis rates, 1× speed, 180 ms transition | Configure infinite Canvas spins |
| `autoResizeImages` | `true` | Prepare oversized skin textures at upload |

These options are also instance properties. Set `dice.stopTime` and the
[skin properties](custom.md) on the instance after construction. For the
source layout and generated entry points, see the [module map](dev.md#module-map).
