import assert from 'node:assert/strict';
import { readFile, readdir, access } from 'node:fs/promises';
import TinyDices from '../dist/index.mjs';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
const pkg = JSON.parse(await read('../package.json'));
const api = JSON.parse(await read('../dist/api.json'));
for (const field of ['name', 'version', 'license', 'repository'])
  assert.deepEqual(api[field], pkg[field]);
await assert.rejects(access(new URL('../dist/SECURITY.md', import.meta.url)), { code: 'ENOENT' });
assert.deepEqual(api.canvasModelPacks, TinyDices.canvasModelPacks);
const lock = JSON.parse(await read('../package-lock.json'));
assert.equal(lock.version, pkg.version);
assert.equal(lock.packages[''].version, pkg.version);
const workflow = await read('../.github/workflows/npm-publish.yml');
for (const [, script] of workflow.matchAll(/npm run ([\w:-]+)/g))
  assert.ok(Object.hasOwn(pkg.scripts, script), 'Unknown release script ' + script);
const pathsByFormat = pkg.exports['.'];
assert.equal(pathsByFormat.import.types, pkg.types);
assert.equal(pathsByFormat.import.default, pkg.module);
assert.equal(pathsByFormat.require.default, pkg.main);
for (const format of ['import', 'require']) {
  const types = format === 'import' ? 'types' : 'requireTypes';
  assert.equal('./dist/' + api.entrypoints[format], pathsByFormat[format].default);
  assert.equal('./dist/' + api.entrypoints[types], pathsByFormat[format].types);
}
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
// Keep the English guides discoverable as the public surface changes.
const guides = await readdir(new URL('../docs/', import.meta.url));
const pages = await Promise.all(
  guides.filter((name) => name.endsWith('.md')).map((name) => read('../docs/' + name)),
);
const documented = new Set(pages.join('\n').match(/\w+/g));
for (const name of members) assert.ok(documented.has(name), 'Undocumented member ' + name);
const index = await read('../docs/README.md');
for (const { name } of api.options)
  assert.ok(index.includes('| `' + name + '` |'), 'Missing constructor option ' + name);
const rendering = await read('../docs/rendering.md');
for (const [pack, sizes] of Object.entries(api.canvasModelPacks)) {
  const row = '| `' + pack + '` | ';
  assert.ok(
    rendering.includes(
      row +
        (pack === 'all' ? 'All ' + sizes.length : sizes.join(', ')) +
        (pack === 'all' ? ' ' : ' |'),
    ),
    'Model pack mismatch ' + pack,
  );
}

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
