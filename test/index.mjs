import './models.mjs';
import assert from 'node:assert/strict';
import TinyDices from '../dist/index.mjs';

const dice = new TinyDices();
console.log(dice);

console.log(dice.roll('6'));
console.log(dice.roll([6, 10]));

console.log(dice.rollDices([6, 10]));
console.log(dice.rollDice(6));

dice.destroy();

const automatic = new TinyDices({ renderer: 'auto' });
assert.equal(automatic.renderer, 'auto');
assert.equal(automatic.resolvedRenderer, 'css');
assert.equal(automatic.roll('2d6').length, 2);
automatic.renderer = 'canvas';
assert.equal(automatic.resolvedRenderer, 'canvas');
automatic.renderer = 'auto';
assert.equal(automatic.resolvedRenderer, 'css');

const roller = new TinyDices();
assert.equal(roller.renderer, 'auto');
assert.equal(roller.resolvedRenderer, 'css');
assert.equal(new TinyDices({ renderer: 'css' }).resolvedRenderer, 'css');
assert.equal(new TinyDices({ renderer: 'canvas' }).resolvedRenderer, 'canvas');
assert.deepEqual(roller.parseRollConfig('6,12,20'), [6, 12, 20]);
assert.deepEqual(roller.parseRollConfig('6, 2D8, d20'), [6, 8, 8, 20]);
assert.deepEqual(roller.parseExpression('2d6 + d4').perDieData, [6, 6, 4]);
assert.equal(roller.roll('2d6 + 3').length, 2);
assert.throws(() => roller.rollExpression('d6 +'), /evaluating expression/);
assert.throws(() => roller.parseExpression('1000d6,d4'), RangeError);
assert.throws(() => roller.parseExpression('0d6'), RangeError);

const random = Math.random;
try {
  const draws = [0, 0, 0.5, 0.99];
  Math.random = () => draws.shift();
  const { dice, final, steps } = roller.rollExpression('(2d6|d4) + 3, d8 * 2');
  assert.deepEqual(
    dice.map((die) => die.result),
    [1, 4, 8],
  );
  assert.deepEqual(
    steps.map((step) => step.total),
    [8, 16],
  );
  assert.equal(final, 24);
  assert.equal(draws.length, 0);
  Math.random = () => 0;
  assert.equal(roller.rollExpression('d6 + 1', true).final, 1);
} finally {
  Math.random = random;
}

const configured = new TinyDices({ maxValue: 20, allowZero: true });
assert.throws(() => new TinyDices({ maxValue: -1 }), TypeError);
assert.throws(() => new TinyDices({ allowZero: 1 }), TypeError);
assert.throws(() => (configured.maxValue = 1.5), TypeError);
assert.throws(() => (configured.allowZero = 'false'), TypeError);
assert.equal(configured.maxValue, 20);
assert.equal(configured.allowZero, true);
assert.deepEqual(roller.roll(), []);
assert.equal(roller.rollNumber(), 0);
try {
  Math.random = () => 0;
  assert.equal(configured.rollNumber(), 0);
  assert.equal(configured.rollDice(6, false).result, 1);
  assert.equal(configured.rollExpression('2d6').final, 0);
  assert.equal(configured.rollExpression('2d6', false).final, 2);
  assert.equal(configured.roll('d6')[0].result, 0);
  configured.allowZero = false;
  assert.equal(configured.rollDices()[0].result, 1);
  Math.random = () => 1 - Number.EPSILON;
  assert.equal(configured.rollNumber(), 20);
  configured.maxValue = 8;
  assert.equal(configured.rollDice().result, 8);
  assert.equal(configured.roll()[0].result, 8);
  assert.equal(configured.roll('d12')[0].result, 12);
  assert.equal(new TinyDices(null, undefined, { maxValue: 4 }).rollNumber(), 4);
} finally {
  Math.random = random;
}

const textDice = new TinyDices({ allowZero: true });
const choices = Object.freeze(['Quiet', 'Quiet', 'Ambush']);
const textRoll = textDice.rollText(choices);
assert.equal(textRoll.result, choices[textRoll.index]);
assert.equal(typeof textRoll.result, 'string');
assert.deepEqual(textRoll.sequence, []);
assert.equal(textDice.rollText(choices, false, 0).index, 0);
assert.equal(textDice.rollText(choices, false, 1).result, 'Quiet');
assert.equal(textDice.rollText(choices, false, 2).result, 'Ambush');
for (const invalid of [[], 'Quiet', [' '], ['Fire', 3], Array(3)])
  assert.throws(() => textDice.rollText(invalid), TypeError);
for (const index of [-1, 1.5, 3])
  assert.throws(() => textDice.rollText(choices, false, index), RangeError);
