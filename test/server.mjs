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
