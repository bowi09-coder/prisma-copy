// Configuração do site. Nada aqui é segredo: a chave do Supabase é a pública (publishable).
// A lista de e-mails (ALLOWED_EMAILS) e a chave do n8n (N8N_KEY) ficam só no Vercel.
window.PRISMA_COPY_CONFIG = {
  entrar: '/api/entrar',
  gerar: '/api/gerar',
  status: '/api/status',
  supabaseUrl: 'https://wvokfdqhxqpchopnszft.supabase.co',
  supabaseKey: 'sb_publishable_-CHuoaMuZGL0fz62jqiDGg_7OQP00pu',
  intervaloConsultaMs: 5000,
  limiteEsperaMs: 15 * 60 * 1000,
  // O site só funciona no Vercel, onde existem as funções /api. Em qualquer outro endereço mostra o aviso.
  fechado: /github\.io$/.test(location.hostname)
};
