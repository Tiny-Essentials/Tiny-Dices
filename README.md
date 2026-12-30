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
    <a href="https://nodei.co/npm/tiny-dices/"><img src="https://nodei.co/npm/tiny-dices.png?downloads=true&stars=true" alt="npm package information" /></a>
</p>
</div>

# 🎲 Tiny Dices

Roll dice in JavaScript for tabletop RPGs, browser games and simulations.
Evaluate expressions such as `2d6 + 3`, roll custom text outcomes or animate
a set of dice with CSS cubes and 18 Canvas models.

[Documentation](docs/README.md) · [Playground setup](docs/playground.md) · [Security policy](SECURITY.md)

## Install

```sh
npm install tiny-dices
```

## First roll in Node.js

Save this as `roll.mjs` and run `node roll.mjs`. With no HTML container,
Tiny Dices runs without a browser. The same code works in a game server,
a simulation or a browser app that draws its own interface.

```js
import TinyDices from 'tiny-dices';

const dice = new TinyDices();
const attack = dice.rollExpression('2d6 + 3');
const rolls = attack.dice.map(die => die.result);

console.log(rolls, attack.final); // For example, [4, 2] and 9
console.log(attack.steps);        // How the expression was evaluated
```

CommonJS applications can use `const TinyDices = require('tiny-dices')`.
The package includes TypeScript declarations for both module formats.

## Choose a roll

TinySimpleDice handles numeric rolls, notation and arithmetic. Tiny Dices
adds text outcomes and optional 3D animation. Use a list when each die
matters individually and an expression when the game needs a total.

| Game action | Call | Read the outcome |
| --- | --- | --- |
| Pick a number from 1 to 20 | `dice.rollNumber(20)` | The returned number |
| Roll three different dice | `dice.roll('d6,d12,d20')` | Each die's `result` |
| Add a damage bonus | `dice.rollExpression('2d6 + 3')` | `final` includes the bonus |
| Draw an encounter | `dice.rollText(['Quiet', 'Quiet', 'Patrol'])` | `result` gives the label and `index` identifies the slot |

Each text slot has equal probability. In the encounter above, two of
the three slots give `Quiet`. On a board, `roll()` and `rollExpression()`
replace the previous dice. Use `rollDice()`, `rollDices()` or `rollText()`
to add dice alongside the current ones.

## Try an animated d20 in a browser

Copy `TinyDices.min.js` and `TinyDices.min.css` from
`node_modules/tiny-dices/dist/` into an `assets/` folder beside `index.html`.
Save the following as `index.html` and open it in a browser. Both renderers
use the stylesheet.

```html
<!doctype html>
<html lang="en">
<title>Roll a d20</title>
<link rel="stylesheet" href="./assets/TinyDices.min.css">
<button id="roll">Roll d20</button>
<button id="stop" disabled>Stop</button>
<output id="result" aria-live="polite"></output>
<div id="dice"></div>
<script src="./assets/TinyDices.min.js"></script>
<script>
  const board = new TinyDices(document.getElementById('dice'));
  const roll = document.getElementById('roll');
  const stopButton = document.getElementById('stop');
  const result = document.getElementById('result');
  let die;

  roll.onclick = () => {
    [die] = board.roll('d20', false, true);
    result.textContent = 'Rolling…';
    stopButton.disabled = false;
  };

  stopButton.onclick = () => {
    die.stop();
    result.textContent = die.result;
    stopButton.disabled = true;
  };
</script>
</html>
```

The third argument keeps the die spinning until `stop()`. For a timed
roll, use `board.roll('d20')`. The default duration is two seconds.
The library picks `result` immediately, so the example waits for the
player to press **Stop** before displaying it.

By default, `renderer: 'auto'` checks device capabilities and falls back
to CSS cubes when the Canvas requirements aren't met. To choose a renderer,
pass `{ renderer: 'canvas' }` or `{ renderer: 'css' }` as the third constructor
argument, with `undefined` as the second. Canvas supports transparent
backgrounds, 18 models and dragging a resting die to inspect its faces.

## Run the playground locally

From a checkout of this repository, use Node.js 24 and npm.

```sh
npm ci
npm run build
npm run serve
```

Open [the playground](http://127.0.0.1:8453/) to compare renderers, try
expressions, upload skins and adjust a spin. The [browser checks](http://127.0.0.1:8453/test/checks.html)
exercise the rendered dice. Run `npm test` after building to check the Node.js
API and package contents.

## Explore

- [Rolls and expressions](docs/roll.md) — numeric dice, text labels and modifiers
- [3D rendering](docs/rendering.md) — model packs, automatic selection and touch controls
- [Animation](docs/animation.md) — infinite spins, live speed changes and manual stops
- [Appearance](docs/custom.md) — colors, transparency and animated skins
- [Development](docs/dev.md) — custom renderers, builds and distribution files

For agents, start with the [repository index](llms.txt) or the [contributor guide](AGENTS.md).

### Credits

This project was created by **Yasmin Seidel (JasminDreasond)** with some **extra help** from **ChatGPT**. Tiny thanks to everyone contributing to the open-source community!

---

### License

This project is licensed under the GPL-3.0 License – feel free to use and customize it for your own projects!

---

## Back to Tiny Essentials

Did you like this module? It’s part of the **Tiny Essentials** collection — a set of minimal yet powerful tools to make development easier.
[Click here to explore more Tiny Essentials modules](https://github.com/Tiny-Essentials/Tiny-Essentials)

---

<div align="center">
<a href="./img/icons/"><img src="./img/icons/69d958d1-381f-43f9-aee5-d9ffaff3b546.png" height="300" /></a>
<br/>
Made with tiny love!
</div>
