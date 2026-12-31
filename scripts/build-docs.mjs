import { readFile, writeFile } from 'node:fs/promises';
import { posix } from 'node:path';
import ts from 'typescript';
import TinyDices from '../dist/index.mjs';

const pkg = JSON.parse(await readFile('package.json', 'utf8'));
const repositoryUrl = (pkg.repository.url ?? pkg.repository).replace(/^git\+|\.git$/g, '');
const types = await readFile(pkg.types, 'utf8');
const source = ts.createSourceFile(pkg.types, types, ts.ScriptTarget.Latest);
const api = source.statements.find(
  (node) => ts.isClassDeclaration(node) && node.name?.text === 'TinyDices',
);
const options = source.statements.find(
  (node) => ts.isTypeAliasDeclaration(node) && node.name.text === 'DiceOptions',
);
if (!api || !options || !ts.isTypeLiteralNode(options.type))
  throw Error('Missing TinyDices declarations');

// Extract signatures from this build. Exclude comments, private names and internal fields.
const signatures = (nodes) =>
  nodes
    .filter((node) => !node.name || !ts.isPrivateIdentifier(node.name))
    .filter(
      (node) =>
        !(
          ts.getCombinedModifierFlags(node) &
          (ts.ModifierFlags.Private | ts.ModifierFlags.Protected)
        ),
    )
    .map((node) => ({
      name: node.name?.getText(source) ?? 'constructor',
      signature: node.getText(source).replace(/\s+/g, ' '),
    }));

const { import: esm, require: cjs } = pkg.exports['.'];
const entrypoints = {
  types: posix.relative('./dist', esm.types),
  import: posix.relative('./dist', esm.default),
  require: posix.relative('./dist', cjs.default),
  requireTypes: posix.relative('./dist', cjs.types),
};
const manifest = {
  schemaVersion: 1,
  name: pkg.name,
  version: pkg.version,
  license: pkg.license,
  repository: pkg.repository,
  description:
    'JavaScript dice roller with expressions, text outcomes, headless operation, CSS cubes and transparent Canvas polyhedra.',
  entrypoints: { ...entrypoints, browser: 'TinyDices.min.js', stylesheet: 'TinyDices.min.css' },
  browserGlobal: 'TinyDices',
  options: signatures(options.type.members),
  members: signatures(api.members),
  canvasModelPacks: TinyDices.canvasModelPacks,
};
const title = 'Tiny Dices ' + pkg.version;
const index = `# ${title}

> ${manifest.description}

Package ${pkg.name} · ${pkg.license} · [Source repository](${repositoryUrl})

## Start here

- [Runtime guide](README.md) — examples, semantics and lifecycle
- [API index](api.json) — package identity, entry points, options, signatures and model packs
- [CommonJS declarations](${entrypoints.requireTypes}) — constructor returned by require()
- [ES module declarations](${entrypoints.types}) — exact public types and return shapes

## Readable implementation

- [ES module](${entrypoints.import}) — default export, parsing, rolls and lifecycle
- [CommonJS](${entrypoints.require}) — require entry point
- [TinySimpleDice](tiny-modules/libs/math/TinySimpleDice.mjs) — notation, randomness and modifiers
- [Color validator](tiny-modules/libs/color/TinyColorValidator.mjs) — skin color validation
- [Object checks](tiny-modules/basics/objChecker.mjs) — element and dice value checks
- [Canvas](canvas.mjs) — automatic selection, motion and projection
- [Models](dieModels.mjs) — model groups and geometry
- [Cube outline](dieSurface.mjs) — rounded silhouette
- [Images](faceImage.mjs) — shared animated face textures
- [Styles](TinyDices.css) — layout and CSS animation

## Browser assets

- [Browser bundle](TinyDices.min.js) — window.TinyDices
- [Compressed stylesheet](TinyDices.min.css) — layout for both renderers
`;
const guide = await readFile('docs/runtime.md', 'utf8');
await Promise.all([
  writeFile(
    cjs.types,
    `import type { default as DiceClass } from './index.mjs' with { 'resolution-mode': 'import' };
declare const TinyDices: typeof DiceClass;
type TinyDices = DiceClass;
export = TinyDices;
`,
  ),
  writeFile('dist/llms.txt', index),
  writeFile('dist/api.json', JSON.stringify(manifest, null, 2) + '\n'),
  writeFile(
    'dist/README.md',
    guide.replace(
      '# Tiny Dices runtime guide',
      `# ${title} runtime guide

[File index](llms.txt) · [API signatures](api.json) · [ES module types](index.d.mts) · [CommonJS types](index.d.cts)`,
    ),
  ),
  writeFile(
    'dist/AGENTS.md',
    `# ${title}

This directory is a generated distribution. Read [the file index](llms.txt)
for local paths and [the runtime guide](README.md) for usage. The machine-readable
[API index](api.json) describes this build. Inspect [index.mjs](index.mjs)
for implementation details. For changes, use the [source repository](${repositoryUrl})
and rebuild the distribution.
`,
  ),
]);
