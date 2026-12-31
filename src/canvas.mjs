import { geometry, rotate } from './dieModels.mjs';
/** @typedef {import('./dieModels.mjs').CanvasModel | import('./dieModels.mjs').CustomModel} Model Built-in identifier or custom geometry used for drawing. */
import { outline } from './dieSurface.mjs';
import { watchFaceImage } from './faceImage.mjs';

/**
 * WebGL is only a capability probe. Dice still draw into a transparent 2D context.
 * @returns {boolean} Whether the browser passes the Canvas capability checks.
 * @since — v2.0.0
 */
export function canUseCanvas() {
  try {
    if (
      typeof window === 'undefined' ||
      typeof document === 'undefined' ||
      typeof Path2D !== 'function' ||
      typeof requestAnimationFrame !== 'function' ||
      typeof cancelAnimationFrame !== 'function'
    )
      return false;
    const { hardwareConcurrency, deviceMemory } =
      /** @type {Navigator & {deviceMemory?: number}} Browser information with an optional memory estimate. */ (window.navigator);
    if (hardwareConcurrency < 2 || (deviceMemory !== undefined && deviceMemory < 2)) return false;

    const surface = document.createElement('canvas');
    surface.width = surface.height = 1;
    if (!surface.getContext('2d', { alpha: true })) return false;

    const probe = document.createElement('canvas');
    probe.width = probe.height = 1;
    const options = { failIfMajorPerformanceCaveat: true, antialias: false };
    const gl = probe.getContext('webgl2', options) || probe.getContext('webgl', options);
    if (!gl || !('getParameter' in gl)) return false;
    try {
      if (gl.isContextLost()) return false;
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      const renderer = gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
      return !/swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render|\bwarp\b/i.test(
        renderer,
      );
    } finally {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch {
    // Browser settings can block graphics APIs or hardware hints.
    return false;
  }
}

/**
 * @param {CanvasRenderingContext2D} ctx Drawing context for gradient creation.
 * @param {string} color Face color or CSS linear gradient.
 */
function faceFill(ctx, color) {
  if (!color.startsWith('linear-gradient(')) return color;
  const stops = color.slice(16, -1).split(/,\s*(?![^()]*\))/);
  const direction = stops[0];
  let angle = Math.PI;
  if (/^(to |[-+\d])/.test(direction)) {
    stops.shift();
    if (direction.startsWith('to ')) {
      const x = Number(direction.includes('right')) - Number(direction.includes('left'));
      const y = Number(direction.includes('top')) - Number(direction.includes('bottom'));
      angle = Math.atan2(x, y);
    } else {
      angle =
        parseFloat(direction) *
        (direction.endsWith('deg') ? Math.PI / 180 : direction.endsWith('turn') ? Math.PI * 2 : 1);
    }
  }
  const x = Math.sin(angle),
    y = -Math.cos(angle);
  const radius = 50 * (Math.abs(x) + Math.abs(y));
  const gradient = ctx.createLinearGradient(-x * radius, -y * radius, x * radius, y * radius);
  stops.forEach((stop, i) => {
    const match = stop.trim().match(/^(.*?)\s+([\d.]+)%$/);
    const offset = match ? Number(match[2]) / 100 : i / Math.max(1, stops.length - 1);
    gradient.addColorStop(Math.min(1, Math.max(0, offset)), match ? match[1] : stop.trim());
  });
  return gradient;
}

/**
 * @typedef {{angle:number, speed:number}} Axis Angular position and velocity about one axis.
 * @typedef {{x:Axis, y:Axis, time:number, model:Model, labels:(number|string)[]}} CanvasMotion State passed between successive Canvas rolls.
 */

/**
 * @typedef {Object} CanvasSpinOptions Per-axis rates and timing for continuous rotation.
 * @property {number} [speed] Non-negative multiplier. Zero pauses without revealing.
 * @property {number} [x] Signed degrees per second about the X axis.
 * @property {number} [y] Signed degrees per second about the Y axis.
 * @property {number} [transitionMs] Time to blend into a new velocity.
 * @typedef {{readonly active:boolean, readonly settings:Readonly<Required<CanvasSpinOptions>>, set:(options:CanvasSpinOptions)=>boolean}} CanvasSpin Controls for inspecting and changing a running spin.
 */

/**
 * Normalize Canvas spin settings using the supplied defaults.
 * @param {CanvasSpinOptions} options Requested spin settings.
 * @param {CanvasSpinOptions} [defaults] Fallback values for omitted settings.
 * @since — v2.0.0
 */
export function spinOptions(options, defaults = {}) {
  if (!options || typeof options !== 'object' || Array.isArray(options))
    throw new TypeError('Expected Canvas spin options.');
  const {
    speed = defaults.speed ?? 1,
    x = defaults.x,
    y = defaults.y,
    transitionMs = defaults.transitionMs ?? 180,
  } = options;
  if (!Number.isFinite(speed) || speed < 0 || !Number.isFinite(transitionMs) || transitionMs < 0)
    throw new RangeError('Spin speed and transitionMs must be finite and non-negative.');
  for (const rate of [x, y]) {
    if (rate !== undefined && (!Number.isFinite(rate) || !Number.isFinite(rate * speed)))
      throw new RangeError('Spin axis rates must be finite numbers.');
  }
  return Object.freeze({ speed, x, y, transitionMs });
}

/**
 * Integrate a cosine velocity ramp, then keep the requested signed speed.
 * @param {number} rate Degrees per second, including the speed multiplier.
 * @param {number} transitionMs Time in milliseconds to reach the target speed.
 * @param {Axis} [previous] Axis state inherited from the previous motion.
 */
function infiniteAxis(rate, transitionMs, previous) {
  const target = rate / 1000;
  const angle = previous?.angle ?? 0;
  const initial = previous?.speed ?? target;
  const duration = previous ? transitionMs : 0;
  const middle = (initial + target) / 2;
  /**
   * @param {number} elapsed Milliseconds since this motion began.
   * @returns {Axis} Angle and velocity at the requested time.
   */
  return (elapsed) => {
    if (elapsed >= duration) {
      return {
        angle: (angle + middle * duration + (elapsed - duration) * target) % 360,
        speed: target,
      };
    }
    const phase = (Math.PI * elapsed) / duration;
    const delta = (target - initial) / 2;
    return {
      angle: (angle + middle * elapsed - (delta * duration * Math.sin(phase)) / Math.PI) % 360,
      speed: initial + delta * (1 - Math.cos(phase)),
    };
  };
}

/**
 * Angles are in degrees and speeds in degrees/ms. Blend the incoming speed
 * into the new spin, then brake to an exact whole turn on a finite roll.
 * @param {number} rotation Total rotation in degrees.
 * @param {number} duration Roll duration in milliseconds.
 * @param {Axis} [previous] Axis state inherited from the previous motion.
 */
function spinAxis(rotation, duration, previous) {
  const origin = previous?.angle ?? 0;
  const initial = previous?.speed ?? 0;
  const distance = rotation - origin;
  // A short, fast roll can be followed by a much longer one. Limit the
  // handoff distance so the new trajectory never needs to reverse.
  const blend = Math.min(180, duration / 3, initial > 0 ? distance / initial : Infinity);
  const cruise = (2 * distance - initial * blend) / duration;

  /**
   * @param {number} elapsed Milliseconds since this motion began.
   * @returns {Axis} Angle and velocity at the requested time.
   */
  return (elapsed) => {
    if (!previous) {
      const t = elapsed / duration;
      return {
        angle: ((rotation * (1 - Math.cos(Math.PI * t))) / 2) % 360,
        speed: (rotation * Math.PI * Math.sin(Math.PI * t)) / (2 * duration),
      };
    }
    // Integrate two half-cosine velocity curves. Their areas sum to distance.
    const braking = elapsed >= blend;
    const length = braking ? duration - blend : blend;
    const time = braking ? elapsed - blend : elapsed;
    const base = braking ? origin + ((initial + cruise) * blend) / 2 : origin;
    const from = braking ? cruise : initial;
    const to = braking ? 0 : cruise;
    const phase = (Math.PI * time) / length;
    const delta = (to - from) / 2;
    return {
      angle: (base + (from + delta) * time - (delta * length * Math.sin(phase)) / Math.PI) % 360,
      speed: from + delta * (1 - Math.cos(phase)),
    };
  };
}

/**
 * Create a Canvas die with animation and interaction controls.
 * @param {import('./index.mjs').default} dice Instance supplying skin and animation settings.
 * @param {(number|string)[]} values Face values or labels in display order.
 * @param {number} rotX Rotation about the X axis in degrees.
 * @param {number} rotY Rotation about the Y axis in degrees.
 * @param {boolean} infinite Keep spinning until explicitly stopped.
 * @param {HTMLDivElement} container Host for the rendered die.
 * @param {Model} model Target geometry for this roll.
 * @param {CanvasMotion} [previous] Motion and labels inherited from the replaced die.
 * @since — v2.0.0
 */
export function createCanvasDie(dice, values, rotX, rotY, infinite, container, model, previous) {
  const canvas = document.createElement('canvas');
  canvas.dataset.model = typeof model === 'number' ? String(model) : model.name;
  canvas.className = 'dice-canvas';
  canvas.setAttribute('role', 'img');
  // Allow room for the full diagonal of a rotating 100px cube.
  const size = 180;
  canvas.width = canvas.height = Math.ceil(size * (window.devicePixelRatio || 1));
  canvas.style.cssText = `position:relative;z-index:1;display:block;width:${size}px;height:${size}px;margin:${(100 - size) / 2}px;background:transparent`;
  let context;
  try {
    context = canvas.getContext('2d', { alpha: true });
    if (!context) throw new Error('Canvas 2D is unavailable.');
  } catch (error) {
    if (dice.renderer === 'auto') return null;
    throw error;
  }
  const ctx = context;
  const scale = canvas.width / size;
  ctx.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
  ctx.font = 'bold 34px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  let frame = 0;
  let disposed = false;
  let spinning = true;
  const duration = infinite ? 4000 : Math.max(1, dice.stopTime);
  const now = performance.now();
  const start = previous ? Math.max(previous.time, now - 32) : now;
  const defaults = spinOptions(dice.canvasSpin, { x: rotX / 4, y: rotY / 4 });
  let settings = Object.freeze({
    speed: defaults.speed,
    x: defaults.x ?? rotX / 4,
    y: defaults.y ?? rotY / 4,
    transitionMs: defaults.transitionMs,
  });
  let spinStart = start;
  let paused = false;
  let spinX = infinite
    ? infiniteAxis(settings.x * settings.speed, settings.transitionMs, previous?.x)
    : spinAxis(rotX, duration, previous?.x);
  let spinY = infinite
    ? infiniteAxis(settings.y * settings.speed, settings.transitionMs, previous?.y)
    : spinAxis(rotY, duration, previous?.y);
  // A fresh cosine spin peaks halfway through. On a restart, both
  // axes are braking after the blend, so only sample that short interval.
  let peakDelay = duration / 2;
  if (previous && !infinite) {
    const blendEnd = Math.min(180, duration / 3);
    let peakSpeed = -1;
    for (let i = 0; i <= 24; i++) {
      const elapsed = (i * blendEnd) / 24;
      const speed = Math.hypot(spinX(elapsed).speed, spinY(elapsed).speed);
      if (speed > peakSpeed) {
        peakSpeed = speed;
        peakDelay = Math.max(0, elapsed - (now - start));
      }
    }
  }
  let time = start;
  let axisX = spinX(0);
  let axisY = spinY(0);
  /** @type {CanvasSpin | undefined} Live controls for an infinite roll. */
  const spin = infinite
    ? {
        get active() {
          return spinning && !disposed;
        },
        get settings() {
          return settings;
        },
        set(options) {
          if (!spinning || disposed) return false;
          const next = spinOptions(options, settings);
          const x = next.x ?? settings.x,
            y = next.y ?? settings.y;
          const changed = next.speed !== settings.speed || x !== settings.x || y !== settings.y;
          settings = Object.freeze({ ...next, x, y });
          if (changed) {
            // Anchor to the last displayed orientation, including mid-transition changes.
            spinStart = paused ? Math.max(time, performance.now()) : time;
            if (paused) {
              paused = false;
              frame = requestAnimationFrame(animate);
            }
            spinX = infiniteAxis(x * settings.speed, settings.transitionMs, axisX);
            spinY = infiniteAxis(y * settings.speed, settings.transitionMs, axisY);
          }
          return true;
        },
      }
    : undefined;
  // Keep the visible numbers until each face rotates out of view.
  const labels = previous?.labels ?? [];
  let activeModel = previous?.model ?? model;
  // A coin can expose half its rim and one cap. Prisms also expose a cap.
  /** @param {Model} n Model whose visible faces determine layer capacity. */
  const visibleLimit = (n) => typeof n === 'object' ? n.faces.length : (n === 2 ? 17 : Math.ceil(n / 2) + Number(n % 2 === 1));
  const layerCount = Math.max(visibleLimit(activeModel), visibleLimit(model));
  function switchModel() {
    activeModel = model;
    labels.length = 0;
  }
  let resize = dice.autoResizeImages;
  let aspect = 1;
  /** @type {HTMLImageElement | HTMLCanvasElement | VideoFrame | null} Current face texture. */
  let image = null;
  /** @type {string|null} URL of the subscribed face image. */
  let source = null;
  /** @type {(() => void) | undefined} Cleanup callback for the current image subscription. */
  let unsubscribe;
  // Browsers without ImageDecoder animate native images behind the canvas.
  /** @type {HTMLImageElement[]} Image layers for visible faces. */
  const layers = [];
  function clearLayers() {
    for (const layer of layers) layer.remove();
    layers.length = 0;
  }
  /** @type {import('./faceImage.mjs').Paint} Refresh the texture when a frame arrives. */
  function paint(next, ratio) {
    aspect = ratio;
    image = next;
    if (!next && source) {
      for (let i = 0; i < layerCount; i++) {
        const layer = new Image();
        layer.alt = '';
        layer.style.cssText =
          'position:absolute;left:0;top:0;width:100px;height:100px;border-radius:10px;pointer-events:none';
        layer.style.objectFit = resize ? 'contain' : 'fill';
        layer.src = source;
        container.appendChild(layer);
        layers.push(layer);
      }
    }
    draw();
  }
  /** @type {string | CanvasGradient} Solid color or gradient for the face background. */
  let fill = '';
  let text = '';
  const border = document.createElement('div').style;

  function draw() {
    if (disposed || !values.length) return;
    ctx.clearRect(-size / 2, -size / 2, size, size);
    const a = (axisX.angle * Math.PI) / 180;
    const b = (axisY.angle * Math.PI) / 180;
    const cx = Math.cos(a),
      sx = Math.sin(a),
      cy = Math.cos(b),
      sy = Math.sin(b);
    // Rotate the die's local axes around Y then X. Positive Z faces the viewer.
    const x = [cy, sx * sy, -cx * sy];
    const y = [0, cx, sx];
    const z = [sy, -sx * cy, cx * cy];
    const right = x.map((n) => -n);
    const back = z.map((n) => -n);
    const top = y.map((n) => -n);
    const faces = [
      [z, x, y],
      [x, back, y],
      [back, right, y],
      [right, z, y],
      [top, x, z],
      [y, x, back],
    ];
    // Round the outside of the whole solid, not each face independently.
    const axes = [x, y, z];
    const count = typeof activeModel === 'number' ? activeModel : activeModel.count;
    const mesh = typeof activeModel === 'object' ? activeModel.faces :
      activeModel === 6 ? null : geometry(activeModel);
    const body = mesh ? null : outline(axes);
    const bordered =
      border.borderStyle && border.borderStyle !== 'none' && border.borderStyle !== 'hidden';
    ctx.save();
    if (body) ctx.clip(body);
    if (bordered) {
      ctx.strokeStyle = border.borderColor;
      if (border.borderStyle === 'dashed') ctx.setLineDash([8, 5]);
      if (border.borderStyle === 'dotted') ctx.setLineDash([2, 4]);
    }
    let visible = 0;
    for (let i = 0; i < (mesh?.length ?? count); i++) {
      const face = mesh?.[i];
      const normal = face ? rotate(face.normal, axes) : faces[i][0];
      if (normal[2] <= 0.0001) {
        if (activeModel === model) delete labels[i];
        continue;
      }
      const u = face ? rotate(face.u, axes) : faces[i][1];
      const v = face ? rotate(face.v, axes) : faces[i][2];
      const center = face ? rotate(face.center, axes) : normal.map((n) => n * 50);
      const k = (face?.size ?? 100) / 100;
      /** @type {[number,number,number,number,number,number]} Affine transform from face coordinates to the canvas. */
      const matrix = [u[0] * k, u[1] * k, v[0] * k, v[1] * k, center[0], center[1]];
      ctx.save();
      ctx.transform(...matrix);
      ctx.beginPath();
      if (face) {
        for (const [x, y] of face.polygon) ctx.lineTo(x / k, y / k);
        ctx.closePath();
      } else ctx.rect(-50, -50, 100, 100);
      ctx.clip();
      const shade = (1 - normal[2]) * 0.14;
      if (layers.length) {
        const style = layers[visible++].style;
        style.display = 'block';
        style.transform = 'matrix(' + matrix.join(',') + ')';
        style.borderRadius = face ? '0' : '10px';
        style.clipPath = face
          ? 'polygon(' +
            face.polygon.map(([x, y]) => 50 + x / k + '% ' + (50 + y / k) + '%').join(',') +
            ')'
          : 'none';
        style.background = background;
        style.filter = 'brightness(' + (1 - shade) + ')';
      } else {
        ctx.fillStyle = fill;
        ctx.fill();
        if (image) {
          const w = resize ? Math.min(100, 100 * aspect) : 100;
          const h = resize ? Math.min(100, 100 / aspect) : 100;
          ctx.drawImage(image, -w / 2, -h / 2, w, h);
        }
        // Darken existing pixels without adding opacity to transparent areas.
        ctx.globalCompositeOperation = 'source-atop';
        ctx.fillStyle = 'rgba(0,0,0,' + shade + ')';
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
      if (face) {
        if (bordered) {
          ctx.lineWidth = parseFloat(border.borderWidth) / k;
          ctx.stroke();
        }
        ctx.globalAlpha =
          count >= 24
            ? 0.25 + 0.75 * Math.min(1, normal[2]) ** 24
            : 0.4 + 0.6 * normal[2] ** 4;
      }
      if (i < count) {
        ctx.fillStyle = text;
        const label = String(labels[i] ?? values[i]);
        if (!face) ctx.fillText(label, 0, 1, 88);
        else {
          const kite = typeof activeModel === 'number' && (count === 10 || (count >= 14 && count <= 18));
          let width = 42;
          let font = 30;
          if (face.clearance) {
            width = (1.65 * face.clearance) / k;
            font = (1.45 * face.clearance) / k;
          } else if (kite) {
            width = 340 / count;
            font = Math.min(30, 390 / count);
          } else if (count === 2) {
            width = 80;
            font = 36;
          } else if (count === 12) width = 62;
          else if (count % 2 === 1) width = Math.min(80, (face.polygon[1][0] * 1.7) / k);
          ctx.font = 'bold ' + font + 'px "Segoe UI", sans-serif';
          ctx.fillText(label, 0, kite ? 6 : 1, width);
        }
      }
      ctx.restore();
    }
    if (body && bordered) {
      ctx.lineWidth = 2 * parseFloat(border.borderWidth);
      ctx.stroke(body);
    }
    ctx.restore();
    for (let i = visible; i < layers.length; i++) layers[i].style.display = 'none';
  }

  let background = '';
  function updateSkin() {
    background = dice.bgSkin || 'transparent';
    fill = faceFill(ctx, background);
    text = dice.textSkin || 'white';
    border.border = dice.borderSkin || '';
    if (source !== dice.bgImg || resize !== dice.autoResizeImages) {
      const previousSubscription = unsubscribe;
      resize = dice.autoResizeImages;
      clearLayers();
      image = null;
      source = dice.bgImg;
      unsubscribe = source ? watchFaceImage(dice, source, paint) : undefined;
      // Subscribe first so a resize toggle keeps the decoder and frame clock.
      previousSubscription?.();
    }
    draw();
  }

  /** @param {number} timestamp Animation frame time in milliseconds. */
  function animate(timestamp) {
    if (disposed || !spinning) return;
    time = Math.max(timestamp, start);
    const elapsed = time - start;
    // Preserve the outgoing shape during the first frames of a restart.
    if (activeModel !== model && elapsed >= Math.min(100, duration / 3)) switchModel();
    if (!infinite && elapsed >= duration) {
      stop();
    } else {
      const phase = Math.max(0, time - spinStart);
      axisX = spinX(phase);
      axisY = spinY(phase);
      // Keep the controller alive without repainting a stationary die.
      paused =
        infinite &&
        activeModel === model &&
        phase >= settings.transitionMs &&
        axisX.speed === 0 &&
        axisY.speed === 0;
      if (!paused) frame = requestAnimationFrame(animate);
    }
    draw();
  }

  // The visible canvas has transparent margins that overlap adjacent dice.
  // Capture on the 100px container so only its own die receives a drag.
  /** @type {{id:number, x:number, y:number, pitch:number, yaw:number}|null} Captured pointer and orientation at the start of a drag. */
  let drag = null;
  let returning = false;

  function release() {
    const id = drag?.id;
    drag = null;
    if (id !== undefined && container.hasPointerCapture(id)) container.releasePointerCapture(id);
    window.removeEventListener('blur', returnHome);
  }

  function returnHome() {
    if (!drag) return;
    release();
    container.style.cursor = 'grab';
    const pitch = axisX.angle,
      yaw = axisY.angle;
    const startTime = performance.now();
    const instant = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    returning = true;
    /** @param {number} now Frame time during the return to the resting pose. */
    function settle(now) {
      if (!returning || disposed) return;
      const t = instant ? 1 : Math.max(0, Math.min(1, (now - startTime) / 260));
      const weight = (1 - t) ** 3;
      axisX = { angle: pitch * weight, speed: 0 };
      axisY = { angle: yaw * weight, speed: 0 };
      draw();
      if (t < 1) frame = requestAnimationFrame(settle);
      else returning = false;
    }
    settle(startTime);
  }

  /** @param {PointerEvent} event Pointer press that starts inspection. */
  function beginDrag(event) {
    if (drag || event.button !== 0 || spinning || disposed || !dice.canvasInteraction) return;
    container.setPointerCapture(event.pointerId);
    cancelAnimationFrame(frame);
    returning = false;
    drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      pitch: axisX.angle,
      yaw: axisY.angle,
    };
    container.style.cursor = 'grabbing';
    window.addEventListener('blur', returnHome);
  }
  /** @param {number} degrees Angle to wrap around zero. */
  const wrap = (degrees) => degrees - 360 * Math.round(degrees / 360);
  /** @param {PointerEvent} event Pointer movement used to rotate the die. */
  function moveDrag(event) {
    if (!drag || drag.id !== event.pointerId) return;
    axisX = { angle: wrap(drag.pitch - (event.clientY - drag.y) * 1.5), speed: 0 };
    axisY = { angle: wrap(drag.yaw + (event.clientX - drag.x) * 1.5), speed: 0 };
    draw();
  }
  /** @param {PointerEvent} event Pointer event ending inspection. */
  function endDrag(event) {
    if (drag?.id === event.pointerId) returnHome();
  }

  function updateInteraction() {
    const enabled = !disposed && !spinning && dice.canvasInteraction;
    if (!enabled) {
      release();
      if (!spinning && !disposed) {
        returning = false;
        cancelAnimationFrame(frame);
        axisX = axisY = { angle: 0, speed: 0 };
        draw();
      }
    }
    container.style.touchAction = enabled ? 'none' : '';
    container.style.cursor = enabled ? (drag ? 'grabbing' : 'grab') : '';
    container.style.userSelect = enabled ? 'none' : '';
    canvas.style.pointerEvents = dice.canvasInteraction ? 'none' : '';
    if (enabled) {
      container.addEventListener('pointerdown', beginDrag);
      container.addEventListener('pointermove', moveDrag);
      container.addEventListener('pointerup', endDrag);
      container.addEventListener('pointercancel', endDrag);
      container.addEventListener('lostpointercapture', endDrag);
    } else {
      container.removeEventListener('pointerdown', beginDrag);
      container.removeEventListener('pointermove', moveDrag);
      container.removeEventListener('pointerup', endDrag);
      container.removeEventListener('pointercancel', endDrag);
      container.removeEventListener('lostpointercapture', endDrag);
    }
  }

  function stop() {
    if (disposed) return;
    release();
    returning = false;
    spinning = false;
    cancelAnimationFrame(frame);
    switchModel();
    axisX = axisY = { angle: 0, speed: 0 };
    updateInteraction();
  }

  updateSkin();
  updateInteraction();
  frame = requestAnimationFrame(animate);
  return {
    canvas,
    spin,
    peakDelay,
    updateSkin,
    updateInteraction,
    render(revealed = false) {
      // The peak replaces even the labels carried over from an interrupted spin.
      if (revealed) switchModel();
      canvas.setAttribute('aria-label', String(values[0]));
      draw();
    },
    stop() {
      stop();
      draw();
    },
    motion() {
      if (disposed || (!spinning && !drag && !returning)) return;
      return {
        x: axisX,
        y: axisY,
        time,
        model: activeModel,
        labels:
          activeModel !== model ? labels.slice() : values.map((value, i) => labels[i] ?? value),
      };
    },
    dispose() {
      disposed = true;
      updateInteraction();
      cancelAnimationFrame(frame);
      unsubscribe?.();
      clearLayers();
    },
  };
}
