/**
 * @typedef {HTMLImageElement | VideoFrame | HTMLCanvasElement} Frame Drawable source for a face texture.
 * @typedef {(frame: Frame | null, aspect: number, cssUrl:string) => void} Paint Callback receiving a frame, aspect ratio and CSS URL.
 * @typedef {{image: HTMLImageElement | HTMLCanvasElement, cssUrl:string, delay:number}} Texture Prepared image and its display duration.
 * @typedef {ReturnType<typeof prepare>} Skin Prepared image resource shared by subscribers.
 */

// Instances receiving the same upload together can share all prepared frames.
const pending = /** @type {Map<string,Skin>} In-progress preparations keyed by URL. */ (new Map());
/** @type {WeakMap<object,Skin>} Current prepared resource for each dice instance. */
const skins = new WeakMap();

/**
 * Replace the owner’s face image and share pending preparation for the same URL.
 * @param {object} owner Instance receiving the image.
 * @param {string|null} url Image URL or null to clear the prepared resource.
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
 * Subscribe to face image updates and return a cleanup function.
 * @param {object} owner Instance requesting the texture.
 * @param {string} url Image URL to watch.
 * @param {Paint} paint Callback for frame updates.
 * @param {boolean} [css] Use CSS image playback.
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

/** @param {string} url Source image URL. */
function prepare(url) {
  // The model is unknown at upload. The coin is the widest texture at 102 CSS pixels.
  const limit = Math.ceil(102 * (window.devicePixelRatio || 1));
  /** @type {Texture[]} Prepared frames in playback order. */
  const frames = [];
  /** @type {Set<Paint>} Paint callbacks awaiting frame updates. */
  const listeners = new Set();
  let aspect = 1,
    repetitions = 0,
    index = 0,
    loops = 0,
    complete = false;
  /** @type {number|undefined} Timer for advancing animated frames. */
  let timer;

  /**
   * @param {Frame} source Frame to resize.
   * @param {number} delay Display duration for this frame.
   */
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

  /**
   * @param {Paint} paint Callback for frame updates.
   * @param {boolean} css Use CSS image playback.
   */
  function watch(paint, css) {
    let cancelled = false;
    /** @type {(()=>void)|undefined} Cleanup callback for original image playback. */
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

/**
 * @param {string} format Image format identifier.
 * @param {string} binary Binary image data represented as a string.
 */
function isStill(format, binary) {
  return (
    (format === 'png' && !binary.slice(0, binary.indexOf('IDAT')).includes('acTL')) ||
    (format === 'webp' && !(binary.slice(12, 16) === 'VP8X' && binary.charCodeAt(20) & 2))
  );
}
/** @type {Map<string, ReturnType<typeof loadImage>>} Shared original image loads indexed by URL. */
const images = new Map();

/**
 * Dice using the same skin share a decoder, frame clock and current frame.
 * @param {string} url Source image URL.
 * @param {Paint} paint Callback for frame updates.
 */
function watchOriginal(url, paint) {
  let image = images.get(url);
  if (!image) {
    image = loadImage(url);
    images.set(url, image);
  }
  const shared = image;
  /** @param {HTMLImageElement|VideoFrame|null} frame Current frame or null when unavailable. */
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

/** @param {string} url Source image URL. */
function loadImage(url) {
  /** @type {Set<(frame:HTMLImageElement|VideoFrame|null)=>void>} Subscribers to original frame updates. */
  const listeners = new Set();
  /** @type {HTMLImageElement | VideoFrame | null | undefined} Latest frame, undefined while loading. */
  let current;
  /** @type {ImageDecoder | undefined} Decoder for animated image frames. */
  let decoder;
  /** @type {number | undefined} Timer for advancing animated frames. */
  let timer;
  let disposed = false;
  const still = new Image();

  /** @param {HTMLImageElement|VideoFrame|null} frame Current frame or null when unavailable. */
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

  /**
   * @param {string} type Image MIME type.
   * @param {Uint8Array} data Encoded image bytes.
   */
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
