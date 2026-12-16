// Endereços da automação no n8n. Troque aqui se o n8n mudar de domínio.
window.PRISMA_COPY_CONFIG = {
  gerar: 'https://livia-webhook.bowineo.cloud/webhook/copy-agent/gerar',
  status: 'https://livia-webhook.bowineo.cloud/webhook/copy-agent/status',
  intervaloConsultaMs: 5000,
  limiteEsperaMs: 15 * 60 * 1000,
  // true = site fechado (só aviso). O n8n também recusa os pedidos.
  fechado: true
};
