/* Site público (institucional) */
window.Site = (function () {
  const { ic, esc, brl, DIAS_LONGO, unidade, logo, $, $$ } = App;
  let filtroUnidade = 'todas';
  let filtroPublico = 'todos';

  const ativas = () => DB.unidades.filter((x) => x.status === 'ativa');
  const ACESSO = { aberto: 'Aberto', convidados: 'Só convidados' };

  function gradeHTML() {
    const umaSo = ativas().length === 1;
    const itens = DB.grade.filter((g) =>
      (filtroUnidade === 'todas' || g.unidade === filtroUnidade) &&
      (filtroPublico === 'todos' || (filtroPublico === 'feminino' ? g.feminino : g.nivel === filtroPublico)));
    // só os dias que têm aula (hoje não há aula no sábado)
    return [1, 2, 3, 4, 5, 6].filter((d) => DB.grade.some((g) => g.dia === d)).map((d) => {
      const doDia = itens.filter((g) => g.dia === d);
      return `<div class="grade-col"><h4>${DIAS_LONGO[d]}</h4>${doDia.length ? doDia.map((g) => `
        <div class="slot ${g.nivel}${g.feminino ? ' feminino' : ''}"><b>${g.hora}${g.fim ? `<em>às ${g.fim}</em>` : ''}</b><span>${esc(g.turma)}</span>${g.acesso ? `<i class="acesso ${g.acesso}">${ACESSO[g.acesso] || esc(g.acesso)}</i>` : ''}${g.obs ? `<small>${esc(g.obs)}</small>` : umaSo ? '' : `<small>${esc(unidade(g.unidade).nome)}</small>`}</div>`).join('')
        : '<p class="muted" style="font-size:13px">—</p>'}</div>`;
    }).join('');
  }

  function render() {
    const u = DB.unidades.filter((x) => x.status !== 'interna');
    return `
    <header class="site-header"><div class="wrap">
      <a class="brand" href="#/"><img src="${logo}" alt="Logo The Way"><b>THE WAY</b></a>
      <nav class="site-nav" id="site-nav">
        <a href="#/site/sobre">A escola</a><a href="#/site/modalidades">Modalidades</a><a href="#/site/unidades">Unidades</a><a href="#/site/grade">Horários</a>
        <a href="#/site/planos">Planos</a><a href="#/site/app">App</a><a href="#/site/regras">Regras</a><a href="#/site/faq">Dúvidas</a>
        <a href="#/app/inicio" class="nav-mobile-only">Área do aluno →</a>
      </nav>
      <a class="btn btn-primary btn-area" href="#/app/inicio">${ic('user', 18)} Área do aluno</a>
      <button class="menu-btn" id="menu-btn" aria-label="Abrir menu">${ic('menu', 26)}</button>
    </div></header>

    <section class="hero"><div class="wrap hero-grid">
      <div>
        <div class="eyebrow">Escola de Jiu-jitsu brasileiro · Brasília</div>
        <h1>O caminho<br>começa no <em>tatame</em>.</h1>
        <p class="lead">Treinos para todas as idades e níveis — do primeiro dia de faixa branca à competição. Disciplina, respeito e superação.</p>
        <div class="hero-cta">
          <button class="btn btn-primary" data-exp>${ic('cal', 20)} Agendar aula experimental grátis</button>
          <a class="btn btn-ghost" href="#/site/grade">Ver horários</a>
        </div>
        <div class="hero-badges">
          <span class="chip">${ic('pin', 14)} ${ativas().map((x) => esc(x.nome)).join(' · ')} + sede própria chegando</span>
          <span class="chip">${ic('kid', 14)} Turmas infantis</span>
          <span class="chip">${ic('medal', 14)} Equipe de competição</span>
        </div>
      </div>
      <div class="hero-logo"><img src="assets/icons/logo-768.png" width="360" height="360" alt="THE WAY — Escola de Jiu-jitsu brasileiro"></div>
    </div></section>

    <div class="lema" aria-hidden="true"><div class="lema-track">${Array(4).fill(['Disciplina', 'Respeito', 'Superação', 'The Way', 'Oss']).flat().concat(Array(4).fill(['Disciplina', 'Respeito', 'Superação', 'The Way', 'Oss']).flat()).map((w) => `<span>${w}</span>`).join('')}</div></div>

    <section class="section" id="sobre"><div class="wrap">
      <div class="section-head"><div><div class="eyebrow">A escola</div><h2>Jiu-jitsu para<br>todo mundo</h2></div>
      <p class="muted" style="max-width:460px">Texto institucional a escrever com o professor: história da THE WAY, linhagem, conquistas e o que torna a escola diferente.</p></div>
      <div class="cards">
        <div class="card"><div class="ico">${ic('users')}</div><h3>Iniciantes</h3><p class="muted">Nunca treinou? Turmas e horários pensados para quem está começando, com acompanhamento de perto.</p></div>
        <div class="card"><div class="ico">${ic('kid')}</div><h3>Infantil</h3><p class="muted">Coordenação, disciplina e confiança. Graduação infantil e acompanhamento dos pais pelo app.</p></div>
        <div class="card"><div class="ico">${ic('trophy')}</div><h3>Avançado & competição</h3><p class="muted">Treino forte, open mat e preparação para campeonatos com a equipe.</p></div>
        <div class="card"><div class="ico">${ic('chart')}</div><h3>Evolução no app</h3><p class="muted">Cada aula conta: veja quantas faltam para o próximo grau e acompanhe sua faixa.</p></div>
      </div>
    </div></section>

    <section class="section alt" id="modalidades"><div class="wrap">
      <div class="section-head"><div><div class="eyebrow">O que você pode treinar</div><h2>Modalidades</h2></div></div>
      <div class="cards">${DB.modalidades.map((m) => `
        <div class="card modalidade"><h3>${esc(m.nome)}</h3><p class="muted">${esc(m.texto)}</p>${m.grade ? '<a class="link-seta" href="#/site/grade">Ver horários →</a>' : '<span class="chip warn">Em breve na grade</span>'}</div>`).join('')}</div>
    </div></section>

    <section class="section" id="unidades"><div class="wrap">
      <div class="section-head"><div><div class="eyebrow">Onde treinar</div><h2>Unidades</h2></div></div>
      <div class="cards">${u.map((x) => `
        <div class="card unit ${x.status === 'em-breve' ? 'soon' : ''}" data-rotulo="Unidade ${esc(x.nome)}">
          ${x.mapa ? `<iframe class="unit-map" loading="lazy" title="Mapa ${esc(x.nome)}" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps?q=${encodeURIComponent(x.mapa)}&output=embed"></iframe>`
            : `<div class="ico">${ic('star')}</div>`}
          <h3>${esc(x.nome)}</h3>
          <p class="muted" style="margin:0 0 10px">${esc(x.endereco)}</p>
          ${x.status === 'em-breve' ? '<span class="chip warn">Em construção</span>' : `<span class="chip blue">${esc(x.insta)}</span>`}
          ${x.nota ? `<p class="muted" style="font-size:12px;margin:10px 0 0">${esc(x.nota)} · confirmar unidade</p>` : ''}
          ${x.mapa ? `<div class="unit-actions">
            <a class="btn btn-primary btn-sm" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(x.mapa)}">${ic('arrow', 16)} Como chegar</a>
            <a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="https://waze.com/ul?q=${encodeURIComponent(x.mapa)}&navigate=yes">Waze</a>
          </div>` : ''}
        </div>`).join('')}</div>
      <p class="muted" style="font-size:13px;margin-top:14px">“Como chegar” abre o Google Maps (app ou site) já com a rota até a unidade — é só tocar em <b>Iniciar</b>.</p>
    </div></section>

    <section class="section alt" id="grade"><div class="wrap">
      <div class="section-head"><div><div class="eyebrow">Grade horária${ativas().length === 1 ? ' · ' + esc(ativas()[0].nome) : ''}</div><h2>Horários</h2></div>
        <p class="muted legenda-grade"><i class="acesso aberto">Aberto</i> qualquer aluno e aula experimental<br><i class="acesso convidados">Só convidados</i> faixas marrom e preta, a convite dos senseis</p></div>
      ${ativas().length > 1 ? `<div class="filters" id="f-unid">
        <button class="filter ${filtroUnidade === 'todas' ? 'on' : ''}" data-u="todas">Todas as unidades</button>
        ${ativas().map((x) => `<button class="filter ${filtroUnidade === x.id ? 'on' : ''}" data-u="${x.id}">${esc(x.nome)}</button>`).join('')}
      </div>` : ''}
      <div class="filters" id="f-pub">
        ${[['todos', 'Todos'], ['adulto', 'Adulto'], ['infantil', 'Infantil'], ['feminino', 'Feminino']].map(([k, n]) => `<button class="filter ${filtroPublico === k ? 'on' : ''}" data-p="${k}">${n}</button>`).join('')}
      </div>
      <div class="grade" id="grade-box">${gradeHTML()}</div>
    </div></section>

    <section class="section" id="professores"><div class="wrap">
      <div class="section-head"><div><div class="eyebrow">Equipe</div><h2>Professores<br>e instrutoras</h2></div></div>
      <div class="cards equipe">${DB.professores.map((p) => `
        <div class="card prof"><div class="prof-foto">${p.foto ? `<img src="${esc(p.foto)}" alt="${esc(p.nome)}" loading="lazy">` : `<span>${App.iniciais(p.nome)}</span>`}</div>
        <h3>${esc(p.nome)}</h3>
        <div class="prof-faixa"><span class="belt-dot" style="background:${App.faixa(p.faixa).cor}"></span>Faixa ${App.faixa(p.faixa).nome.toLowerCase()}${p.grau ? ` · ${p.grau}º grau` : ''}</div>
        <p class="muted">${esc(p.papel)}</p>${p.texto ? `<p class="muted" style="font-size:14px;margin:8px 0 0">${esc(p.texto)}</p>` : ''}</div>`).join('')}</div>
    </div></section>

    <section class="section alt" id="planos"><div class="wrap">
      <div class="section-head"><div><div class="eyebrow">Planos</div><h2>Comece hoje</h2></div><p class="muted">Primeira aula grátis. Sem taxa de matrícula (a confirmar).</p></div>
      <div class="cards">${DB.planos.map((p) => `
        <div class="card plano ${p.destaque ? 'destaque' : ''}">
          <h3>${esc(p.nome)}</h3>
          <div class="preco">${p.preco && App.store.get('mostrarPrecos', true) ? brl(p.preco).replace(',00', '') : 'Consulte'}<small>${p.preco && App.store.get('mostrarPrecos', true) ? p.periodo : ''}</small></div>
          <ul>${p.itens.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>
          <button class="btn ${p.destaque ? 'btn-blue' : 'btn-ghost'} btn-block" data-exp>Agendar aula experimental</button>
        </div>`).join('')}</div>
      ${DB.outrosPlanos ? `<p class="outros-planos">${ic('wallet', 18)} ${esc(DB.outrosPlanos)}</p>` : ''}
    </div></section>

    <section class="section" id="app"><div class="wrap app-promo">
      <div>
        <div class="eyebrow">App The Way</div><h2>Seu treino<br>na palma da mão</h2>
        <ul class="muted" style="font-size:17px;line-height:2">
          <li>Agende a aula e faça check-in pelo QR code</li>
          <li>Veja faixa, grau e quantas aulas faltam</li>
          <li>Pague a mensalidade por Pix — baixa automática</li>
          <li>Ranking, avisos e fotos da turma</li>
        </ul>
        <div class="hero-cta"><a class="btn btn-primary" href="#/app/inicio">Abrir o app</a><button class="btn btn-ghost" id="btn-instalar">${ic('download', 18)} Instalar no celular</button></div>
        <p class="muted" style="font-size:13px;margin-top:12px">Não precisa de loja de aplicativos: instala direto pelo navegador e atualiza sozinho.</p>
      </div>
      <a class="phone-mini" href="#/app/inicio" aria-label="Abrir app do aluno">
        <div style="background:var(--blue);color:var(--cream);padding:22px 14px 16px"><div style="font-size:11px;opacity:.8">Olá,</div><b>Aluno</b>
          <div class="belt" style="background:#F5F5F2;margin-top:12px;height:20px"><div class="tarja"><i class="on"></i><i></i><i></i><i></i></div></div>
          <div class="progress" style="margin-top:12px"><div style="width:48%"></div></div><div style="font-size:11px;margin-top:6px">22 de 45 aulas para o 2º grau</div></div>
        <div style="padding:12px"><div class="class-item" style="padding:10px"><div class="hora" style="font-size:15px;min-width:44px">20:30</div><div class="info"><b style="font-size:13px">Avançado</b><small style="font-size:11px">Vicente Pires</small></div></div>
        <div class="class-item infantil" style="padding:10px"><div class="hora" style="font-size:15px;min-width:44px">19:15</div><div class="info"><b style="font-size:13px">Infantil</b><small style="font-size:11px">Vicente Pires</small></div></div></div>
      </a>
    </div></section>

    <section class="section alt" id="regras"><div class="wrap">
      <div class="section-head"><div><div class="eyebrow">Respeito ao tatame</div><h2>Regras do tatame</h2></div></div>
      <ol class="regras">${DB.regras.map((r) => `<li>${esc(r)}</li>`).join('')}</ol>
    </div></section>

    <section class="section faq" id="faq"><div class="wrap" style="max-width:820px">
      <div class="section-head"><div><div class="eyebrow">Dúvidas</div><h2>Perguntas frequentes</h2></div></div>
      ${[
        ['Nunca treinei. Posso começar?', 'Sim! A maioria dos alunos começou do zero. A aula experimental é grátis e você treina no seu ritmo.'],
        ['Preciso ter kimono?', 'Na primeira aula não. Venha com roupa confortável. Depois indicamos onde comprar (branco, azul ou preto).'],
        ['A partir de que idade a criança pode treinar?', 'A partir de 6 anos. As crianças treinam na turma Infantil, com graduação infantil e acompanhamento dos pais pelo app.'],
        ['Como funciona o pagamento?', 'Pelo app: você gera o Pix da mensalidade e o pagamento é confirmado automaticamente, sem precisar mandar comprovante.'],
        ['Como marco presença?', 'Agende a aula pelo app e, no tatame, escaneie o QR code do professor. Pronto: a aula conta para sua graduação.']
      ].map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}
    </div></section>

    <section class="cta-final">
      <h2>Seu primeiro treino<br>é por nossa conta</h2>
      <p style="opacity:.85;margin:14px 0 26px">Agende em 1 minuto — confirmação automática e lembrete no WhatsApp.</p>
      <button class="btn btn-primary" data-exp>${ic('cal', 20)} Agendar aula experimental</button>
    </section>

    <footer class="site-footer"><div class="wrap">
      <div><b style="color:var(--cream)">THE WAY</b> · Escola de Jiu-jitsu brasileiro · Brasília/DF<br>
        <a href="${DB.escola.instagram}" target="_blank" rel="noopener">Instagram @thewaybjj</a></div>
      <div class="ver">Protótipo v${App.VERSAO}</div>
    </div></footer>`;
  }

  function mount(root) {
    $('#menu-btn', root).onclick = () => $('#site-nav', root).classList.toggle('open');
    $$('#site-nav a', root).forEach((a) => a.addEventListener('click', () => $('#site-nav', root).classList.remove('open')));
    $$('[data-exp]', root).forEach((b) => b.onclick = () => { App.Agente.toggle(true); setTimeout(() => App.Agente.usuario('Aula experimental'), 900); });
    $('#btn-instalar', root).onclick = App.instalar;
    const atualizar = () => {
      $('#grade-box', root).innerHTML = gradeHTML();
      $$('#f-unid .filter', root).forEach((b) => b.classList.toggle('on', b.dataset.u === filtroUnidade));
      $$('#f-pub .filter', root).forEach((b) => b.classList.toggle('on', b.dataset.p === filtroPublico));
    };
    $$('#f-unid .filter', root).forEach((b) => b.onclick = () => { filtroUnidade = b.dataset.u; atualizar(); });
    $$('#f-pub .filter', root).forEach((b) => b.onclick = () => { filtroPublico = b.dataset.p; atualizar(); });
  }

  return { render, mount };
})();
