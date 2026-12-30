import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const port = Number(process.env.PORT || 8453);
const routes = new Map([
  ['/test/checks.html', ['./checks.html', 'text/html']],
  ['/test/lab.css', ['./lab.css', 'text/css']],
  ['/test/lab.mjs', ['./lab.mjs', 'text/javascript']],
  ['/', ['./canvas.html', 'text/html']],
  ['/test/canvas.html', ['./canvas.html', 'text/html']],
  ['/dist/TinyDices.css', ['../dist/TinyDices.css', 'text/css']],
  ['/dist/TinyDices.min.js', ['../dist/TinyDices.min.js', 'text/javascript']],
]);

// Expose only the distribution guides and the files linked by their index.
for (const file of [
  'AGENTS.md',
  'README.md',
  'llms.txt',
  'api.json',
  'index.d.mts',
  'index.d.cts',
  'index.mjs',
  'index.cjs',
  'canvas.mjs',
  'dieModels.mjs',
  'dieSurface.mjs',
  'faceImage.mjs',
  'tiny-modules/libs/math/TinySimpleDice.mjs',
  'tiny-modules/libs/color/TinyColorValidator.mjs',
  'tiny-modules/basics/objChecker.mjs',
  'TinyDices.min.css',
]) {
  const type = file.endsWith('.json')
    ? 'application/json'
    : file.endsWith('.css')
      ? 'text/css'
      : file.endsWith('.mjs')
        ? 'text/javascript'
        : 'text/plain';
  routes.set('/dist/' + file, ['../dist/' + file, type]);
}
routes.set('/llms.txt', ['./distribution-index.txt', 'text/plain']);

createServer(async (request, response) => {
  const route = routes.get(request.url.split('?')[0]);
  if (!route) {
    response.writeHead(404).end('Not found');
    return;
  }
  const [file, type] = route;
  try {
    const data = await readFile(new URL(file, import.meta.url));
    response.writeHead(200, {
      'Content-Type': type + '; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    response.end(data);
  } catch {
    response.writeHead(500).end('Missing test file or build. Run npm run build.');
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`TinyDices Canvas: http://127.0.0.1:${port}/`);
});
