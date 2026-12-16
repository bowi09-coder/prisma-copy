// Confere os modelos de e-mail gerados para o Supabase.
const test = require('node:test');
const assert = require('node:assert/strict');
const { modelos, pagina, PRODUTOS } = require('../supabase/gerar-emails');

// Variáveis que o Supabase aceita em cada modelo (docs: Auth > Email templates).
const COMUNS = ['Token', 'TokenHash', 'Email', 'SiteURL', 'ConfirmationURL', 'RedirectTo', 'Data'];
const EXTRAS = {
  'change-email': ['NewEmail'],
  'email-changed': ['OldEmail'],
  'phone-changed': ['Phone', 'OldPhone'],
  'mfa-factor-enrolled': ['FactorType'],
  'mfa-factor-unenrolled': ['FactorType'],
  'identity-linked': ['Provider'],
  'identity-unlinked': ['Provider']
};
const vars = (s) => [...s.matchAll(/\{\{\s*\.(\w+)\s*\}\}/g)].map((m) => m[1]);

for (const p of PRODUTOS) {
  const ms = modelos(p);
  test(p.pasta + ': todos os 13 modelos do Supabase existem', () => {
    assert.equal(Object.keys(ms).length, 13);
  });
  test(p.pasta + ': login (Magic Link e Confirm signup) leva o código de 6 dígitos no corpo e no assunto', () => {
    for (const k of ['magic-link', 'confirm-signup']) {
      const html = pagina(p, ms[k]);
      assert.ok(vars(html).includes('Token'), k);
      assert.match(ms[k].assunto, /\{\{ \.Token \}\}/, k);
      // Prisma Copy entra só por código: link de confirmação levaria para o Site URL errado.
      assert.equal(vars(html).includes('ConfirmationURL'), p.login === 'codigo+link', k);
    }
  });
  test(p.pasta + ': só usa variáveis que o Supabase conhece em cada modelo', () => {
    for (const [k, m] of Object.entries(ms)) {
      const ok = COMUNS.concat(EXTRAS[k] || []);
      for (const v of vars(pagina(p, m) + m.assunto)) assert.ok(ok.includes(v), k + ' usa {{ .' + v + ' }}');
    }
  });
  test(p.pasta + ': e-mail sem <style>, sem SVG e com a marca do produto', () => {
    for (const [k, m] of Object.entries(ms)) {
      const html = pagina(p, m);
      assert.ok(!/<style|<svg|<script/i.test(html), k);
      assert.ok(html.includes('Prisma <span'), k);
      assert.ok(html.includes('logo-email.png'), k);
    }
  });
}
