/* Painel do professor */
window.Admin = (function () {
  const { ic, esc, brl, DIAS, DIAS_LONGO, unidade, faixa, iniciais, corAv, logo, store, toast, modal, $, $$ } = App;
  let busca = '', fUnidade = 'todas', fPublico = 'todos';
  // Com alunos reais não existe dado de mensalidade, agendamento nem aulas: nada fictício aparece ligado a eles
  const presentesIds = () => (Alunos.real() ? Alunos.presentesHoje() : store.get('presencas', [1, 2, 5]));
  const salvarPresentes = (ids) => (Alunos.real() ? Alunos.definirPresentes(ids) : store.set('presencas', ids));
  const agendadosIds = () => (Alunos.real() ? [] : AGENDADOS);

  const experimentais = () => [...store.get('experimentais', []), ...DB.experimentais];
  const prontos = () => DB.alunos.filter((a) => a.aulas >= DB.aulasPorGrau);
  const autos = () => DB.automacoes.map((a) => ({ ...a, on: store.get('auto:' + a.id, a.on) }));

  const MENU = [
    ['hoje', 'home', 'Hoje'],
    ['presencas', 'camera', 'Presenças & fotos'],
    ['alunos', 'users', 'Alunos'],
    ['graduacoes', 'medal', 'Graduações', () => prontos().length],
    ['financeiro', 'wallet', 'Financeiro', () => DB.alunos.filter((a) => a.status === 'atrasado').length],
    ['experimentais', 'star', 'Aulas experimentais', () => experimentais().filter((e) => e.status !== 'compareceu').length],
    ['automacoes', 'bot', 'Agente & automações'],
    ['grade', 'cal', 'Grade & unidades']
  ];

  function beltDot(fx, grau) { const f = faixa(fx); return `<span class="belt-dot" style="background:${f.cor}"></span>${f.nome}${grau ? ` · ${grau}º` : ''}`; }
  function statusChip(s) { return { 'em-dia': '<span class="chip ok">Em dia</span>', atrasado: '<span class="chip danger">Atrasado</span>', experimental: '<span class="chip warn">Experimental</span>', 'a-definir': '<span class="chip">A definir</span>' }[s] || s; }

  // Histórico das fotos da turma (carrega do IndexedDB depois de desenhar a tela)
  function presencasTela() {
    return `<h1>Presenças & fotos</h1><p class="muted">Cada foto da turma confirmada fica guardada aqui, com quem teve presença e quem faltou.</p>
      <div class="a-row" style="gap:8px;margin:14px 0;flex-wrap:wrap"><button class="btn btn-blue btn-sm" id="nova-foto">${ic('camera', 16)} Nova foto da turma</button></div>
      <div id="hist-presencas"><p class="muted">Carregando…</p></div>`;
  }
  async function carregarHistorico(root) {
    const box = $('#hist-presencas', root); if (!box) return;
    const l = await Galeria.listar();
    if (!l.length) { box.innerHTML = `<div class="panel"><p class="muted" style="margin:0">Nenhuma foto ainda. Toque em “Nova foto da turma”.</p></div>`; return; }
    box.innerHTML = l.map((r) => `<div class="panel hist-item">
      <div class="hist-foto" data-foto="${r.id}"></div>
      <div style="flex:1;min-width:0"><h3 style="margin-bottom:4px">${esc(r.aula || 'Aula')}</h3>
        <div class="muted" style="font-size:13px">${new Date(r.em).toLocaleString('pt-BR')} · ${r.rostos ?? '?'} rosto(s) na foto · ${r.reconhecidos ?? '?'} reconhecido(s)</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin:10px 0"><span class="chip ok">${r.presentes.length} presença(s)</span><span class="chip danger">${r.faltas.length} falta(s)</span>${r.extras && r.extras.length ? `<span class="chip warn">${r.extras.length} visitante(s)</span>` : ''}</div>
        <details><summary class="muted" style="cursor:pointer;font-size:13px">Ver nomes</summary>
          <p style="font-size:13px;margin:8px 0 4px"><b>Presença:</b> ${r.presentes.map(esc).join(', ') || '—'}</p>
          <p style="font-size:13px;margin:0"><b>Faltas (agendaram e não vieram):</b> ${r.faltas.map(esc).join(', ') || '—'}</p></details>
        <button class="btn btn-ghost btn-sm" style="margin-top:10px" data-apagar-hist="${r.id}">Apagar</button>
      </div></div>`).join('');
    l.forEach((r) => {
      const el = $(`[data-foto="${r.id}"]`, box); if (!el || !r.foto) return;
      const url = URL.createObjectURL(r.foto);
      el.innerHTML = `<a href="${url}" target="_blank" rel="noopener"><img src="${url}" alt="Foto da turma"></a>`;
    });
    $$('[data-apagar-hist]', box).forEach((b) => b.onclick = async () => { if (!(await App.confirmar('Apagar este registro e a foto?', 'Apagar'))) return; await Galeria.apagar(+b.dataset.apagarHist); carregarHistorico(root); });
  }

  function hoje() {
    const d = new Date(); const dow = d.getDay() || 1;
    const aulas = DB.grade.filter((g) => g.dia === dow);
    const real = Alunos.real(), presentes = presentesIds(), ags = agendadosIds();
    const lista = DB.alunos.filter((a) => ags.includes(a.id) || presentes.includes(a.id));
    const ativa = aulas[aulas.length - 1] || DB.grade[4];
    const receita = DB.alunos.filter((a) => a.status === 'em-dia').length * DB.precos.adulto;
    return `<h1>Bom treino, professor 👊</h1><p class="muted">${DIAS_LONGO[d.getDay()]}, ${d.toLocaleDateString('pt-BR')} · tudo o que precisa num lugar só</p>
      <div class="kpis">
        <div class="kpi"><small>Alunos ativos</small><b>${DB.alunos.length}</b><span class="trend">${real ? 'cadastro da planilha' : '+3 este mês'}</span></div>
        <div class="kpi"><small>Recebido no mês (Pix)</small><b>${real ? '—' : brl(receita).replace(',00', '')}</b><span class="trend">${real ? 'a definir' : 'baixa automática'}</span></div>
        <div class="kpi"><small>Mensalidades atrasadas</small><b ${real ? '' : 'style="color:#ff7a7a"'}>${real ? '—' : DB.alunos.filter((a) => a.status === 'atrasado').length}</b><span class="muted" style="font-size:12px">${real ? 'a definir' : 'agente já cobrou'}</span></div>
        <div class="kpi"><small>Experimentais na semana</small><b>${experimentais().length}</b><span class="trend">vindas do agente/site</span></div>
      </div>
      <div class="cols">
        <div class="panel"><h3>${ic('qr', 18)} Aula agora: ${esc(ativa.turma)} · ${ativa.hora} <span class="chip blue" style="margin-left:auto">${esc(unidade(ativa.unidade).nome)}</span></h3>
          <div class="qr-aula">
            <div style="background:#fff;padding:10px;border-radius:12px;width:150px"><svg viewBox="0 0 21 21" width="130" height="130" shape-rendering="crispEdges">${qr(Date.now() / 30000 | 0)}</svg><div style="color:#111;font-size:11px;text-align:center;font-weight:700">muda a cada aula</div></div>
            <div><p class="muted" style="margin-top:0;font-size:14px">Mostre este QR no tablet/celular. O aluno escaneia e a presença entra sozinha. Ou marque com um toque:</p>
              ${lista.map((a) => `<div class="presenca"><div class="av" style="background:${corAv(a.nome)}">${iniciais(a.nome)}</div><div style="flex:1;min-width:0"><b style="font-size:14px">${esc(a.nome)}</b><div class="muted" style="font-size:12px">${beltDot(a.faixa, a.grau)}${real || ags.includes(a.id) ? "" : " · <b style=\"color:#f0bd52\">veio sem agendar</b>"}</div></div>
                <button class="toggle ${presentes.includes(a.id) ? 'on' : ''}" data-pres="${a.id}" aria-label="Presença de ${esc(a.nome)}"></button></div>`).join('') || '<p class="muted" style="font-size:14px">Nenhuma presença hoje ainda. Use a foto da turma.</p>'}
              <button class="btn btn-blue btn-sm" style="margin-top:12px" id="foto">${ic('camera', 16)} Foto da turma → presença automática</button>
              <p class="muted" style="font-size:12px;margin:8px 0 0">Reconhecimento facial: quem aparece na foto ganha presença. ${Rosto.cadastrados().length} rosto(s) cadastrado(s).</p>
            </div></div></div>
        <div>
          <div class="panel"><h3>${ic('cal', 18)} Aulas de hoje</h3>${aulas.map((g) => `<div class="presenca"><b style="min-width:52px">${g.hora}</b><div style="flex:1"><b style="font-size:14px">${esc(g.turma)}</b><div class="muted" style="font-size:12px">${esc(unidade(g.unidade).nome)}</div></div>${real ? '' : `<span class="chip">${(g.hora.charCodeAt(1) % 9) + 4} agendados</span>`}</div>`).join('') || '<p class="muted">Sem aulas hoje.</p>'}</div>
          <div class="panel"><h3>${ic('bell', 18)} Precisa da sua atenção</h3>
            ${prontos().length ? `<div class="presenca"><span class="chip ok">${prontos().length}</span><div style="flex:1;font-size:14px">alunos prontos para receber grau</div><a class="btn btn-ghost btn-sm" href="#/admin/graduacoes">Ver</a></div>` : ''}
            <div class="presenca"><span class="chip warn">${experimentais().filter((e) => e.status === 'confirmado').length}</span><div style="flex:1;font-size:14px">aulas experimentais confirmadas</div><a class="btn btn-ghost btn-sm" href="#/admin/experimentais">Ver</a></div>
            ${real ? '' : '<div class="presenca"><span class="chip danger">2</span><div style="flex:1;font-size:14px">alunos sem treinar há 3 semanas</div><a class="btn btn-ghost btn-sm" href="#/admin/alunos">Ver</a></div>'}
          </div>
        </div>
      </div>`;
  }

  function qr(seed) {
    let out = '';
    for (let i = 0; i < 441; i++) {
      const x = i % 21, y = (i / 21) | 0; const f = (a, b) => x >= a && x < a + 7 && y >= b && y < b + 7;
      let on;
      if (f(0, 0) || f(14, 0) || f(0, 14)) { const lx = x % 14 % 7, ly = y % 14 % 7; on = lx === 0 || lx === 6 || ly === 0 || ly === 6 || (lx > 1 && lx < 5 && ly > 1 && ly < 5); }
      else on = ((x * 13 + y * 7 + x * y + seed) % 5) < 2;
      if (on) out += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
    }
    return out;
  }

  function graduacoes() {
    const p = prontos();
    return `<h1>Graduações</h1><p class="muted">Regra atual: <b>${DB.aulasPorGrau} aulas por grau</b> (o professor ajusta por faixa)</p>
      <div class="panel" style="margin-top:18px"><h3>${ic('medal', 18)} Prontos para graduar (${p.length})</h3>
        ${p.map((a) => `<div class="presenca"><div class="av" style="background:${corAv(a.nome)}">${iniciais(a.nome)}</div><div style="flex:1"><b>${esc(a.nome)}</b><div class="muted" style="font-size:13px">${beltDot(a.faixa, a.grau)} → ${a.grau >= 4 ? 'próxima faixa' : (a.grau + 1) + 'º grau'} · ${a.aulas} aulas</div></div>
          <button class="btn btn-ok btn-sm" data-grad="${a.id}">Graduar</button></div>`).join('') || '<p class="muted">Ninguém ainda.</p>'}
        <p class="muted" style="font-size:13px">Ao graduar: o aluno recebe parabéns no app/WhatsApp, a linha do tempo dele ganha a data e a foto, e a contagem recomeça.</p></div>
      <div class="panel"><h3>${ic('gear', 18)} Regras por faixa</h3><div class="table-wrap"><table class="t"><thead><tr><th>Faixa</th><th>Aulas por grau</th><th>Tempo mínimo na faixa</th></tr></thead><tbody>
        ${DB.faixas.adulto.concat(DB.faixas.infantil).map((f, i) => `<tr><td><span class="belt-dot" style="background:${f.cor}"></span>${f.nome}</td><td>${i < 5 ? 45 + i * 10 : 30} aulas</td><td>${i < 5 ? ['—', '2 anos', '1,5 ano', '1 ano', '—'][i] : 'conforme idade'}</td></tr>`).join('')}
      </tbody></table></div><p class="muted" style="font-size:12px">Valores ilustrativos — o professor define.</p></div>`;
  }

  function financeiro() {
    const V = DB.precos.adulto;
    const meses = [['Jun', 1950], ['Jul', 2100], ['Ago', 1950], ['Set', 2250], ['Out', 2100], ['Nov', 1950]];
    const max = Math.max(...meses.map((m) => m[1]));
    const atras = DB.alunos.filter((a) => a.status === 'atrasado');
    const mp = store.get('mostrarPrecos', true);
    const semDados = '<div class="panel"><h3>Mensalidades ainda sem dados reais</h3><p class="muted" style="margin:0">A planilha não traz pagamentos. Para não mostrar valor inventado em nome de aluno, esta tela fica vazia até as mensalidades serem cadastradas.</p></div>';
    return `<h1>Financeiro</h1>
      <div class="panel" style="display:flex;gap:14px;align-items:center;margin-top:14px"><div style="flex:1"><b>Mostrar valores no site</b><div class="muted" style="font-size:13px">${mp ? 'O site mostra o plano anual (R$ 157,90/mês), filho de aluno (R$ 100) e família (Consulte). Mensal, trimestral e semestral ficam para o atendimento.' : 'O site mostra “Consulte” e o agente passa os valores na conversa.'}</div></div><button class="toggle ${mp ? 'on' : ''}" id="tg-precos" aria-label="Mostrar valores no site"></button></div>
      ${Alunos.real() ? semDados : `<p class="muted">Pix com baixa automática — sem conferir extrato · Anual ${brl(V)} · Filho de aluno ${brl(DB.precos.dependente)} · outras formas de pagamento: a definir</p>
      <div class="kpis"><div class="kpi"><small>Previsto no mês</small><b>${brl(DB.alunos.length * V).replace(',00', '')}</b></div><div class="kpi"><small>Recebido</small><b>${brl((DB.alunos.length - atras.length - 1) * V).replace(',00', '')}</b></div><div class="kpi"><small>Em atraso</small><b style="color:#ff7a7a">${brl(atras.length * V).replace(',00', '')}</b></div></div>
      <div class="cols"><div class="panel"><h3>${ic('chart', 18)} Recebimentos (6 meses)</h3><div class="bars" style="margin-bottom:26px">${meses.map(([m, v]) => `<div style="height:${v / max * 100}%" title="${brl(v)}"><span>${m}</span></div>`).join('')}</div></div>
      <div class="panel"><h3>${ic('wallet', 18)} Em atraso</h3>${atras.map((a) => `<div class="presenca"><div class="av" style="background:${corAv(a.nome)}">${iniciais(a.nome)}</div><div style="flex:1"><b style="font-size:14px">${esc(a.nome)}</b><div class="muted" style="font-size:12px">Nov/2026 · ${brl(DB.precos.adulto)} · lembrete enviado pelo agente</div></div><button class="btn btn-ghost btn-sm" data-cobrar="${esc(a.nome)}">Reenviar Pix</button></div>`).join('')}</div></div>
      <div class="panel"><h3>${ic('check', 18)} Últimos pagamentos</h3><div class="table-wrap"><table class="t"><thead><tr><th>Aluno</th><th>Referência</th><th>Valor</th><th>Pago em</th><th>Como</th></tr></thead><tbody>
        ${DB.alunos.filter((a) => a.status === 'em-dia').slice(0, 6).map((a, i) => `<tr><td>${esc(a.nome)}</td><td>Nov/2026</td><td>${brl(DB.precos.adulto)}</td><td>${String(10 - (i % 4)).padStart(2, '0')}/11/2026</td><td><span class="chip ok">Pix · automático</span></td></tr>`).join('')}
      </tbody></table></div></div>`}`;
  }

  function experimentaisTela() {
    const l = experimentais();
    return `<h1>Aulas experimentais</h1><p class="muted">Agendadas sozinhas pelo agente (site, WhatsApp, Instagram) — ninguém precisou responder</p>
      <div class="panel" style="margin-top:18px"><div class="table-wrap"><table class="t"><thead><tr><th>Interessado</th><th>Público</th><th>Quando</th><th>Origem</th><th>Status</th></tr></thead><tbody>
      ${l.map((e) => `<tr><td><b>${esc(e.nome)}</b></td><td>${esc(e.idade)}</td><td>${esc(e.quando)}</td><td>${esc(e.origem)}</td><td>${e.status === 'compareceu' ? '<span class="chip ok">Compareceu</span>' : e.status === 'confirmado' ? '<span class="chip blue">Confirmado</span>' : `<span class="chip warn">${esc(e.status)}</span>`}</td></tr>`).join('')}
      </tbody></table></div>
      <p class="muted" style="font-size:13px;margin-bottom:0">Teste agora: volte ao <a href="#/">site</a>, clique em “Agendar aula experimental” e veja o agendamento aparecer aqui.</p></div>
      <div class="panel"><h3>${ic('bot', 18)} Funil do mês</h3><div class="kpis" style="margin:0"><div class="kpi"><small>Conversas com o agente</small><b>48</b></div><div class="kpi"><small>Agendaram experimental</small><b>${l.length + 9}</b></div><div class="kpi"><small>Compareceram</small><b>8</b></div><div class="kpi"><small>Matricularam</small><b>5</b></div></div></div>`;
  }

  function automacoes() {
    return `<h1>Agente & automações</h1><p class="muted">O que o assistente da The Way faz sozinho — o professor liga e desliga</p>
      <div class="cols" style="margin-top:18px"><div class="panel">${autos().map((a) => `<div class="auto-item"><div class="av" style="background:var(--blue)">${ic('bot', 18)}</div><div style="flex:1"><b>${esc(a.nome)}</b><div class="muted" style="font-size:14px">${esc(a.desc)}</div><span class="chip blue" style="margin-top:6px">${esc(a.canal)}</span></div><button class="toggle ${a.on ? 'on' : ''}" data-auto="${a.id}" aria-label="${esc(a.nome)}"></button></div>`).join('')}</div>
      <div><div class="panel"><h3>${ic('chat', 18)} Exemplo de conversa no WhatsApp</h3>
        <div style="background:#ECE5DD;border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:8px">
          <div class="msg me">Oi, quanto custa o jiu-jitsu? Nunca treinei</div>
          <div class="msg bot">Oss! 🥋 O plano anual sai por R$ 157,90 por mês, com treinos ilimitados (filho de aluno: R$ 100). Também temos mensal, trimestral e semestral. E a primeira aula é grátis! Quer agendar? Tenho hoje 20:30 (adulto avançado) ou quinta 20:00 (iniciante) em Vicente Pires.</div>
          <div class="msg me">Hoje 20:00</div>
          <div class="msg bot">✅ Agendado! Te mando o endereço e um lembrete às 18:00. Leve bermuda e camiseta. Até mais tarde!</div>
        </div><p class="muted" style="font-size:13px">Se a pergunta fugir do que ele sabe, o agente avisa o professor e passa a conversa.</p></div>
        <div class="panel"><h3>${ic('gear', 18)} Base de conhecimento do agente</h3><p class="muted" style="font-size:14px;margin:0">Grade, unidades, planos, regras do tatame e perguntas frequentes vêm direto do sistema. Mudou um horário no painel → o agente já responde certo.</p></div></div></div>`;
  }

  function grade() {
    return `<h1>Grade & unidades</h1><p class="muted">Alterou aqui → muda no site, no app e nas respostas do agente</p>
      ${DB.unidades.filter((u) => u.status !== 'interna').map((u) => { const g = DB.grade.filter((x) => x.unidade === u.id); return `<div class="panel" style="margin-top:16px"><h3>${ic('pin', 18)} ${esc(u.nome)} ${u.status === 'em-breve' ? '<span class="chip warn">em construção</span>' : ''}<span class="muted" style="font-weight:500;font-size:13px;margin-left:auto">${esc(u.endereco)}</span></h3>
        ${g.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>Dia</th><th>Horário</th><th>Turma</th><th>Público</th><th></th></tr></thead><tbody>${g.map((x) => `<tr><td>${DIAS_LONGO[x.dia]}</td><td><b>${x.hora}${x.fim ? '–' + x.fim : ''}</b></td><td>${esc(x.turma)}</td><td>${x.nivel === 'infantil' ? '<span class="chip warn">Infantil</span>' : x.feminino ? '<span class="chip">Feminino</span>' : '<span class="chip">Adulto</span>'}${x.acesso ? ` <span class="chip ${x.acesso === 'aberto' ? 'ok' : 'danger'}">${x.acesso === 'aberto' ? 'Aberto' : 'Só convidados'}</span>` : ''}${x.obs ? `<div class="muted" style="font-size:12px;margin-top:4px">${esc(x.obs)}</div>` : ''}</td><td><button class="btn btn-ghost btn-sm" data-edit>Editar</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Nenhuma turma cadastrada ainda.</p>'}
        <button class="btn btn-ghost btn-sm" style="margin-top:10px" data-edit>+ Adicionar horário</button></div>`; }).join('')}`;
  }

  // ---------- Alunos: planilha, cadastro e cópia de segurança ----------
  function alunos() {
    const real = Alunos.real(), rostos = Rosto.base();
    const l = DB.alunos.filter((a) => Planilha.semAcento(a.nome).includes(Planilha.semAcento(busca)) && (fUnidade === 'todas' || a.unidade === fUnidade) && (!real || fPublico === 'todos' || a.publico === fPublico));
    const opc = (v, n, atual) => `<option value="${v}" ${v === atual ? 'selected' : ''}>${esc(n)}</option>`;
    return `<h1>Alunos</h1><p class="muted">${real ? `${DB.alunos.length} alunos reais, salvos <b>só neste aparelho</b> · ${DB.alunos.filter((a) => (rostos[a.nome] || []).length).length} com rosto cadastrado` : `${DB.alunos.length} alunos <b>fictícios</b>. Importe a planilha para usar os nomes reais`}</p>
      <div class="panel" style="margin-top:18px"><h3>${ic('users', 18)} Planilha e cópia de segurança</h3>
        <p class="muted" style="font-size:14px">O arquivo é lido aqui no aparelho e <b>não vai para a internet</b>. Importar de novo atualiza faixa e grau e mantém os rostos. Para levar tudo a outro aparelho, use a cópia.</p>
        <div class="a-row" style="gap:8px;flex-wrap:wrap">
          <label class="btn btn-blue btn-sm">📄 Importar planilha<input type="file" id="al-planilha" accept=".xlsx" hidden></label>
          ${real ? '<button class="btn btn-ghost btn-sm" id="al-copia">💾 Salvar cópia</button>' : ''}
          <label class="btn btn-ghost btn-sm">📂 Restaurar cópia<input type="file" id="al-restaurar" accept=".json,application/json" hidden></label>
          ${real ? '<button class="btn btn-ghost btn-sm" id="al-apagar">Apagar deste aparelho</button>' : ''}
        </div></div>
      <div class="panel"><div class="a-row" style="gap:10px;margin-bottom:12px;flex-wrap:wrap">
        <input id="busca" value="${esc(busca)}" placeholder="Buscar aluno…" style="flex:1;min-width:180px;background:var(--ink);border:1px solid var(--line);color:var(--cream);border-radius:10px;padding:10px 12px;font:inherit">
        <button class="btn btn-blue btn-sm" id="novo">+ Novo aluno</button></div>
      <div class="al-filtros"><select id="al-un" aria-label="Filtrar por unidade">${opc('todas', 'Todas as unidades', fUnidade)}${DB.unidades.filter((u) => u.status !== 'em-breve').map((u) => opc(u.id, u.nome, fUnidade)).join('')}</select>
        ${real ? `<select id="al-pub" aria-label="Filtrar por turma">${opc('todos', 'Adulto e Kids', fPublico)}${opc('adulto', 'Adulto', fPublico)}${opc('infantil', 'Kids', fPublico)}</select>` : ''}<span class="muted" id="al-total" style="align-self:center;font-size:14px">${l.length} na lista</span></div>
      <div class="table-wrap"><table class="t"><thead><tr><th>Aluno</th><th>Faixa</th>${real ? '<th>Turma</th><th>Unidade</th><th>Rosto</th>' : '<th>Aulas no grau</th><th>Unidade</th><th>Mensalidade</th>'}</tr></thead><tbody>
      ${l.map((a) => `<tr><td><div class="a-row" style="gap:10px"><div class="av" style="background:${corAv(a.nome)};width:30px;height:30px;font-size:11px">${iniciais(a.nome)}</div>${real ? `<button class="al-nome" data-editar="${a.id}">${esc(a.nome)}</button>` : esc(a.nome)}</div></td>
        <td>${beltDot(a.faixa, a.grau)}</td>
        ${real ? `<td>${a.publico === 'infantil' ? 'Kids' : 'Adulto'}</td><td>${esc(unidade(a.unidade).nome)}</td><td>${(rostos[a.nome] || []).length ? '<span class="chip ok">✓ Cadastrado</span>' : a.autoriza ? '<span class="chip blue">Autorizado</span>' : '<span class="chip">Falta</span>'}</td>`
        : `<td><div style="display:flex;align-items:center;gap:8px"><div class="progress" style="width:90px;background:#2a343d"><div style="width:${Math.min(100, a.aulas / DB.aulasPorGrau * 100)}%;background:${a.aulas >= DB.aulasPorGrau ? 'var(--ok)' : 'var(--blue-300)'}"></div></div>${a.aulas}/${DB.aulasPorGrau}</div></td>
        <td>${esc(unidade(a.unidade).nome)}</td><td>${statusChip(a.status)}</td>`}</tr>`).join('')}
      </tbody></table></div></div>`;
  }

  async function importarPlanilha(arq) {
    try {
      const { alunos: novos, avisos } = Planilha.interpretar(await Planilha.lerXlsx(await arq.arrayBuffer()));
      if (!novos.length) throw new Error('Não achei alunos. A 1ª aba precisa ter nome na coluna B, faixa na C, grau na D e os títulos ADULTO / KIDS.');
      const n = (un, pub) => novos.filter((a) => a.unidade === un && a.publico === pub).length;
      const c = Alunos.comparar(novos);
      modal(`<h3>📄 Conferir antes de importar</h3>
        <p><b>${novos.length} alunos</b> na planilha</p>
        ${DB.unidades.filter((u) => u.status !== 'em-breve').map((u) => `<div class="pay-row"><span>${esc(u.nome)}</span><b>${n(u.id, 'adulto')} adultos · ${n(u.id, 'infantil')} kids</b></div>`).join('')}
        <p class="a-muted">${c.novos} novo(s) · ${c.mudam} com faixa ou grau diferente${c.foraDaPlanilha ? ` · ${c.foraDaPlanilha} já cadastrado(s) que não estão na planilha (serão mantidos)` : ''}</p>
        ${avisos.length ? `<div class="ft-aviso"><b>Confira ${avisos.length === 1 ? 'esta linha' : 'estas linhas'}</b> (nada foi alterado):<ul style="margin:6px 0 0;padding-left:18px">${avisos.map((a) => `<li>Linha ${a.linha}: ${esc(a.texto)}</li>`).join('')}</ul></div>` : ''}
        <button class="btn btn-primary btn-block" id="al-ok" style="margin-top:12px">Importar neste aparelho</button>
        <button class="btn btn-ghost btn-block" data-close style="margin-top:8px">Cancelar</button>`, (m, fechar) => {
        $('#al-ok', m).onclick = () => {
          try { Alunos.importar(novos); fechar(); App.render(); toast(`✅ ${novos.length} alunos prontos para usar`, 3500); }
          catch (e) { toast('⚠️ ' + e.message, 5000); }
        };
      });
    } catch (e) { toast('⚠️ ' + e.message, 6000); App.registrar('erro', 'Importar planilha: ' + e.message); }
  }

  function editarAluno(id) {
    const a = Alunos.lista().find((x) => x.id === id) || { nome: '', faixa: 'branca', grau: 0, unidade: 'vp', publico: 'adulto', obs: '' };
    const temRosto = !!(id && (Rosto.base()[a.nome] || []).length);
    const opc = (v, n, atual) => `<option value="${v}" ${v === atual ? 'selected' : ''}>${esc(n)}</option>`;
    modal(`<h3>${id ? 'Editar aluno' : 'Novo aluno'}</h3>
      <label for="ea-nome">Nome completo</label><input id="ea-nome" maxlength="120" value="${esc(a.nome)}" autocomplete="off">
      <label for="ea-faixa">Faixa</label><select id="ea-faixa">${a.faixa ? '' : opc('', 'A definir', '')}${[...DB.faixas.adulto, ...DB.faixas.infantil, ...DB.faixas.infantilMista].map((f) => opc(f.id, f.nome, a.faixa)).join('')}</select>
      <label for="ea-grau">Grau</label><select id="ea-grau">${a.grau === null ? opc('', 'A definir', '') : ''}${[...Array(Math.max(5, (a.grau || 0) + 1)).keys()].map((g) => opc(String(g), g + 'º grau', String(a.grau))).join('')}</select>
      <label for="ea-un">Unidade</label><select id="ea-un">${DB.unidades.filter((u) => u.status !== 'em-breve').map((u) => opc(u.id, u.nome, a.unidade)).join('')}</select>
      <label for="ea-pub">Turma</label><select id="ea-pub">${opc('adulto', 'Adulto', a.publico)}${opc('infantil', 'Kids', a.publico)}</select>
      ${a.obs ? `<p class="a-muted">Observação da planilha: ${esc(a.obs)}</p>` : ''}
      ${id ? `<p class="a-muted" style="font-size:13px">${a.autoriza ? `Autorização do rosto registrada em ${new Date(a.autoriza).toLocaleDateString('pt-BR')}.` : 'Sem autorização para guardar o rosto.'}</p>` : ''}
      <button class="btn btn-primary btn-block" id="ea-ok">Salvar</button>
      ${id ? `<button class="btn btn-ghost btn-block" id="ea-rosto" style="margin-top:8px">📷 Cadastrar rosto pela câmera</button>
        ${temRosto || a.autoriza ? '<button class="btn btn-ghost btn-block" id="ea-sem" style="margin-top:8px">Apagar rosto e autorização</button>' : ''}
        <button class="btn btn-ghost btn-block" id="ea-excluir" style="margin-top:8px;color:#B42323">Excluir aluno</button>` : ''}
      <button class="btn btn-ghost btn-block" data-close style="margin-top:8px;border-color:transparent">Cancelar</button>`, (m, fechar) => {
      const tentar = (fn, msg) => { try { fn(); fechar(); App.render(); toast(msg); } catch (e) { toast('⚠️ ' + e.message, 5000); } };
      $('#ea-ok', m).onclick = () => {
        const nome = Planilha.limpar($('#ea-nome', m).value);
        if (nome.length < 2) { toast('Digite o nome'); return $('#ea-nome', m).focus(); }
        const g = $('#ea-grau', m).value;
        tentar(() => Alunos.editar(id, { nome, faixa: $('#ea-faixa', m).value || null, grau: g === '' ? null : +g, unidade: $('#ea-un', m).value, publico: $('#ea-pub', m).value }), 'Aluno salvo ✓');
      };
      const ro = $('#ea-rosto', m); if (ro) ro.onclick = () => { fechar(); Rosto.cadastrar(a.nome, App.render); };
      const se = $('#ea-sem', m); if (se) se.onclick = async () => { if (await App.confirmar('Apagar o rosto e a autorização deste aluno? As presenças ficam.', 'Apagar')) tentar(() => { Rosto.apagar(a.nome); Alunos.editar(id, { ...a, autoriza: null }); }, 'Rosto apagado'); };
      const ex = $('#ea-excluir', m); if (ex) ex.onclick = async () => { if (await App.confirmar('Excluir este aluno e o rosto dele deste aparelho?', 'Excluir')) tentar(() => Alunos.excluir(id), 'Aluno excluído'); };
    });
  }

  function ligarAlunos(root) {
    const pl = $('#al-planilha', root); if (pl) pl.onchange = () => { const f = pl.files[0]; pl.value = ''; if (f) importarPlanilha(f); };
    const un = $('#al-un', root); if (un) un.onchange = () => { fUnidade = un.value; App.render(); };
    const pu = $('#al-pub', root); if (pu) pu.onchange = () => { fPublico = pu.value; App.render(); };
    $$('[data-editar]', root).forEach((b) => b.onclick = () => editarAluno(+b.dataset.editar));
    const co = $('#al-copia', root); if (co) co.onclick = async () => {
      if (!(await App.confirmar('A cópia tem nomes e a biometria dos rostos. Guarde num lugar seguro e não mande em grupos. Salvar agora?', 'Salvar cópia'))) return;
      const url = URL.createObjectURL(new Blob([JSON.stringify(Alunos.copia())], { type: 'application/json' }));
      const a = document.createElement('a'); a.href = url; a.download = `the-way-copia-${new Date().toISOString().slice(0, 10)}.json`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    };
    const re = $('#al-restaurar', root); if (re) re.onchange = async () => {
      const f = re.files[0]; re.value = ''; if (!f) return;
      try {
        const c = JSON.parse(await f.text());
        if (Alunos.real() && !(await App.confirmar('A cópia vai substituir os alunos e rostos que estão neste aparelho. Continuar?', 'Substituir'))) return;
        Alunos.restaurar(c); App.render(); toast(`✅ ${c.alunos.length} alunos restaurados`, 3500);
      } catch (e) { toast('⚠️ ' + (e instanceof SyntaxError ? 'Este arquivo não é uma cópia válida da The Way' : e.message), 5000); }
    };
    const ap = $('#al-apagar', root); if (ap) ap.onclick = async () => {
      if (!(await App.confirmar('Apagar TODOS os alunos, rostos e autorizações deste aparelho? Sem uma cópia salva, não dá para recuperar. As fotos do histórico se apagam em “Presenças & fotos”.', 'Apagar tudo'))) return;
      Alunos.apagarTudo(); App.render(); toast('Cadastro apagado deste aparelho');
    };
  }

  const TELAS = { hoje, presencas: presencasTela, alunos, graduacoes, financeiro, experimentais: experimentaisTela, automacoes, grade };

  // Alunos agendados na aula atual (no sistema real vem do banco)
  const AGENDADOS = [1, 2, 3, 4, 5, 6, 7, 8];
  function abrirFotoTurma(arquivo) {
    const agendados = DB.alunos.filter((a) => agendadosIds().includes(a.id)).map((a) => a.nome);
    Rosto.fotoDaTurma({
      arquivo, agendados,
      async aoConfirmar(presentes, faltas, extras, extra = {}) {
        const dow = new Date().getDay() || 1; const g = DB.grade.filter((x) => x.dia === dow).pop() || DB.grade[0];
        await Galeria.salvar({ aula: Alunos.real() ? `Foto da turma · ${unidade(extra.unidade).nome}` : `${g.turma} · ${g.hora} · ${unidade(g.unidade).nome}`, presentes, faltas, extras, agendados, foto: extra.foto, rostos: extra.rostos, reconhecidos: extra.reconhecidos });
        // a foto é a fonte da verdade: presença = quem estava na foto (+ quem o professor confirmou)
        const ids = DB.alunos.filter((a) => presentes.includes(a.nome)).map((a) => a.id);
        try { salvarPresentes(Alunos.real() ? [...presentesIds(), ...ids] : ids); } catch (e) { toast('⚠️ ' + e.message, 4000); } // várias turmas no mesmo dia se somam
        store.set('faltas', faltas);
        if (presentes.includes(DB.eu.nome) && store.get('checkinHoje', null) !== new Date().toDateString()) { store.set('checkinHoje', new Date().toDateString()); store.set('aulasExtras', store.get('aulasExtras', 0) + 1); }
        if (!location.hash.startsWith('#/admin/')) location.hash = '#/admin/presencas'; else App.render();
        if (faltas.length) setTimeout(() => toast(`🤖 Agente: mensagem “sentimos sua falta” para ${faltas.length} aluno(s) que agendaram e não vieram`, 4000), 4200);
      }
    });
  }

  function render(r) {
    const sub = TELAS[r.sub] ? r.sub : 'hoje';
    const nav = MENU.map(([id, icn, nome, cnt]) => { const n = cnt && cnt(); return `<a href="#/admin/${id}" class="${sub === id ? 'on' : ''}">${ic(icn, 18)} ${nome}${n ? `<span class="count">${n}</span>` : ''}</a>`; }).join('');
    return `<div class="admin-mobile-nav">${MENU.map(([id, , nome]) => `<a href="#/admin/${id}" class="${sub === id ? 'on' : ''}">${nome}</a>`).join('')}</div>
      <div class="admin"><aside class="admin-side"><a class="brand" href="#/"><img src="${logo}" alt=""><b>THE WAY</b></a><nav>${nav}</nav>
        <div class="muted" style="font-size:12px;padding:20px 12px 0">Painel do professor · v${App.VERSAO}</div></aside>
      <section class="admin-main">${TELAS[sub]()}</section></div>`;
  }

  function mount(root) {
    carregarHistorico(root);
    const nf = $('#nova-foto', root); if (nf) nf.onclick = () => abrirFotoTurma();
    $$('[data-pres]', root).forEach((b) => b.onclick = () => {
      const id = +b.dataset.pres; let l = presentesIds();
      l = l.includes(id) ? l.filter((x) => x !== id) : [...l, id]; salvarPresentes(l); b.classList.toggle('on');
      toast(b.classList.contains('on') ? 'Presença marcada ✓' : 'Presença removida'); App.registrar('acao', 'Presença manual alterada');
    });
    const f = $('#foto', root); if (f) f.onclick = () => abrirFotoTurma();
    $$('[data-grad]', root).forEach((b) => b.onclick = () => { const a = DB.alunos.find((x) => x.id === +b.dataset.grad); a.grau = Math.min(4, a.grau + 1); a.aulas = 0; toast(`🎉 ${a.nome.split(' ')[0]} graduado! Mensagem de parabéns enviada.`); App.registrar('acao', 'Graduação registrada: ' + a.nome); App.render(); });
    $$('[data-cobrar]', root).forEach((b) => b.onclick = () => toast(`Pix reenviado para ${b.dataset.cobrar.split(' ')[0]} pelo WhatsApp`));
    const tp = $('#tg-precos', root); if (tp) tp.onclick = () => { store.set('mostrarPrecos', !store.get('mostrarPrecos', true)); App.render(); toast(store.get('mostrarPrecos', true) ? 'Valores visíveis no site' : 'Valores escondidos no site (Consulte)'); App.registrar('acao', 'Configuração: mostrar valores no site'); };
    $$('[data-auto]', root).forEach((b) => b.onclick = () => { const v = !b.classList.contains('on'); store.set('auto:' + b.dataset.auto, v); b.classList.toggle('on', v); toast(v ? 'Automação ligada' : 'Automação desligada'); });
    $$('[data-edit]', root).forEach((b) => b.onclick = () => toast('Na versão real: editar horário (muda no site, app e agente na hora)'));
    const n = $('#novo', root); if (n) n.onclick = () => (Alunos.real() ? editarAluno() : toast('Importe a planilha primeiro. Depois dá para cadastrar alunos novos aqui.', 3500));
    ligarAlunos(root);
    const bu = $('#busca', root); if (bu) bu.oninput = () => { busca = bu.value; const pos = bu.selectionStart; App.render(); const nb = $('#busca'); nb.focus(); nb.setSelectionRange(pos, pos); };
  }

  return { render, mount, abrirFotoTurma };
})();
