// POST /api/entrar  { email }  ->  manda o código de 6 dígitos, só para e-mail autorizado.
const L = require('./_lib');

async function entrar(req, res, deps) {
  const d = deps || {};
  const buscar = d.fetch || fetch;
  const lista = d.allowed != null ? d.allowed : process.env.ALLOWED_EMAILS;
  if (req.method !== 'POST') return L.responde(res, 405, { ok: false, erro: 'Use POST.' });

  const email = L.normalizaEmail(req.body && req.body.email);
  if (!L.emailValido(email)) return L.responde(res, 400, { ok: false, erro: 'Digite um e-mail válido.' });
  if (!L.permitido(email, lista)) {
    return L.responde(res, 403, { ok: false, erro: 'Este e-mail não tem acesso ao Prisma Copy. Peça para incluírem você na lista.' });
  }

  try {
    const r = await buscar(L.SUPABASE_URL + '/auth/v1/otp', {
      method: 'POST',
      headers: { apikey: L.SUPABASE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, create_user: true })
    });
    if (r.ok) return L.responde(res, 200, { ok: true });
    let msg = '';
    try { const j = await r.json(); msg = j.msg || j.message || j.error_description || ''; } catch (e) { /* sem corpo */ }
    if (r.status === 429 || /rate limit|security purposes/i.test(msg)) {
      return L.responde(res, 429, { ok: false, erro: 'Muitos códigos pedidos em pouco tempo. Espere um minuto e tente de novo.' });
    }
    return L.responde(res, 502, { ok: false, erro: 'Não consegui enviar o código agora. (' + (msg || r.status) + ')' });
  } catch (e) {
    return L.responde(res, 502, { ok: false, erro: 'Não consegui falar com o serviço de login.' });
  }
}

module.exports = entrar;
