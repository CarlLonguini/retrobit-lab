import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const index = new URL('../index.html', import.meta.url);

export function createLocalServer() {
  return createServer(async (req, res) => {
    const path = (req.url ?? '').split('?')[0];
    if (path !== '/' && path !== '/index.html') {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Página não encontrada.');
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' });
      return res.end();
    }
    try {
      const html = await readFile(index);
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Length': html.byteLength,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff'
      });
      res.end(req.method === 'HEAD' ? undefined : html);
    } catch {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Não foi possível carregar index.html. Rode npm run build e tente novamente.');
    }
  });
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const port = Number(process.env.PORT ?? '8080');
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    console.error('PORT deve ser um número inteiro entre 1 e 65535.');
    process.exitCode = 1;
  } else {
    const server = createLocalServer();
    server.on('error', (error) => {
      console.error(error.code === 'EADDRINUSE'
        ? 'A porta está ocupada. Pare o outro servidor ou defina PORT antes de rodar npm start.'
        : 'Não consegui iniciar o servidor local: ' + error.message);
      process.exitCode = 1;
    });
    server.listen(port, '127.0.0.1', () => {
      console.log('RetroBit Lab: http://127.0.0.1:' + port);
      console.log('Use Ctrl+C para parar.');
    });
  }
}
