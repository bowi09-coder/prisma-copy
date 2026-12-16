// Servidor local que imita o Vercel: arquivos estáticos + funções em /api.
// Uso: npm start  (lê ALLOWED_EMAILS e N8N_KEY do .env.local, que não vai para o git)
const http = require('http');
const fs = require('fs');
const path = require('path');

const RAIZ = __dirname;
const PORTA = Number(process.env.PORT) || 5178;
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

try {
  fs.readFileSync(path.join(RAIZ, '.env.local'), 'utf8').split(/\r?\n/).forEach((linha) => {
    const m = linha.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
    if (m && process.env[m[1]] == null) process.env[m[1]] = m[2];
  });
} catch (e) { /* sem .env.local: as funções respondem que falta configuração */ }

function corpoJson(req) {
  return new Promise((ok) => {
    let t = '';
    req.on('data', (c) => { t += c; if (t.length > 1e6) req.destroy(); });
    req.on('end', () => { try { ok(t ? JSON.parse(t) : {}); } catch (e) { ok({}); } });
  });
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const rota = url.pathname.match(/^\/api\/([a-z]+)$/);
  if (rota) {
    const arquivo = path.join(RAIZ, 'api', rota[1] + '.js');
    if (!fs.existsSync(arquivo)) { res.statusCode = 404; return res.end('{}'); }
    req.query = Object.fromEntries(url.searchParams);
    req.body = req.method === 'POST' ? await corpoJson(req) : undefined;
    try { return await require(arquivo)(req, res); } catch (e) { console.error(e); res.statusCode = 500; return res.end('{}'); }
  }
  const alvo = path.normalize(path.join(RAIZ, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)));
  if (!alvo.startsWith(RAIZ) || /[\\/]\.|[\\/](api|tests|node_modules)[\\/]/.test(alvo.slice(RAIZ.length)) || !fs.existsSync(alvo) || fs.statSync(alvo).isDirectory()) {
    res.statusCode = 404;
    return res.end('Não encontrado');
  }
  res.setHeader('Content-Type', TIPOS[path.extname(alvo)] || 'application/octet-stream');
  fs.createReadStream(alvo).pipe(res);
}).listen(PORTA, '127.0.0.1', () => console.log('Prisma Copy em http://localhost:' + PORTA));
