// Gera os modelos de e-mail do Supabase na identidade visual do Prisma, para cada produto.
// Uso: node supabase/gerar-emails.js   ->   supabase/emails/<produto>/*.html + previa.html
//
// Regras de e-mail: tabelas e estilo inline (Gmail e Outlook ignoram <style> e flexbox),
// sem SVG (Gmail bloqueia), sem degradê no texto. A faixa do espectro é feita de 7 células coloridas.

const fs = require('fs');
const path = require('path');

const LOGO = 'https://bowi09-coder.github.io/prisma-copy/assets/logo-email.png';
const ESPECTRO = ['#ff3b5c', '#ff8a3d', '#ffd84a', '#4be38a', '#3ec5ff', '#5b6cff', '#b45cff'];
const C = { fundo: '#000000', cartao: '#0e0e11', borda: '#222228', texto: '#f5f5f7', texto2: '#a1a1aa', texto3: '#6f6f7a', destaque: '#8fdcff' };
const FONTE = "Geist, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const MONO = "'Geist Mono', 'SFMono-Regular', Consolas, 'Courier New', monospace";

// Cada produto: nome que aparece e se o login usa só código ou código + link.
const PRODUTOS = [
  { pasta: 'prisma-copy', produto: 'Copy', login: 'codigo' },
  { pasta: 'social-prisma', produto: 'Social', login: 'codigo+link' }
];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function faixa() {
  return '<tr><td style="padding:0;font-size:0;line-height:0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>' +
    ESPECTRO.map((c) => '<td height="3" style="height:3px;background:' + c + ';font-size:0;line-height:0;">&nbsp;</td>').join('') +
    '</tr></table></td></tr>';
}

function botao(texto, url) {
  return '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 18px;"><tr>' +
    '<td bgcolor="#ffffff" style="border-radius:8px;background:#ffffff;">' +
    '<a href="' + url + '" target="_blank" style="display:inline-block;padding:12px 22px;font-family:' + FONTE + ';font-size:14px;font-weight:600;color:#050505;text-decoration:none;border-radius:8px;">' + esc(texto) + '</a>' +
    '</td></tr></table>';
}

function codigo() {
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 8px;"><tr>' +
    '<td align="center" style="background:#050505;border:1px solid ' + C.borda + ';border-radius:10px;padding:18px 12px;">' +
    '<span style="font-family:' + MONO + ';font-size:34px;font-weight:600;letter-spacing:10px;color:' + C.texto + ';">{{ .Token }}</span>' +
    '</td></tr></table>';
}

function paragrafo(html, cor, tamanho) {
  return '<p style="margin:0 0 16px;font-family:' + FONTE + ';font-size:' + (tamanho || 15) + 'px;line-height:1.6;color:' + (cor || C.texto2) + ';">' + html + '</p>';
}

function pagina(p, m) {
  const corpo = m.blocos.map((b) => {
    if (b.tipo === 'p') return paragrafo(b.html);
    if (b.tipo === 'codigo') return codigo();
    if (b.tipo === 'botao') return botao(b.texto, b.url);
    if (b.tipo === 'nota') return paragrafo(b.html, C.texto3, 13);
    return '';
  }).join('\n');
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>${esc(m.assunto.replace(/\{\{[^}]+\}\}/g, '').trim())}</title>
</head>
<body style="margin:0;padding:0;background:${C.fundo};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(m.previa)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.fundo}" style="background:${C.fundo};">
<tr><td align="center" style="padding:40px 16px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;">
    <tr><td style="padding:0 4px 20px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
        <td style="padding-right:10px;vertical-align:middle;"><img src="${LOGO}" width="32" height="32" alt="" style="display:block;border:0;"></td>
        <td style="vertical-align:middle;font-family:${FONTE};font-size:20px;font-weight:600;letter-spacing:-0.4px;color:${C.texto};">Prisma <span style="color:${C.destaque};">${esc(p.produto)}</span></td>
      </tr></table>
    </td></tr>
    <tr><td style="background:${C.cartao};border:1px solid ${C.borda};border-radius:12px;overflow:hidden;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        ${faixa()}
        <tr><td style="padding:32px 28px 16px;">
          <h1 style="margin:0 0 12px;font-family:${FONTE};font-size:22px;line-height:1.3;font-weight:600;letter-spacing:-0.3px;color:${C.texto};">${esc(m.titulo)}</h1>
          ${corpo}
        </td></tr>
      </table>
    </td></tr>
    <tr><td style="padding:20px 4px 0;font-family:${FONTE};font-size:12px;line-height:1.6;color:${C.texto3};">
      E-mail automático do Prisma ${esc(p.produto)} para {{ .Email }}. Não responda esta mensagem.
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>
`;
}

// Modelos do Supabase (Authentication > Emails). "chave" é o nome no painel.
function modelos(p) {
  const comLink = p.login === 'codigo+link';
  const nome = 'Prisma ' + p.produto;
  const loginBlocos = (acao) => [
    { tipo: 'p', html: 'Use este código para ' + acao + ' no ' + esc(nome) + ':' },
    { tipo: 'codigo' },
    ...(comLink ? [{ tipo: 'p', html: 'Ou entre direto pelo botão:' }, { tipo: 'botao', texto: 'Entrar', url: '{{ .ConfirmationURL }}' }] : []),
    { tipo: 'nota', html: 'O código vale por pouco tempo e só funciona uma vez. Se não foi você que pediu, ignore este e-mail: ninguém entra sem ele.' }
  ];
  const aviso = (titulo, assunto, texto) => ({
    titulo, assunto, previa: texto,
    blocos: [
      { tipo: 'p', html: texto },
      { tipo: 'nota', html: 'Se foi você, não precisa fazer nada. Se não foi, avise o responsável pelo ' + esc(nome) + ' agora.' }
    ]
  });
  return {
    'confirm-signup': {
      painel: 'Confirm signup',
      titulo: 'Seu código de acesso',
      assunto: 'Seu código do ' + nome + ': {{ .Token }}',
      previa: 'Digite este código para entrar no ' + nome + '.',
      blocos: loginBlocos('entrar pela primeira vez')
    },
    'magic-link': {
      painel: 'Magic Link',
      titulo: 'Seu código de acesso',
      assunto: 'Seu código do ' + nome + ': {{ .Token }}',
      previa: 'Digite este código para entrar no ' + nome + '.',
      blocos: loginBlocos('entrar')
    },
    'invite-user': {
      painel: 'Invite user',
      titulo: 'Você foi convidado',
      assunto: 'Seu convite para o ' + nome,
      previa: 'Aceite o convite e crie o seu acesso ao ' + nome + '.',
      blocos: [
        { tipo: 'p', html: 'Você recebeu acesso ao <strong style="color:' + C.texto + ';">' + esc(nome) + '</strong>. Clique no botão para aceitar o convite.' },
        { tipo: 'botao', texto: 'Aceitar convite', url: '{{ .ConfirmationURL }}' },
        { tipo: 'nota', html: 'Se você não esperava este convite, pode ignorar o e-mail.' }
      ]
    },
    'change-email': {
      painel: 'Change Email Address',
      titulo: 'Confirme o novo e-mail',
      assunto: 'Confirme o seu novo e-mail no ' + nome,
      previa: 'Confirme a troca para {{ .NewEmail }}.',
      blocos: [
        { tipo: 'p', html: 'Pediram para trocar o e-mail da sua conta de {{ .Email }} para <strong style="color:' + C.texto + ';">{{ .NewEmail }}</strong>. Use o código:' },
        { tipo: 'codigo' },
        { tipo: 'botao', texto: 'Confirmar novo e-mail', url: '{{ .ConfirmationURL }}' },
        { tipo: 'nota', html: 'Se não foi você, ignore este e-mail: a troca só acontece com a confirmação.' }
      ]
    },
    'reset-password': {
      painel: 'Reset Password',
      titulo: 'Redefinir a senha',
      assunto: 'Redefina a sua senha do ' + nome,
      previa: 'Crie uma senha nova para o ' + nome + '.',
      blocos: [
        { tipo: 'p', html: 'Recebemos um pedido para redefinir a senha da sua conta. Clique no botão para criar uma nova:' },
        { tipo: 'botao', texto: 'Criar nova senha', url: '{{ .ConfirmationURL }}' },
        { tipo: 'p', html: 'Ou use este código:' },
        { tipo: 'codigo' },
        { tipo: 'nota', html: 'Se não foi você, ignore este e-mail. A sua senha continua a mesma.' }
      ]
    },
    'reauthentication': {
      painel: 'Reauthentication',
      titulo: 'Confirme que é você',
      assunto: 'Código de confirmação do ' + nome + ': {{ .Token }}',
      previa: 'Use este código para confirmar a ação no ' + nome + '.',
      blocos: [
        { tipo: 'p', html: 'Para concluir uma ação sensível na sua conta, digite este código:' },
        { tipo: 'codigo' },
        { tipo: 'nota', html: 'Se não foi você, ignore este e-mail e troque o acesso da sua conta.' }
      ]
    },
    // Avisos de segurança (só são enviados se estiverem ligados no Supabase)
    'password-changed': Object.assign({ painel: 'Password changed' }, aviso('Sua senha foi alterada', 'Sua senha do ' + nome + ' foi alterada', 'A senha da conta {{ .Email }} foi alterada.')),
    'email-changed': Object.assign({ painel: 'Email address changed' }, aviso('Seu e-mail foi alterado', 'O e-mail da sua conta no ' + nome + ' mudou', 'O e-mail da sua conta mudou de {{ .OldEmail }} para {{ .Email }}.')),
    'phone-changed': Object.assign({ painel: 'Phone number changed' }, aviso('Seu telefone foi alterado', 'O telefone da sua conta no ' + nome + ' mudou', 'O telefone da sua conta mudou de {{ .OldPhone }} para {{ .Phone }}.')),
    'mfa-factor-enrolled': Object.assign({ painel: 'MFA method added' }, aviso('Nova verificação adicionada', 'Nova forma de verificação na sua conta do ' + nome, 'Uma verificação do tipo {{ .FactorType }} foi adicionada à sua conta.')),
    'mfa-factor-unenrolled': Object.assign({ painel: 'MFA method removed' }, aviso('Verificação removida', 'Uma forma de verificação saiu da sua conta do ' + nome, 'A verificação do tipo {{ .FactorType }} foi removida da sua conta.')),
    'identity-linked': Object.assign({ painel: 'Identity linked' }, aviso('Novo jeito de entrar', 'Novo jeito de entrar na sua conta do ' + nome, 'A sua conta agora também entra com {{ .Provider }}.')),
    'identity-unlinked': Object.assign({ painel: 'Identity unlinked' }, aviso('Jeito de entrar removido', 'Um jeito de entrar saiu da sua conta do ' + nome, 'A sua conta não entra mais com {{ .Provider }}.'))
  };
}

// Valores de exemplo só para a prévia.
const EXEMPLO = { Token: '482913', Email: 'voce@empresa.com.br', NewEmail: 'novo@empresa.com.br', OldEmail: 'antigo@empresa.com.br', Phone: '+55 11 90000-0000', OldPhone: '+55 11 91111-1111', FactorType: 'app autenticador', Provider: 'Google', ConfirmationURL: '#' };
const preenche = (html) => html.replace(/\{\{\s*\.(\w+)\s*\}\}/g, (_, k) => EXEMPLO[k] != null ? EXEMPLO[k] : _);

function gera(raiz) {
  const saida = path.join(raiz, 'emails');
  const resumo = [];
  PRODUTOS.forEach((p) => {
    const dir = path.join(saida, p.pasta);
    fs.mkdirSync(dir, { recursive: true });
    const ms = modelos(p);
    const linhas = [];
    let previa = '<!doctype html><meta charset="utf-8"><title>Prévia ' + esc(p.pasta) + '</title><body style="margin:0;background:#111;font-family:Arial">';
    Object.entries(ms).forEach(([arquivo, m]) => {
      const html = pagina(p, m);
      fs.writeFileSync(path.join(dir, arquivo + '.html'), html);
      linhas.push('| ' + m.painel + ' | `' + m.assunto + '` | [' + arquivo + '.html](' + arquivo + '.html) |');
      previa += '<h2 style="color:#888;font-size:13px;margin:24px 16px 0">' + esc(m.painel) + ' · ' + esc(preenche(m.assunto)) + '</h2>' +
        '<iframe style="width:100%;height:620px;border:0" srcdoc="' + preenche(html).replace(/&/g, '&amp;').replace(/"/g, '&quot;') + '"></iframe>';
    });
    fs.writeFileSync(path.join(dir, 'previa.html'), previa + '</body>');
    fs.writeFileSync(path.join(dir, 'README.md'),
      '# E-mails do Supabase: Prisma ' + p.produto + '\n\n' +
      'Gerados por `supabase/gerar-emails.js`. Não edite à mão: mude o script e rode de novo.\n\n' +
      'No Supabase: **Authentication > Emails > Templates**. Para cada modelo, cole o **assunto** e o **HTML inteiro** do arquivo.\n\n' +
      '| Modelo no painel | Assunto | Arquivo |\n|---|---|---|\n' + linhas.join('\n') + '\n\n' +
      'Os 7 últimos são avisos de segurança: só são enviados se estiverem ligados em **Authentication > Emails > Security notifications**.\n');
    resumo.push(p.pasta + ': ' + Object.keys(ms).length + ' modelos');
  });
  return resumo;
}

module.exports = { modelos, pagina, PRODUTOS, gera };
if (require.main === module) console.log(gera(__dirname).join('\n'));
