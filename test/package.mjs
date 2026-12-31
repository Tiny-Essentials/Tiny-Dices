import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { access, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { createRequire } from 'node:module';

const app = await mkdtemp(join(tmpdir(), 'tiny-dices-consumer-'));
// Yarn sets npm_execpath to its own CLI, which ignores npm's --pack-destination.
const npm = (args, cwd) => {
  const options = {
    cwd,
    stdio: 'inherit',
    env: { ...process.env, npm_config_allow_scripts: undefined },
  };
  const flags = [...args, '--ignore-scripts', '--offline'];
  if (process.platform === 'win32') {
    const cli = join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js');
    return execFileSync(process.execPath, [cli, ...flags], options);
  }
  return execFileSync('npm', flags, options);
};

try {
  npm(['pack', '--silent', '--pack-destination', app]);
  const archives = (await readdir(app)).filter((file) => file.endsWith('.tgz'));
  assert.equal(archives.length, 1, 'Expected npm pack to create one .tgz in ' + app);
  const [archive] = archives;
  await writeFile(join(app, 'package.json'), '{"private":true}');
  npm(['install', '--no-audit', '--no-fund', join(app, archive)], app);

  const root = join(app, 'node_modules', 'tiny-dices');
  const repositoryOnly = ['img', 'llms.txt', 'AGENTS.md'];
  for (const entry of repositoryOnly) {
    await assert.rejects(access(join(root, entry)), { code: 'ENOENT' });
  }
  for (const path of await readdir(root, { recursive: true })) {
    assert.ok(!path.endsWith('.kra'));
    if (path !== 'README.md' && !(dirname(path) === 'docs' && path.endsWith('.md'))) continue;
    const file = join(root, path);
    const markdown = await readFile(file, 'utf8');
    const prose = markdown.replace(/```[^]*?```/g, '');
    for (const [, link] of prose.matchAll(/(?:\]\(|(?:src|href)=")([^")#]+)/g)) {
      if (/^[a-z]+:/i.test(link)) continue;
      const target = resolve(dirname(file), link);
      const local = relative(root, target);
      if (repositoryOnly.includes(local) || local.startsWith('img' + sep)) {
        await access(resolve(import.meta.dirname, '..', local));
      } else {
        await access(target);
      }
    }
    if (path === 'README.md') {
      const sample = markdown.match(/```js\n([^]*?)```/)[1];
      execFileSync(process.execPath, ['--input-type=module', '-e', sample], {
        cwd: app,
        stdio: 'inherit',
      });
    }
  }

  const consumers = {
    'esm.mts':
      "import TinyDices, { type DiceOptions } from 'tiny-dices';\nconst options: DiceOptions = { renderer: 'auto' };",
    'commonjs.cts':
      "import TinyDices = require('tiny-dices');\nconst options = { renderer: 'auto' } as const;",
  };
  for (const [file, header] of Object.entries(consumers)) {
    await writeFile(
      join(app, file),
      header +
        `
const dice: TinyDices = new TinyDices(options);
const total: number = dice.rollExpression('2d6 + 3').final;
const label: string = dice.rollText(['Hit', 'Miss']).result;
if (total < 5 || total > 15 || !['Hit', 'Miss'].includes(label)) throw Error('Invalid roll');
`,
    );
  }
  const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc');
  const run = (...args) => execFileSync(process.execPath, args, { cwd: app, stdio: 'inherit' });
  run(tsc, '--strict', '--module', 'NodeNext', '--target', 'ES2022', ...Object.keys(consumers));
  run('esm.mjs');
  run('commonjs.cjs');
} finally {
  await rm(app, { recursive: true, force: true });
}
