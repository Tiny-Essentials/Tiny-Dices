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

# 🎲 Tiny Dices

Roll dice in JavaScript for tabletop RPGs, browser games and simulations.
Evaluate expressions such as `2d6 + 3`, roll custom text outcomes or animate
a set of dice with CSS cubes and 18 Canvas models.

[Documentation](docs/README.md) · [Playground setup](docs/playground.md) · [Security policy](SECURITY.md)

## Install

```sh
npm install tiny-dices
```

## Roll your first dice

```js
import TinyDices from 'tiny-dices';

const dice = new TinyDices();
const { dice: rolls, final } = dice.rollExpression('2d6 + 3');

console.log(rolls.map(die => die.result), final);
console.log(dice.rollText(['Hit', 'Miss']).result);
```

For animated dice, load the [browser assets](docs/README.md#browser) and
pass an HTML container to the constructor.

```js
const board = new TinyDices(document.getElementById('dice'));
board.roll('d6,d12,d20');
```

## Explore

- [Rolls and expressions](docs/roll.md) — numeric dice, text labels and modifiers
- [3D rendering](docs/rendering.md) — model packs, automatic selection and touch controls
- [Animation](docs/animation.md) — infinite spins, live speed changes and manual stops
- [Appearance](docs/custom.md) — colors, transparency and animated skins
- [Development](docs/dev.md) — custom renderers, builds and distribution files

For agents, start with the [repository index](llms.txt) or the [contributor guide](AGENTS.md).

## Credits and license

Tiny Dices began as a custom dice application for Pony Driland. Yasmin Seidel
(JasminDreasond) created the library with help from ChatGPT and the open-source
community. The library is licensed under [GPL-3.0-only](LICENSE).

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
