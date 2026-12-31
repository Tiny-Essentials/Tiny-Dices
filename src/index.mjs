import { uploadFaceImage, watchFaceImage } from './faceImage.mjs';
import { buildCustomModel, canvasModelPacks, models } from './dieModels.mjs';
/** @typedef {import('./dieModels.mjs').CanvasModel | string} CanvasModel Built-in size or registered custom model name. */
import { canUseCanvas, createCanvasDie, spinOptions } from './canvas.mjs';
import { isJsonObject } from './tiny-modules/basics/objChecker.mjs';
import TinySimpleDice from './tiny-modules/libs/math/TinySimpleDice.mjs';
import TinyColorValidator from './tiny-modules/libs/color/TinyColorValidator.mjs';

/**
 * @typedef {Object} DiceOptions Renderer and roll defaults for a dice instance.
 * @property {'css'|'canvas'|'auto'} [renderer='auto'] Built-in renderer.
 * @property {boolean} [autoResizeImages=true] Fit images proportionally to the face texture.
 * @property {import('./canvas.mjs').CanvasSpinOptions} [canvasSpin] Defaults for new infinite Canvas rolls.
 * @property {boolean} [canvasInteraction=true] Drag settled Canvas dice to inspect other faces.
 * @property {boolean} [canvasPolyhedra=true] Select from the allowed Canvas models.
 * @property {readonly import("./dieModels.mjs").CanvasModel[]} [canvasModels] Allowed model sizes, including the cube. Defaults to all.
 * @property {number} [maxValue=0] Default inclusive maximum.
 * @property {boolean} [allowZero=false] Allow zero on rolls.
 */

/**
 * @typedef {Object} PreDiceResult Display sequence and controls shared by numeric rolls.
 * @property {import('./canvas.mjs').CanvasSpin} [spin] Available on infinite Canvas rolls.
 * @property {number[]} sequence The sequence of values shown on each face.
 * @property {() => number[]} reRollDice Shuffle display values while retaining the sampled result.
 * @property {() => void} stop Function that stops the dice rolling.
 * @property {ReturnType<typeof setTimeout>|null} stopTimeout Reference to the timeout controlling the dice stop, or null if not set.
 */

/**
 * The final dice result.
 * @typedef {PreDiceResult & { result: number }} DiceResult Numeric outcome with its display controls.
 * @typedef {Pick<PreDiceResult, 'stop' | 'stopTimeout' | 'spin'> & {
 *   result: string, index: number, readonly sequence: string[], reRollDice: () => string[]
 * }} TextDiceResult Chosen label, zero-based index and display controls.
 */

/**
 * @typedef {Object} DiceElement DOM references and lifecycle hooks for a rendered die.
 * @property {{max: number, sequence: number[], labels?: readonly string[]}} [roll] Built-in face values in display order.
 * @property {() => void} [updateSkin] Refresh the die after a skin change.
 * @property {() => void} [updateInteraction] Apply the current drag interaction setting.
 * @property {() => import('./canvas.mjs').CanvasMotion | undefined} [motion] Capture Canvas motion for the next roll.
 * @property {() => void} [dispose] Release resources held by this die.
 * @property {HTMLElement[]} faces - Six CSS faces or an empty array for Canvas.
 * @property {HTMLElement|null} container - The outer wrapper element.
 * @property {HTMLElement|null} wrapper - The rotating inner cube element.
 */

/**
 * @typedef {Object} CubeResult Rendered die and controls returned by a cube factory.
 * @property {import('./canvas.mjs').CanvasSpin} [spin] Spin controls for infinite Canvas rolls.
 * @property {HTMLDivElement} cube - The DOM element representing the cube container.
 * @property {number[]} sequence - The final sequence of values shown on each face.
 * @property {() => number[]} reRollDice - Shuffle display values while retaining the sampled result.
 * @property {ReturnType<typeof setTimeout>|null} stopTimeout - Reference to the timeout controlling the cube stop, or null if not set.
 * @property {() => void} stop - Function that stops the cube rolling.
 */

/**
 * @param {readonly string[]} labels Text labels in slot order.
 * @returns {readonly string[]} Frozen copy of the validated labels.
 */
function copyLabels(labels) {
  if (!Array.isArray(labels) || !labels.length)
    throw new TypeError('Expected a non-empty array of text labels.');
  const faces = Array.from(labels);
  if (faces.some((label) => typeof label !== 'string' || !label.trim()))
    throw new TypeError('Each face must have a non-empty text label.');
  return Object.freeze(faces);
}

/**
 * TinyDices - JavaScript class for rendering animated 3D dice with CSS or transparent Canvas.
 *
 * Created by: Yasmin Seidel (JasminDreasond)
 * Co-developed with: ChatGPT (OpenAI) as coding assistant
 *
 * Roll numeric or text outcomes with or without a DOM. The built-in
 * renderers use CSS cubes or transparent Canvas models.
 *
 * @example
 * const dice = new TinyDices(document.getElementById('myDice'));
 * dice.bgSkin = 'gray';
 * dice.textSkin = 'red';
 * dice.borderSkin = '2px solid black';
 * const { dice: rolls, final } = dice.rollExpression('2d6 + 3');
 * console.log(rolls.map(die => die.result), final);
 * @since — v1.0.6
 */
class TinyDices {
  /**
   * Read-only model lists for the canvasModels option.
   * @since — v2.0.0
   */
  static get canvasModelPacks() {
    return canvasModelPacks;
  }

  /**
   * Stores all current dice elements created by the instance.
   *
   * Each element follows the `DiceElement` structure, containing cube faces,
   * its container, and the cube wrapper for rotation.
   *
   * @type {DiceElement[]} Rendered dice in insertion order.
   */
  #elements = [];
  /** @type {DiceElement[]} Previous batch retained during replacement. */
  #previous = [];

  #defaults;
  /** @type {'css'|'canvas'|undefined} Cached result of automatic renderer selection. */
  #automaticRenderer;
  /** @type {'css'|'canvas'|'auto'} Requested renderer mode. */
  #renderer = 'auto';

  #autoResizeImages = true;
  #bgImgReady = Promise.resolve();
  /** @type {WeakMap<HTMLElement, () => void>} Image cleanup callbacks keyed by face element. */
  #faceSubscriptions = new WeakMap();

  /**
   * Resolves once the current upload has been prepared or native playback selected.
   * @since — v2.0.0
   */
  get bgImgReady() {
    return this.#bgImgReady;
  }

  /**
   * Prepare oversized face images at upload for both renderers.
   * @since — v2.0.0
   */
  get autoResizeImages() {
    return this.#autoResizeImages;
  }

  /**
   * Reapply the current face image with automatic resizing enabled or disabled.
   * @since — v2.0.0
   */
  set autoResizeImages(value) {
    if (this.#autoResizeImages === value) return;
    this.#autoResizeImages = value;
    this.#bgImgReady = uploadFaceImage(this, value ? this.#bgImg : null);
  }

  #canvasSpin = spinOptions({});

  /**
   * Defaults for future infinite Canvas spins.
   * @returns {ReturnType<typeof spinOptions>} Normalized spin settings.
   * @since — v2.0.0
   */
  get canvasSpin() {
    return this.#canvasSpin;
  }

  /**
   * Normalize spin settings for future infinite Canvas rolls.
   * @param {import('./canvas.mjs').CanvasSpinOptions} options Spin rates and transition settings.
   * @since — v2.0.0
   */
  set canvasSpin(options) {
    this.#canvasSpin = spinOptions(options);
  }

  #canvasInteraction = true;

  /**
   * Allow dragging settled Canvas dice to inspect their faces.
   * @since — v2.0.0
   */
  get canvasInteraction() {
    return this.#canvasInteraction;
  }

  /**
   * Update drag interaction on existing and future Canvas dice.
   * @since — v2.0.0
   */
  set canvasInteraction(value) {
    if (value === this.#canvasInteraction) return;
    this.#canvasInteraction = value;
    for (const element of this.#elements) element.updateInteraction?.();
  }

  canvasPolyhedra = true;
  /** @type {readonly CanvasModel[]} Model choices ordered by label count. */
  #canvasModels = models;

  /** @type {Map<string, import('./dieModels.mjs').CustomModel>} Custom geometry indexed by model name. */
  #customModels = new Map();

  /**
   * Register a named convex mesh on this instance. Include its name in
   * canvasModels to select it. Names must be unique and nonnumeric.
   * @param {string} name Name used to select this model.
   * @param {import('./dieModels.mjs').CanvasMesh} mesh Vertices and indexed faces defining the solid.
   * @since — v2.0.0
   */
  registerCanvasModel(name, mesh) {
    if (typeof name !== 'string' || !name.trim() || name.trim() !== name ||
        !Number.isNaN(Number(name)) || this.#customModels.has(name))
      throw new TypeError('Expected a unique, nonnumeric Canvas model name.');
    this.#customModels.set(name, buildCustomModel(name, mesh));
  }

  /**
   * Remove a registered mesh from future rolls and the active filter.
   * @param {string} name Registered model to remove.
   * @returns {boolean} Whether the model existed.
   * @since — v2.0.0
   */
  removeCanvasModel(name) {
    if (!this.#customModels.delete(name)) return false;
    this.#canvasModels = Object.freeze(this.#canvasModels.filter((id) => id !== name));
    return true;
  }

  /**
   * Return the label count, or zero for an unknown model name.
   * @param {CanvasModel} id Built-in size or custom model name.
   * @since — v2.0.0
   */
  #modelSize(id) {
    return typeof id === 'number' ? id : this.#customModels.get(id)?.count ?? 0;
  }

  /**
   * Allowed sizes and registered names, sorted by label count.
   * @returns {readonly CanvasModel[]} Available model identifiers.
   * @since — v2.0.0
   */
  get canvasModels() {
    return this.#canvasModels;
  }

  /**
   * Validate and sort allowed models, or restore the built-in list when omitted.
   * @param {readonly CanvasModel[] | undefined} value Allowed models or undefined to restore defaults.
   * @since — v2.0.0
   */
  set canvasModels(value) {
    if (value === undefined) {
      this.#canvasModels = models;
      return;
    }
    if (!Array.isArray(value) || Array.from(value).some((id) =>
      typeof id === 'string' ? !this.#customModels.has(id) : !models.includes(id)))
      throw new TypeError('Expected built-in Canvas sizes or registered model names.');
    this.#canvasModels = Object.freeze([...new Set(value)].sort((a, b) => this.#modelSize(a) - this.#modelSize(b)));
  }

  /**
   * Choose the smallest allowed model that fits the roll, falling back to the largest available.
   * @param {number} max Number of outcomes to accommodate.
   * @since — v2.0.0
   */
  #canvasModel(max) {
    if (!this.canvasPolyhedra) return 6;
    const allowed = this.#canvasModels;
    const largest = allowed[allowed.length - 1] ?? 6;
    const target = Math.min(max, this.#modelSize(largest));
    const id = allowed.find((n) => this.#modelSize(n) >= target) ?? largest;
    return typeof id === 'string' ? this.#customModels.get(id) ?? 6 : id;
  }

  /**
   * Built-in renderer for newly created dice.
   * @since — v2.0.0
   */
  get renderer() {
    return this.#renderer;
  }

  /**
   * Select the renderer for future dice and clear the cached automatic choice.
   * @since — v2.0.0
   */
  set renderer(value) {
    if (value !== 'css' && value !== 'canvas' && value !== 'auto')
      throw new TypeError('Expected css, canvas or auto.');
    this.#automaticRenderer = undefined;
    this.#renderer = value;
  }

  /**
   * Built-in renderer selected for the next die.
   * @returns {'css'|'canvas'} Renderer chosen after resolving automatic mode.
   * @since — v2.0.0
   */
  get resolvedRenderer() {
    if (this.#renderer !== 'auto') return this.#renderer;
    return (this.#automaticRenderer ??= canUseCanvas() ? 'canvas' : 'css');
  }

  #cubeId = 0; // used for incremental z-index to avoid overlapping issues
  #destroyed = false;
  #stopTime = 2000;
  #rdChangerAmount = 1000;

  /** @type {string|null} Fallback face background. */ #defaultBgSkin = 'linear-gradient(135deg, #ff3399, #33ccff)';
  /** @type {string|null} Fallback face border. */ #defaultBorderSkin = '2px solid rgba(255, 255, 255, 0.2)';
  /** @type {string|null} Fallback text color for selected faces. */ #defaultSelectionTextSkin = '#FFF';
  /** @type {string|null} Fallback background for selected faces. */ #defaultSelectionBgSkin = '#000';
  /** @type {string|null} Fallback face text color. */ #defaultTextSkin = 'white';
  /** @type {string|null} Background override for selected faces. */ #selectionBgSkin = null;
  /** @type {string|null} Text color override for selected faces. */ #selectionTextSkin = null;
  /** @type {string|null} Face background override. */ #bgSkin = null;
  /** @type {string|null} URL of the current face image. */ #bgImg = null;
  /** @type {string|null} Face text color override. */ #textSkin = null;
  /** @type {string|null} Face border override. */ #borderSkin = null;

  /** @type {HTMLElement|null} Host element for the dice area. */ #diceBase = null;
  /** @type {HTMLElement|null} Generated dice area, null without a host. */ diceArea = null;
  /** @type {HTMLElement|null} Optional additional element emptied by destroy(). */ container = null;

  /** Built-in or custom renderer selected by the constructor. */
  #createCube;

  /**
   * Create a headless roller or attach a dice area to an HTML element.
   * @param {HTMLElement|DiceOptions|null} [diceBase] Container or options for headless use.
   * @param {(result: number, max: number, canZero?: boolean, rollInfinity?: boolean, labels?: readonly string[]) => CubeResult} [createCubeScript]
   * Optional synchronous renderer. Return a div, numeric sequence, stop and
   * reRollDice callbacks and a stopTimeout handle or null. Text rolls pass
   * one-based slots and the original labels as the fifth argument.
   * @param {DiceOptions} [options] Defaults when using a container or custom renderer.
   */
  constructor(diceBase, createCubeScript, options = {}) {
    const hasContainer = typeof HTMLElement !== 'undefined' && diceBase instanceof HTMLElement;
    if (!hasContainer && diceBase && typeof diceBase === 'object') {
      options = /** @type {DiceOptions} Options passed in place of a host element. */ (diceBase);
    }
    const { maxValue = 0, allowZero = false } = options;
    this.autoResizeImages = options.autoResizeImages ?? true;
    this.canvasSpin = options.canvasSpin ?? {};
    this.canvasInteraction = options.canvasInteraction ?? true;
    this.canvasPolyhedra = options.canvasPolyhedra ?? true;
    this.canvasModels = options.canvasModels;
    this.renderer = options.renderer ?? this.#renderer;
    this.#defaults = new TinySimpleDice({ maxValue, allowZero });

    if (typeof createCubeScript === 'function') this.#createCube = createCubeScript;
    else this.#insertCreateCube();
    if (hasContainer) {
      this.#diceBase = diceBase;
      this.#diceBase.classList.add('tiny-dices-body');

      this.diceArea = document.createElement('div');
      this.diceArea.classList.add('dice-area');

      this.#diceBase.appendChild(this.diceArea);
    }
  }

  /**
   * Internal helper to check if the dice base element is a valid HTMLElement.
   *
   * @returns {boolean} - True if #diceBase is a valid HTMLElement.
   * @since — v1.0.6
   */
  #existsHtml() {
    return typeof HTMLElement !== 'undefined' && this.#diceBase instanceof HTMLElement
      ? true
      : false;
  }

  /**
   * Whether the instance holds an HTML host, including a detached element.
   * @since — v1.0.6
   */
  existsHtml() {
    return this.#existsHtml();
  }

  /**
   * Increments and returns the current cube ID.
   *
   * This ID is used to set a unique z-index for each die,
   * ensuring that newer dice appear above older ones in the stack.
   *
   * @returns {number} The current cube ID before incrementing.
   * @since — v1.0.6
   */
  addCubeId() {
    return this.#cubeId++;
  }

  /**
   * Validates and stores a new dice element into the internal list.
   *
   * This method ensures that the given object has the correct structure
   * before appending it to the internal array of rendered dice elements.
   *
   * @param {DiceElement} item - The dice element object to validate and store.
   * @returns {boolean} `true` if the item was valid and added; otherwise, `false`.
   * @since — v1.0.6
   */
  #addElement(item) {
    if (
      isJsonObject(item) &&
      Array.isArray(item.faces) &&
      typeof HTMLElement !== 'undefined' &&
      item.container instanceof HTMLElement &&
      item.wrapper instanceof HTMLElement
    ) {
      this.#elements.push(item);
      return true;
    }
    return false;
  }

  /**
   * Adds a new dice element to the internal storage.
   *
   * This is the public wrapper for the internal method `#addElement`.
   * It validates the structure of the dice element before adding.
   *
   * @param {DiceElement} item
   *        - The dice element object to add. It must contain:
   *          - `faces`: six CSS faces or an empty array for Canvas,
   *          - `container`: the outer wrapper element,
   *          - `wrapper`: the rotating inner cube element.
   *
   * @returns {boolean} `true` if the element was valid and added, otherwise `false`.
   * @since — v1.0.6
   */
  addElement(item) {
    return this.#addElement(item);
  }

  /**
   * Validates a background-image value restricted to safe data:image URLs only.
   *
   * @param {string} value - The CSS background-image value.
   * @returns {boolean} Whether the URL contains a supported base64 image.
   * @since — v1.0.6
   */
  #isValidDataImage(value) {
    if (typeof value !== 'string') return false;
    const normalized = value.trim();

    // Only allow base64 raster images
    const dataUrlPattern = /^data:image\/(png|apng|jpeg|jpg|gif|webp|avif);base64,[a-z0-9+\/=]+$/i;

    return dataUrlPattern.test(normalized);
  }

  /**
   * Validates a linear-gradient string to prevent unsafe or malformed styles.
   *
   * @param {string} value - The CSS gradient string.
   * @returns {boolean} Whether the gradient passes validation.
   * @since — v1.0.6
   */
  #isValidLinearGradient(value) {
    if (typeof value !== 'string') return false;
    const normalized = value.trim().toLowerCase();

    // Must start with 'linear-gradient(' and end with ')'
    if (!normalized.startsWith('linear-gradient(') || !normalized.endsWith(')')) {
      return false;
    }

    // Block unsafe patterns
    const unsafePattern = /(url\s*\(|expression\s*\(|javascript:|<|>|data:)/i;
    if (unsafePattern.test(value)) {
      return false;
    }

    // Extract content inside the parentheses
    const content = value.slice(value.indexOf('(') + 1, -1).trim();
    if (!content) return false;

    // Safe split by commas outside of parentheses
    const parts = [];
    let buffer = '';
    let depth = 0;

    for (let char of content) {
      if (char === '(') depth++;
      if (char === ')') depth--;

      if (char === ',' && depth === 0) {
        parts.push(buffer.trim());
        buffer = '';
      } else {
        buffer += char;
      }
    }

    if (buffer.trim()) parts.push(buffer.trim());
    if (parts.length < 1) return false; // needs at least one component

    let colorCount = 0;

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      // First item can optionally be a direction or angle
      if (i === 0 && /^(to\s+\w+|\d+deg|[+-]?\d+rad|[+-]?\d+turn)$/i.test(part)) {
        continue;
      }

      if (!!TinyColorValidator.isColor(part.trim())) {
        colorCount++;
      } else {
        // Extract possible color value before any stop (e.g. "red 20%" → "red")
        const colorCandidate = part.trim().split(/\s+/)[0];

        if (!!TinyColorValidator.isColor(colorCandidate)) {
          colorCount++;
        } else {
          return false; // invalid color
        }
      }
    }

    // Must have at least 1 valid color and no more than 50
    return colorCount >= 1 && colorCount <= 50;
  }

  /**
   * Validates a CSS border string like '1px solid red' or '2px dashed linear-gradient(...)'.
   *
   * @param {string} value - The CSS border string.
   * @returns {boolean} Whether the border passes validation.
   * @since — v1.0.6
   */
  #isValidCssBorder(value) {
    if (typeof value !== 'string') return false;

    const parts = value.trim().split(/\s+/);
    if (parts.length < 3) return false;

    const [width, style, ...colorParts] = parts;
    const color = colorParts.join(' ');

    // Validate width (basic check for length units)
    const isValidWidth = /^(\d+(\.\d+)?)(px|em|rem|%)$/.test(width);
    if (!isValidWidth) return false;

    // Validate border style
    const validStyles = [
      'none',
      'solid',
      'dashed',
      'dotted',
      'double',
      'groove',
      'ridge',
      'inset',
      'outset',
      'hidden',
    ];
    if (!validStyles.includes(style)) return false;

    // Validate color (either direct or linear-gradient)
    return !!TinyColorValidator.isColor(color) || this.#isValidLinearGradient(color);
  }

  /**
   * Default maximum for rolls without an explicit die size.
   * @since — v2.0.0
   */
  get maxValue() {
    return this.#defaults.maxValue;
  }

  /**
   * Set the default maximum for rolls that omit the die size.
   * @since — v2.0.0
   */
  set maxValue(value) {
    this.#defaults.maxValue = value;
  }

  /**
   * Default zero policy for subsequent rolls.
   * @since — v2.0.0
   */
  get allowZero() {
    return this.#defaults.allowZero;
  }

  /**
   * Choose whether subsequent rolls allow zero by default.
   * @since — v2.0.0
   */
  set allowZero(value) {
    this.#defaults.allowZero = value;
  }

  /**
   * Legacy setting. Stored for compatibility and unused by the built-in renderers.
   * @since — v1.1.0
   */
  set rdChangerAmount(value) {
    this.#rdChangerAmount = value;
  }

  /**
   * Return the stored legacy changer amount.
   * @since — v1.1.0
   */
  get rdChangerAmount() {
    return this.#rdChangerAmount;
  }

  /**
   * Duration of new finite rolls in milliseconds. Defaults to 2000.
   * @since — v1.1.0
   */
  get stopTime() {
    return this.#stopTime;
  }

  /**
   * Set the duration of future finite rolls.
   * @param {number} value Duration in milliseconds.
   * @since — v1.1.0
   */
  set stopTime(value) {
    this.#stopTime = value;
  }

  /**
   * Sets the background image using a `data:` URL.
   *
   * For security reasons, only `data:` URLs are accepted by default to avoid external resource injection.
   *
   * @param {string|null} value - The background-image URL (must be a `data:` image by default).
   * @since — v1.1.0
   */
  set bgImg(value) {
    this.setBgImg(value);
  }

  /**
   * Sets the background image using a `data:` URL or, optionally, a standard image URL if forced.
   *
   * For security reasons, only `data:` URLs are accepted by default to avoid external resource injection.
   * You can override this restriction using the `forceUnsafe` flag, but this is discouraged unless trusted.
   *
   * @param {string|null} value - The background-image URL (must be a `data:` image by default).
   * @param {boolean} [forceUnsafe=false] - Allows setting non-data URLs if true (use with caution).
   * @returns {Promise<void>} Resolves after preparing this upload or selecting original playback.
   * @since — v1.0.6
   */
  setBgImg(value, forceUnsafe = false) {
    const url =
      typeof value === 'string' && (forceUnsafe || this.#isValidDataImage(value)) ? value : null;
    if (url === this.#bgImg) return this.#bgImgReady;
    this.#bgImg = url;
    this.#bgImgReady = uploadFaceImage(this, this.autoResizeImages ? url : null);
    return this.#bgImgReady;
  }

  /**
   * Returns the currently set background image if valid, or null.
   *
   * @returns {string|null} - The current background-image value (data:image URL) or null if none is set.
   * @since — v1.1.0
   */
  get bgImg() {
    return this.#bgImg || null;
  }

  /**
   * Sets the background skin style if it's a valid CSS color or linear-gradient.
   * Prevents injection of unsafe or malformed styles.
   *
   * @param {string} skin - A valid CSS color string or gradient.
   * @since — v1.1.0
   */
  set bgSkin(skin) {
    if (typeof skin !== 'string') {
      this.#bgSkin = null;
      return;
    }

    const trimmed = skin.trim();
    const isGradient = this.#isValidLinearGradient(trimmed);
    const isColor = !!TinyColorValidator.isColor(trimmed);

    this.#bgSkin = isGradient || isColor ? trimmed : null;
  }

  /**
   * Gets the currently applied background skin.
   * @returns {string|null} The current background skin, or the default if not set.
   * @since — v1.1.0
   */
  get bgSkin() {
    return this.#bgSkin || this.#defaultBgSkin;
  }

  /**
   * Sets the text skin (style) of the dice numbers.
   * @param {string|null} skin - The skin name to apply to the text. Pass null or non-string to reset to default.
   * @since — v1.1.0
   */
  set textSkin(skin) {
    this.#textSkin = typeof skin === 'string' && !!TinyColorValidator.isColor(skin) ? skin : null;
  }

  /**
   * Gets the currently applied text skin.
   * @returns {string|null} The current text skin, or the default if not set.
   * @since — v1.1.0
   */
  get textSkin() {
    return this.#textSkin || this.#defaultTextSkin;
  }

  /**
   * Sets the border skin (style) of the dice edges.
   * @param {string|null} skin - The skin name to apply to the border. Pass null or non-string to reset to default.
   * @since — v1.1.0
   */
  set borderSkin(skin) {
    this.#borderSkin = typeof skin === 'string' && this.#isValidCssBorder(skin) ? skin : null;
  }

  /**
   * Gets the currently applied border skin.
   * @returns {string|null} The current border skin, or the default if not set.
   * @since — v1.1.0
   */
  get borderSkin() {
    return this.#borderSkin || this.#defaultBorderSkin;
  }

  /**
   * Sets the background skin for selected dice.
   * Accepts valid CSS color strings or `linear-gradient(...)`.
   * Invalid values reset the skin to `null`.
   *
   * @param {string} skin - The CSS background to apply when a die is selected.
   * @since — v1.1.0
   */
  set selectionBgSkin(skin) {
    if (typeof skin !== 'string') {
      this.#selectionBgSkin = null;
      return;
    }

    const trimmed = skin.trim();
    const isGradient = this.#isValidLinearGradient(trimmed);
    const isColor = !!TinyColorValidator.isColor(trimmed);

    this.#selectionBgSkin = isGradient || isColor ? trimmed : null;
  }

  /**
   * Gets the background skin used for selected dice.
   * Returns the custom value if set; otherwise, returns the default.
   *
   * @returns {string|null} The current background skin for selected dice.
   * @since — v1.1.0
   */
  get selectionBgSkin() {
    return this.#selectionBgSkin || this.#defaultSelectionBgSkin;
  }

  /**
   * Sets the text color for selected dice.
   * Only valid CSS color values are accepted.
   * Invalid inputs will reset the color to `null`.
   *
   * @param {string} skin - The text color for selected dice.
   * @since — v1.1.0
   */
  set selectionTextSkin(skin) {
    this.#selectionTextSkin =
      typeof skin === 'string' && !!TinyColorValidator.isColor(skin) ? skin : null;
  }

  /**
   * Gets the text color used for selected dice.
   * Returns the custom value if set; otherwise, returns the default.
   *
   * @returns {string|null} The current text color for selected dice.
   * @since — v1.1.0
   */
  get selectionTextSkin() {
    return this.#selectionTextSkin || this.#defaultSelectionTextSkin;
  }

  /**
   * Applies the current visual skin to a specific dice face element.
   * This includes background color, text color, border style, and optionally
   * a `background-image` if set via `setBgImg`.
   *
   * @param {HTMLElement} face - The HTML element representing a dice face.
   * @since — v1.0.6
   */
  #updateDiceFaceSkin(face) {
    // Skin
    face.style.background = this.bgSkin || '';
    face.style.color = this.textSkin || '';
    face.style.border = this.borderSkin || '';
    face.style.setProperty('--dice-selection-bg', this.selectionBgSkin);
    face.style.setProperty('--dice-selection-text', this.selectionTextSkin);

    // Background image
    this.#faceSubscriptions.get(face)?.();
    this.#faceSubscriptions.delete(face);
    const bgImg = this.bgImg;
    if (bgImg) {
      const unsubscribe = watchFaceImage(
        this,
        bgImg,
        (_, __, url) => {
          face.style.backgroundImage = `url("${url}")`;
        },
        true,
      );
      this.#faceSubscriptions.set(face, unsubscribe);
      face.style.backgroundPosition = 'center';
      // Native background sizing retains animated image playback.
      face.style.backgroundSize = this.autoResizeImages ? 'contain' : '100%';
      face.style.backgroundRepeat = this.autoResizeImages ? 'no-repeat' : 'repeat';
    }
  }

  /**
   * Updates the visual skin or style of a single dice face element.
   *
   * This is a public wrapper around the internal method `#updateDiceFaceSkin`,
   * allowing external calls to apply the dice face style dynamically.
   *
   * @param {HTMLElement} face - The DOM element representing a single face of the die.
   * @returns {void} Updates the face in place.
   * @since — v1.0.6
   */
  updateDiceFaceSkin(face) {
    return this.#updateDiceFaceSkin(face);
  }

  /**
   * Updates the visual skin of all dice face elements currently rendered.
   * Iterates through each dice in `this.#elements` and applies the active
   * background, text color, border, and background image styles using `#updateDiceFaceSkin`.
   * @since — v1.0.6
   */
  updateDicesSkin() {
    for (const index in this.#elements) this.updateDiceSkin(index);
  }

  /**
   * Updates the visual skin of a specific die by index.
   * Applies current background color, text color, border style, and background image
   * to all face elements of the selected die using `#updateDiceFaceSkin`.
   *
   * @param {number|string} index - The index of the die to update.
   * @throws {Error} If the index is not a valid number or string convertible to number.
   *
   * @returns {boolean} Returns `true` if the die was found and updated; otherwise `false`.
   * @since — v1.0.6
   */
  updateDiceSkin(index) {
    const parsedIndex =
      typeof index === 'string' ? parseInt(index) : typeof index === 'number' ? index : -1;
    if (Number.isNaN(parsedIndex))
      throw new Error('updateDiceSkin: index must be a number or a numeric string.');
    const element = this.#elements[parsedIndex];

    if (element) {
      element.updateSkin?.();
      for (const index2 in element.faces) this.#updateDiceFaceSkin(element.faces[index2]);
      return true;
    } else return false;
  }

  /**
   * Generates a random integer between 1 and max (inclusive).
   * If `canZero` is true, the range becomes 0 to max (inclusive).
   *
   * @param {number} [max=this.maxValue] - The maximum integer value for the roll (inclusive).
   * @param {boolean} [canZero=this.allowZero] - Whether the result can include 0.
   * @returns {number} A random integer between 1 and max, or 0 and max if `canZero` is true. Returns 0 if max <= 0.
   * @since — v1.0.6
   */
  #rollNumber(max = this.maxValue, canZero = this.allowZero) {
    // Throw an error if the value is not a valid number
    if (typeof max !== 'number' || Number.isNaN(max)) {
      throw new Error(`Invalid die max value: ${max}. All values must be positive numbers.`);
    }

    if (max <= 0) return 0;
    if (max === this.maxValue && canZero === this.allowZero) return this.#defaults.roll();
    return new TinySimpleDice({ maxValue: max, allowZero: canZero }).roll();
  }

  /**
   * Generates a random integer with an inclusive upper bound.
   *
   * This is a public wrapper for the internal method `#rollNumber`, which handles
   * dice-style number generation, optionally allowing zero as a result.
   *
   * @param {number} [max=this.maxValue] - The inclusive maximum value.
   * @param {boolean} [canZero=this.allowZero] - If true, the roll can return 0 (or a range starting from 0).
   * @returns {number} A pseudo-random integer within the expected range.
   *
   * - If `canZero` is false: returns a number from 1 to `max`.
   * - If `canZero` is true: returns a number from 0 to `max`.
   * - If `max <= 0`: always returns 0.
   * @since — v1.0.6
   */
  rollNumber(max = this.maxValue, canZero = this.allowZero) {
    return this.#rollNumber(max, canZero);
  }

  /**
   * Resolve choice groups once and expand dice in expression order.
   * @param {string} input Dice notation to expand.
   * @since — v2.0.0
   */
  parseExpression(input) {
    const { sides, modifiers } = TinySimpleDice.parseString(input.replace(/D(?=\d)/g, 'd'));
    const perDieData = [];
    for (const die of sides) {
      if (!Number.isSafeInteger(die.sides) || die.count < 1 || die.count > 1000 - perDieData.length)
        throw new RangeError('Expected safe integer sides and 1 to 1000 dice per expression.');
      for (let i = 0; i < die.count; i++) perDieData.push(die.sides);
    }
    return { sides, modifiers, perDieData };
  }

  /**
   * Parse a list of sizes or dice notation. Only the die sizes are returned.
   * @param {string|number[]} perDieValues Array of sizes, comma-separated list or dice notation.
   * @returns {number[]} One maximum per die in roll order.
   * @since — v1.0.6
   */
  parseRollConfig(perDieValues = '') {
    if (Array.isArray(perDieValues)) return perDieValues;
    if (typeof perDieValues !== 'string' || !perDieValues) return [];
    const parts = perDieValues.split(',').map((part) => part.trim());
    if (/d\d/i.test(perDieValues)) {
      const expression = parts.map((part) => (/^\d+$/.test(part) ? 'd' + part : part)).join(',');
      return this.parseExpression(expression).perDieData;
    }
    return parts.map((part) => {
      const value = parseInt(part, 10);
      return Number.isFinite(value) && value >= 0 ? value : -1;
    });
  }

  /**
   * Evaluate modifiers with the same values shown on the cubes.
   * @param {string} input Dice expression, e.g. "2d6 + 3, d8".
   * @param {boolean} [canZero=this.allowZero] Allow zero as a possible outcome.
   * @param {boolean} [rollInfinity=false] Keep rolling until explicitly stopped.
   * @since — v2.0.0
   */
  rollExpression(input, canZero = this.allowZero, rollInfinity = false) {
    const { perDieData, modifiers } = this.parseExpression(input);
    const values = perDieData.map((max) => this.#rollNumber(max, canZero));
    const totals = TinySimpleDice.applyModifiers(values, modifiers);
    const dice = this.replaceDice(() =>
      perDieData.map((max, i) => this.#renderRoll(values[i], max, canZero, rollInfinity)),
    );
    return { dice, ...totals };
  }

  /**
   * Inserts a single 3D die into the DOM with animation.
   *
   * @param {number} result - The value displayed on the front face of the die.
   * @param {number} [max=this.maxValue] - The maximum value for the die (used to generate other random faces).
   * @param {boolean} [canZero=this.allowZero] - Whether 0 is a valid face value.
   * @param {boolean} [rollInfinity=false] - Whether the die should spin indefinitely.
   *
   * @throws {Error} If `this.diceArea` is not a valid HTMLElement.
   * @throws {Error} If `this.#createCube` is not a function.
   * @throws {Error} If cube creation fails or returns an invalid sequence.
   * @param {readonly string[]} [labels] Display labels for one-based values.
   * @returns {PreDiceResult} - An object with the array representing the values on every face of the selected model.
   * @since — v1.0.6
   */
  insertDiceElement(result, max = this.maxValue, canZero = this.allowZero, rollInfinity, labels) {
    if (typeof HTMLElement === 'undefined' || !(this.diceArea instanceof HTMLElement))
      throw new Error('insertDiceElement: this.diceArea is not a valid HTMLElement.');

    if (typeof this.#createCube !== 'function')
      throw new Error('insertDiceElement: this.#createCube is not a valid function.');

    if (labels !== undefined) {
      labels = copyLabels(labels);
      if (canZero || labels.length !== max || !Number.isInteger(result) || result < 1 || result > max)
        throw new RangeError('Text faces require one-based values and one label per outcome.');
    }
    const { cube, sequence, stop, reRollDice, stopTimeout, spin } = this.#createCube(
      result,
      max,
      canZero,
      rollInfinity,
      labels,
    );
    if (!Array.isArray(sequence))
      throw new Error('insertDiceElement: invalid cube sequence returned.');

    this.diceArea.appendChild(cube);
    return { sequence, stop, reRollDice, stopTimeout, ...(spin && { spin }) };
  }

  /**
   * Clears all dice cubes from the display area.
   * Resets internal cube counter to avoid z-index conflicts.
   * @since — v1.0.6
   */
  clearDiceArea() {
    this.#previous = [];
    for (const element of this.#elements) element.dispose?.();
    this.#resetArea();
  }

  /**
   * Replace dice as one synchronous batch, carrying active Canvas spins by index.
   * @template T Result type of the render callback.
   * @param {() => T} render Synchronously append dice with rollDice, rollDices, rollText or insertDiceElement.
   * @returns {T} Value returned by the render callback.
   * @since — v2.0.0
   */
  replaceDice(render) {
    if (!this.#elements.some((element) => element.roll)) {
      this.clearDiceArea();
      return render();
    }
    const previous = this.#elements;
    this.#resetArea();
    this.#previous = previous;
    try {
      return render();
    } finally {
      this.#previous = [];
      // Keep shared animated skins alive until the new dice have subscribed.
      for (const element of previous) element.dispose?.();
    }
  }

  /**
   * Clear the dice container, tracked elements and stacking counter.
   * @since — v2.0.0
   */
  #resetArea() {
    this.#cubeId = 0;
    if (typeof HTMLElement !== 'undefined' && this.diceArea instanceof HTMLElement)
      this.diceArea.innerHTML = '';
    this.#elements = [];
  }

  /**
   * Install the built-in CSS and Canvas renderer. Display values use one
   * slot per numbered face. The winning slot appears at peak speed or stop.
   * @since — v1.0.6
   */
  #insertCreateCube() {
    /**
     * @param {number} result Sampled value or one-based text slot.
     * @param {number} max Inclusive maximum for this die.
     * @param {boolean} [canZero=this.allowZero] Allow zero as a possible outcome.
     * @param {boolean} [rollInfinity=false] Keep rolling until explicitly stopped.
     *
     * @param {readonly string[]} [labels] Text labels indexed by one-based slot minus one.
     * @returns {CubeResult} Rendered die with its display sequence and controls.
     */
    this.#createCube = (result, max, canZero = this.allowZero, rollInfinity = false, labels) => {
      // Container
      /** @type {DiceElement} DOM references and hooks for this die. */
      const diceElements = { faces: [], container: null, wrapper: null };
      const container = document.createElement('div');
      container.className = 'dice-container';
      container.style.zIndex = String(1000 + this.addCubeId()); // each dice with higher priority
      diceElements.container = container;

      const rotX = 360 * (3 + this.#rollNumber(4, true));
      const rotY = 360 * (3 + this.#rollNumber(4, true));
      const previous = this.#previous[this.#elements.length];
      const prior = previous?.roll;
      // Keep returned arrays independent, including when the next result repeats.
      /** @type {number[]} Numeric face values for this roll. */
      const sequence = [];
      const model = this.resolvedRenderer === 'canvas' ? this.#canvasModel(max) : 6;
      diceElements.roll = { max, sequence, labels };
      /** @type {(number|string)[]} Values or labels shown by the renderer. */
      const displayed = labels ? [] : sequence;
      let view = null;
      if (this.resolvedRenderer === 'canvas') {
        const motion = previous?.motion?.();
        view = createCanvasDie(this, displayed, rotX, rotY, rollInfinity, container, model, motion);
        // A real context can still fail to allocate after the capability probe.
        if (!view) this.#automaticRenderer = 'css';
      }
      const faceCount = view ? (typeof model === 'number' ? model : model.count) : 6;
      const reuseFaces =
        prior?.max === max && prior.sequence.length === faceCount &&
        (prior.labels === labels || (labels && labels.every((label, i) => prior.labels?.[i] === label)));
      if (reuseFaces) sequence.push(...prior.sequence);
      const wrapper = view?.canvas ?? document.createElement('div');
      diceElements.wrapper = wrapper;
      if (view) {
        diceElements.motion = view.motion;
        diceElements.updateSkin = view.updateSkin;
        diceElements.updateInteraction = view.updateInteraction;
        container.style.position = 'relative';
        container.style.display = 'flex';
        container.style.alignItems = 'center';
        container.style.justifyContent = 'center';
      } else {
        wrapper.className = `cube-wrapper${rollInfinity ? ' spin-infinite' : ''}`;
        if (!rollInfinity)
          wrapper.style.animation = `tinyDiceSpinCubeCustom ${this.#stopTime}ms ease-in-out forwards`;
        wrapper.style.setProperty('--rotX', `${rotX}deg`);
        wrapper.style.setProperty('--rotY', `${rotY}deg`);
      }

      let revealed = false;
      const renderFaces = () => {
        if (labels) sequence.forEach((value, i) => (displayed[i] = labels[value - 1]));
        if (view) view.render(revealed);
        else {
          displayed.forEach((value, index) => {
            let face = diceElements.faces[index];
            if (!face) {
              face = document.createElement('div');
              face.className = `face face${index + 1}`;
              this.#updateDiceFaceSkin(face);
              wrapper.appendChild(face);
              diceElements.faces.push(face);
            }
            face.textContent = String(value);
            if (labels) {
              face.style.fontSize = Math.min(32, 90 / Math.sqrt(Array.from(String(value)).length)) + 'px';
              face.style.textAlign = 'center';
              face.style.overflowWrap = 'anywhere';
              face.style.lineHeight = '1';
              face.style.overflow = 'hidden';
            }
          });
        }
        return sequence;
      };

      const randomizeFaces = (withResult = false) => {
        sequence.length = 0;
        const countSeq = new Set();
        const min = !canZero ? 0 : -1;

        if (withResult) {
          sequence.push(result);
          countSeq.add(result);
        }
        while (sequence.length < faceCount) {
          // Exhaust the range before repeating labels on a larger solid.
          if (countSeq.size >= max - min) countSeq.clear();
          let roll = max > min ? this.#rollNumber(max, canZero) : 0;
          for (let tries = 0; countSeq.has(roll); tries++) {
            roll = tries < 8 ? this.#rollNumber(max, canZero) : roll >= max ? min + 1 : roll + 1;
          }
          sequence.push(roll);
          countSeq.add(roll);
        }
        const matches = (/** @type {number} Face value to compare with the result. */ value) =>
          labels ? labels[value - 1] === labels[result - 1] : value === result;
        if (!revealed && matches(sequence[0])) {
          const other = sequence.findIndex((value) => !matches(value));
          if (other > 0) [sequence[0], sequence[other]] = [sequence[other], sequence[0]];
        }
        return renderFaces();
      };

      if (reuseFaces) renderFaces();
      else randomizeFaces();
      /** @type {ReturnType<typeof setTimeout>|null} Timer for revealing the outcome at peak speed. */
      let peakTimeout = null;
      /** @type {ReturnType<typeof setTimeout>|null} Timer for ending a finite roll. */
      let stopTimeout = null;
      const cancelTimers = () => {
        if (peakTimeout !== null) clearTimeout(peakTimeout);
        if (stopTimeout !== null) clearTimeout(stopTimeout);
        peakTimeout = stopTimeout = null;
      };
      const reveal = () => {
        const refresh = reuseFaces && !revealed;
        revealed = true;
        if (refresh) {
          // Update all markings together, once, at peak speed.
          randomizeFaces(true);
        } else if (sequence[0] !== result) {
          const index = sequence.indexOf(result);
          if (index > 0) sequence[index] = sequence[0];
          sequence[0] = result;
          renderFaces();
        }
      };
      const stop = () => {
        cancelTimers();
        reveal();
        if (view) view.stop();
        else {
          wrapper.classList.remove('spin-infinite');
          wrapper.style.animation = 'none';
          wrapper.classList.add('stopped');
        }
      };
      if (!rollInfinity) {
        peakTimeout = setTimeout(reveal, view?.peakDelay ?? this.#stopTime / 2);
        stopTimeout = setTimeout(stop, this.#stopTime);
      }
      diceElements.dispose = () => {
        cancelTimers();
        view?.dispose();
        for (const face of diceElements.faces) this.#faceSubscriptions.get(face)?.();
      };

      // Insert the cube
      container.appendChild(wrapper);
      this.#addElement(diceElements);
      return {
        cube: container, sequence, stop, reRollDice: () => randomizeFaces(), stopTimeout,
        ...(view?.spin && { spin: view.spin }),
      };
    };
  }

  /**
   * Roll one numeric die and append it when a host is available.
   *
   * @param {number} [max=this.maxValue] - Default maximum value for dice (if no individual values are given).
   * @param {boolean} [canZero=this.allowZero] - Whether 0 is a valid result.
   * @param {boolean} [rollInfinity=false] - Whether all dice should spin infinitely.
   * @returns {DiceResult} The sampled value, display sequence and controls.
   * @since — v1.0.6
   */
  rollDice(max = this.maxValue, canZero = this.allowZero, rollInfinity = undefined) {
    return this.#renderRoll(this.#rollNumber(max, canZero), max, canZero, rollInfinity);
  }

  /**
   * Build the result synchronously and attach rendering controls when a DOM is available.
   * @param {number} result Sampled value or one-based text slot.
   * @param {number} max Inclusive maximum for this die.
   * @param {boolean} canZero Allow zero as a possible outcome.
   * @param {boolean} [rollInfinity] Keep rolling until explicitly stopped.
   * @param {readonly string[]} [labels] Text labels indexed by one-based slot minus one.
   * @since — v2.0.0
   */
  #renderRoll(result, max, canZero, rollInfinity, labels) {
    /** @type {DiceResult} Result initialized with headless controls. */
    const cube = {
      reRollDice: () => [],
      stop: () => undefined,
      stopTimeout: null,
      sequence: [],
      result,
    };
    if (this.#existsHtml()) {
      const data = this.insertDiceElement(cube.result, max, canZero, rollInfinity, labels);
      cube.sequence = data.sequence;
      cube.reRollDice = data.reRollDice;
      if (data.spin) cube.spin = data.spin;
      cube.stop = data.stop;
      cube.stopTimeout = data.stopTimeout;
    }
    return cube;
  }

  /**
   * Append a text die. Repeated entries give a label more chances to win.
   * @param {readonly string[]} labels Non-empty text choices in slot order.
   * @param {boolean} [rollInfinity=false] Keep rolling until explicitly stopped.
   * @param {number} [index] Optional zero-based outcome for replay.
   * @returns {TextDiceResult} The chosen label, zero-based slot, display labels and controls.
   * @since — v2.0.0
   */
  rollText(labels, rollInfinity = false, index) {
    const faces = copyLabels(labels);
    const selected = index === undefined ? this.#rollNumber(faces.length, false) - 1 : index;
    if (!Number.isInteger(selected) || selected < 0 || selected >= faces.length)
      throw new RangeError('Text face index is out of range.');
    const die = this.#renderRoll(selected + 1, faces.length, false, rollInfinity, faces);
    /** @param {number[]} values One-based slots to convert to labels. */
    const decode = (values) => values.map((value) => faces[value - 1]);
    return {
      result: faces[selected],
      index: selected,
      get sequence() {
        return decode(die.sequence);
      },
      reRollDice: () => decode(die.reRollDice()),
      ...(die.spin && { spin: die.spin }),
      stop: die.stop,
      stopTimeout: die.stopTimeout,
    };
  }

  /**
   * Roll a list of die sizes and append the rendered dice when a host is available.
   *
   * @param {number[]} [perDieData] - Array of individual max values per die.
   * @param {boolean} [canZero=this.allowZero] - Whether 0 is a valid result on any die.
   * @param {boolean} [rollInfinity=false] - Whether all dice should spin infinitely.
   * @returns {Array<DiceResult>} - Array with results and face sequences for each die.
   * @since — v1.0.6
   */
  rollDices(perDieData = [this.maxValue], canZero = this.allowZero, rollInfinity = false) {
    const cubes = [];
    for (const max of perDieData) cubes.push(this.rollDice(max, canZero, rollInfinity));
    return cubes;
  }

  /**
   * Roll sizes or notation and replace the current batch.
   *
   * @param {string|Array<number>} [perDieInput] - Dice notation, comma-separated sizes or an array of sizes. Use rollExpression for totals.
   * @param {boolean} [canZero=this.allowZero] - Whether 0 is a valid result.
   * @param {boolean} [rollInfinity=false] - Whether dice spin infinitely.
   * @returns {Array<DiceResult>} - Array with results and face sequences for each die.
   * @since — v1.0.6
   */
  roll(perDieInput = this.maxValue ? [this.maxValue] : [], canZero = this.allowZero, rollInfinity = false) {
    const perDieData = this.parseRollConfig(perDieInput);
    return this.replaceDice(() => this.rollDices(perDieData, canZero, rollInfinity));
  }

  /**
   * Checks whether the TinyDices instance has been destroyed.
   *
   * @returns {boolean} - Returns `true` if the instance was destroyed, otherwise `false`.
   * @since — v1.1.0
   */
  get destroyed() {
    return this.#destroyed;
  }

  /**
   * Release rendering resources, empty the host, reset skins and mark the
   * instance as destroyed. Headless calculations remain available.
   * @since — v1.0.6
   */
  destroy() {
    // Clear any dice already rendered
    this.clearDiceArea();

    // Empty the host and any additional container.
    if (typeof HTMLElement !== 'undefined') {
      if (this.container instanceof HTMLElement) this.container.innerHTML = '';
      if (this.#diceBase instanceof HTMLElement) this.#diceBase.innerHTML = '';
      if (this.diceArea instanceof HTMLElement) this.diceArea.innerHTML = '';
    }

    // Drop DOM references.
    this.#diceBase = null;
    this.diceArea = null;
    this.container = null;

    // Release skin values and the prepared image.
    this.#defaultBgSkin = null;
    this.#defaultBorderSkin = null;
    this.#defaultSelectionTextSkin = null;
    this.#defaultSelectionBgSkin = null;
    this.#defaultTextSkin = null;
    this.#selectionBgSkin = null;
    this.#selectionTextSkin = null;
    this.#bgSkin = null;
    this.setBgImg(null);
    this.#textSkin = null;
    this.#borderSkin = null;

    this.#customModels.clear();
    this.#canvasModels = models;
    this.#destroyed = true;
  }
}

export default TinyDices;
