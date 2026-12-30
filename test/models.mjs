import assert from 'node:assert/strict';
import { geometry, models } from '../dist/dieModels.mjs';

for (const count of models) {
  if (count === 6) continue; // The rounded cube uses its own surface renderer.
  const faces = geometry(count);
  const extra = count === 2 ? 32 : count % 2 ? 2 : 0;
  assert.equal(faces.length, count + extra);
  assert.ok(Math.abs(faces[0].normal[2] - 1) < 1e-8);
  // Each edge must meet exactly one other face, including the unnumbered caps.
  const edges = new Map();
  for (const { polygon, center, u, v } of faces) {
    const corners = polygon.map(([x, y]) =>
      center.map((c, i) => Math.round((c + x * u[i] + y * v[i]) * 1e6)).join(','),
    );
    assert.ok(new Set(corners).size >= 3);
    corners.forEach((a, i) => {
      const b = corners[(i + 1) % corners.length];
      if (a === b) return;
      const key = [a, b].sort().join('/');
      edges.set(key, (edges.get(key) ?? 0) + 1);
    });
  }
  for (const [edge, uses] of edges) assert.equal(uses, 2, 'D' + count + ' edge ' + edge);
}
