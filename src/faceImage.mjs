/**
 * A null frame asks the renderer to project a native animated image instead.
 * @typedef {(frame: HTMLImageElement | VideoFrame | null) => void} Paint
 */

/** @type {Map<string, ReturnType<typeof loadImage>>} */
const images = new Map();

/**
 * Dice using the same skin share a decoder, frame clock and current frame.
 * @param {string} url
 * @param {Paint} paint
 */
export function watchFaceImage(url, paint) {
  let image = images.get(url);
  if (!image) {
    image = loadImage(url);
    images.set(url, image);
  }
  const shared = image;
  shared.listeners.add(paint);
  if (shared.frame !== undefined) paint(shared.frame);
  return () => {
    shared.listeners.delete(paint);
    if (!shared.listeners.size) {
      images.delete(url);
      shared.dispose();
    }
  };
}

/** @param {string} url */
function loadImage(url) {
  /** @type {Set<Paint>} */
  const listeners = new Set();
  /** @type {HTMLImageElement | VideoFrame | null | undefined} */
  let current;
  /** @type {ImageDecoder | undefined} */
  let decoder;
  /** @type {number | undefined} */
  let timer;
  let disposed = false;
  const still = new Image();

  /** @param {Parameters<Paint>[0]} frame */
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
    if (
      (format === 'png' && !binary.slice(0, binary.indexOf('IDAT')).includes('acTL')) ||
      (format === 'webp' && !(binary.slice(12, 16) === 'VP8X' && binary.charCodeAt(20) & 2))
    ) {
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
