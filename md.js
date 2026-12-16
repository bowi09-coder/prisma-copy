// Funções puras do painel (sem DOM). Usadas pelo app.js no navegador e pelos testes no Node.

(function (root) {
  'use strict';

  function escapar(texto) {
    return String(texto == null ? '' : texto)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Formatação dentro da linha. O texto já chega escapado, então nada vira HTML de verdade.
  function inline(texto) {
    return texto
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>')
      // _itálico_ só fora de palavra, para não quebrar nome_de_arquivo
      .replace(/(^|[^\w])_([^_\n]+)_(?!\w)/g, '$1<em>$2</em>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  }

  // Markdown simples o bastante para a copy: títulos, listas, citações, separadores, parágrafos.
  function markdownParaHtml(md) {
    const linhas = escapar(String(md || '').replace(/\r\n?/g, '\n')).split('\n');
    const saida = [];
    let lista = null; // 'ul' | 'ol'
    let paragrafo = [];

    const fechaParagrafo = () => {
      if (paragrafo.length) {
        saida.push('<p>' + inline(paragrafo.join('<br>')) + '</p>');
        paragrafo = [];
      }
    };
    const fechaLista = () => {
      if (lista) {
        saida.push('</' + lista + '>');
        lista = null;
      }
    };

    for (const bruta of linhas) {
      const linha = bruta.replace(/\s+$/, '');
      let m;
      if (!linha.trim()) {
        fechaParagrafo();
        fechaLista();
      } else if ((m = linha.match(/^(#{1,6})\s+(.*)$/))) {
        fechaParagrafo();
        fechaLista();
        const n = Math.min(m[1].length + 1, 6); // o h1 da página é do painel
        saida.push('<h' + n + '>' + inline(m[2]) + '</h' + n + '>');
      } else if (/^(-{3,}|\*{3,}|_{3,})$/.test(linha.trim())) {
        fechaParagrafo();
        fechaLista();
        saida.push('<hr>');
      } else if ((m = linha.match(/^\s*(?:[-*•]|•)\s+(.*)$/))) {
        fechaParagrafo();
        if (lista !== 'ul') {
          fechaLista();
          saida.push('<ul>');
          lista = 'ul';
        }
        saida.push('<li>' + inline(m[1]) + '</li>');
      } else if ((m = linha.match(/^\s*\d+[.)]\s+(.*)$/))) {
        fechaParagrafo();
        if (lista !== 'ol') {
          fechaLista();
          saida.push('<ol>');
          lista = 'ol';
        }
        saida.push('<li>' + inline(m[1]) + '</li>');
      } else if ((m = linha.match(/^&gt;\s?(.*)$/))) {
        fechaParagrafo();
        fechaLista();
        saida.push('<blockquote>' + inline(m[1]) + '</blockquote>');
      } else {
        fechaLista();
        paragrafo.push(linha);
      }
    }
    fechaParagrafo();
    fechaLista();
    return saida.join('\n');
  }

  // Corpo do POST. Formulário simples, não JSON, para o navegador não precisar de preflight de CORS.
  function corpoDoPedido(campos) {
    const p = new URLSearchParams();
    p.set('tipo', String(campos.tipo || '').trim());
    p.set('projeto', String(campos.projeto || '').trim());
    p.set('publico', String(campos.publico || '').trim());
    return p.toString();
  }

  function validaPedido(campos) {
    const projeto = String(campos.projeto || '').trim();
    if (projeto.length < 10) return 'Descreva o projeto com pelo menos 10 caracteres.';
    if (projeto.length > 4000) return 'O projeto passou de 4.000 caracteres. Resuma um pouco.';
    if (String(campos.publico || '').trim().length > 1500) return 'O público passou de 1.500 caracteres.';
    return '';
  }

  function nomeDeArquivo(projeto, extensao) {
    const base = String(projeto || 'copy')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'copy';
    return base + '.' + extensao;
  }

  // Título curto para o PDF: a primeira frase do pedido, no máximo ~90 caracteres, cortando em palavra.
  function tituloCurto(projeto, max) {
    const limite = max || 90;
    const texto = String(projeto || '').replace(/\s+/g, ' ').trim();
    if (!texto) return 'Copy';
    const frase = (texto.match(/^.+?[.!?](?=\s|$)/) || [texto])[0];
    if (frase.length <= limite) return frase.replace(/[.]$/, '');
    const corte = frase.slice(0, limite + 1).replace(/\s+\S*$/, '');
    return (corte || frase.slice(0, limite)).replace(/[\s,;:.-]+$/, '') + '…';
  }

  function tempoDecorrido(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }

  // Traduz os erros técnicos mais comuns da automação para algo que dá para resolver.
  function mensagemDeErro(erro) {
    const e = String(erro || '');
    if (!e) return 'A automação parou com erro.';
    if (/payment required|402|insufficient credits/i.test(e)) {
      return 'Acabou o saldo do OpenRouter. Adicione crédito em openrouter.ai/settings/credits e tente de novo.';
    }
    if (/limite de \d+ copies por hora/i.test(e)) return e;
    if (/timeout|timed out|ETIMEDOUT/i.test(e)) return 'A IA demorou demais para responder. Tente de novo em alguns minutos. (' + e + ')';
    return e;
  }

  const api = { tituloCurto, mensagemDeErro, escapar, markdownParaHtml, corpoDoPedido, validaPedido, nomeDeArquivo, tempoDecorrido };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PrismaCopy = api;
})(typeof window !== 'undefined' ? window : globalThis);
