import { outline } from './dieSurface.mjs';
import { watchFaceImage } from './faceImage.mjs';

/**
 * WebGL is only a capability probe. Dice still draw into a transparent 2D context.
 * @returns {boolean}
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
      /** @type {Navigator & {deviceMemory?: number}} */ (window.navigator);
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

/** @param {CanvasRenderingContext2D} ctx @param {string} color */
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
 * @param {import('./index.mjs').default} dice
 * @param {number[]} values
 * @param {number} rotX
 * @param {number} rotY
 * @param {boolean} infinite
 * @param {HTMLDivElement} container
 */
export function createCanvasCube(dice, values, rotX, rotY, infinite, container) {
  const canvas = document.createElement('canvas');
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
  let progress = 0;
  const duration = infinite ? 4000 : Math.max(1, dice.stopTime);
  const start = performance.now();
  /** @type {HTMLImageElement | VideoFrame | null} */
  let image = null;
  /** @type {string|null} */
  let source = null;
  /** @type {(() => void) | undefined} */
  let unsubscribe;
  // Browsers without ImageDecoder animate native images behind the canvas.
  /** @type {HTMLImageElement[]} */
  const layers = [];
  function clearLayers() {
    for (const layer of layers) layer.remove();
    layers.length = 0;
  }
  /** @param {HTMLImageElement | VideoFrame | null} next */
  function paint(next) {
    image = next;
    if (!next && source) {
      for (let i = 0; i < 3; i++) {
        const layer = new Image();
        layer.alt = '';
        layer.style.cssText =
          'position:absolute;left:0;top:0;width:100px;height:100px;border-radius:10px;pointer-events:none';
        layer.src = source;
        container.appendChild(layer);
        layers.push(layer);
      }
    }
    draw();
  }
  /** @type {string | CanvasGradient} */
  let fill = '';
  let text = '';
  const border = document.createElement('div').style;

  function draw() {
    if (disposed || !values.length) return;
    ctx.clearRect(-size / 2, -size / 2, size, size);
    const a = (progress * rotX * Math.PI) / 180;
    const b = (progress * rotY * Math.PI) / 180;
    const cx = Math.cos(a),
      sx = Math.sin(a),
      cy = Math.cos(b),
      sy = Math.sin(b);
    // Rotate the cube's local axes around Y then X. Positive Z faces the viewer.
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
    const body = outline([x, y, z]);
    ctx.save();
    ctx.clip(body);
    let visible = 0;
    faces.forEach(([normal, u, v], i) => {
      if (normal[2] <= 0.0001) return;
      ctx.save();
      // Orthographic projection of the face's two tangent vectors and center.
      ctx.transform(u[0], u[1], v[0], v[1], normal[0] * 50, normal[1] * 50);
      ctx.beginPath();
      ctx.rect(-50, -50, 100, 100);
      ctx.clip();
      const shade = (1 - normal[2]) * 0.14;
      if (layers.length) {
        const style = layers[visible++].style;
        style.display = 'block';
        style.transform =
          'matrix(' + [u[0], u[1], v[0], v[1], normal[0] * 50, normal[1] * 50].join(',') + ')';
        style.background = background;
        style.filter = 'brightness(' + (1 - shade) + ')';
      } else {
        ctx.fillStyle = fill;
        ctx.fill();
        if (image) ctx.drawImage(image, -50, -50, 100, 100);
        // Darken existing pixels without adding opacity to transparent areas.
        ctx.globalCompositeOperation = 'source-atop';
        ctx.fillStyle = 'rgba(0,0,0,' + shade + ')';
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.fillStyle = text;
      ctx.fillText(String(values[i]), 0, 1, 88);
      ctx.restore();
    });
    if (border.borderStyle && border.borderStyle !== 'none' && border.borderStyle !== 'hidden') {
      ctx.strokeStyle = border.borderColor;
      ctx.lineWidth = 2 * parseFloat(border.borderWidth);
      if (border.borderStyle === 'dashed') ctx.setLineDash([8, 5]);
      if (border.borderStyle === 'dotted') ctx.setLineDash([2, 4]);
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
    if (source !== dice.bgImg) {
      unsubscribe?.();
      clearLayers();
      image = null;
      source = dice.bgImg;
      unsubscribe = source ? watchFaceImage(source, paint) : undefined;
    }
    draw();
  }

  /** @param {number} time */
  function animate(time) {
    const t = Math.max(0, time - start) / duration;
    progress = infinite ? t % 1 : (1 - Math.cos(Math.PI * Math.min(1, t))) / 2;
    draw();
    if (!disposed && (infinite || t < 1)) frame = requestAnimationFrame(animate);
  }

  updateSkin();
  frame = requestAnimationFrame(animate);
  return {
    canvas,
    updateSkin,
    render() {
      canvas.setAttribute('aria-label', String(values[0]));
      draw();
    },
    stop() {
      cancelAnimationFrame(frame);
      progress = 0;
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      unsubscribe?.();
      clearLayers();
    },
  };
}
