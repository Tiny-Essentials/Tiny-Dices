import { readFile, writeFile } from 'node:fs/promises';
import ts from 'typescript';
import TinyDices from '../dist/index.mjs';

const pkg = JSON.parse(await readFile('package.json', 'utf8'));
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

const entrypoints = Object.fromEntries(
  Object.entries(pkg.exports['.']).map(([key, path]) => [key, path.replace(/^\.\/dist\//, '')]),
);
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

Package ${pkg.name} · ${pkg.license} · [Source repository](${pkg.repository.replace(/\.git$/, '')})

## Start here

- [Runtime guide](README.md) — examples, semantics and lifecycle
- [API index](api.json) — package identity, entry points, options, signatures and model packs
- [Type declarations](${entrypoints.types}) — exact public types and return shapes

## Readable implementation

- [ES module](${entrypoints.import}) — default export, parsing, rolls and lifecycle
- [CommonJS](${entrypoints.require}) — require entry point
- [TinySimpleDice](tiny-modules/libs/TinySimpleDice.mjs) — notation, randomness and modifiers
- [Color validator](tiny-modules/libs/TinyColorValidator.mjs) — skin color validation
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
  writeFile('dist/llms.txt', index),
  writeFile('dist/api.json', JSON.stringify(manifest, null, 2) + '\n'),
  writeFile(
    'dist/README.md',
    guide.replace(
      '# Tiny Dices runtime guide',
      `# ${title} runtime guide

[File index](llms.txt) · [API signatures](api.json) · [Types](index.d.mts)`,
    ),
  ),
  writeFile(
    'dist/AGENTS.md',
    `# ${title}

This directory is a generated distribution. Read [the file index](llms.txt)
for local paths and [the runtime guide](README.md) for usage. The machine-readable
[API index](api.json) describes this build. Inspect [index.mjs](index.mjs)
for implementation details. For changes, use the [source repository](${pkg.repository.replace(/\.git$/, '')})
and rebuild the distribution.
`,
  ),
]);
