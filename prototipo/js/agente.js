/* Assistente de atendimento (simulação do que a IA fará no WhatsApp/Instagram/site).
 *
 * Agendamento da aula experimental em passos, sempre com escolha explícita:
 *   nome → para quem (adulto/criança; criança: idade, mínimo 6 anos) → DIA → HORÁRIO → WhatsApp → CONFIRMAÇÃO → agendado
 * - Nunca agenda com resposta que não entendeu: pergunta de novo, mostrando as opções.
 * - Só oferece aulas abertas da grade (nunca "Só convidados", Feminino, Open Mat ou Drill) e, se for hoje, só horários que ainda não passaram.
 * - Entende texto livre: "amanhã", "sexta", "22/12", "às 20h", "20.30"… e explica quando pedem um horário que não serve
 *   (ex.: 12:00 = treino só para convidados).
 * - Dúvidas no meio do agendamento são respondidas e o assistente volta ao passo em que estava.
 */
(function () {
  const A = () => window.App;
  const sem = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const dd = (n) => String(n).padStart(2, '0');
  const DIAS_TXT = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
  const ANTECEDENCIA_MIN = 30; // hoje: só horários que começam daqui a pelo menos 30 min
  const JANELA_DIAS = 60;      // até quando dá para marcar

  // feriados nacionais de data fixa (dd/mm): não oferece aula experimental. Recesso de fim de ano: a confirmar com a escola.
  const FERIADOS = ['01/01', '21/04', '01/05', '07/09', '12/10', '02/11', '15/11', '20/11', '25/12'];
  const ehFeriado = (d) => FERIADOS.includes(`${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`);
  const hojeZero = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const somaDias = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const mesmoDia = (a, b) => a.toDateString() === b.toDateString();
  const minutos = (h) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };

  function rotuloData(d) {
    const base = `${A().DIAS[d.getDay()]} ${dd(d.getDate())}/${dd(d.getMonth() + 1)}`;
    const h = hojeZero();
    if (mesmoDia(d, h)) return `Hoje (${base})`;
    if (mesmoDia(d, somaDias(h, 1))) return `Amanhã (${base})`;
    return base;
  }
  const unidadesAtivas = () => DB.unidades.filter((u) => u.status === 'ativa');

  // aula que pode receber aula experimental
  const serveParaExperimental = (g, publico, unidade) => g.unidade === unidade && g.nivel === publico
    && g.acesso !== 'convidados' && !g.feminino && !/open|livre|drill/i.test(g.turma);

  function aulasDoDia(d, publico, unidade) {
    const agora = new Date(); const ehHoje = mesmoDia(d, agora);
    if (ehFeriado(d)) return [];
    return DB.grade.filter((g) => g.dia === d.getDay() && serveParaExperimental(g, publico, unidade)
      && (!ehHoje || minutos(g.hora) >= agora.getHours() * 60 + agora.getMinutes() + ANTECEDENCIA_MIN))
      .sort((a, b) => minutos(a.hora) - minutos(b.hora));
  }
  function proximasDatas(publico, unidade, qtd = 4, desde = hojeZero()) {
    const r = [];
    for (let i = 0; i <= JANELA_DIAS && r.length < qtd; i++) { const d = somaDias(desde, i); if (aulasDoDia(d, publico, unidade).length) r.push(d); }
    return r;
  }

  // ---- leitura de texto livre ----
  function lerData(txt) {
    const t = sem(txt); const h = hojeZero();
    let m = t.match(/(\d{4})-(\d{2})-(\d{2})/); // campo de calendário
    if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
    m = t.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
    if (m) {
      let ano = m[3] ? +m[3] : h.getFullYear(); if (ano < 100) ano += 2000;
      let d = new Date(ano, +m[2] - 1, +m[1]);
      if (!m[3] && d < h) d = new Date(ano + 1, +m[2] - 1, +m[1]);
      return d.getDate() === +m[1] ? d : 'invalida';
    }
    m = t.match(/\bdia (\d{1,2})\b/);
    if (m && +m[1] >= 1 && +m[1] <= 31) { let d = new Date(h.getFullYear(), h.getMonth(), +m[1]); if (d < h) d = new Date(h.getFullYear(), h.getMonth() + 1, +m[1]); return d.getDate() === +m[1] ? d : 'invalida'; }
    if (/depois de amanha/.test(t)) return somaDias(h, 2);
    if (/\bamanha\b/.test(t)) return somaDias(h, 1);
    if (/\bhoje\b/.test(t)) return h;
    const i = DIAS_TXT.findIndex((n) => new RegExp('\\b' + n).test(t));
    if (i >= 0) { const prox = /que vem|proxim/.test(t) && i === h.getDay() ? 7 : (i - h.getDay() + 7) % 7; return somaDias(h, prox); }
    return null;
  }
  function lerHora(txt) {
    const t = sem(txt).replace(/\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/g, ' ');
    if (/meio.?dia/.test(t)) return '12:00';
    const m = t.match(/\b(\d{1,2})\s*(?:(?::|h|\.)\s*(\d{2}))\b/) || t.match(/\b(\d{1,2})\s*(?:h|hs|hrs|horas)\b/) || t.match(/\b(?:as|às|a)\s+(\d{1,2})\b/);
    if (!m) return null;
    const hh = +m[1], mm = m[2] ? +m[2] : 0;
    if (hh > 23 || mm > 59) return null;
    return `${dd(hh)}:${dd(mm)}`;
  }
  const ehSim = (t) => /^(sim|s|isso|ok|okay|pode|confirm|confirmo|confirmar|certo|beleza|blz|fechado|bora|perfeito)\b/.test(sem(t).trim());
  const ehNao = (t) => /^(nao|n|negativo)\b/.test(sem(t).trim());

  const Agente = Object.assign(window.AgenteTW || (window.AgenteTW = {}), {
    aberto: false, passo: null, dados: {}, _fila: Promise.resolve(),
    // utilidades expostas (usadas nos testes)
    aulasDoDia, proximasDatas, lerData, lerHora,

    fab() {
      const { $, ic } = A();
      if (!$('#chat-fab')) {
        const b = document.createElement('button');
        b.id = 'chat-fab'; b.className = 'chat-fab'; b.setAttribute('aria-label', 'Falar com o assistente The Way');
        b.innerHTML = `<span class="pulse"></span>${ic('chat', 28)}`;
        b.onclick = () => Agente.toggle();
        document.body.appendChild(b);
      }
    },
    toggle(forcar) {
      const { $, ic, logo } = A();
      this.aberto = forcar ?? !this.aberto;
      let c = $('#chat');
      if (!this.aberto) { c && c.remove(); return; }
      if (c) return;
      c = document.createElement('div'); c.id = 'chat'; c.className = 'chat';
      c.innerHTML = `<div class="chat-head"><img src="${logo}" alt=""><div><b>Assistente The Way</b><small>online · responde na hora</small></div><button aria-label="Fechar">×</button></div>
        <div class="chat-body" id="chat-body"></div><div class="quick" id="chat-quick"></div>
        <form class="chat-input" id="chat-form"><input id="chat-in" placeholder="Digite sua mensagem…" autocomplete="off"><button aria-label="Enviar">${ic('send', 18)}</button></form>`;
      document.body.appendChild(c);
      $('.chat-head button', c).onclick = () => this.toggle(false);
      $('#chat-form', c).onsubmit = (e) => { e.preventDefault(); const v = $('#chat-in').value.trim(); if (v) { $('#chat-in').value = ''; this.usuario(v); } };
      this.passo = null; this.dados = {}; this._fila = Promise.resolve();
      this.bot('Oss! 🥋 Sou o assistente da THE WAY.\nPosso agendar sua aula experimental grátis e tirar dúvidas sobre horários, valores, endereço e turmas.', ['Aula experimental', 'Horários', 'Valores', 'Onde fica?', 'Infantil']);
    },
    msg(txt, quem) {
      const b = A().$('#chat-body'); if (!b) return;
      const m = document.createElement('div'); m.className = 'msg ' + quem; m.textContent = txt;
      b.appendChild(m); b.scrollTop = b.scrollHeight;
    },
    // mensagens do assistente entram em fila (uma depois da outra); as opções valem para a última
    bot(txt, opcoes = [], extra = null) {
      this._fila = this._fila.then(() => new Promise((ok) => {
        const { $, $$, esc } = A();
        const b = $('#chat-body'); if (!b) return ok();
        const t = document.createElement('div'); t.className = 'msg bot typing'; t.textContent = 'digitando…'; b.appendChild(t); b.scrollTop = b.scrollHeight;
        $('#chat-quick').innerHTML = '';
        setTimeout(() => {
          t.remove(); this.msg(txt, 'bot');
          const q = $('#chat-quick'); if (!q) return ok();
          q.innerHTML = opcoes.map((o) => `<button type="button">${esc(o)}</button>`).join('')
            + (extra === 'calendario' ? `<div class="chat-cal"><input type="date" id="chat-data" min="${this.iso(hojeZero())}" max="${this.iso(somaDias(hojeZero(), JANELA_DIAS))}" aria-label="Escolher a data"><button type="button" id="chat-data-ok">Ver horários</button></div>` : '');
          $$('#chat-quick > button').forEach((x) => x.onclick = () => this.usuario(x.textContent));
          const ok2 = $('#chat-data-ok');
          if (ok2) ok2.onclick = () => { const v = $('#chat-data').value; if (!v) { $('#chat-data').focus(); return; } const [y, m, d] = v.split('-'); this.usuario(`${d}/${m}/${y}`); };
          b.scrollTop = b.scrollHeight; ok();
        }, 600);
      }));
      return this._fila;
    },
    iso: (d) => `${d.getFullYear()}-${dd(d.getMonth() + 1)}-${dd(d.getDate())}`,
    publicoTxt() { return this.dados.publico === 'infantil' ? 'infantil' : 'de adulto'; },

    // ---------------- perguntas de cada passo ----------------
    perguntar(passo = this.passo) {
      this.passo = passo;
      const d = this.dados;
      if (passo === 'nome') return this.bot('Qual é o seu nome?');
      if (passo === 'publico') return this.bot(`${d.nome.split(' ')[0]}, a aula é para você (adulto) ou para uma criança?`, ['Para mim (adulto)', 'Para criança']);
      if (passo === 'idade') return this.bot('Qual a idade da criança? (a turma infantil é a partir de 6 anos)', ['6 a 8 anos', '9 a 12 anos', '13 a 15 anos']);
      if (passo === 'dia') {
        const datas = proximasDatas(d.publico, d.unidade.id, 4);
        if (!datas.length) { this.passo = null; return this.bot('No momento não encontrei horários abertos para aula experimental nos próximos dias. O professor vai falar com você pelo WhatsApp para combinar. 🙏', ['Valores', 'Onde fica?']); }
        return this.bot('Para quando você quer agendar? Escolha um dia ou toque em “Outra data” para abrir o calendário.', [...datas.map(rotuloData), 'Outra data']);
      }
      if (passo === 'horario') {
        const aulas = aulasDoDia(d.data, d.publico, d.unidade.id);
        return this.bot(`${rotuloData(d.data)} em ${d.unidade.nome}, tenho estes horários. Qual você prefere?`, [...aulas.map((g) => `${g.hora} · ${g.turma}`), 'Trocar o dia']);
      }
      if (passo === 'zap') return this.bot('Qual o seu WhatsApp (com DDD)? Mando a confirmação, o endereço e um lembrete 2h antes da aula.');
      if (passo === 'confirmar') {
        return this.bot(`Confere se está tudo certo:\n\n👤 ${d.nome}${d.publico === 'infantil' ? ` (criança, ${d.idade})` : ''}\n📅 ${rotuloData(d.data)} às ${d.aula.hora}\n🥋 ${d.aula.turma}\n📍 ${d.unidade.nome}\n📱 ${d.zap}\n\nPosso confirmar o agendamento?`, ['Confirmar', 'Trocar o dia', 'Trocar o horário', 'Cancelar']);
      }
    },
    escolherData(data) {
      const d = this.dados; const h = hojeZero();
      if (data === 'invalida') return this.bot('Essa data não existe. 🤔 Pode mandar de novo? Ex.: 22/12', [], 'calendario');
      if (data < h) return this.bot('Essa data já passou. Escolha um dia de hoje em diante:', [...proximasDatas(d.publico, d.unidade.id, 4).map(rotuloData), 'Outra data']);
      if (data > somaDias(h, JANELA_DIAS)) return this.bot(`Consigo agendar até ${JANELA_DIAS} dias à frente. Escolha uma data mais próxima:`, [...proximasDatas(d.publico, d.unidade.id, 4).map(rotuloData), 'Outra data']);
      if (!aulasDoDia(data, d.publico, d.unidade.id).length) {
        const ehHoje = mesmoDia(data, h);
        const motivo = ehFeriado(data) ? `${rotuloData(data)} é feriado, sem aula.` : ehHoje && DB.grade.some((g) => g.dia === data.getDay() && serveParaExperimental(g, d.publico, d.unidade.id))
          ? 'Hoje os horários abertos para aula experimental já passaram.' : `${rotuloData(data)} não tem aula ${this.publicoTxt()} aberta para aula experimental.`;
        return this.bot(`${motivo} Os dias mais próximos com horário são:`, [...proximasDatas(d.publico, d.unidade.id, 4, ehHoje ? somaDias(h, 1) : data).map(rotuloData), 'Outra data']);
      }
      d.data = data; d.aula = null;
      // pediu um horário antes de escolher o dia ("quero às 20:30")
      const pedida = d.horaPedida && aulasDoDia(data, d.publico, d.unidade.id).find((g) => g.hora === d.horaPedida);
      d.horaPedida = null;
      if (pedida) { d.aula = pedida; return this.perguntar(d.zap ? 'confirmar' : 'zap'); }
      return this.perguntar('horario');
    },
    // explica por que um horário pedido não serve e mostra o que serve
    horarioNaoServe(hora) {
      const d = this.dados;
      const naGrade = DB.grade.filter((g) => g.hora === hora && g.unidade === d.unidade.id);
      let porque = `Não tenho aula às ${hora} para aula experimental.`;
      if (naGrade.some((g) => g.acesso === 'convidados')) porque = `O treino das ${hora} é só para convidados (faixas marrom e preta, a convite dos senseis), então não dá para fazer a aula experimental nele.`;
      else if (naGrade.some((g) => g.feminino)) porque = `Às ${hora} é a turma Feminina. Para a primeira aula, escolha um destes horários (ou fale com a gente sobre a turma Feminina):`;
      else if (naGrade.some((g) => /open|drill/i.test(g.turma))) porque = `Às ${hora} é ${naGrade[0].turma}, um treino livre para quem já é aluno.`;
      else if (naGrade.some((g) => g.nivel !== d.publico)) porque = `Às ${hora} a aula é ${naGrade[0].nivel === 'infantil' ? 'infantil' : 'de adultos'}.`;
      return porque;
    },

    // ---------------- respostas de dúvidas ----------------
    duvida(txt) {
      const t = sem(txt); const { brl, DIAS_LONGO } = A();
      const vp = unidadesAtivas()[0];
      const listaDia = (dia) => DB.grade.filter((g) => g.dia === dia && g.unidade === vp.id).map((g) => `• ${g.hora}${g.fim ? '–' + g.fim : ''} — ${g.turma}${g.acesso === 'convidados' ? ' (só convidados)' : ''}`).join('\n');
      if (/convidad|marrom|fechad|12[:h.]?00|meio.?dia/.test(t)) return ['O treino das 12:00 (segunda, quarta e sexta) é só para convidados: faixas marrom e preta, a convite dos senseis. Não dá para fazer aula experimental nele.', ['Aula experimental', 'Horários']];
      if (/muay|thai/.test(t)) return ['O Muay Thai está chegando! Horários e professor ainda vão ser confirmados. Quer que eu te avise? Enquanto isso, pode experimentar o jiu-jitsu de graça.', ['Aula experimental', 'Horários']];
      if (/femin|mulher/.test(t)) return ['A turma Feminina treina terça e quinta, das 17:30 às 18:30, com as instrutoras Walquiria Lima e Valéria Dias.', ['Aula experimental', 'Horários']];
      if (/no.?gi|sem kimono/.test(t)) return ['O No-Gi (jiu-jitsu sem kimono) é terça e quinta às 08:30. Vai de rash guard e bermuda.', ['Aula experimental', 'Horários']];
      if (/kimono|levar|roupa|vestir|primeira aula|preciso ter|precisa ter/.test(t)) return ['Na primeira aula não precisa de kimono: vá de roupa confortável (bermuda e camiseta), leve água e chegue uns 10 minutos antes. 😉', ['Aula experimental', 'Onde fica?']];
      if (/valor|preco|plano|quanto|mensalidade|pagamento|pix|custa/.test(t)) return [`A aula experimental é grátis! 🎉\n\nPlano anual: ${brl(DB.precos.anual)}/mês.\nFilho de aluno: ${brl(DB.precos.dependente)}/mês.\nPlano família: valor com o professor.\n${DB.outrosPlanos}\n\nPagamento por Pix direto no app, com confirmação automática.`, ['Aula experimental', 'Onde fica?']];
      if (/\bidade\b|\banos\b|crianc|infantil|\bfilh|kids/.test(t)) return [`A turma Infantil é para crianças a partir de 6 anos: segunda e quarta 19:15 e sexta 18:15, em ${vp.nome}. Filho de aluno paga ${brl(DB.precos.dependente)}/mês.`, ['Aula experimental', 'Valores']];
      if (/onde|endereco|local|fica|chegar|mapa|rua/.test(t)) return [DB.unidades.filter((u) => u.status !== 'interna').map((u) => `📍 ${u.nome}: ${u.endereco}`).join('\n'), ['Aula experimental', 'Horários']];
      if (/professor|sensei|instrutor|quem da aula|equipe/.test(t)) return [DB.professores.map((p) => `• ${p.nome} — faixa ${p.faixa}${p.grau ? ' ' + p.grau + 'º grau' : ''} (${p.papel})`).join('\n'), ['Aula experimental', 'Horários']];
      const diaPedido = DIAS_TXT.findIndex((n) => new RegExp('\\b' + n).test(t));
      if (/\bhorari|\bhoras?\b|\bgrade\b|\bturmas?\b|\baulas?\b/.test(t) || diaPedido >= 0) {
        const dia = diaPedido >= 0 ? diaPedido : new Date().getDay();
        const l = listaDia(dia);
        return [`${diaPedido >= 0 ? DIAS_LONGO[dia] : 'Hoje (' + DIAS_LONGO[dia].toLowerCase() + ')'} em ${vp.nome}:\n${l || 'sem aulas'}\n\nA grade completa da semana está no site, em Horários.`, ['Aula experimental', 'Valores']];
      }
      if (/obrigad|valeu|vlw/.test(t)) return ['Por nada! Oss! 🥋', ['Aula experimental']];
      if (/^(oi|ola|bom dia|boa tarde|boa noite|e ai|opa)\b/.test(t)) return ['Oi! 👋 Como posso ajudar?', ['Aula experimental', 'Horários', 'Valores', 'Onde fica?']];
      return null;
    },

    // ---------------- conversa ----------------
    usuario(txt, interno) {
      if (!interno) this.msg(txt, 'me');
      const t = sem(txt).trim(); const p = this.passo; const d = this.dados;

      if (t === 'ver no painel do professor' || /^painel/.test(t)) { location.hash = '#/admin/experimentais'; this.toggle(false); return; }
      if (p && /^(cancelar|parar|sair|desistir)\b/.test(t)) { this.passo = null; this.dados = {}; return this.bot('Tudo bem, cancelei. Quando quiser é só chamar! 🥋', ['Aula experimental', 'Horários', 'Valores']); }

      // ---- início do agendamento ----
      if (!p && /experimental|agendar|marcar|aula gratis|quero treinar|quero fazer|treinar/.test(t)) {
        this.dados = { unidade: unidadesAtivas()[0] };
        this.bot('Bora treinar! 💪 A primeira aula é por nossa conta.');
        return this.perguntar('nome');
      }

      if (p === 'nome') {
        const nome = txt.replace(/^(meu nome e|meu nome é|me chamo|sou o|sou a|sou)\s+/i, '').trim();
        if (!nome || /\d|\?/.test(nome) || nome.split(/\s+/).length > 5 || /^(quanto|qual|quais|onde|como|que|tem|preciso|quero)\b/.test(sem(nome))) {
          const r = this.duvida(txt); if (r) { this.bot(r[0]); return this.perguntar('nome'); }
          return this.bot('Me diz só o seu nome, por favor 🙂');
        }
        d.nome = nome.split(/\s+/).map((w) => w.length > 2 ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase()).join(' ').replace(/^./, (c) => c.toUpperCase());
        return this.perguntar('publico');
      }
      if (p === 'publico') {
        if (/crianc|filh|infantil|kid|menin/.test(t)) { d.publico = 'infantil'; return this.perguntar('idade'); }
        if (/mim|adulto|eu\b|eu mesm|pra mim|para mim/.test(t)) { d.publico = 'adulto'; return this.perguntar('dia'); }
        const r = this.duvida(txt); if (r) this.bot(r[0]);
        return this.perguntar('publico');
      }
      if (p === 'idade') {
        const n = (t.match(/\d+/) || [])[0];
        if (!n) { const r = this.duvida(txt); if (r) this.bot(r[0]); return this.perguntar('idade'); }
        if (+n < 6) { this.passo = null; return this.bot('A turma infantil é a partir de 6 anos. 💙 Quando a criança completar 6, chama a gente que agendamos a aula experimental!', ['Valores', 'Onde fica?']); }
        if (+n > 15) { d.publico = 'adulto'; d.idade = n + ' anos'; this.bot('Com essa idade a aula é na turma de adultos. 👍'); return this.perguntar('dia'); }
        d.idade = /a \d/.test(t) ? txt : n + ' anos';
        return this.perguntar('dia');
      }
      if (p === 'dia') {
        if (/outra data|outro dia|calendario/.test(t)) return this.bot('Escolha a data no calendário (ou digite, ex.: 22/12):', [], 'calendario');
        const data = lerData(txt); const hora = lerHora(txt);
        if (data) { if (hora) d.horaPedida = hora; return this.escolherData(data); }
        if (hora) {
          const dias = proximasDatas(d.publico, d.unidade.id, 8).filter((x) => aulasDoDia(x, d.publico, d.unidade.id).some((g) => g.hora === hora));
          if (dias.length) { d.horaPedida = hora; return this.bot(`Tenho aula às ${hora} nestes dias. Qual fica melhor?`, [...dias.slice(0, 4).map(rotuloData), 'Outra data']); }
          const abertas = [...new Set(DB.grade.filter((g) => serveParaExperimental(g, d.publico, d.unidade.id)).sort((x, y) => (x.dia - y.dia) || (minutos(x.hora) - minutos(y.hora))).map((g) => `${A().DIAS[g.dia]} ${g.hora}`))];
          this.bot(`${this.horarioNaoServe(hora)}\n\nPara a primeira aula, os horários abertos são: ${abertas.join(', ')}.`);
          return this.perguntar('dia');
        }
        const r = this.duvida(txt); if (r) this.bot(r[0]); else this.bot('Não consegui entender a data. 🤔');
        return this.perguntar('dia');
      }
      if (p === 'horario') {
        if (/trocar o dia|outro dia|outra data|mudar o dia/.test(t)) return this.perguntar('dia');
        const aulas = aulasDoDia(d.data, d.publico, d.unidade.id);
        const data = lerData(txt);
        if (data && !lerHora(txt)) return this.escolherData(data);
        const hora = lerHora(txt);
        const aula = hora && aulas.find((g) => g.hora === hora);
        if (aula) { d.aula = aula; return this.perguntar(d.zap ? 'confirmar' : 'zap'); }
        if (hora) { this.bot(`${rotuloData(d.data)}: ${this.horarioNaoServe(hora)}`); return this.perguntar('horario'); }
        const r = this.duvida(txt); if (r) this.bot(r[0]); else this.bot('Preciso que você escolha um dos horários abaixo para eu poder agendar. 👇');
        return this.perguntar('horario');
      }
      if (p === 'zap') {
        const dig = txt.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
        if (dig.length < 10 || dig.length > 11) {
          const r = this.duvida(txt); if (r) this.bot(r[0]); else this.bot('Esse número não parece completo. Manda com DDD, por favor (ex.: 61 99999-9999).');
          return this.perguntar('zap');
        }
        d.zap = `(${dig.slice(0, 2)}) ${dig.slice(2, -4)}-${dig.slice(-4)}`;
        return this.perguntar('confirmar');
      }
      if (p === 'confirmar') {
        if (/trocar o dia|outro dia|mudar o dia/.test(t)) return this.perguntar('dia');
        if (/trocar o horario|outro horario|mudar o horario/.test(t)) return this.perguntar('horario');
        if (ehNao(t)) return this.bot('Sem problema! O que você quer mudar?', ['Trocar o dia', 'Trocar o horário', 'Cancelar']);
        if (ehSim(t)) return this.agendar();
        const r = this.duvida(txt); if (r) this.bot(r[0]);
        return this.perguntar('confirmar');
      }

      // ---- fora do agendamento: dúvidas ----
      const r = this.duvida(txt);
      if (r) return this.bot(r[0], r[1]);
      return this.bot('Não entendi bem. 🤔 Posso ajudar com estes assuntos (ou toque em “Aula experimental” para agendar):', ['Aula experimental', 'Horários', 'Valores', 'Onde fica?', 'Infantil']);
    },

    agendar() {
      const d = this.dados; const { store, registrar } = A();
      const quando = `${rotuloData(d.data).replace(/^(Hoje|Amanhã) \((.*)\)$/, '$2')} ${d.aula.hora}`;
      const exp = store.get('experimentais', []);
      exp.unshift({ nome: d.nome + (d.publico === 'infantil' ? ` (criança, ${d.idade})` : ''), idade: d.publico === 'infantil' ? 'Infantil' : 'Adulto', quando: `${quando} · ${d.unidade.nome}`, data: this.iso(d.data), hora: d.aula.hora, turma: d.aula.turma, whatsapp: d.zap, origem: 'Agente (chat do site)', status: 'confirmado' });
      store.set('experimentais', exp); registrar('acao', 'Aula experimental agendada pelo agente');
      this.passo = null;
      const fim = { ...d }; this.dados = {};
      return this.bot(`✅ Aula experimental AGENDADA!\n\n📅 ${rotuloData(fim.data)} às ${fim.aula.hora} — ${fim.aula.turma}\n📍 ${fim.unidade.nome} — ${fim.unidade.endereco}\n🥋 Leve roupa confortável (bermuda e camiseta). Kimono não é obrigatório na 1ª aula.\n\nVocê vai receber um lembrete no WhatsApp ${fim.zap} 2h antes. O professor já foi avisado no painel. Oss!`, ['Ver no painel do professor', 'Valores', 'Onde fica?']);
    }
  });
})();
