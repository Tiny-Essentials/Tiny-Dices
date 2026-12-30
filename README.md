<div align="center">
<img src="./img/tiny-dices.jpg" alt="banner" />
<p>
    <a href="https://discord.gg/TgHdvJd"><img src="https://img.shields.io/discord/413193536188579841?color=7289da&logo=discord&logoColor=white" alt="Discord server" /></a>
    <a href="https://www.npmjs.com/package/tiny-dices"><img src="https://img.shields.io/npm/v/tiny-dices.svg?maxAge=3600" alt="NPM version" /></a>
    <a href="https://www.npmjs.com/package/tiny-dices"><img src="https://img.shields.io/npm/dt/tiny-dices.svg?maxAge=3600" alt="NPM downloads" /></a>
    <a href="https://www.patreon.com/JasminDreasond"><img src="https://img.shields.io/badge/donate-patreon-F96854.svg?logo=patreon" alt="Patreon" /></a>
    <a href="https://ko-fi.com/jasmindreasond"><img src="https://img.shields.io/badge/donate-ko%20fi-29ABE0.svg?logo=ko-fi" alt="Ko-Fi" /></a>
</p>
<p>
    <a href="https://nodei.co/npm/tiny-dices/"><img src="https://nodei.co/npm/tiny-dices.png?downloads=true&stars=true" alt="npm installnfo" /></a>
</p>
</div>

# 🎲 Tiny Dices - Fun 3D Dice Rolling with JavaScript

[Agent guide](AGENTS.md) · [Repository index](llms.txt) · [Runtime guide](docs/runtime.md) · [Security policy](SECURITY.md)

Welcome to **Tiny Dices**! This JavaScript library is here to bring an extra layer of fun and magic to your dice-rolling experience. ✨ Whether you're rolling for your favorite tabletop RPG or just need some virtual dice to shake things up, TinyDices makes it all possible with style!

### Exploring a deployed build

When only the distribution is available, start with `dist/llms.txt`. Its links
are relative to the deployed folder. Read `dist/README.md` for examples,
`dist/api.json` for versioned signatures and model packs, and
`dist/index.d.mts` for the complete types. The build generates these files
alongside the JavaScript modules. Deploy the entire folder to keep the links
working. If you host it under a subpath, link to its `llms.txt` from your
site index. The local playground serves this index at
[/dist/llms.txt](http://127.0.0.1:8453/dist/llms.txt).

### Inspiration ✨

This project was initially a custom dice application from Pony Driland repository. The tiny dice eventually evolved during the development that resulted in this project that is now published by the same creator of the Pony Driland repository.

### Features 🌟

- **Roll any number of dice** – from a single die to a whole set of them! 🎲
- **Customizable max values** – set different max values for each die. 🌈
- **Spinning animation** – your dice can spin infinitely or stop after a cool animation. 🔄
- **3D dice** – roll cubes or let Canvas choose a polyhedron for each die. 🎭
- **Zero-inclusive rolls** – make 0 a valid result if you need it! (Optional) 🥳

### Build 📦

Before you start rolling the dice, let's get everything set up! After installing the project dependencies, it is **mandatory** to run the build command so the module works perfectly:

```bash
npm install
npm run build:essentials
```

### How to Use 🌟

1. **Create a Dice Instance:**

   ```js
   const container = document.getElementById('myDice');
   const dice = new TinyDices(container);
   ```

2. **Roll Some Dice:**

  - 🎲 Roll 3 six-sided dice:

    ```js
    dice.roll('7,7,7'); // Rolls 3d7 🎲🎲🎲
    ```

  - 🎯 Roll a mix of dice:

    ```js
    dice.roll('6,12,20'); // Rolls d6, d12, and d20 🔢🎲
    ```

  - 🔄 Roll with infinite spinning animation:

    ```js
    dice.roll([10, 10], false, true); // Rolls 2d10 with infinite spin 🔄🎲
    ```

  - 🧮 Roll with values starting from 0:

    ```js
    dice.roll([10, 10], true); // Rolls 2d10 starting from 0 🥳🎲
    ```

  - 🧪 Roll a custom set of dice with zero and infinity:md-assets/tiny-crypto-suite.jpg

    ```js
    dice.roll([4, 8, 6], true, true); // Rolls d4, d8, and d6 from 0 with infinite spin ⚙️🎲
    ```

### RPG text dice

Pass one plain-text label per outcome to `rollText()`. Each entry has the same
chance, so the three Quiet entries below give Quiet a 50% chance.

```js
const encounters = ['Quiet', 'Quiet', 'Quiet', 'Tracks', 'Patrol', 'Ambush'];
const encounter = dice.rollText(encounters);
console.log(encounter.result, encounter.index); // Label and zero-based slot

// Append a second die and spin until stopped.
const coin = dice.rollText(['Heads', 'Tails'], true);
coin.stop();
console.log(coin.sequence[0]); // Winning label

// Replace the current dice with a new text roll.
dice.replaceDice(() => dice.rollText(encounters));
```

Labels must be non-empty strings. Short labels work best on small faces.
The number of entries selects the Canvas model. CSS uses six visible labels.
The selected slot always comes from the full list, regardless of the model
or `allowZero`. Pass a zero-based third argument to replay a specific slot,
for example `dice.rollText(encounters, false, 5)` for Ambush.

The result is available immediately, including in headless mode. Read
`sequence` after stopping for the final display order. Headless dice have
no displayed faces. Custom renderers receive the labels as their fifth
argument and use one-based numeric slots internally.

In the playground choose **rollText · RPG labels** and separate labels with
commas or line breaks. **Browse examples → RPG text** includes an oracle,
a weighted encounter, damage types and a coin toss.

### Automatic renderer selection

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

### Transparent 3D Canvas

To draw one transparent canvas per die, load the usual
TinyDices stylesheet for layout and select the Canvas renderer.

```js
const dice = new TinyDices(container, undefined, { renderer: 'canvas' });
const [die] = dice.roll('d20', false, true);
setTimeout(() => die.stop(), 1500);
```

Set `dice.renderer = 'css'` or `dice.renderer = 'canvas'` before the next roll.
Existing dice keep their renderer. A custom cube creation function takes precedence.

### Canvas models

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
dice.roll(packs.regular);
dice.canvasModels = [...packs.coin, ...packs.prisms];
dice.roll('d2,d3,d5,d7,d9');
dice.canvasModels = packs.all;
dice.roll(packs.all);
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

Omit `6` from `canvasModels` to exclude the cube, even for d6 and smaller dice.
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

### Inspecting a Canvas die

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

### Stop a spin from your script

Keep the returned dice and call each die's `stop()` at the moment you choose.
With `rollInfinity` enabled, `stopTime` is ignored and `stopTimeout` is
`null`. The animation repeats until you stop, replace or remove the die.

```js
const [first, second] = dice.roll('d6,d20', false, true);
document.getElementById('stop-first').onclick = () => first.stop();
document.getElementById('stop-second').onclick = () => second.stop();
```

The third argument enables infinite spin for `roll`, `rollDice`, `rollDices`
and `rollExpression`. Use the second argument for `rollText(labels, true)`
and the fourth for `insertDiceElement(result, max, canZero, true)`.
For expressions, individual controls are in the returned `.dice` array.
These examples use the built-in CSS and Canvas renderers.

### Control an infinite Canvas spin

Set `canvasSpin` in the constructor or assign `dice.canvasSpin` for future
rolls. Each infinite Canvas die has its own `spin` controller. This includes
text dice and Auto when it chooses Canvas.

```js
const dice = new TinyDices(container, undefined, {
  renderer: 'canvas',
  canvasSpin: { x: 90, y: 240, speed: 1, transitionMs: 300 },
});
const [first, second] = dice.roll('d6,d20', false, true);

first.spin.set({ speed: 0.5 }); // Slow down this die only
second.spin.set({ x: 0, y: -180 }); // Reverse Y and stop rotating on X
```

| Setting | Default | Meaning |
| --- | --- | --- |
| `speed` | 1 | Non-negative multiplier for both axes. Zero pauses the spin. |
| `x`, `y` | Random per axis | Signed degrees per second before multiplication. Use zero to hold an axis. |
| `transitionMs` | 180 | Time to blend velocities on a change or restart. Zero applies the new rate immediately. |

A call to `spin.set()` changes only the supplied fields. Inspect the requested
rates in `spin.settings`. Pausing keeps the die in place without revealing its
result. Resume with `spin.set({ speed: 1 })`. Calling `die.stop()` ends the
spin and reveals the original result. Stopped or replaced controllers report
`spin.active === false` and return `false` from `set()`.

For code shared with CSS, headless or finite rolls, use optional chaining
such as `die.spin?.set({ speed: 2 })`. These rolls have no spin controller.

In the playground, choose **Spin controls → Try 3 infinite dice**. Select a
die to adjust it independently or leave **All active dice** selected. Use
**Stop next** to stop one die at a time. In Compare mode, stops apply to both
views while rate changes affect Canvas only.

### When the result appears

When a replacement die has the same number of sides as the previous die at that
position and the same model, CSS and Canvas keep all face values until peak speed. At that
point the front shows the new result and the other faces are randomized.
This also applies to consecutive rolls of the same result. Clearing the area
discards the previous faces.

The built-in CSS and Canvas renderers set the winning face near peak rotation
speed, halfway through a normal roll. A restarted Canvas roll uses the peak of
its adjusted motion. The faces stay fixed through deceleration. Stopping early
reveals the result immediately. Infinite spins wait for `stop()`.

The playground displays the total, history entry and roll JSON after the spin
ends. This is a visual effect. The API still returns the result synchronously,
so client code can read it before the animation ends.

### Restarting a Canvas roll

Call `roll()` or `rollExpression()` again while the dice spin. Each replacement
starts at the previous die's orientation and angular speed, matched by position
in the list. This also works when Auto selects Canvas. New positions start
normally. The latest roll controls the result and stop time.

```js
dice.roll('2d6', false, true);
setTimeout(() => dice.rollExpression('2d20 + 3'), 600);
```

For methods that normally append dice, use a synchronous batch to replace them
with the same transition.

```js
const rolls = dice.replaceDice(() => dice.rollDices([6, 12, 20]));
```

An explicit `stop()` still shows the result immediately. `clearDiceArea()` and
`destroy()` discard all motion. CSS keeps its original restart behavior.

### Automatic face image sizing

`autoResizeImages` defaults to `true` in CSS, Canvas and Auto. Each image
is centered and fitted proportionally to its texture. The face background
shows through any unused space. The model outline still clips the texture.

```js
const dice = new TinyDices(container, undefined, { autoResizeImages: true });
await dice.setBgImg(imageDataUrl);
dice.roll('d6,d12,d20');

// Restore the previous image mapping on the current dice.
dice.autoResizeImages = false;
dice.updateDicesSkin();
```

Assigning `dice.bgImg` or calling `dice.setBgImg()` starts preparation immediately,
even with an empty dice area. With property assignment, use `await dice.bgImgReady`
to wait for this upload. Rolls started earlier receive the skin when ready.

The model is unknown at upload, so the longest edge is capped at 102 CSS pixels
(the widest face texture) multiplied by the device pixel ratio. Smaller images
skip resampling. The original `bgImg` stays intact. CSS and Canvas reuse the
prepared frames across rolls and `clearDiceArea()`. Playback starts when a
die uses the skin. Replacing or removing the skin releases its cache once
no dice use it.

Oversized PNG and JPEG uploads use a single reduced texture. For animated
GIF, APNG and WebP uploads, browsers with compatible frame decoders prepare
the entire animation ahead of playback. External URLs, unsupported decoders
and animations above the 8,388,608-pixel decoded cache budget keep their
original source and use proportional display sizing.

Disable the option for legacy CSS tiling and square Canvas mapping. Try
**Appearance → Auto-resize face images** in the playground.

### Transparent faces and animated skins

The area around a Canvas die is always transparent. To make the face itself
transparent, set its fill to `transparent`. The number and border remain visible.
Use an RGBA color for a translucent fill.

```js
dice.bgSkin = 'transparent';
dice.bgImg = imageDataUrl; // Base64 GIF, WebP or APNG from FileReader
dice.updateDicesSkin(); // Also update dice already on screen
```

In the playground, open **Appearance**, enable **Transparent faces** and choose
a **Face image**. The image keeps its own frame timing and loop count after
`stop()`. Set `dice.bgImg = null` and call `dice.updateDicesSkin()` to remove it.

For animated data URLs, Canvas uses `ImageDecoder` where available. When the
browser cannot decode frames directly, native image elements follow the same
face transforms behind the canvas. In that mode, exporting the canvas alone
omits the animated layer. External animated URLs enabled with `setBgImg(url, true)`
also use native layers. Removing the last die using a skin releases its decoder.

### Interactive test lab

After building, run `npm run serve` and open [the test lab](http://127.0.0.1:8453/).
Set `PORT` to change the port. Choose **Auto** to see the detected renderer in the preview.
Choose CSS, Canvas or **Compare** to see the same
roll in both renderers. Secondary faces and rotation paths are randomized independently.
Use **Roll** for expressions, lists and individual methods, **Appearance** for
skins and images, and **API** for parser output, custom renderer checks and instance
lifecycle. The last 50 rolls are kept in memory until the page reloads.

Select **Browse examples** in the **Roll** tab to search the example library.
Choose **Edit** to load a preset or **Roll** to run it with the current renderer.
Presets set the method, zero policy, duration and spin mode. Try `((2d6|d8) + 3) * (d4 + 1), d20 - 2d10`
to see the chosen dice and both subtotals. Compare `2d6, 10, d4` in list
and expression modes to see how a bare number changes meaning. **Validation**
contains intentionally invalid inputs for testing error handling.

Press Enter to roll or Shift+Enter for a new line. Use **Edit** in **History**
to revisit a list or expression. **Simulator** samples 100, 1,000 or 10,000
rolls without changing the preview or history. The chart shows observed
frequencies for that sample.

Open the [browser test suite](http://127.0.0.1:8453/test/checks.html) to run the
built library in an isolated HTML frame. Keep the tab visible for animation checks.
Filter by group or renderer, set a seed and choose 1–500 rounds for generated
cases. The suite includes parser limits, independent arithmetic checks, CSS and
Canvas geometry, transparency, concurrent instances, renderer changes during
animation, cleanup and custom rendering hooks.

Expand a result to inspect its checks and replay link. **Retry failures** runs
only the failures from the last run. Export the JSON before starting a new run
to preserve the full report. A seed reproduces input and dice choices. Browser
timing, device pixel ratio and viewport can still affect rendering tests.

### Roll defaults

```js
const dice = new TinyDices({ maxValue: 20, allowZero: true });
dice.rollNumber(); // 0–20
dice.rollDice(6, false); // 1–6 for this roll only
dice.maxValue = 8;
dice.allowZero = false;
dice.roll(); // One d8
dice.rollExpression('2d6 + 1'); // Uses the expression sizes and the current zero policy

const animated = new TinyDices(container, undefined, { maxValue: 6, allowZero: true });
animated.roll();
```

The second constructor argument still accepts a custom cube renderer.
`maxValue` must be a non-negative integer and `allowZero` must be a boolean.
Defaults are 0 and false. With a zero maximum, `rollNumber()` returns 0 and
`roll()` without input clears the area. Explicit sizes and zero flags override
the defaults for that call only.

### Dice expressions

```js
dice.parseRollConfig('6, 2d8, D20'); // [6, 8, 8, 20]
dice.roll('2d6 + d4'); // Three animated dice

const { dice: rolls, final, steps } = dice.rollExpression('2d6 + 3, d8 * 2');
console.log(rolls.map((die) => die.result), final, steps);
```

`roll()` reads die sizes only. Each standalone number in its comma-separated list is a die size.
`rollExpression()` uses TinySimpleDice arithmetic, so standalone numbers are constants.
It sums the subtotals in `steps` and accepts the same `canZero` and `rollInfinity` flags as `roll()`.
For example, `(d6|d8) + 2` picks one die before rolling. At least one die is required.

`parseExpression()` returns grouped `sides`, resolved `modifiers` and expanded `perDieData`.
Each call resolves choices independently. Dice notation expands to at most 1,000 dice per call.
TinySimpleDice evaluates arithmetic with `Function`, so a browser policy blocking dynamic code
will prevent `rollExpression()` from evaluating totals.

### Customization 🎨

Feel free to customize the appearance of your dice with different skins:

- **Background Skin:** Set a cool background with solid colors like `'gray'`, `'blue'`, or `'green'`, or something magical! ✨
  ```js
  dice.setBgSkin('gray'); // Sets background skin to gray 🌫️
  ```

- **Text Skin:** Make your dice text stand out with solid color skins like `'red'`, `'yellow'`, or `'white'`! 🌟
  ```js
  dice.setTextSkin('red'); // Makes the text red 🔴
  ```

- **Border Skin:** Add a border effect to your dice with colors like `'black'`, `'orange'`, or `'purple'`! ✨
  ```js
  dice.setBorderSkin('2px solid black'); // Sets a black border ⚫
  ```

- **Get Current Skins:** Check what skins you're using right now:
  ```js
  dice.getBgSkin(); // Returns current background skin 🎨
  dice.getTextSkin(); // Returns current text skin 🖋️
  dice.getBorderSkin(); // Returns current border skin ⚡
  ```

---

### 💻 How It Works

Tiny Dices works by creating a customizable **3D die**. Every time you roll, the faces spin and reveal random numbers. 🎲✨

- **The front face** shows the result of your roll 🥳
- **The other faces** are randomized, creating a truly unique dice experience!

You can also customize the die's animation. Want it to spin forever? Or just do a quick 360? 🎡

---

### 🎨 Styles & Animations

Tiny Dices comes with cool animation effects and customizable styles. From **spin effects** to **face transformations**, the dice will roll in style. ✨

- **Spin it Infinite!**: Watch the dice spin forever for an endless feeling of anticipation! 🔄
- **Spin it Custom**: You can control how the dice rotate with custom animations. Rotate along different axes for the coolest effects! 🔮

---

### 🚨 Don't Forget

Remember to check out the **[Tiny Dices Docs](./docs/README.md)** for more detailed instructions and advanced features! 📝

---

### 📣 Credits

This project was created by **Yasmin Seidel (JasminDreasond)** with some **extra help** from **ChatGPT**. Tiny thanks to everyone contributing to the open-source community! 💖

---

### License 📜

This project is licensed under the GPL-3.0 License – feel free to use and customize it for your own projects! 🛠️

---

### 🚀 Let's roll those tiny dice! 🎲

---

## 🔙 Back to Tiny Essentials

Did you like this module? It’s part of the **Tiny Essentials** collection — a set of minimal yet powerful tools to make development easier.
👉 [Click here to explore more Tiny Essentials modules](https://github.com/Tiny-Essentials/Tiny-Essentials)

---

<div align="center">
<a href="./img/icons/"><img src="./img/icons/69d958d1-381f-43f9-aee5-d9ffaff3b546.png" height="300" /></a>
<br/>
Made with tiny love!
</div>