# Animation and manual controls

> 🏷️ **Since v2.0.0**

[All guides](README.md)

Set `dice.stopTime` in milliseconds before a finite roll. The default is
2,000 ms. You can stop a die early or leave individual dice spinning until
a game event occurs. The legacy property `dice.rdChangerAmount` stores a
number (default 1,000) and has no effect on either built-in renderer.

## Stop a spin from your script

Keep the returned dice and call each die's `stop()` at the moment you choose.
With `rollInfinity` enabled, `stopTime` is ignored and `stopTimeout` is
`null`. The animation repeats until you stop, replace or remove the die.

```js
const [first, second] = dice.roll('d6,d20', false, true);
document.getElementById('stop-first')?.addEventListener('click', () => first.stop());
document.getElementById('stop-second')?.addEventListener('click', () => second.stop());
```

The third argument enables infinite spin for `roll`, `rollDice`, `rollDices`
and `rollExpression`. Use the second argument for `rollText(labels, true)`
and the fourth for `insertDiceElement(result, max, canZero, true)`.
For expressions, individual controls are in the returned `.dice` array.
These examples use the built-in CSS and Canvas renderers.

## Control an infinite Canvas spin

Set `canvasSpin` in the constructor or assign `dice.canvasSpin` for future
rolls. Each infinite Canvas die has its own `spin` controller. This includes
text dice and Auto when it chooses Canvas.

```js
const dice = new TinyDices(container, undefined, {
  renderer: 'canvas',
  canvasSpin: { x: 90, y: 240, speed: 1, transitionMs: 300 },
});
const [first, second] = dice.roll('d6,d20', false, true);

first.spin?.set({ speed: 0.5 }); // Slow down this die only
second.spin?.set({ x: 0, y: -180 }); // Reverse Y and stop rotating on X
```

| Setting | Default | Meaning |
| --- | --- | --- |
| `speed` | 1 | Non-negative multiplier for both axes. Zero pauses the spin. |
| `x`, `y` | Random per axis | Signed degrees per second before multiplication. Use zero to hold an axis. |
| `transitionMs` | 180 | Time to blend velocities on a change or restart. Zero applies the new rate immediately. |

`spin.active` stays true while paused. Use finite numbers for all settings.
Negative speed multipliers and negative transition times throw a RangeError.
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

## When the result appears

The built-in renderers reuse display values by position when the maximum
and displayed face count match. Text dice also require identical labels in
the same order. At peak speed the front shows the new result and the other
faces are randomized. Infinite rolls wait for `stop()` to make this change.
This also applies to consecutive rolls of the same result. Clearing the area
discards the previous faces.

The built-in CSS and Canvas renderers set the winning face near peak rotation
speed, halfway through a normal roll. A restarted Canvas roll uses the peak of
its adjusted motion. The faces stay fixed through deceleration. Stopping early
reveals the result immediately. Infinite spins wait for `stop()`.

The playground displays the total, history entry and roll JSON after the spin
ends. This is a visual effect. The API still returns the result synchronously,
so client code can read it before the animation ends.

## Restarting a Canvas roll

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
