# Playground and browser tests

> 🏷️ **Since v2.0.0**

[All guides](README.md)

## Local setup

From the repository root, install dependencies and build the library.
The test server reads files from `dist/`. Rebuild after editing the source.

```sh
npm ci
npm run build
npm test
npm run serve
```

## Interactive test lab

Open [the test lab](http://127.0.0.1:8453/).
Set `PORT` to change the port. Choose **Auto** to see the detected renderer in the preview.
Choose **CSS 3D** or **Canvas** to test a single renderer. Use **Compare**
to see the same outcomes in both views. Secondary faces and rotation paths are randomized independently.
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

## Build a custom Canvas die

Choose **Roll → Custom dice** to try a tetrahedron, square pyramid, crystal
or barrel. Each button switches to Canvas and selects just that model.
The barrel has eight numbered sides and two blank caps.

1. Open **3D Maker** and choose a saved model. Select **Duplicate** to
   keep the original, or choose **New model** and enter a name.
2. Expand **Generate a solid**. Pick a prism, pyramid or bipyramid, set the
   base sides and height relative to a unit radius, then choose **Replace
   geometry** to update the draft.
3. Edit the [mesh JSON](rendering.md#register-a-custom-canvas-model) directly
   for other convex shapes. Copy it to reuse the model in your project.
4. Choose **Save & roll**. Stop the die and drag it to inspect the faces.
   Invalid drafts leave the saved version intact.
5. Use **Appearance → Allowed Canvas models** to combine saved models with
   built-in sizes. **Remove** deletes the selected model from future rolls.

Models stay in memory when you recreate instances. Reloading the page
restores the four examples and discards your edits.

## Manual animation checks

Select **Try 3 infinite dice** in **Spin controls**. Use **Stop next** to
stop one die at a time or choose a die and click **Stop selected**. Try
**Pause**, **Reverse** and **Reset spin** with Canvas. In Compare mode,
speed changes affect Canvas and stops apply to both views.

## Browser suite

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
