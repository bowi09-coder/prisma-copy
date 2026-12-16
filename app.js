// Painel do Prisma Copy: login por código (Supabase), manda o pedido pela API do Vercel, acompanha e mostra o resultado.
(function () {
  'use strict';

  const CFG = window.PRISMA_COPY_CONFIG;
  const P = window.PrismaCopy;
  const CHAVE_HISTORICO = 'prisma-copy:historico';
  const CHAVE_RESULTADO = 'prisma-copy:resultado:';
  const MAX_HISTORICO = 12;
  const MAX_RESULTADOS_SALVOS = 6;

  const $ = (id) => document.getElementById(id);
  const telas = ['tela-fechado', 'tela-login', 'tela-pedido', 'tela-gerando', 'tela-resultado', 'tela-erro'];

  let consulta = null;   // timer do polling
  let relogio = null;    // timer do relógio
  let atual = null;      // { job, projeto, inicio }
  let resultado = null;  // último resultado mostrado
  let usuario = '';      // e-mail de quem está logado
  const sb = CFG.fechado ? null : window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
  });

  // Chama a API do Vercel com o token da sessão. Sessão vencida ou e-mail sem acesso volta para o login.
  class SemSessao extends Error {}
  async function api(caminho, opcoes) {
    const { data } = await sb.auth.getSession();
    const token = data && data.session && data.session.access_token;
    if (!token) { saiDaConta('Entre de novo para continuar.'); throw new SemSessao(); }
    const o = Object.assign({ cache: 'no-store' }, opcoes || {});
    o.headers = Object.assign({ Authorization: 'Bearer ' + token }, o.headers || {});
    const resp = await fetch(caminho, o);
    let dados = {};
    try { dados = await resp.json(); } catch (e) { /* resposta vazia */ }
    if ((resp.status === 401 || resp.status === 403) && dados.sessao === false) {
      saiDaConta(dados.erro);
      throw new SemSessao();
    }
    return { resp, dados };
  }

  function mostra(tela) {
    telas.forEach((t) => { $(t).hidden = t !== tela; });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ---------- histórico local (fica só neste navegador) ----------
  function leHistorico() {
    try { return JSON.parse(localStorage.getItem(CHAVE_HISTORICO + ':' + usuario)) || []; } catch (e) { return []; }
  }
  function salvaHistorico(lista) {
    try { localStorage.setItem(CHAVE_HISTORICO + ':' + usuario, JSON.stringify(lista.slice(0, MAX_HISTORICO))); } catch (e) { /* cheio ou bloqueado */ }
    desenhaHistorico();
  }
  function atualizaNoHistorico(job, dados) {
    const lista = leHistorico();
    const i = lista.findIndex((h) => h.job === job);
    if (i >= 0) lista[i] = Object.assign(lista[i], dados);
    else lista.unshift(Object.assign({ job }, dados));
    salvaHistorico(lista);
  }
  function guardaResultado(job, r) {
    try {
      localStorage.setItem(CHAVE_RESULTADO + job, JSON.stringify(r));
      // apaga resultados antigos para não encher o armazenamento
      const comResultado = leHistorico().filter((h) => h.status === 'pronto').map((h) => h.job);
      comResultado.slice(MAX_RESULTADOS_SALVOS).forEach((j) => localStorage.removeItem(CHAVE_RESULTADO + j));
    } catch (e) { /* sem espaço: o resultado continua no servidor */ }
  }
  function resultadoGuardado(job) {
    try { return JSON.parse(localStorage.getItem(CHAVE_RESULTADO + job)); } catch (e) { return null; }
  }
  function desenhaHistorico() {
    const lista = usuario ? leHistorico() : [];
    $('historico').hidden = lista.length === 0;
    const ul = $('lista-historico');
    ul.textContent = '';
    lista.forEach((h) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.title = h.projeto || 'Copy';
      b.textContent = h.projeto || 'Copy';
      const s = document.createElement('small');
      s.textContent = h.status === 'pronto' ? '' : h.status === 'erro' ? '· erro' : '· gerando';
      b.appendChild(s);
      b.addEventListener('click', () => abreJob(h.job, h.projeto));
      li.appendChild(b);
      ul.appendChild(li);
    });
  }

  // ---------- pedido ----------
  function camposDoForm() {
    const f = $('form');
    return {
      tipo: (f.querySelector('input[name="tipo"]:checked') || {}).value || '',
      projeto: $('projeto').value,
      publico: $('publico').value
    };
  }

  async function envia(evento) {
    evento.preventDefault();
    const campos = camposDoForm();
    const problema = P.validaPedido(campos);
    const erro = $('erro-form');
    if (problema) {
      erro.textContent = problema;
      erro.hidden = false;
      $('projeto').focus();
      return;
    }
    erro.hidden = true;
    const botao = $('enviar');
    botao.disabled = true;
    botao.textContent = 'Enviando...';
    try {
      const { resp, dados } = await api(CFG.gerar, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(campos)
      });
      if (!resp.ok || !dados.ok || !dados.job) {
        throw new Error(dados.erro || (resp.status === 404
          ? 'A automação está desligada no n8n. Publique o fluxo [COPY] CopyWriter Agent.'
          : 'O servidor respondeu ' + resp.status + '.'));
      }
      const projeto = (campos.tipo ? campos.tipo + ': ' : '') + campos.projeto.trim();
      atualizaNoHistorico(dados.job, { projeto, status: 'gerando', quando: Date.now() });
      acompanha(dados.job, projeto, Date.now());
    } catch (e) {
      if (e instanceof SemSessao) return;
      erro.textContent = e.message && e.message !== 'Failed to fetch'
        ? e.message
        : 'Não consegui falar com a automação. Confira a internet e tente de novo.';
      erro.hidden = false;
    } finally {
      botao.disabled = false;
      botao.textContent = 'Gerar copy';
    }
  }

  // ---------- acompanhamento ----------
  function para() {
    clearTimeout(consulta);
    clearInterval(relogio);
    consulta = relogio = null;
  }

  function acompanha(job, projeto, inicio) {
    para();
    atual = { job, projeto, inicio: inicio || Date.now() };
    history.replaceState(null, '', '#' + job);
    $('gerando-projeto').textContent = projeto;
    mostra('tela-gerando');
    const tick = () => {
      const passou = Date.now() - atual.inicio;
      $('relogio').textContent = P.tempoDecorrido(passou);
      const seg = passou / 1000;
      let ativaMarcada = false;
      document.querySelectorAll('#etapas li').forEach((li) => {
        const ate = Number(li.dataset.ate);
        li.classList.remove('ativa', 'feita');
        if (seg >= ate) li.classList.add('feita');
        else if (!ativaMarcada) { li.classList.add('ativa'); ativaMarcada = true; }
      });
    };
    tick();
    relogio = setInterval(tick, 1000);
    let desconhecidos = 0;

    const pergunta = async () => {
      if (!atual || atual.job !== job) return;
      if (Date.now() - atual.inicio > CFG.limiteEsperaMs) {
        return falha('Passou de 15 minutos sem resposta. Veja a execução no n8n.', job);
      }
      try {
        const { dados } = await api(CFG.status + '?job=' + encodeURIComponent(job));
        if (!atual || atual.job !== job) return;
        if (dados.projeto && projeto === 'Copy') {
          projeto = dados.projeto;
          $('gerando-projeto').textContent = projeto;
        }
        if (dados.status === 'pronto' && dados.resultado) {
          para();
          guardaResultado(job, dados.resultado);
          atualizaNoHistorico(job, { status: 'pronto', projeto: dados.resultado.projeto || projeto, quando: atual.inicio });
          return mostraResultado(job, dados.resultado);
        }
        if (dados.status === 'erro' || dados.status === 'recusado') {
          atualizaNoHistorico(job, { status: 'erro', projeto, quando: atual.inicio });
          return falha(P.mensagemDeErro(dados.erro), job);
        }
        if (dados.status === 'desconhecido' && ++desconhecidos > 6) {
          salvaHistorico(leHistorico().filter((h) => h.job !== job));
          return falha('Esse pedido não existe mais no servidor.', job);
        }
      } catch (e) {
        if (e instanceof SemSessao) return;
        /* falha de rede momentânea: tenta de novo */
      }
      consulta = setTimeout(pergunta, CFG.intervaloConsultaMs);
    };
    consulta = setTimeout(pergunta, 1500);
  }

  function falha(msg, job) {
    para();
    $('erro-texto').textContent = msg;
    mostra('tela-erro');
    if (job) history.replaceState(null, '', '#' + job);
  }

  function abreJob(job, projeto) {
    const guardado = resultadoGuardado(job);
    if (guardado) return mostraResultado(job, guardado);
    const h = leHistorico().find((x) => x.job === job);
    acompanha(job, projeto || (h && h.projeto) || 'Copy', (h && h.quando) || Date.now());
  }

  // ---------- resultado ----------
  function mostraResultado(job, r) {
    para();
    atual = null;
    resultado = r;
    history.replaceState(null, '', '#' + job);
    $('resultado-titulo').textContent = r.projeto || 'Sua copy';
    $('texto-passos').innerHTML = P.markdownParaHtml(r.passos || '');
    $('texto-copy').innerHTML = P.markdownParaHtml(r.copy || '');
    $('texto-claude').textContent = r.instrucao || '';
    const doc = $('abrir-doc');
    if (r.doc) { doc.href = r.doc; doc.hidden = false; } else { doc.hidden = true; }

    const livros = $('livros');
    livros.textContent = '';
    const nomesLivros = Array.isArray(r.livros) ? r.livros.join(' · ') : String(r.livros || '');
    if (nomesLivros) {
      const forte = document.createElement('strong');
      forte.textContent = 'Livros usados: ';
      livros.append(forte, document.createTextNode(nomesLivros));
    }
    livros.hidden = !nomesLivros;

    const avisos = $('avisos');
    avisos.textContent = '';
    const lista = Array.isArray(r.avisos) ? r.avisos : r.avisos ? [r.avisos] : [];
    lista.forEach((a) => { const p = document.createElement('p'); p.textContent = a; avisos.appendChild(p); });
    avisos.hidden = lista.length === 0;

    selecionaAba('aba-passos');
    mostra('tela-resultado');
  }

  function textoCompleto(r) {
    return '# ' + (r.projeto || 'Copy') + '\n\n## Passo a passo\n\n' + (r.passos || '') + '\n\n---\n\n' + (r.instrucao || r.copy || '') + '\n';
  }

  function baixa(nome, conteudo, tipo) {
    const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
    const a = document.createElement('a');
    a.href = url;
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  function baixaPdf() {
    if (!resultado) return;
    const r = resultado;
    const alvo = $('impressao');
    alvo.innerHTML =
      '<h1>' + P.escapar(P.tituloCurto(r.projeto)) + '</h1>' +
      '<p class="meta">Prisma Copy · ' + P.escapar(new Date().toLocaleDateString('pt-BR')) +
      (/^https:\/\//.test(r.doc || '') ? ' · <a href="' + P.escapar(r.doc) + '">Abrir no Google Docs</a>' : '') + '</p>' +
      '<p class="pedido"><strong>Pedido:</strong> ' + P.escapar(r.projeto || '') + '</p>' +
      '<h2>Passo a passo</h2>' + P.markdownParaHtml(r.passos || '') +
      '<div class="quebra"></div>' + P.markdownParaHtml(r.copy || '');
    const tituloAntes = document.title;
    document.title = P.nomeDeArquivo(r.projeto, 'pdf').replace(/\.pdf$/, '');
    window.print();
    document.title = tituloAntes;
  }

  async function copia(botao) {
    if (!resultado) return;
    const texto = botao.dataset.copiar === 'copy' ? resultado.copy : resultado.instrucao;
    const original = botao.textContent;
    try {
      await navigator.clipboard.writeText(texto || '');
      botao.textContent = 'Copiado';
    } catch (e) {
      botao.textContent = 'Não deu, selecione e copie';
    }
    botao.classList.add('feito');
    setTimeout(() => { botao.textContent = original; botao.classList.remove('feito'); }, 1800);
  }

  // ---------- abas acessíveis ----------
  const abas = ['aba-passos', 'aba-copy', 'aba-claude'];
  function selecionaAba(id, foca) {
    abas.forEach((a) => {
      const sim = a === id;
      const aba = $(a);
      aba.setAttribute('aria-selected', String(sim));
      aba.tabIndex = sim ? 0 : -1;
      $(aba.getAttribute('aria-controls')).hidden = !sim;
      if (sim && foca) aba.focus();
    });
  }
  abas.forEach((a, i) => {
    $(a).addEventListener('click', () => selecionaAba(a));
    $(a).addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') selecionaAba(abas[(i + 1) % abas.length], true);
      if (e.key === 'ArrowLeft') selecionaAba(abas[(i + abas.length - 1) % abas.length], true);
    });
  });

  // ---------- ligações ----------
  function novaCopy() {
    para();
    atual = null;
    resultado = null;
    history.replaceState(null, '', location.pathname);
    mostra('tela-pedido');
    $('projeto').focus();
  }

  $('form').addEventListener('submit', envia);
  $('cancelar').addEventListener('click', novaCopy);
  $('nova').addEventListener('click', novaCopy);
  $('tentar').addEventListener('click', novaCopy);
  $('baixar-pdf').addEventListener('click', baixaPdf);
  $('baixar-md').addEventListener('click', () => {
    if (resultado) baixa(P.nomeDeArquivo(resultado.projeto, 'md'), textoCompleto(resultado), 'text/markdown;charset=utf-8');
  });
  document.querySelectorAll('.botao-copiar').forEach((b) => b.addEventListener('click', () => copia(b)));
  $('projeto').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) $('form').requestSubmit();
  });

  // ---------- login ----------
  let emailDoLogin = '';
  let esperaReenvio = 0;

  function mostraLogin(msg) {
    para();
    $('form-email').hidden = false;
    $('form-codigo').hidden = true;
    const erro = $('erro-email');
    erro.textContent = msg || '';
    erro.hidden = !msg;
    mostra('tela-login');
    $('email').focus();
  }

  async function pedeCodigo(email) {
    const resp = await fetch(CFG.entrar, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    let dados = {};
    try { dados = await resp.json(); } catch (e) { /* vazio */ }
    if (!resp.ok || !dados.ok) throw new Error(dados.erro || 'Não consegui enviar o código (' + resp.status + ').');
    esperaReenvio = Date.now() + 60 * 1000;
  }

  async function enviaEmail(evento) {
    evento.preventDefault();
    const email = $('email').value.trim().toLowerCase();
    const erro = $('erro-email');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      erro.textContent = 'Digite um e-mail válido.';
      erro.hidden = false;
      return;
    }
    const botao = $('pedir-codigo');
    botao.disabled = true;
    botao.textContent = 'Enviando...';
    try {
      await pedeCodigo(email);
      emailDoLogin = email;
      erro.hidden = true;
      $('email-enviado').textContent = email;
      $('form-email').hidden = true;
      $('form-codigo').hidden = false;
      $('erro-codigo').hidden = true;
      $('codigo').value = '';
      $('codigo').focus();
    } catch (e) {
      erro.textContent = e.message === 'Failed to fetch' ? 'Sem conexão. Tente de novo.' : e.message;
      erro.hidden = false;
    } finally {
      botao.disabled = false;
      botao.textContent = 'Receber código';
    }
  }

  async function enviaCodigo(evento) {
    evento.preventDefault();
    const codigo = $('codigo').value.replace(/\D/g, '');
    const erro = $('erro-codigo');
    if (codigo.length < 6) {
      erro.textContent = 'O código tem 6 dígitos.';
      erro.hidden = false;
      return;
    }
    const botao = $('confirmar-codigo');
    botao.disabled = true;
    botao.textContent = 'Conferindo...';
    try {
      const { data, error } = await sb.auth.verifyOtp({ email: emailDoLogin, token: codigo, type: 'email' });
      if (error || !data.session) throw new Error('Código errado ou vencido. Confira ou peça outro.');
      entra(data.session.user.email);
    } catch (e) {
      erro.textContent = e.message;
      erro.hidden = false;
    } finally {
      botao.disabled = false;
      botao.textContent = 'Entrar';
    }
  }

  async function reenvia() {
    const erro = $('erro-codigo');
    const falta = Math.ceil((esperaReenvio - Date.now()) / 1000);
    if (falta > 0) {
      erro.textContent = 'Espere ' + falta + ' segundos para pedir outro código.';
      erro.hidden = false;
      return;
    }
    try {
      await pedeCodigo(emailDoLogin);
      erro.textContent = 'Mandamos um código novo.';
      erro.hidden = false;
    } catch (e) {
      erro.textContent = e.message;
      erro.hidden = false;
    }
  }

  function entra(email) {
    usuario = String(email || '').toLowerCase();
    $('conta-email').textContent = usuario;
    $('conta').hidden = false;
    desenhaHistorico();
    const jobNaUrl = decodeURIComponent(location.hash.slice(1));
    if (/^[a-z0-9-]{8,80}$/.test(jobNaUrl)) abreJob(jobNaUrl);
    else novaCopy();
  }

  function saiDaConta(msg) {
    if (sb) sb.auth.signOut().catch(() => {});
    usuario = '';
    resultado = null;
    atual = null;
    $('conta').hidden = true;
    desenhaHistorico();
    mostraLogin(msg);
  }

  // Aberto fora do Vercel (ex.: o endereço antigo no GitHub Pages): só o aviso.
  if (CFG.fechado) {
    mostra('tela-fechado');
    return;
  }

  $('form-email').addEventListener('submit', enviaEmail);
  $('form-codigo').addEventListener('submit', enviaCodigo);
  $('reenviar').addEventListener('click', reenvia);
  $('trocar-email').addEventListener('click', () => mostraLogin());
  $('sair').addEventListener('click', () => saiDaConta());

  sb.auth.getSession().then(({ data }) => {
    const s = data && data.session;
    if (s && s.user && s.user.email) entra(s.user.email);
    else mostraLogin();
  });
})();
