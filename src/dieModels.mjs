/** @typedef {2|3|5|7|8|9|10|12|14|16|18|20|24|30|50|60|100} MeshModel Built-in sizes rendered with a polygon mesh. */
/** @typedef {6 | MeshModel} CanvasModel Built-in die sizes including the rounded cube. */
/** @typedef {number[]} Vector Cartesian components of a point or direction. */
/** @typedef {{normal:Vector,u:Vector,v:Vector,center:Vector,polygon:number[][],size:number,clearance?:number}} Face Face geometry and local axes for projecting labels. */

/** @param {CanvasModel[]} values Die sizes included in the pack. */
const pack = (...values) => Object.freeze(values);

const groups = {
  coin: pack(2),
  prisms: pack(3, 5, 7, 9),
  regular: pack(6, 8, 12, 20),
  trapezohedra: pack(10, 14, 16, 18),
  faceted: pack(24, 30, 50, 60, 100),
};

/**
 * Supported Canvas die face counts in ascending order.
 * @since — v2.0.0
 */
export const models = Object.freeze(
  Object.values(groups)
    .flat()
    .sort((a, b) => a - b),
);
/**
 * Canvas model packs by geometry, including the complete set.
 * @since — v2.0.0
 */
export const canvasModelPacks = Object.freeze({ all: models, ...groups });

/**
 * @param {Vector} a First vector.
 * @param {Vector} b Second vector.
 */
function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
/**
 * @param {Vector} a First vector.
 * @param {Vector} b Second vector.
 */
function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
/**
 * @param {Vector} a Starting vector.
 * @param {Vector} b Vector to subtract.
 */
function sub(a, b) {
  return a.map((v, i) => v - b[i]);
}
/**
 * @param {Vector} a Vector to scale.
 * @param {number} k Scale factor.
 */
function scale(a, k) {
  return a.map((v) => v * k);
}
/** @param {Vector} v Vector to normalize. */
function unit(v) {
  return scale(v, 1 / Math.hypot(...v));
}

/** @param {MeshModel} count Built-in die size. */
function vertices(count) {
  /** @type {Vector[]} Vertices of the selected solid. */
  const points = [];
  if ([10, 14, 16, 18].includes(count)) {
    // Trapezohedron: alternating ring heights make the kites planar.
    const h = 1.25,
      offset = h * Math.tan(Math.PI / count) ** 2;
    points.push([0, 0, h], [0, 0, -h]);
    for (let i = 0; i < count; i++) {
      const a = (i * 2 * Math.PI) / count;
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

/** Caps and the coin rim are unnumbered and follow the numbered faces.
 * @param {number} count Number of labeled faces.
 * @returns {Face[]} Prism faces with their local coordinate systems.
 */
function prism(count) {
  const coin = count === 2;
  const sides = coin ? 32 : count;
  const radius = coin ? 51 : 52,
    half = coin ? 7 : 34;
  const step = (2 * Math.PI) / sides;
  const depth = radius * Math.cos(step / 2),
    width = radius * Math.sin(step / 2);
  const ring = Array.from({ length: sides }, (_, i) => [
    radius * Math.sin((i + 0.5) * step),
    radius * Math.cos((i + 0.5) * step),
  ]);
  const caps = [1, -1].map((sign) => ({
    normal: [0, 0, sign],
    center: [0, 0, sign * half],
    u: [sign, 0, 0],
    v: [0, 1, 0],
    polygon: ring,
    size: radius * 2,
  }));
  const walls = ring.map((_, i) => {
    const c = Math.cos(i * step),
      s = Math.sin(i * step);
    const normal = coin ? [s, c, 0] : [s, 0, c];
    return {
      normal,
      center: scale(normal, depth),
      u: coin ? [c, -s, 0] : [c, 0, -s],
      v: coin ? [0, 0, -1] : [0, 1, 0],
      polygon: [
        [-width, -half],
        [width, -half],
        [width, half],
        [-width, half],
      ],
      size: 2 * Math.max(width, half),
    };
  });
  if (coin) return [...caps, ...walls];
  return [
    ...walls,
    ...caps.map((f) => ({
      ...f,
      normal: [0, f.normal[2], 0],
      center: [0, f.center[2], 0],
      u: [-f.normal[2], 0, 0],
      v: [0, 0, 1],
    })),
  ];
}

/** Directions for tangent planes on the larger solids.
 * @param {number} count Number of directions to generate.
 * @returns {Vector[]} Directions distributed over the sphere.
 */
function directions(count) {
  if (count === 24) {
    const normals = [];
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        for (const c of [-1, 1]) normals.push([2 * a, b, c], [a, 2 * b, c], [a, b, 2 * c]);
    return normals.map(unit);
  }
  if (count === 30 || count === 60) {
    // One plane per icosahedron edge, or two near its endpoints.
    const points = vertices(20).map(unit);
    const normals = [];
    for (const a of points)
      for (const b of points) {
        if (dot(a, b) < 0 || a === b) continue;
        if (count === 30 && points.indexOf(a) > points.indexOf(b)) continue;
        normals.push(unit(sub(scale(a, count === 30 ? 1 : 2), scale(b, -1))));
      }
    return normals;
  }
  // Antipodal pairs on a golden-angle spiral keep opposite faces parallel.
  const normals = [];
  for (let i = 0; i < count / 2; i++) {
    const z = ((i + 0.5) * 2) / count,
      r = Math.sqrt(1 - z * z),
      angle = i * Math.PI * (3 - Math.sqrt(5));
    const n = [r * Math.cos(angle), r * Math.sin(angle), z];
    normals.push(n, scale(n, -1));
  }
  return normals;
}

/** Intersect each tangent plane with all the other half-spaces in local 2D.
 * @param {number} count Requested number of faces.
 * @returns {Face[]} Polygons approximating a sphere.
 */
function facetedSphere(count) {
  const normals = directions(count);
  const depth = count >= 50 ? 58 : 54;
  const faces = normals.map((normal) => {
    const u = unit(cross(Math.abs(normal[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], normal));
    const v = cross(normal, u);
    let polygon = [
      [-100, -100],
      [100, -100],
      [100, 100],
      [-100, 100],
    ];
    let clearance = Infinity;
    for (const other of normals) {
      if (normal === other) continue;
      const a = dot(other, u),
        b = dot(other, v),
        limit = depth * (1 - dot(other, normal));
      clearance = Math.min(clearance, limit / Math.hypot(a, b));
      const next = [];
      for (let i = 0; i < polygon.length; i++) {
        const p = polygon[i],
          q = polygon[(i + 1) % polygon.length];
        const d = a * p[0] + b * p[1] - limit,
          e = a * q[0] + b * q[1] - limit;
        if (d <= 0) next.push(p);
        if (d > 0 !== e > 0) {
          const t = d / (d - e);
          next.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
        }
      }
      polygon = next;
    }
    return {
      normal,
      u,
      v,
      center: scale(normal, depth),
      polygon,
      size: 2 * Math.max(...polygon.flat().map(Math.abs)),
      clearance,
    };
  });
  return faces.sort((a, b) => b.clearance - a.clearance);
}

/** Build the supporting planes once per solid. Each face gets a local
 * coordinate system for text, gradients and image textures.
 * @param {MeshModel} count Built-in die size.
 */
function build(count) {
  if (count === 2 || count % 2 === 1) return prism(count);
  if (count >= 24) return alignFaces(facetedSphere(count));
  const points = vertices(count);
  /** @type {Face[]} Faces assembled from the solid’s vertices. */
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
  return alignFaces(faces);
}
/** @param {Face[]} faces Faces to orient relative to the result face. */
function alignFaces(faces) {
  // Face zero points at the viewer, with its first vertex above the label.
  const basis = [faces[0].u, faces[0].v, faces[0].normal];
  /** @param {Vector} p Point to transform into the aligned coordinate system. */
  const align = (p) => basis.map((axis) => dot(p, axis));
  return faces.map((f) => ({
    ...f,
    normal: align(f.normal),
    center: align(f.center),
    u: align(f.u),
    v: align(f.v),
  }));
}

/** @type {Map<MeshModel,Face[]>} Reusable geometry indexed by die size. */
const cache = new Map();
/**
 * Build and cache the faces for a built-in die size.
 * @param {MeshModel} count Built-in die size.
 * @since — v2.0.0
 */
export function geometry(count) {
  const existing = cache.get(count);
  if (existing) return existing;
  const faces = build(count);
  cache.set(count, faces);
  return faces;
}

/**
 * Transform a point using the rotated coordinate axes.
 * @param {Vector} p Point in model coordinates.
 * @param {Vector[]} axes Rotated basis vectors.
 * @since — v2.0.0
 */
export function rotate(p, axes) {
  return axes[0].map((_, i) => p[0] * axes[0][i] + p[1] * axes[1][i] + p[2] * axes[2][i]);
}

/**
 * A closed convex solid. Faces list zero-based vertex indices in perimeter
 * order. The first face shows the result. Optional trailing faces stay blank.
 * @typedef {{vertices:readonly (readonly number[])[], faces:readonly (readonly number[])[], labelCount?:number}} CanvasMesh Vertices and indexed face boundaries supplied by the caller.
 * @typedef {{name:string, count:number, faces:Face[]}} CustomModel Registered geometry and its number of labeled faces.
 */

/**
 * Normalize a mesh once at registration. The renderer culls back faces,
 * so each face must bound the entire solid on its inner side.
 * @param {string} name Identifier for the custom model.
 * @param {CanvasMesh} mesh Source geometry to validate and orient.
 * @returns {CustomModel} Model ready for Canvas rendering.
 * @since — v2.0.0
 */
export function buildCustomModel(name, mesh) {
  const { vertices, faces, labelCount = faces.length } = mesh;
  if (
    !Array.isArray(vertices) ||
    vertices.length < 4 ||
    !Array.isArray(faces) ||
    faces.length < 4 ||
    !Number.isInteger(labelCount) ||
    labelCount < 1 ||
    labelCount > faces.length
  )
    throw new TypeError('Expected a solid with a valid labelCount.');
  const origin = [0, 0, 0];
  for (const point of vertices) {
    if (!Array.isArray(point) || point.length !== 3 || !Array.from(point).every(Number.isFinite))
      throw new TypeError('Expected finite XYZ vertices.');
    for (let i = 0; i < 3; i++) origin[i] += point[i] / vertices.length;
  }
  const offsets = vertices.map((p) => sub([...p], origin));
  const radius = offsets.reduce((r, p) => Math.max(r, Math.hypot(...p)), 0);
  if (!Number.isFinite(64 / radius)) throw new RangeError('Invalid mesh radius.');
  const points = offsets.map((p) => scale(p, 64 / radius));
  const epsilon = 1e-6;
  const edges = new Map();
  const surfaces = Array.from(faces, (indices) => {
    if (!Array.isArray(indices) || indices.length < 3 || new Set(indices).size !== indices.length)
      throw new TypeError('Expected at least three distinct indices per face.');
    const corners = Array.from(indices, (index, i) => {
      if (!Number.isInteger(index) || !points[index]) throw new RangeError('Invalid vertex index.');
      const next = indices[(i + 1) % indices.length];
      const key = index < next ? index + '/' + next : next + '/' + index;
      edges.set(key, (edges.get(key) ?? 0) + 1);
      return points[index];
    });
    const [a, b, c] = corners;
    const axis = cross(sub(b, a), sub(c, a));
    const normal = unit(dot(axis, a) < 0 ? scale(axis, -1) : axis);
    const depth = dot(normal, a);
    if (
      !(depth > epsilon) ||
      corners.some((p) => Math.abs(dot(normal, p) - depth) > epsilon) ||
      points.some((p) => dot(normal, p) > depth + epsilon)
    )
      throw new RangeError('Expected planar faces on a convex solid.');
    const center = [0, 1, 2].map((i) => corners.reduce((sum, p) => sum + p[i], 0) / corners.length);
    const v = unit(sub(center, a));
    const u = cross(v, normal);
    let clearance = Infinity;
    const polygon = corners.map((p, i) => {
      const edge = sub(corners[(i + 1) % corners.length], p);
      const inward = unit(cross(normal, edge));
      const distance = dot(inward, sub(center, p));
      if (
        !(Math.abs(distance) > epsilon) ||
        corners.some((q) => dot(inward, sub(q, p)) * Math.sign(distance) < -epsilon)
      )
        throw new RangeError('Expected convex faces in perimeter order.');
      clearance = Math.min(clearance, Math.abs(distance));
      const local = sub(p, center);
      return [dot(local, u), dot(local, v)];
    });
    const size = polygon.reduce((s, [x, y]) => Math.max(s, 2 * Math.abs(x), 2 * Math.abs(y)), 0);
    return { normal, center, u, v, polygon, clearance, size };
  });
  for (const uses of edges.values())
    if (uses !== 2) throw new RangeError('Each edge must join two faces.');
  return { name, count: labelCount, faces: alignFaces(surfaces) };
}
