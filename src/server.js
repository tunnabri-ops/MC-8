'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const core = require('./core');

const port = Number(process.env.PORT || 4318);
const index = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');

const server = http.createServer((req, res) => {
  const send = (code, type, body) => { res.writeHead(code, { 'Content-Type': type }); res.end(body); };
  if (req.method === 'GET' && req.url === '/') return send(200, 'text/html; charset=utf-8', index);
  if (req.method === 'GET' && req.url === '/api/rules') return send(200, 'application/json', JSON.stringify({ rules: core.RULES }));
  if (req.method === 'POST' && req.url === '/api/audit') {
    let body = '';
    req.on('data', c => { body += c; if (body.length > 2_000_000) req.destroy(); });
    req.on('end', () => {
      try {
        const { content = '', filename = '' } = JSON.parse(body || '{}');
        send(200, 'application/json', JSON.stringify(core.audit(content, filename)));
      } catch (e) { send(400, 'application/json', JSON.stringify({ error: String(e.message || e) })); }
    });
    return;
  }
  send(404, 'text/plain', 'Not found');
});

if (require.main === module) {
  server.listen(port, '127.0.0.1', () => console.log(`MC-8 studio at http://127.0.0.1:${port}`));
}
module.exports = server;
