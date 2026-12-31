# Appearance and face images

> 🏷️ **Since v1.0.6**

[All guides](README.md)

## Set a skin

Read and assign skin properties directly on a [TinyDices instance](README.md#quick-start).
Set them before a roll or refresh existing dice after a change.

```js
dice.bgSkin = 'linear-gradient(135deg, #185a9d, #43cea2)';
dice.textSkin = 'white';
dice.borderSkin = '2px solid navy';
dice.selectionBgSkin = '#392780';
dice.selectionTextSkin = '#ffffff';
dice.updateDicesSkin();
```

| Property | Purpose |
| --- | --- |
| `bgSkin` | Face fill, including CSS colors and linear gradients |
| `textSkin` | Number or label color |
| `borderSkin` | Border width, style and color |
| `selectionBgSkin`, `selectionTextSkin` | Selection colors for CSS face text |
| `bgImg` | Original image data URL, or null to remove it |

Canvas approximates CSS gradients and borders. Use `dice.updateDiceSkin(0)`
to refresh just the first die. The method returns false for a missing index.
For a custom DOM face, use `dice.updateDiceFaceSkin(face)`.

`setBgImg(value)` accepts base64 image data URLs for PNG, APNG, JPEG, JPG,
GIF, WebP and AVIF. Invalid input clears the image. Decoding and playback
depend on browser support. Use
`setBgImg(url, true)` only with trusted resources because the second argument
bypasses the default validation.

The default fill is a 135° linear gradient from `#ff3399` to `#33ccff`.
The default label is white, with a `2px solid rgba(255, 255, 255, 0.2)`
border. Selected CSS text is white on black. Invalid color or border
assignments restore the corresponding default.

## Automatic face image sizing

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

In a browser, assigning `dice.bgImg` or calling `dice.setBgImg()` starts preparation immediately,
even with an empty dice area. With property assignment, use `await dice.bgImgReady`
to wait for this upload. The promise resolves after preparation or fallback
selection. Rolls started during preparation receive the skin when ready.
Call `updateDicesSkin()` to apply a new upload to dice that already exist.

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

## Transparent faces and animated skins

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

## Screenshots

### 📷 With Default Dice Appearance

![Default dice 1](../img/examples/2025-04-21_11-17_1.jpg)
![Default dice 2](../img/examples/2025-04-21_11-17.jpg)

### 🎨 Custom Dice Example

![Custom dice 1](../img/examples/2025-04-21_11-16.jpg)
![Custom dice 2](../img/examples/2025-04-21_11-18.jpg)
