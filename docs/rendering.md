# CSS and Canvas rendering

> 🏷️ **Since v2.0.0**

[All guides](README.md)

## Automatic renderer selection

```js
const dice = new TinyDices(container);
dice.roll('2d6');
console.log(dice.renderer); // 'auto'
console.log(dice.resolvedRenderer); // 'canvas' or 'css'
```

Automatic selection is the default. It checks for Canvas 2D, the required drawing and
animation APIs, and a WebGL context without a major performance caveat.
It rejects known software renderers and devices reporting fewer than two logical
processors or less than 2 GB of memory. Missing hardware hints are ignored.
This is a capability estimate. Browsers can hide hardware details, and a
successful WebGL probe does not guarantee GPU acceleration for Canvas 2D.

The first roll or read of `resolvedRenderer` caches the decision for the instance.
If the browser cannot allocate a die's 2D context, auto falls back to CSS.
Set `dice.renderer = 'auto'` again to repeat the check on the next use.
Explicit `'css'` and `'canvas'` skip detection.

## Transparent 3D Canvas

To draw one transparent canvas per die, load the usual
TinyDices stylesheet for layout and select the Canvas renderer.

```js
const dice = new TinyDices(container, undefined, { renderer: 'canvas' });
const [die] = dice.roll('d20', false, true);
setTimeout(() => die.stop(), 1500);
```

Set `dice.renderer = 'css'` or `dice.renderer = 'canvas'` before the next roll.
Existing dice keep their renderer. A custom cube creation function takes precedence.

## Canvas models

Canvas supports 18 models by default.

| TinyDices.canvasModelPacks key | Numbered faces | Shape |
| --- | --- | --- |
| `coin` | 2 | Coin with an unnumbered rim |
| `prisms` | 3, 5, 7, 9 | Prisms with unnumbered caps |
| `regular` | 6, 8, 12, 20 | Rounded cube, octahedron, dodecahedron, icosahedron |
| `trapezohedra` | 10, 14, 16, 18 | Trapezohedra with kite-shaped faces |
| `faceted` | 24, 30, 50, 60, 100 | Faceted solids, including a sphere with 100 flat faces |
| `all` | All 18 sizes in ascending order | All shapes |

Pass a read-only array directly to `canvasModels` or combine groups with spread syntax.

```js
const packs = TinyDices.canvasModelPacks;
const dice = new TinyDices(container, undefined, {
  renderer: 'canvas',
  canvasModels: packs.regular,
});
dice.roll([...packs.regular]);
dice.canvasModels = [...packs.coin, ...packs.prisms];
dice.roll('d2,d3,d5,d7,d9');
dice.canvasModels = packs.all;
dice.roll([...packs.all]);
```

The geometry is visual. TinySimpleDice determines the result. Canvas does
not simulate internal weights. By default, a d4 uses the D5 prism and a d1000
uses the D100 sphere with labels drawn from 1 to 1000.

```js
const dice = new TinyDices(container, undefined, {
  renderer: 'canvas',
  canvasPolyhedra: true,
  canvasModels: [8, 12, 20],
});
dice.roll('d6,d8,d10,d100'); // D8, D8, D12, D20
```

The setter removes duplicates and stores a frozen array in ascending order.
Unsupported sizes throw a TypeError. Omit `6` from `canvasModels` to exclude the cube, even for d6 and smaller dice.
Canvas picks the smallest allowed model that fits, or the
largest allowed model when none fits. Omit `canvasModels` or set it to
`undefined` to allow all 18 models. Set `dice.canvasModels = []` or
`dice.canvasPolyhedra = false` for cubes only. Changes apply to the next roll,
including when Auto selects Canvas. CSS always uses cubes.

The returned `sequence` has one entry per numbered face. Labels repeat when
there are more faces than possible values. In the playground, choose **Roll → Roll all 18** or expand
**Roll a group or individual model**. These shortcuts switch to Canvas,
enable polyhedra and set the model filter for subsequent rolls. Change the
filter under **Appearance → Allowed Canvas models**.

Canvas uses the same numeric labels as CSS.
It lightly shades angled faces during rotation and clears the transparent
background every frame. It uses the screen pixel ratio for sharp text. The front
face shows the result when the die stops. Use `updateDicesSkin()` after changing
colors, gradients, borders or face images. Canvas approximates CSS borders and gradients.
Use `clearDiceArea()` or `destroy()` to cancel active animations.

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

The renderer centers and scales the vertices automatically. Use finite
coordinates, planar convex faces and exactly two faces per edge. Either
winding direction works. Registration computes a snapshot, so editing the
input arrays later has no effect.

Use a unique nonnumeric name without surrounding whitespace. Different
instances can reuse names. To replace a mesh, remove it, register the
new geometry and select the name again. `removeCanvasModel(name)` returns
false for unknown names. Existing dice keep their geometry until disposal.
Setting `canvasModels` to `undefined` restores the built-in pack and keeps
registrations available. CSS always draws cubes.

## Inspecting a Canvas die

After a roll stops, press and drag a die with a mouse, finger or pen to
inspect the other faces. Release anywhere to return to the winning face.
Inspection preserves every label, including text outcomes. It also works
when Auto selects Canvas. CSS dice and active spins ignore this gesture.

```js
const dice = new TinyDices(container, undefined, {
  renderer: 'canvas',
  canvasInteraction: true, // default
});
dice.roll('d6,d20');
```

Set `dice.canvasInteraction = false` to disable dragging immediately, including
on existing dice. Cancelling the gesture or switching windows also returns
the die to its original orientation. With reduced motion enabled, the return
is immediate. The playground switch is under **Appearance → Drag Canvas dice to inspect**.

See [Animation controls](animation.md) for continuous spins and
[Appearance](custom.md) for transparent faces and animated textures.
