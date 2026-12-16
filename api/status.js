// GET /api/status?job=...  ->  andamento do pedido. O n8n só devolve pedidos do mesmo e-mail.
const L = require('./_lib');

async function status(req, res, deps) {
  const d = deps || {};
  const buscar = d.fetch || fetch;
  if (req.method !== 'GET') return L.responde(res, 405, { ok: false, erro: 'Use GET.' });
  const email = await L.exigeUsuario(req, res, d);
  if (!email) return;
  const chave = d.chave != null ? d.chave : L.chaveN8n();
  if (!chave) return L.responde(res, 500, { ok: false, erro: 'Falta configurar N8N_KEY no Vercel.' });

  const job = String((req.query && req.query.job) || '');
  if (!/^[a-z0-9-]{8,80}$/.test(job)) return L.responde(res, 200, { status: 'desconhecido' });
  try {
    const url = L.N8N_BASE + '/status?job=' + encodeURIComponent(job) + '&email=' + encodeURIComponent(email);
    const r = await buscar(url, { headers: { 'x-prisma-copy-key': chave } });
    let dados = {};
    try { dados = await r.json(); } catch (e) { /* vazio */ }
    return L.responde(res, r.ok ? 200 : r.status, dados);
  } catch (e) {
    return L.responde(res, 502, { ok: false, erro: 'Não consegui falar com a automação.' });
  }
}

module.exports = status;
