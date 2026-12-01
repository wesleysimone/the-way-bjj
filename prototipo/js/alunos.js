/* Cadastro REAL de alunos (importado da planilha).
 *
 * PRIVACIDADE: o site e o repositório são públicos. Por isso nomes e rostos reais NUNCA ficam nos arquivos
 * do site: o professor importa a planilha e tudo fica salvo só NESTE aparelho. Para levar a outro aparelho,
 * use "Salvar cópia" e "Restaurar cópia". Quem abre o link sem importar continua vendo os alunos fictícios.
 */
window.Alunos = (function () {
  const { store } = App;
  const CHAVE = 'alunos-reais', ROSTOS = 'rostos-reais', PRESENCAS = 'presencas-reais', PROF = 'professor-autoriza';
  const demo = JSON.parse(JSON.stringify(DB.alunos));
  DB.alunosDemo = demo; // o ranking do app do aluno usa sempre os fictícios
  let emTeste = false;   // durante o teste automático, o cadastro real fica guardado e intocado

  const lista = () => (emTeste ? [] : store.get(CHAVE, []));
  const real = () => lista().length > 0;
  const norm = (n) => Planilha.semAcento(n);
  const achar = (nome) => lista().find((a) => a.nome === nome);

  // store.set ignora falta de espaço; aqui a pessoa precisa saber se não salvou
  function gravar(chave, valor) {
    try { localStorage.setItem('tw:' + chave, JSON.stringify(valor)); }
    catch (e) { throw new Error('Não consegui salvar neste aparelho (sem espaço ou navegação anônima)'); }
  }

  function carregar() {
    const l = lista();
    const novos = l.length ? l.map((a) => ({ ...a, aulas: 0, status: 'a-definir' })) : JSON.parse(JSON.stringify(demo));
    DB.alunos.splice(0, DB.alunos.length, ...novos);
  }
  function salvar(l) {
    if (emTeste) throw new Error('Cadastro bloqueado durante o teste automático');
    gravar(CHAVE, l); carregar();
    // pede ao navegador para não apagar estes dados quando faltar espaço
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  }
  function modoTeste(ligado) { emTeste = ligado; carregar(); }

  // nomes iguais confundiriam o reconhecimento: o segundo ganha a unidade (e um número, se precisar)
  function nomeUnico(nome, unidadeNome, l, idProprio) {
    const usado = (n) => l.some((a) => a.id !== idProprio && norm(a.nome) === norm(n));
    if (!usado(nome)) return nome;
    const comUn = `${nome} · ${unidadeNome}`; if (!usado(comUn)) return comUn;
    let i = 2; while (usado(`${comUn} ${i}`)) i++;
    return `${comUn} ${i}`;
  }
  const proximoId = (l) => l.reduce((m, a) => Math.max(m, a.id), 1000) + 1; // acima dos ids fictícios

  // o que a importação faria, sem gravar
  function comparar(novos) {
    const l = lista(); let mudam = 0, novosN = 0;
    novos.forEach((n) => { const a = l.find((x) => x.chave === n.chave); if (!a) novosN++; else if (a.faixa !== n.faixa || a.grau !== n.grau) mudam++; });
    return { novos: novosN, mudam, foraDaPlanilha: l.filter((a) => !novos.some((n) => n.chave === a.chave)).length };
  }
  // Atualiza faixa e grau de quem já existe. Mantém nome corrigido, rosto e autorização. Não apaga ninguém.
  function importar(novos) {
    const l = lista().map((a) => ({ ...a }));
    novos.forEach((n) => {
      const a = l.find((x) => x.chave === n.chave);
      if (a) { a.faixa = n.faixa; a.grau = n.grau; if (n.obs) a.obs = n.obs; return; }
      const { linha, ...dados } = n;
      l.push({ ...dados, id: proximoId(l), nome: nomeUnico(n.nome, App.unidade(n.unidade).nome, l), autoriza: null });
    });
    salvar(l);
    App.registrar('acao', `Planilha de alunos importada (${novos.length} linhas)`);
  }

  function editar(id, dados) {
    const l = lista().map((a) => ({ ...a }));
    let a = l.find((x) => x.id === id);
    const nome = nomeUnico(Planilha.limpar(dados.nome), App.unidade(dados.unidade).nome, l, id);
    if (a) {
      const antigo = a.nome;
      if (antigo !== nome) { // o rosto acompanha o novo nome
        const r = store.get(ROSTOS, {});
        if (r[antigo]) { r[nome] = r[antigo]; delete r[antigo]; gravar(ROSTOS, r); }
      }
      Object.assign(a, dados, { nome });
    } else {
      a = { autoriza: null, obs: '', ...dados, nome, id: proximoId(l), chave: 'manual|' + Date.now() };
      l.push(a);
    }
    salvar(l);
    return a;
  }
  function excluir(id) {
    const a = lista().find((x) => x.id === id); if (!a) return;
    const r = store.get(ROSTOS, {}); delete r[a.nome]; gravar(ROSTOS, r);
    salvar(lista().filter((x) => x.id !== id));
  }

  // ---------- autorização para guardar o rosto (LGPD) ----------
  const autorizado = (nome) => {
    if (!real()) return true; // demonstração
    if (nome === Rosto.PROFESSOR) return !!store.get(PROF, null);
    const a = achar(nome); return !!(a && a.autoriza);
  };
  function autorizar(nome) {
    const em = new Date().toISOString();
    if (nome === Rosto.PROFESSOR) return gravar(PROF, em);
    const l = lista().map((a) => (a.nome === nome ? { ...a, autoriza: a.autoriza || em } : a));
    if (l.some((a) => a.nome === nome)) salvar(l);
  }

  function desautorizar(nome) {
    if (nome === Rosto.PROFESSOR) return gravar(PROF, null);
    salvar(lista().map((a) => (a.nome === nome ? { ...a, autoriza: null } : a)));
  }

  // ---------- presença do dia (cadastro real) ----------
  const presentesHoje = () => { const p = store.get(PRESENCAS, null); return p && p.dia === new Date().toDateString() ? p.ids : []; };
  const definirPresentes = (ids) => gravar(PRESENCAS, { dia: new Date().toDateString(), ids: [...new Set(ids)] });

  // ---------- cópia de segurança (contém dados pessoais e biometria) ----------
  const copia = () => ({ tipo: 'the-way-copia', versao: 1, em: new Date().toISOString(), alunos: lista(), rostos: store.get(ROSTOS, {}), professor: store.get(PROF, null) });
  function restaurar(c) {
    const ok = c && c.tipo === 'the-way-copia' && Array.isArray(c.alunos) && c.alunos.length && c.rostos && typeof c.rostos === 'object'
      && c.alunos.every((a) => Number.isInteger(a.id) && typeof a.nome === 'string' && a.nome && DB.unidades.some((u) => u.id === a.unidade) && (a.faixa === null || typeof a.faixa === 'string') && (a.grau === null || Number.isInteger(a.grau)))
      && Object.values(c.rostos).every((ds) => Array.isArray(ds) && ds.every((d) => Array.isArray(d) && d.length === 128 && d.every(Number.isFinite)));
    if (!ok) throw new Error('Este arquivo não é uma cópia válida da The Way');
    gravar(ROSTOS, c.rostos); gravar(PROF, c.professor || null); salvar(c.alunos);
  }
  function apagarTudo() { [CHAVE, ROSTOS, PRESENCAS, PROF].forEach((k) => localStorage.removeItem('tw:' + k)); carregar(); }

  // Nomes reais não podem ir para sugestões, relatórios e WhatsApp dos testes
  let cacheTxt = '', cacheRe = null;
  function mascarar(texto) {
    const l = store.get(CHAVE, []); // vale também durante o teste automático
    if (!l.length) return texto;
    const nomes = l.map((a) => a.nome).sort((a, b) => b.length - a.length), ch = nomes.join('|');
    if (ch !== cacheTxt) { cacheTxt = ch; cacheRe = new RegExp(`(^|[^\\p{L}])(?:${nomes.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?=$|[^\\p{L}])`, 'giu'); }
    return String(texto).replace(cacheRe, '$1[aluno]');
  }

  carregar();
  return { ROSTOS, real, lista, achar, carregar, modoTeste, comparar, importar, editar, excluir, autorizado, autorizar, desautorizar, presentesHoje, definirPresentes, copia, restaurar, apagarTudo, mascarar, gravar };
})();
