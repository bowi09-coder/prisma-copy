# Prisma Copy

Painel web do ecossistema Prisma. Você escreve o projeto (o que vai criar, o que vende e para quem) e recebe:

- a **copy completa** em português do Brasil;
- o **passo a passo** do que fazer com ela;
- a **instrução pronta para colar no Claude Code**, já com a copy dentro;
- downloads em **PDF** e **texto (.md)**, e o link do **Google Doc**.

Quem escreve é a automação `[COPY] CopyWriter Agent` no n8n. O site faz o login, envia o pedido e mostra o resultado.

## Acesso

Só entra quem está na lista **`ALLOWED_EMAILS`** do Vercel.

1. A pessoa digita o e-mail. A função `/api/entrar` confere a lista e só então pede ao Supabase um **código de 6 dígitos** por e-mail.
2. Ela digita o código no site e o Supabase abre a sessão.
3. Cada pedido vai para `/api/gerar` e `/api/status` com o token da sessão. A função confere o token no Supabase e o e-mail na lista de novo (quem sair da lista perde o acesso na hora) e repassa ao n8n com a chave secreta `N8N_KEY` e o e-mail.
4. O n8n recusa qualquer chamada sem a chave certa (guarda só o sha256 dela, nós "Confere a chave" e "Busca o pedido"), grava o e-mail no pedido e só mostra o resultado para o mesmo e-mail. Limite de 10 copies por hora por e-mail.

```
Navegador ──/api/entrar──▶ Vercel: e-mail na lista? ──▶ Supabase manda o código
Navegador ──Supabase verifyOtp──▶ sessão
Navegador ──/api/gerar  (token)──▶ Vercel: token + lista ──(N8N_KEY + e-mail)──▶ n8n /copy-agent/gerar
Navegador ──/api/status (token)──▶ Vercel: token + lista ──(N8N_KEY + e-mail)──▶ n8n /copy-agent/status
```

O formulário interno do n8n (nó "Pedido do projeto", com login do próprio n8n) continua mandando a copy pelo WhatsApp.

## Configurar o Vercel

1. Em vercel.com, **Add New > Project** e importe o repositório `prisma-copy`. Framework **Other**, sem comando de build.
2. Em **Settings > Environment Variables**, crie para **Production** (e Preview, se for usar):
   - `ALLOWED_EMAILS`: e-mails autorizados, separados por vírgula.
   - `N8N_KEY`: o valor que está no arquivo `.env.local` (fica só no seu computador, nunca no git).
3. Faça um **Redeploy** depois de mudar qualquer variável.

Para trocar a `N8N_KEY`: gere outra, coloque no Vercel e troque o sha256 nos nós "Confere a chave" e "Busca o pedido" do n8n.

## Configurar o Supabase (projeto `wvokfdqhxqpchopnszft`)

Em **Authentication > Emails > Templates**, cole assunto e HTML de cada modelo seguindo [`supabase/emails/prisma-copy/README.md`](supabase/emails/prisma-copy/README.md). Todos estão na identidade do Prisma. **Magic Link** e **Confirm signup** são obrigatórios: sem eles o Supabase manda um link em vez do código.

Os modelos são gerados por [`supabase/gerar-emails.js`](supabase/gerar-emails.js) (também para o Social Prisma, em `supabase/emails/social-prisma/`). Para mudar texto ou visual, edite o script e rode `node supabase/gerar-emails.js`. Abra `previa.html` de cada pasta para ver todos os e-mails.

O envio de e-mail embutido do Supabase tem limite baixo por hora. Para mais de uns poucos logins por hora, configure um SMTP próprio em **Authentication > Emails > SMTP Settings**.

## Rodar no seu computador

```powershell
npm start
```

Abre em http://localhost:5178, com as funções `/api` rodando igual ao Vercel. Lê `ALLOWED_EMAILS` e `N8N_KEY` do `.env.local`.

## Testes

```powershell
npm test
```

- `tests/md.test.js`: markdown (com proteção contra HTML injetado), validação, nome de arquivo, título do PDF, relógio.
- `tests/emails.test.js`: cada modelo de e-mail tem as variáveis certas do Supabase (código no login), sem `<style>` nem SVG.
- `tests/api.test.js`: lista de e-mails, `/api/entrar`, `/api/gerar` e `/api/status` com Supabase e n8n simulados (sem login, fora da lista, sem `N8N_KEY`, e-mail vindo do token e não do corpo).

## Endereço antigo

No GitHub Pages (`*.github.io`) o site mostra só "Acesso restrito": lá não existem as funções `/api`.
