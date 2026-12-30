import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import TinyDices from '../dist/index.mjs';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
const pkg = JSON.parse(await read('../package.json'));
const api = JSON.parse(await read('../dist/api.json'));
for (const field of ['name', 'version', 'license', 'repository'])
  assert.equal(api[field], pkg[field]);
await assert.rejects(access(new URL('../dist/SECURITY.md', import.meta.url)), { code: 'ENOENT' });
assert.deepEqual(api.canvasModelPacks, TinyDices.canvasModelPacks);
for (const [key, path] of Object.entries(pkg.exports['.']))
  assert.equal('./dist/' + api.entrypoints[key], path);
const members = new Set(api.members.map((member) => member.name));
for (const name of Object.getOwnPropertyNames(TinyDices.prototype))
  assert.ok(members.has(name), 'Missing public member ' + name);
assert.ok(members.has('canvasModelPacks'));
assert.deepEqual(api.options.map((option) => option.name).sort(), [
  'allowZero',
  'autoResizeImages',
  'canvasInteraction',
  'canvasModels',
  'canvasPolyhedra',
  'canvasSpin',
  'maxValue',
  'renderer',
]);
const dist = new URL('../dist/', import.meta.url);
const paths = new Set(Object.values(api.entrypoints));
for (const file of ['AGENTS.md', 'README.md', 'llms.txt']) {
  const text = await read('../dist/' + file);
  assert.ok(text.includes(pkg.version));
  for (const [, path] of text.matchAll(/\]\(([^)]+)\)/g))
    if (!path.startsWith('https://')) paths.add(path);
}
for (const path of paths) {
  const url = new URL(path, dist);
  assert.ok(url.href.startsWith(dist.href), 'Non-local distribution link ' + path);
  await access(url);
}
