// POST /api/gerar  { tipo, projeto, publico }  ->  repassa ao n8n com a chave secreta e o e-mail de quem pediu.
const L = require('./_lib');

async function gerar(req, res, deps) {
  const d = deps || {};
  const buscar = d.fetch || fetch;
  if (req.method !== 'POST') return L.responde(res, 405, { ok: false, erro: 'Use POST.' });
  const email = await L.exigeUsuario(req, res, d);
  if (!email) return;
  const chave = d.chave != null ? d.chave : L.chaveN8n();
  if (!chave) return L.responde(res, 500, { ok: false, erro: 'Falta configurar N8N_KEY no Vercel.' });

  const b = req.body || {};
  const corpo = {
    tipo: String(b.tipo || '').slice(0, 120),
    projeto: String(b.projeto || '').slice(0, 4000),
    publico: String(b.publico || '').slice(0, 1500),
    email
  };
  try {
    const r = await buscar(L.N8N_BASE + '/gerar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-prisma-copy-key': chave },
      body: JSON.stringify(corpo)
    });
    let dados = {};
    try { dados = await r.json(); } catch (e) { /* vazio */ }
    if (r.status === 404) dados = { ok: false, erro: 'A automação está desligada no n8n.' };
    return L.responde(res, r.status, dados);
  } catch (e) {
    return L.responde(res, 502, { ok: false, erro: 'Não consegui falar com a automação.' });
  }
}

module.exports = gerar;
