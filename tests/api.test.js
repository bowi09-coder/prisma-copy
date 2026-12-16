// Testes das funções do Vercel, com Supabase e n8n simulados (sem rede).
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../api/_lib');
const entrar = require('../api/entrar');
const gerar = require('../api/gerar');
const status = require('../api/status');

function resFalso() {
  return {
    statusCode: 0, headers: {}, corpo: null,
    setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
    end(t) { this.corpo = JSON.parse(t); }
  };
}
function resposta(codigo, corpo) {
  return { ok: codigo >= 200 && codigo < 300, status: codigo, json: async () => corpo };
}
// Supabase devolve o e-mail do token "tok-<email>"; n8n devolve o que for pedido.
function fetchFalso(n8n) {
  const chamadas = [];
  const f = async (url, opts) => {
    chamadas.push({ url, opts });
    if (url.endsWith('/auth/v1/user')) {
      const t = (opts.headers.Authorization || '').replace('Bearer tok-', '');
      return t && !t.startsWith('Bearer') ? resposta(200, { email: t }) : resposta(401, {});
    }
    if (url.endsWith('/auth/v1/otp')) return resposta(200, {});
    return n8n ? n8n(url, opts) : resposta(202, { ok: true, job: 'abc12345-xyz' });
  };
  f.chamadas = chamadas;
  return f;
}
const LISTA = 'Bowi@Exemplo.com, outra@exemplo.com.br\n';

test('lista de e-mails ignora maiúsculas, espaços e lixo', () => {
  const s = L.listaPermitida(' A@B.com ;c@d.com.br\nnao-email, ,');
  assert.deepEqual([...s].sort(), ['a@b.com', 'c@d.com.br']);
  assert.equal(L.permitido('  a@B.COM ', 'a@b.com'), true);
  assert.equal(L.permitido('x@b.com', 'a@b.com'), false);
  assert.equal(L.permitido('a@b.com', ''), false, 'lista vazia não libera ninguém');
  assert.equal(L.permitido('a@b.com', undefined), false);
});

test('entrar: e-mail fora da lista não recebe código e o Supabase nem é chamado', async () => {
  const f = fetchFalso();
  const res = resFalso();
  await entrar({ method: 'POST', body: { email: 'intruso@x.com' } }, res, { fetch: f, allowed: LISTA });
  assert.equal(res.statusCode, 403);
  assert.equal(f.chamadas.length, 0);
});

test('entrar: e-mail da lista recebe código, normalizado', async () => {
  const f = fetchFalso();
  const res = resFalso();
  await entrar({ method: 'POST', body: { email: ' BOWI@exemplo.com ' } }, res, { fetch: f, allowed: LISTA });
  assert.equal(res.statusCode, 200);
  assert.equal(f.chamadas.length, 1);
  assert.deepEqual(JSON.parse(f.chamadas[0].opts.body), { email: 'bowi@exemplo.com', create_user: true });
});

test('entrar: limite do Supabase vira mensagem clara', async () => {
  const f = async () => resposta(429, { msg: 'email rate limit exceeded' });
  const res = resFalso();
  await entrar({ method: 'POST', body: { email: 'bowi@exemplo.com' } }, res, { fetch: f, allowed: LISTA });
  assert.equal(res.statusCode, 429);
  assert.match(res.corpo.erro, /Espere/);
});

test('gerar: sem login dá 401 e o n8n não é chamado', async () => {
  const f = fetchFalso();
  const res = resFalso();
  await gerar({ method: 'POST', headers: {}, body: { projeto: 'x'.repeat(20) } }, res, { fetch: f, allowed: LISTA, chave: 'k' });
  assert.equal(res.statusCode, 401);
  assert.equal(f.chamadas.length, 0);
});

test('gerar: logado mas fora da lista dá 403 e o n8n não é chamado', async () => {
  const f = fetchFalso();
  const res = resFalso();
  await gerar({ method: 'POST', headers: { authorization: 'Bearer tok-intruso@x.com' }, body: {} }, res, { fetch: f, allowed: LISTA, chave: 'k' });
  assert.equal(res.statusCode, 403);
  assert.equal(f.chamadas.filter((c) => !c.url.includes('/auth/')).length, 0);
});

test('gerar: sem N8N_KEY falha fechado', async () => {
  const f = fetchFalso();
  const res = resFalso();
  await gerar({ method: 'POST', headers: { authorization: 'Bearer tok-bowi@exemplo.com' }, body: {} }, res, { fetch: f, allowed: LISTA, chave: '' });
  assert.equal(res.statusCode, 500);
  assert.equal(f.chamadas.filter((c) => !c.url.includes('/auth/')).length, 0);
});

test('gerar: autorizado repassa ao n8n com a chave e o e-mail do token (não o do corpo)', async () => {
  const f = fetchFalso();
  const res = resFalso();
  await gerar({
    method: 'POST',
    headers: { authorization: 'Bearer tok-bowi@exemplo.com' },
    body: { tipo: 'Landing page', projeto: 'Projeto de teste longo', publico: 'donos', email: 'falso@x.com' }
  }, res, { fetch: f, allowed: LISTA, chave: 'segredo' });
  assert.equal(res.statusCode, 202);
  assert.equal(res.corpo.job, 'abc12345-xyz');
  const n8n = f.chamadas.find((c) => c.url.endsWith('/gerar'));
  assert.equal(n8n.opts.headers['x-prisma-copy-key'], 'segredo');
  assert.equal(JSON.parse(n8n.opts.body).email, 'bowi@exemplo.com');
});

test('status: job inválido nem chega ao n8n', async () => {
  const f = fetchFalso();
  const res = resFalso();
  await status({ method: 'GET', headers: { authorization: 'Bearer tok-bowi@exemplo.com' }, query: { job: '../x' } }, res, { fetch: f, allowed: LISTA, chave: 'k' });
  assert.equal(res.corpo.status, 'desconhecido');
  assert.equal(f.chamadas.filter((c) => !c.url.includes('/auth/')).length, 0);
});

test('status: pergunta ao n8n com o e-mail de quem está logado', async () => {
  const f = fetchFalso(async () => resposta(200, { status: 'gerando' }));
  const res = resFalso();
  await status({ method: 'GET', headers: { authorization: 'Bearer tok-bowi@exemplo.com' }, query: { job: 'mxq55sgl-abc' } }, res, { fetch: f, allowed: LISTA, chave: 'k' });
  assert.equal(res.corpo.status, 'gerando');
  const n8n = f.chamadas.find((c) => c.url.includes('/status?'));
  assert.match(n8n.url, /job=mxq55sgl-abc&email=bowi%40exemplo\.com$/);
  assert.equal(res.headers['cache-control'], 'no-store');
});
