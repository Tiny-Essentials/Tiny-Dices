/** @typedef {8|10|12|20} MeshModel */
/** @typedef {6 | MeshModel} CanvasModel */
/** @typedef {number[]} Vector */
/** @typedef {{normal:Vector,u:Vector,v:Vector,center:Vector,polygon:number[][],size:number}} Face */

/** @type {readonly CanvasModel[]} */
export const models = Object.freeze([6, 8, 10, 12, 20]);

/** @param {Vector} a @param {Vector} b */
function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
/** @param {Vector} a @param {Vector} b */
function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
/** @param {Vector} a @param {Vector} b */
function sub(a, b) {
  return a.map((v, i) => v - b[i]);
}
/** @param {Vector} a @param {number} k */
function scale(a, k) {
  return a.map((v) => v * k);
}
/** @param {Vector} v */
function unit(v) {
  return scale(v, 1 / Math.hypot(...v));
}

/** @param {MeshModel} count */
function vertices(count) {
  /** @type {Vector[]} */
  const points = [];
  if (count === 10) {
    // Pentagonal trapezohedron: alternating ring heights make the kites planar.
    const h = 1.25,
      offset = h * Math.tan(Math.PI / 10) ** 2;
    points.push([0, 0, h], [0, 0, -h]);
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5;
      points.push([Math.cos(a), Math.sin(a), i % 2 ? -offset : offset]);
    }
  } else {
    const phi = (1 + Math.sqrt(5)) / 2;
    for (const a of [-1, 1]) {
      if (count === 8) {
        points.push([a, 0, 0], [0, a, 0], [0, 0, a]);
        continue;
      }
      for (const b of [-1, 1]) {
        if (count === 12) points.push([a, b, 1], [a, b, -1]);
        const x = count === 12 ? a / phi : a,
          y = b * phi;
        points.push([0, x, y], [x, y, 0], [y, 0, x]);
      }
    }
  }
  const radius = Math.max(...points.map((p) => Math.hypot(...p)));
  return points.map((p) => scale(p, 62 / radius));
}

/** Build the supporting planes once per solid. Each face gets a local
 * coordinate system for text, gradients and image textures.
 * @param {MeshModel} count
 */
function build(count) {
  const points = vertices(count);
  /** @type {Face[]} */
  const faces = [];
  const epsilon = 1e-6;
  for (let i = 0; i < points.length; i++)
    for (let j = i + 1; j < points.length; j++)
      for (let k = j + 1; k < points.length; k++) {
        const a = points[i];
        const axis = cross(sub(points[j], a), sub(points[k], a));
        if (Math.hypot(...axis) < epsilon) continue;
        const normal = unit(dot(axis, a) < 0 ? scale(axis, -1) : axis);
        const depth = dot(normal, a);
        if (
          points.some((p) => dot(normal, p) > depth + epsilon) ||
          faces.some((f) => dot(f.normal, normal) > 1 - epsilon)
        )
          continue;
        const center = scale(normal, depth);
        const corners = points
          .filter((p) => Math.abs(dot(normal, p) - depth) < epsilon)
          .map((p) => sub(p, center));
        const v = unit(scale(corners[0], -1));
        const u = cross(v, normal);
        const polygon = corners
          .map((p) => [dot(p, u), dot(p, v)])
          .sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0]));
        const size = Math.max(...polygon.flat().map(Math.abs)) * 2;
        faces.push({ normal, center, u, v, polygon, size });
      }
  if (faces.length !== count) throw new Error('Invalid die geometry');
  // Face zero points at the viewer, with its first vertex above the label.
  const basis = [faces[0].u, faces[0].v, faces[0].normal];
  /** @param {Vector} p */
  const align = (p) => basis.map((axis) => dot(p, axis));
  return faces.map((f) => ({
    ...f,
    normal: align(f.normal),
    center: align(f.center),
    u: align(f.u),
    v: align(f.v),
  }));
}

/** @type {Map<MeshModel,Face[]>} */
const cache = new Map();
/** @param {MeshModel} count */
export function geometry(count) {
  const existing = cache.get(count);
  if (existing) return existing;
  const faces = build(count);
  cache.set(count, faces);
  return faces;
}

/** @param {Vector} p @param {Vector[]} axes */
export function rotate(p, axes) {
  return axes[0].map((_, i) => p[0] * axes[0][i] + p[1] * axes[1][i] + p[2] * axes[2][i]);
}
