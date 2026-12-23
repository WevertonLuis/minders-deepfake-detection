/**
 * Servidor estático do protótipo, sem dependências.
 * Uso: node servir.js   ->  http://localhost:5500
 *
 * Serve a versão de três arquivos (index.html + styles.css + app.js), que é a
 * que se edita. Para a versão de arquivo único, abra dist/index.html direto.
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = __dirname;
const PORTA = Number(process.env.PORT) || 5500;

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

http
  .createServer((req, res) => {
    const pedido = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
    const relativo = pedido === '/' ? 'index.html' : pedido.replace(/^\/+/, '');
    const destino = path.resolve(RAIZ, relativo);

    // nunca servir fora da pasta do protótipo
    if (!destino.startsWith(RAIZ)) {
      res.writeHead(403).end('403');
      return;
    }

    fs.readFile(destino, (erro, conteudo) => {
      if (erro) {
        res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Não encontrado: ' + relativo);
        return;
      }
      res.writeHead(200, {
        'content-type': TIPOS[path.extname(destino).toLowerCase()] || 'application/octet-stream',
        'cache-control': 'no-store',
      });
      res.end(conteudo);
    });
  })
  .listen(PORTA, () => {
    console.log(`Protótipo Minders em http://localhost:${PORTA}`);
    console.log(`Modo captura (sem botões de bastidores): http://localhost:${PORTA}/?print`);
  });
