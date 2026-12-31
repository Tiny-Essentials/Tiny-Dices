/**
 * @typedef {HTMLImageElement | VideoFrame | HTMLCanvasElement} Frame
 * @typedef {(frame: Frame | null, aspect: number, cssUrl:string) => void} Paint
 * @typedef {{image: HTMLImageElement | HTMLCanvasElement, cssUrl:string, delay:number}} Texture
 * @typedef {ReturnType<typeof prepare>} Skin
 */

// Instances receiving the same upload together can share all prepared frames.
const pending = /** @type {Map<string,Skin>} */ (new Map());
/** @type {WeakMap<object,Skin>} */
const skins = new WeakMap();

/**
 * @param {object} owner @param {string|null} url
 * @since — v2.0.0
 */
export function uploadFaceImage(owner, url) {
  skins.delete(owner);
  if (!url || typeof Image === 'undefined' || typeof document === 'undefined')
    return Promise.resolve();
  let skin = pending.get(url);
  if (!skin) {
    skin = prepare(url);
    pending.set(url, skin);
    skin.ready.then(() => pending.delete(url));
  }
  skins.set(owner, skin);
  return skin.ready;
}

/**
 * @param {object} owner @param {string} url @param {Paint} paint @param {boolean} [css]
 * @since — v2.0.0
 */
export function watchFaceImage(owner, url, paint, css = false) {
  const skin = skins.get(owner);
  if (skin?.url === url) return skin.watch(paint, css);
  if (css) {
    paint(null, 1, url);
    return () => {};
  }
  return watchOriginal(url, paint);
}

/** @param {string} url */
function prepare(url) {
  // The model is unknown at upload. The coin is the widest texture at 102 CSS pixels.
  const limit = Math.ceil(102 * (window.devicePixelRatio || 1));
  /** @type {Texture[]} */
  const frames = [];
  /** @type {Set<Paint>} */
  const listeners = new Set();
  let aspect = 1,
    repetitions = 0,
    index = 0,
    loops = 0,
    complete = false;
  /** @type {number|undefined} */
  let timer;

  /** @param {Frame} source @param {number} delay */
  function resize(source, delay) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(limit * Math.min(1, aspect)));
    canvas.height = Math.max(1, Math.round(limit * Math.min(1, 1 / aspect)));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw Error('Texture preparation unavailable');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    frames.push({ image: canvas, cssUrl: canvas.toDataURL(), delay });
  }

  async function optimize() {
    const still = new Image();
    still.src = url;
    await still.decode();
    aspect = still.naturalWidth / still.naturalHeight;
    const oversized = Math.max(still.naturalWidth, still.naturalHeight) > limit;
    const format = /^data:image\/(\w+);base64,/i.exec(url)?.[1].toLowerCase();
    if (!format) return; // External sources retain native playback and origin restrictions.
    const jpeg = format === 'jpeg' || format === 'jpg';
    const binary = jpeg ? '' : atob(url.slice(url.indexOf(',') + 1));
    if (jpeg || isStill(format, binary)) {
      if (oversized) resize(still, 0);
      else frames.push({ image: still, cssUrl: url, delay: 0 });
      return;
    }
    if (!oversized) return;
    if (typeof ImageDecoder === 'undefined') return;
    const codec = new ImageDecoder({
      type: 'image/' + (format === 'apng' ? 'png' : format),
      data: Uint8Array.from(binary, (c) => c.charCodeAt(0)),
      preferAnimation: true,
    });
    try {
      await codec.tracks.ready;
      const track = codec.tracks.selectedTrack;
      // A decoder may only expose the first frame of an animated file.
      if (!track?.animated || track.frameCount < 2) return;
      // Bound the decoded cache. Very long animations use the original player.
      if (track.frameCount * limit * limit * Math.min(aspect, 1 / aspect) > 8 * 1024 * 1024) return;
      repetitions = track.repetitionCount;
      for (let frameIndex = 0; frameIndex < track.frameCount; frameIndex++) {
        const { image } = await codec.decode({ frameIndex });
        try {
          resize(image, (image.duration || 100000) / 1000);
        } finally {
          image.close();
        }
      }
    } finally {
      codec.close();
    }
  }
  const ready = optimize()
    .catch(() => {
      frames.length = 0;
    })
    .then(() => {
      complete = true;
    });

  function advance() {
    if (++index === frames.length) {
      if (repetitions >= 0 && loops++ >= repetitions) {
        index--;
        return;
      }
      index = 0;
    }
    const frame = frames[index];
    for (const paint of listeners) paint(frame.image, aspect, frame.cssUrl);
    if (listeners.size) timer = window.setTimeout(advance, frame.delay);
  }

  /** @param {Paint} paint @param {boolean} css */
  function watch(paint, css) {
    let cancelled = false;
    /** @type {(()=>void)|undefined} */
    let original;
    function start() {
      if (cancelled) return;
      if (!frames.length) {
        if (css) paint(null, aspect, url);
        else original = watchOriginal(url, paint);
        return;
      }
      const frame = frames[index];
      paint(frame.image, aspect, frame.cssUrl);
      if (frames.length > 1) {
        listeners.add(paint);
        if (listeners.size === 1) timer = window.setTimeout(advance, frame.delay);
      }
    }
    if (complete) start();
    else ready.then(start);
    return () => {
      cancelled = true;
      original?.();
      listeners.delete(paint);
      if (!listeners.size) {
        window.clearTimeout(timer);
        index = loops = 0;
      }
    };
  }
  return { url, ready, watch };
}

/** @param {string} format @param {string} binary */
function isStill(format, binary) {
  return (
    (format === 'png' && !binary.slice(0, binary.indexOf('IDAT')).includes('acTL')) ||
    (format === 'webp' && !(binary.slice(12, 16) === 'VP8X' && binary.charCodeAt(20) & 2))
  );
}
/** @type {Map<string, ReturnType<typeof loadImage>>} */
const images = new Map();

/**
 * Dice using the same skin share a decoder, frame clock and current frame.
 * @param {string} url
 * @param {Paint} paint
 */
function watchOriginal(url, paint) {
  let image = images.get(url);
  if (!image) {
    image = loadImage(url);
    images.set(url, image);
  }
  const shared = image;
  /** @param {HTMLImageElement|VideoFrame|null} frame */
  const listener = (frame) =>
    paint(
      frame,
      !frame
        ? 1
        : 'naturalWidth' in frame
          ? frame.naturalWidth / frame.naturalHeight
          : frame.displayWidth / frame.displayHeight,
      url,
    );
  shared.listeners.add(listener);
  if (shared.frame !== undefined) listener(shared.frame);
  return () => {
    shared.listeners.delete(listener);
    if (!shared.listeners.size) {
      images.delete(url);
      shared.dispose();
    }
  };
}

/** @param {string} url */
function loadImage(url) {
  /** @type {Set<(frame:HTMLImageElement|VideoFrame|null)=>void>} */
  const listeners = new Set();
  /** @type {HTMLImageElement | VideoFrame | null | undefined} */
  let current;
  /** @type {ImageDecoder | undefined} */
  let decoder;
  /** @type {number | undefined} */
  let timer;
  let disposed = false;
  const still = new Image();

  /** @param {HTMLImageElement|VideoFrame|null} frame */
  function publish(frame) {
    if (current && 'close' in current) current.close();
    current = frame;
    for (const paint of listeners) paint(frame);
  }

  function releaseDecoder() {
    const active = decoder;
    decoder = undefined;
    active?.close();
  }

  /** @param {string} type @param {Uint8Array} data */
  async function play(type, data) {
    const codec = new ImageDecoder({ type, data, preferAnimation: true });
    decoder = codec;
    await codec.tracks.ready;
    if (disposed) return;
    const track = codec.tracks.selectedTrack;
    if (!track?.animated || track.frameCount < 2) {
      // Some decoders expose only the first frame of animated PNG/WebP.
      if (type === 'image/png' || type === 'image/webp') nativePlayback();
      else releaseDecoder();
      return;
    }
    const { frameCount, repetitionCount } = track;
    let index = 0;
    let repeats = 0;
    async function next() {
      const { image } = await codec.decode({ frameIndex: index });
      if (disposed) {
        image.close();
        return;
      }
      const delay = (image.duration || 100000) / 1000;
      publish(image);
      if (++index === frameCount) {
        if (repetitionCount >= 0 && repeats++ >= repetitionCount) {
          releaseDecoder();
          return;
        }
        index = 0;
      }
      timer = window.setTimeout(() => next().catch(nativePlayback), delay);
    }
    await next();
  }

  function nativePlayback() {
    if (disposed) return;
    releaseDecoder();
    publish(null);
  }

  still.onload = () => {
    const match = /^data:image\/(gif|webp|apng|png|avif);base64,/i.exec(url);
    if (!match) {
      // Let the browser handle external animated sources without a second fetch.
      if (!url.startsWith('data:') && !/\.jpe?g(?:[?#]|$)/i.test(url)) nativePlayback();
      else publish(still);
      return;
    }
    const format = match[1].toLowerCase();
    const binary = atob(url.slice(match[0].length));
    // PNG animation control precedes the first IDAT. WebP uses the VP8X animation flag.
    if (isStill(format, binary)) {
      publish(still);
      return;
    }
    if (typeof ImageDecoder === 'undefined') return nativePlayback();
    publish(still);
    const type = 'image/' + (format === 'apng' ? 'png' : format);
    play(
      type,
      Uint8Array.from(binary, (c) => c.charCodeAt(0)),
    ).catch(nativePlayback);
  };
  still.src = url;
  return {
    listeners,
    get frame() {
      return current;
    },
    dispose() {
      disposed = true;
      still.onload = null;
      window.clearTimeout(timer);
      releaseDecoder();
      if (current && 'close' in current) current.close();
    },
  };
}
