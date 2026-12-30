import assert from 'node:assert/strict';
import TinyDices from '../dist/index.mjs';

const dice = new TinyDices();
console.log(dice);

console.log(dice.roll('6'));
console.log(dice.roll([6, 10]));

console.log(dice.rollDices([6, 10]));
console.log(dice.rollDice(6));

dice.destroy();

const roller = new TinyDices();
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
