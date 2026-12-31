# Rolling dice and evaluating expressions

> 🏷️ **Since v1.0.6**

[All guides](README.md)

## Choose a method

The examples use a [TinyDices instance](README.md#quick-start). A container
enables rendering. All methods below also work without a DOM.

| Method | What it does | Return value |
| --- | --- | --- |
| `rollNumber(max, canZero)` | Sample a single number without drawing | Number |
| `rollDice(max, canZero, rollInfinity)` | Append one numeric die | Die |
| `rollDices(sizes, canZero, rollInfinity)` | Append a batch from an array | Array of dice |
| `roll(input, canZero, rollInfinity)` | Replace the batch using sizes or notation | Array of dice |
| `rollExpression(input, canZero, rollInfinity)` | Replace the batch and evaluate arithmetic | Object with `dice`, `final` and `steps` |
| `rollText(labels, rollInfinity, index)` | Append a text die or replay a slot | Text die |

`max` is inclusive. With a positive maximum, the range starts at 1 unless
`canZero` is true. Set `rollInfinity` to true to wait for a manual stop.

```js
const [first, second] = dice.roll([10, 10], false, true);
first.stop();
second.stop();
dice.roll([4, 8, 6], true); // Include zero on this roll
```

## Roll now and render later

For a numeric die, `rollNumber()` skips rendering even when the instance
has a container. Save the value and use the same maximum and zero setting
when you display it.

```js
const view = new TinyDices(document.getElementById('dice'));
const value = view.rollNumber(20, false);

setTimeout(() => {
  view.insertDiceElement(value, 20, false);
}, 5000);
```

For a text die, call `rollText()` on an instance without a container.
Save the zero-based `index` and pass it as the third argument on the
rendering instance. The second argument controls infinite spinning.

```js
const labels = ['Quiet', 'Quiet', 'Patrol', 'Ambush'];
const engine = new TinyDices();
const { result, index } = engine.rollText(labels);
console.log(result); // Available immediately

setTimeout(() => {
  view.rollText(labels, false, index);
}, 5000);
```

Keep the labels in the same order so the index identifies the original
slot even when labels repeat. Both examples append a die and preserve
the outcome. The renderer generates the other faces when it draws the die.

## Read a die

- `result` is available synchronously. A text die also exposes its `index`.
- `sequence` holds display values in face order. After stopping, the front
  face shows `sequence[0]`. Headless dice have an empty sequence.
- `reRollDice()` shuffles display values without changing `result`. Calling
  it after a stop can change the front label. Call `stop()` again to restore
  the result, or use a roll method to sample a new outcome.
- `stop()` reveals the result and ends the spin. `stopTimeout` is null for
  infinite spins. See [animation controls](animation.md) for the optional
  Canvas `spin` controller.

## Roll defaults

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

## Size lists

`parseRollConfig([6, 8])` returns the supplied array. A plain list such as
`'6,8,20'` is split on commas and parsed with base-10 `parseInt`. Invalid or
negative entries become `-1`. Empty input gives an empty array. When the input
contains dice notation, standalone numeric entries are treated as die sizes
and the expression parser expands the list. Its 1,000-die limit applies to
notation. Validate raw arrays and plain lists separately when accepting user input.

## Dice expressions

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

## RPG text dice

Pass one plain-text label per outcome to `rollText()`. Each entry has the same
chance, so the three Quiet entries below give Quiet a 50% chance.

```js
const encounters = ['Quiet', 'Quiet', 'Quiet', 'Tracks', 'Patrol', 'Ambush'];
const encounter = dice.rollText(encounters);
console.log(encounter.result, encounter.index); // Label and zero-based slot

// Append a second die and spin until stopped.
const coin = dice.rollText(['Heads', 'Tails'], true);
coin.stop();
console.log(coin.result); // Winning label, including headless rolls

// Replace the current dice with a new text roll.
dice.replaceDice(() => dice.rollText(encounters));
```

Labels must be non-empty strings. Short labels work best on small faces.
The number of entries selects the Canvas model. CSS assigns labels to six cube faces.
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
