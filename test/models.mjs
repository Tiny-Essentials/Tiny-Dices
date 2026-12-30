import assert from 'node:assert/strict';
import TinyDices from '../dist/index.mjs';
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

const packs = TinyDices.canvasModelPacks;
assert.ok(Object.isFrozen(packs));
assert.deepEqual(packs, {
  all: [2, 3, 5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 20, 24, 30, 50, 60, 100],
  coin: [2],
  prisms: [3, 5, 7, 9],
  regular: [6, 8, 12, 20],
  trapezohedra: [10, 14, 16, 18],
  faceted: [24, 30, 50, 60, 100],
});
const dice = new TinyDices();
for (const group of Object.values(packs)) {
  assert.ok(Object.isFrozen(group));
  dice.canvasModels = group;
  assert.deepEqual(dice.canvasModels, group);
  assert.equal(dice.roll(group).length, group.length);
}
dice.canvasModels = [...packs.prisms, ...packs.coin];
assert.deepEqual(dice.canvasModels, [2, 3, 5, 7, 9]);

const tetra = {
  vertices: [
    [1, 1, 1],
    [1, -1, -1],
    [-1, 1, -1],
    [-1, -1, 1],
  ],
  faces: [
    [0, 1, 2],
    [0, 1, 3],
    [0, 2, 3],
    [1, 2, 3],
  ],
};
dice.registerCanvasModel('tetra', tetra);
dice.registerCanvasModel('pair', { ...tetra, labelCount: 2 });
assert.throws(() => dice.registerCanvasModel('tetra', tetra), TypeError);
assert.throws(() => dice.registerCanvasModel('6', tetra), TypeError);
assert.throws(() => {
  new TinyDices().canvasModels = ['tetra'];
}, TypeError);
for (const invalid of [
  { labelCount: 5 },
  { labelCount: 0 },
  { vertices: [[Infinity, 0, 0], ...tetra.vertices.slice(1)] },
  { faces: [[0, 1, 4], ...tetra.faces.slice(1)] },
  { faces: [[0, 1, 2], ...tetra.faces.slice(1, 3), [0, 1, 2]] },
])
  assert.throws(() => dice.registerCanvasModel('invalid', { ...tetra, ...invalid }));
dice.canvasModels = [6, 'tetra', 'pair', 2, 'tetra'];
assert.deepEqual(dice.canvasModels, ['pair', 2, 'tetra', 6]);
assert.ok(Object.isFrozen(dice.canvasModels));
assert.equal(dice.removeCanvasModel('tetra'), true);
assert.equal(dice.removeCanvasModel('tetra'), false);
assert.deepEqual(dice.canvasModels, ['pair', 2, 6]);
assert.throws(() => {
  dice.canvasModels = ['tetra'];
}, TypeError);
dice.registerCanvasModel('tetra', tetra);
dice.canvasModels = undefined;
assert.deepEqual(dice.canvasModels, packs.all);
