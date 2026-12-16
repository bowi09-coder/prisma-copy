# E-mails do Supabase: Prisma Social

Gerados por `supabase/gerar-emails.js`. Não edite à mão: mude o script e rode de novo.

No Supabase: **Authentication > Emails > Templates**. Para cada modelo, cole o **assunto** e o **HTML inteiro** do arquivo.

| Modelo no painel | Assunto | Arquivo |
|---|---|---|
| Confirm signup | `Seu código do Prisma Social: {{ .Token }}` | [confirm-signup.html](confirm-signup.html) |
| Magic Link | `Seu código do Prisma Social: {{ .Token }}` | [magic-link.html](magic-link.html) |
| Invite user | `Seu convite para o Prisma Social` | [invite-user.html](invite-user.html) |
| Change Email Address | `Confirme o seu novo e-mail no Prisma Social` | [change-email.html](change-email.html) |
| Reset Password | `Redefina a sua senha do Prisma Social` | [reset-password.html](reset-password.html) |
| Reauthentication | `Código de confirmação do Prisma Social: {{ .Token }}` | [reauthentication.html](reauthentication.html) |
| Password changed | `Sua senha do Prisma Social foi alterada` | [password-changed.html](password-changed.html) |
| Email address changed | `O e-mail da sua conta no Prisma Social mudou` | [email-changed.html](email-changed.html) |
| Phone number changed | `O telefone da sua conta no Prisma Social mudou` | [phone-changed.html](phone-changed.html) |
| MFA method added | `Nova forma de verificação na sua conta do Prisma Social` | [mfa-factor-enrolled.html](mfa-factor-enrolled.html) |
| MFA method removed | `Uma forma de verificação saiu da sua conta do Prisma Social` | [mfa-factor-unenrolled.html](mfa-factor-unenrolled.html) |
| Identity linked | `Novo jeito de entrar na sua conta do Prisma Social` | [identity-linked.html](identity-linked.html) |
| Identity unlinked | `Um jeito de entrar saiu da sua conta do Prisma Social` | [identity-unlinked.html](identity-unlinked.html) |

Os 7 últimos são avisos de segurança: só são enviados se estiverem ligados em **Authentication > Emails > Security notifications**.
