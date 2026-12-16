// Funções do servidor (Vercel). O "_" no nome impede que este arquivo vire uma rota.
//
// Variáveis de ambiente no Vercel:
//   ALLOWED_EMAILS  e-mails autorizados, separados por vírgula, espaço ou quebra de linha
//   N8N_KEY         chave secreta que o n8n exige nos webhooks do site (o n8n guarda só o hash)
// Públicas (podem ficar no código, também estão no config.js do site):
//   SUPABASE_URL, SUPABASE_KEY

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://wvokfdqhxqpchopnszft.supabase.co';
const SUPABASE_KEY = process.env.SUPABASE_KEY || 'sb_publishable_-CHuoaMuZGL0fz62jqiDGg_7OQP00pu';
const N8N_BASE = process.env.N8N_BASE || 'https://livia-webhook.bowineo.cloud/webhook/copy-agent';

function normalizaEmail(email) {
  return String(email == null ? '' : email).trim().toLowerCase();
}

function emailValido(email) {
  return /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(normalizaEmail(email));
}

function listaPermitida(valor) {
  return new Set(
    String(valor || '')
      .split(/[\s,;]+/)
      .map(normalizaEmail)
      .filter(emailValido)
  );
}

function permitido(email, valor) {
  const e = normalizaEmail(email);
  return emailValido(e) && listaPermitida(valor).has(e);
}

function tokenDoPedido(req) {
  const h = (req.headers && (req.headers.authorization || req.headers.Authorization)) || '';
  const m = String(h).match(/^Bearer\s+(\S+)$/i);
  return m ? m[1] : '';
}

function responde(res, codigo, corpo) {
  res.statusCode = codigo;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(corpo));
}

// Confere o login no Supabase e a lista do Vercel. Devolve o e-mail ou responde o erro e devolve ''.
async function exigeUsuario(req, res, deps) {
  const d = deps || {};
  const buscar = d.fetch || fetch;
  const lista = d.allowed != null ? d.allowed : process.env.ALLOWED_EMAILS;
  const token = tokenDoPedido(req);
  if (!token) {
    responde(res, 401, { ok: false, erro: 'Entre com o seu e-mail para continuar.', sessao: false });
    return '';
  }
  let email = '';
  try {
    const r = await buscar(SUPABASE_URL + '/auth/v1/user', {
      headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + token }
    });
    if (r.ok) email = normalizaEmail((await r.json()).email);
  } catch (e) { /* Supabase fora: trata como sessão inválida */ }
  if (!email) {
    responde(res, 401, { ok: false, erro: 'Sua sessão expirou. Entre de novo.', sessao: false });
    return '';
  }
  if (!permitido(email, lista)) {
    responde(res, 403, { ok: false, erro: 'O e-mail ' + email + ' não tem acesso ao Prisma Copy.', sessao: false });
    return '';
  }
  return email;
}

function chaveN8n() {
  return process.env.N8N_KEY || '';
}

module.exports = {
  SUPABASE_URL,
  SUPABASE_KEY,
  N8N_BASE,
  normalizaEmail,
  emailValido,
  listaPermitida,
  permitido,
  tokenDoPedido,
  responde,
  exigeUsuario,
  chaveN8n
};
