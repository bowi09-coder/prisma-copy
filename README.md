# Prisma Copy

Painel web do ecossistema Prisma. Você escreve o projeto (o que vai criar, o que vende e para quem) e recebe:

- a **copy completa** em português do Brasil;
- o **passo a passo** do que fazer com ela;
- a **instrução pronta para colar no Claude Code**, já com a copy dentro;
- downloads em **PDF** e **texto (.md)**, e o link do **Google Doc**.

Quem escreve é a automação `[COPY] CopyWriter Agent` no n8n. O site só envia o pedido e mostra o resultado.

## Como funciona

```
Site ──POST /webhook/copy-agent/gerar──▶ n8n: limite por hora → registra o job → responde {job}
                                           │
                                           ▼  (continua sozinho, 2 a 4 min)
                         IA escolhe os livros → Sonnet escreve → Google Doc → instrução
                                           │
                                           ▼
                             salva o resultado na tabela copy_pedidos
Site ──GET /webhook/copy-agent/status?job=…  (a cada 5 s) ──▶ { status, resultado }
```

- O site é HTML, CSS e JavaScript puros, sem build. Fonte Geist, mesmas cores e botões do Prisma Track.
- Os endereços do n8n ficam em [`config.js`](config.js).
- O site guarda as últimas copies no navegador (localStorage). Cada copy tem um link próprio (`…/#<job>`).
- **Ainda sem login.** Qualquer pessoa com o link pode pedir uma copy. Para proteger o saldo do OpenRouter, o n8n aceita no máximo **6 pedidos por hora** (nó "Valida o pedido", constante `LIMITE_POR_HORA`).

## Rodar no seu computador

```powershell
npm start
```

Depois abra http://127.0.0.1:5178. Precisa do Python instalado. O site fala direto com o n8n de produção.

## Testes

```powershell
npm test
```

Testam as partes sem tela: conversão de markdown (incluindo proteção contra HTML injetado), corpo do pedido, validação, nome de arquivo e relógio.

## Publicar

O site é estático. Qualquer hospedagem de arquivos serve:

- **GitHub Pages** (configurado neste repositório): todo push na `main` publica sozinho.
- **Vercel**: importe o repositório, framework "Other", sem comando de build.

## Próximos passos planejados

- Login só para e-mails confirmados (Supabase Auth), com o webhook conferindo o token.
- Histórico das copies no banco, em vez de só no navegador.
