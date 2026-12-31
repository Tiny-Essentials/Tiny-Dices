// The solid is the sum of a 76px cube and a sphere with a 12px radius.
const radius = 12;
const half = 50 - radius;

/**
 * Orthographic silhouette of the rounded solid. Offset the convex hull of
 * the projected core so adjacent faces meet without gaps at the corners.
 * @param {number[][]} axes Rotated cube axes used to project the core.
 * @since — v2.0.0
 */
export function outline(axes) {
  const points = [];
  for (let i = 0; i < 8; i++) {
    const p = [0, 0];
    axes.forEach((axis, j) => {
      const length = i & (1 << j) ? half : -half;
      p[0] += length * axis[0];
      p[1] += length * axis[1];
    });
    points.push(p);
  }
  points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  /** @param {number[][]} list Ordered points for one side of the convex hull. */
  function chain(list) {
    /** @type {number[][]} Points retained on the hull. */
    const result = [];
    for (const p of list) {
      while (result.length >= 2) {
        const a = result[result.length - 2],
          b = result[result.length - 1];
        if ((b[0] - a[0]) * (p[1] - a[1]) > (b[1] - a[1]) * (p[0] - a[0])) break;
        result.pop();
      }
      result.push(p);
    }
    result.pop();
    return result;
  }
  const hull = chain(points).concat(chain(points.reverse()));
  const angles = hull.map(([x, y], i) => {
    const next = hull[(i + 1) % hull.length];
    return Math.atan2(x - next[0], next[1] - y);
  });
  const path = new Path2D();
  hull.forEach(([x, y], i) =>
    path.arc(x, y, radius, angles[(i + hull.length - 1) % hull.length], angles[i]),
  );
  path.closePath();
  return path;
}
