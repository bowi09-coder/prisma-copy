// Rode com: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../md.js');

test('escapa HTML, nada da copy vira código na página', () => {
  const html = P.markdownParaHtml('Oi <script>alert(1)</script> & "aspas"');
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('&amp;'));
});

test('link só vira <a> se for http ou https', () => {
  assert.match(P.markdownParaHtml('[site](https://exemplo.com)'), /<a href="https:\/\/exemplo.com"/);
  assert.ok(!P.markdownParaHtml('[x](javascript:alert(1))').includes('<a '));
});

test('títulos descem um nível (o h1 é do painel)', () => {
  assert.equal(P.markdownParaHtml('# Título'), '<h2>Título</h2>');
  assert.equal(P.markdownParaHtml('## Seção'), '<h3>Seção</h3>');
});

test('listas numeradas, com marcador e negrito', () => {
  const html = P.markdownParaHtml('1. Um\n2. **Dois**\n\n- a\n- b');
  assert.equal(html, '<ol>\n<li>Um</li>\n<li><strong>Dois</strong></li>\n</ol>\n<ul>\n<li>a</li>\n<li>b</li>\n</ul>');
});

test('parágrafo junta linhas com <br> e citação vira blockquote', () => {
  assert.equal(P.markdownParaHtml('linha 1\nlinha 2'), '<p>linha 1<br>linha 2</p>');
  assert.equal(P.markdownParaHtml('> fala'), '<blockquote>fala</blockquote>');
  assert.equal(P.markdownParaHtml('---'), '<hr>');
});

test('itálico não engole negrito', () => {
  assert.equal(P.markdownParaHtml('*leve* e **forte**'), '<p><em>leve</em> e <strong>forte</strong></p>');
});

test('_itálico_ vira <em>, mas nome_de_arquivo fica intacto', () => {
  assert.equal(P.markdownParaHtml('_Imagem: foto da recepção_'), '<p><em>Imagem: foto da recepção</em></p>');
  assert.equal(P.markdownParaHtml('Texto (_nota_) e config_do_site.js'), '<p>Texto (<em>nota</em>) e config_do_site.js</p>');
});

test('tituloCurto usa a primeira frase e corta pedido longo em palavra', () => {
  assert.equal(P.tituloCurto('Landing page para clínica. Plano de R$ 497.'), 'Landing page para clínica');
  const longo = P.tituloCurto('Landing page em HTML: Serviço de automação de atendimento com IA para clínicas odontológicas e consultórios');
  assert.ok(longo.length <= 91, longo);
  assert.ok(longo.endsWith('…'), longo);
  assert.ok(!/\s…$/.test(longo), longo);
  assert.equal(P.tituloCurto('R$ 497.90 por mês'), 'R$ 497.90 por mês');
  assert.equal(P.tituloCurto(''), 'Copy');
});

test('corpo do pedido vai como formulário com os três campos', () => {
  const corpo = P.corpoDoPedido({ tipo: 'Landing page', projeto: '  Vender IA & automação  ', publico: '' });
  const p = new URLSearchParams(corpo);
  assert.equal(p.get('tipo'), 'Landing page');
  assert.equal(p.get('projeto'), 'Vender IA & automação');
  assert.equal(p.get('publico'), '');
});

test('validação de tamanho', () => {
  assert.notEqual(P.validaPedido({ projeto: 'curto' }), '');
  assert.equal(P.validaPedido({ projeto: 'Landing page de IA para clínicas' }), '');
  assert.notEqual(P.validaPedido({ projeto: 'x'.repeat(4001) }), '');
  assert.notEqual(P.validaPedido({ projeto: 'Projeto válido aqui', publico: 'y'.repeat(1501) }), '');
});

test('nome de arquivo sem acento nem símbolo', () => {
  assert.equal(P.nomeDeArquivo('Landing page: Automação com IA!', 'pdf'), 'landing-page-automacao-com-ia.pdf');
  assert.equal(P.nomeDeArquivo('', 'md'), 'copy.md');
});

test('relógio', () => {
  assert.equal(P.tempoDecorrido(0), '0:00');
  assert.equal(P.tempoDecorrido(125000), '2:05');
});

test('erro de saldo vira instrução clara', () => {
  assert.match(P.mensagemDeErro('Falhou na etapa "Copywriter": Payment required - perhaps check your payment details?'), /saldo do OpenRouter/);
  assert.equal(P.mensagemDeErro(''), 'A automação parou com erro.');
  assert.equal(P.mensagemDeErro('Falhou na etapa "X": outro'), 'Falhou na etapa "X": outro');
});
