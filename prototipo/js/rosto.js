/* Reconhecimento facial (protótipo FUNCIONAL, roda 100% no navegador).
 *
 * 1) Aluno cadastra o rosto no app (frente, lado esquerdo, lado direito).
 *    Guardamos só a "assinatura" do rosto (128 números), não a foto.
 * 2) No fim da aula o professor tira/enviar a FOTO DA TURMA no painel.
 *    O sistema acha todos os rostos, compara com os cadastrados e marca a presença.
 * 3) Rosto não reconhecido → o professor diz quem é uma vez, e o sistema aprende.
 *
 * Biblioteca: @vladmandic/face-api (TensorFlow.js), carregada só quando precisa (~13 MB na 1ª vez, depois fica em cache).
 * No protótipo os rostos ficam guardados NESTE aparelho. No sistema real: banco de dados, com consentimento (LGPD).
 */
window.Rosto = (function () {
  const { ic, esc, store, toast, modal, $, $$, iniciais, corAv } = App;
  const LIB = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/dist/face-api.js';
  const MODELOS = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/model/';
  const LIMIAR = 0.5;    // distância máxima para achar parecido (menor = mais rigoroso)
  const CERTEZA = 0.42;  // abaixo disto marca sozinho; entre CERTEZA e LIMIAR pergunta “É o Fulano?”
  const MARGEM = 0.04;   // se outra pessoa está quase tão perto, também pergunta (valores iniciais: ajustar com fotos reais)
  const MAX_POR_PESSOA = 8;
  let pronto = null;

  // ---------- base de rostos (por nome) ----------
  // Alunos reais e fictícios ficam em bases separadas, para um nunca ser confundido com o outro.
  const chaveBase = () => (Alunos.real() ? Alunos.ROSTOS : 'rostos');
  const base = () => store.get(chaveBase(), {});        // { "Nome": [[128], [128], ...] }
  function salvarRosto(nome, descritor) {
    const d = Array.from(descritor, (n) => +n.toFixed(5)); // menos casas = ocupa bem menos espaço
    const b = base(); b[nome] = [...(b[nome] || []), d].slice(-MAX_POR_PESSOA);
    Alunos.gravar(chaveBase(), b); // avisa se não couber
    return { nome, chave: JSON.stringify(d) };
  }
  function esquecer({ nome, chave }) {
    const b = base(); if (!b[nome]) return;
    const i = b[nome].findIndex((d) => JSON.stringify(d) === chave); if (i >= 0) b[nome].splice(i, 1);
    if (!b[nome].length) delete b[nome];
    Alunos.gravar(chaveBase(), b);
  }
  const cadastrados = () => Object.keys(base());

  function carregar(aoProgredir = () => {}) {
    if (pronto) return pronto;
    pronto = new Promise((ok, erro) => {
      aoProgredir('Baixando reconhecimento facial…');
      const s = document.createElement('script'); s.src = LIB; s.crossOrigin = 'anonymous';
      s.onload = async () => {
        try {
          const f = window.faceapi;
          aoProgredir('Preparando modelos (só na primeira vez)…');
          await Promise.all([
            f.nets.tinyFaceDetector.loadFromUri(MODELOS),
            f.nets.ssdMobilenetv1.loadFromUri(MODELOS),
            f.nets.faceLandmark68Net.loadFromUri(MODELOS),
            f.nets.faceRecognitionNet.loadFromUri(MODELOS)
          ]);
          ok(f);
        } catch (e) { pronto = null; erro(e); }
      };
      s.onerror = () => { pronto = null; erro(new Error('Sem internet para baixar a biblioteca')); };
      document.head.appendChild(s);
    });
    return pronto;
  }

  // virada do rosto: <0 olhando para um lado, >0 para o outro, ~0 de frente
  function virada(lm) {
    const p = lm.positions, olhoE = p[36], olhoD = p[45], nariz = p[30];
    const meio = (olhoE.x + olhoD.x) / 2, dist = Math.abs(olhoD.x - olhoE.x) || 1;
    return (nariz.x - meio) / dist;
  }

  // ======================= CADASTRO DO ROSTO (app do aluno) =======================
  const ETAPAS = [
    { id: 'frente', nome: 'De frente', dica: 'Olhe direto para a câmera', ok: (v) => Math.abs(v) < 0.12 },
    { id: 'esq', nome: 'Virado para um lado', dica: 'Vire o rosto um pouco para a esquerda', ok: (v) => Math.abs(v) >= 0.08 },
    { id: 'dir', nome: 'Virado para o outro lado', dica: 'Agora vire um pouco para a direita', ok: (v) => Math.abs(v) >= 0.08 }
  ];

  function cadastrar(nome, aoTerminar) {
    let etapa = 0, stream = null, vira = null;
    const parar = () => stream && stream.getTracks().forEach((t) => t.stop());
    modal(`
      <h3>${ic('camera')} Cadastro do rosto</h3>
      <p class="a-muted" style="margin-top:0">Para o professor marcar sua presença pela <b>foto da turma</b>. São 3 fotos rápidas.</p>
      <label class="a-row" style="gap:10px;align-items:flex-start;font-weight:500;font-size:13px;background:var(--app-bg);padding:10px;border-radius:12px">
        <input type="checkbox" id="rs-ok" style="width:20px;height:20px;margin:2px 0 0;flex-shrink:0">
        <span>Autorizo a THE WAY a usar a biometria do meu rosto <b>só para registrar presença</b>. Posso apagar quando quiser. (Menor de idade: autorização do responsável.)</span>
      </label>
      <div class="rs-steps">${ETAPAS.map((e, i) => `<div class="rs-step" data-i="${i}"><span>${i + 1}</span>${e.nome}</div>`).join('')}</div>
      <div class="rs-cam"><video id="rs-video" playsinline muted></video><div class="rs-oval"></div><div class="rs-status" id="rs-status">Marque a autorização para abrir a câmera</div></div>
      <button class="btn btn-primary btn-block" id="rs-foto" disabled>${ic('camera', 18)} Tirar foto</button>
      <label class="btn btn-ghost btn-block" style="margin-top:8px">Sem câmera? Enviar foto do celular<input type="file" accept="image/*" id="rs-file" hidden></label>
      <button class="btn btn-ghost btn-block" data-close style="margin-top:8px;border-color:transparent">Cancelar</button>
    `, (m, fechar) => {
      const video = $('#rs-video', m), status = $('#rs-status', m), btn = $('#rs-foto', m);
      const fecharTudo = () => { parar(); fechar(); };
      m.parentElement.addEventListener('click', (e) => { if (e.target === m.parentElement || e.target.closest('[data-close]')) parar(); });
      const marcarEtapas = () => $$('.rs-step', m).forEach((s, i) => { s.classList.toggle('on', i === etapa); s.classList.toggle('feito', i < etapa); });
      marcarEtapas();

      async function abrir() {
        status.textContent = 'Carregando…';
        try {
          await carregar((t) => status.textContent = t);
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 640, height: 480 } });
          video.srcObject = stream; await video.play();
          btn.disabled = false; status.textContent = ETAPAS[etapa].dica;
        } catch (e) {
          status.textContent = 'Câmera indisponível — use “Enviar foto do celular”.';
          await carregar((t) => status.textContent = t).catch(() => {});
          btn.disabled = true;
        }
      }
      $('#rs-ok', m).onchange = (e) => { if (e.target.checked) abrir(); else { parar(); btn.disabled = true; } };

      async function processar(fonte) {
        if (!$('#rs-ok', m).checked) { toast('Marque a autorização primeiro'); return; }
        const f = await carregar((t) => status.textContent = t);
        status.textContent = 'Analisando…';
        const r = await f.detectSingleFace(fonte, new f.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.4 })).withFaceLandmarks().withFaceDescriptor();
        if (!r) { status.textContent = '😕 Não achei um rosto. Mais luz e rosto inteiro no oval.'; return; }
        const v = virada(r.landmarks);
        if (!ETAPAS[etapa].ok(v)) { status.textContent = etapa === 0 ? 'Olhe mais de frente e tente de novo' : 'Vire um pouco mais o rosto e tente de novo'; return; }
        try { Alunos.autorizar(nome); salvarRosto(nome, r.descriptor); } catch (e) { status.textContent = '⚠️ ' + e.message; return; }
        etapa++; marcarEtapas();
        if (etapa >= ETAPAS.length) {
          fecharTudo(); App.registrar('acao', 'Rosto cadastrado: ' + nome); toast('✅ Rosto cadastrado! Agora a foto da turma marca sua presença.', 3500); aoTerminar && aoTerminar();
        } else status.textContent = '✓ Boa! ' + ETAPAS[etapa].dica;
      }
      btn.onclick = () => processar(video);
      $('#rs-file', m).onchange = async (e) => {
        const arq = e.target.files[0]; if (!arq) return;
        processar(await arquivoParaImagem(arq));
        e.target.value = '';
      };
    });
  }

  function arquivoParaImagem(arq, max = 1600) {
    return new Promise((ok, erro) => {
      const url = URL.createObjectURL(arq); const img = new Image();
      img.onload = () => {
        const esc_ = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = img.width * esc_; c.height = img.height * esc_;
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c);
      };
      img.onerror = () => { URL.revokeObjectURL(url); erro(new Error('Não consegui abrir esta foto. Use JPG ou PNG (no iPhone: Ajustes › Câmera › Formatos › Mais compatível)')); };
      img.src = url;
    });
  }

  function apagar(nome) { const b = base(); delete b[nome]; Alunos.gravar(chaveBase(), b); }

  // ======================= FOTO DA TURMA (painel do professor) =======================
  // A FOTO é a fonte da verdade: quem aparece ganha presença, tenha agendado ou não.
  // Quem agendou e não aparece fica como falta (o professor pode corrigir).
  const PROFESSOR = 'Professor';
  const VISITANTE = 'Visitante / aula experimental';

  // Detecção em "pedaços" (tiles): numa foto de turma os rostos são pequenos (~25 px).
  // Analisar a foto inteira de uma vez perde rostos; em pedaços sobrepostos achou 24 de 24 na foto real de teste.
  async function detectarTurma(f, canvas, aoProgredir) {
    const W = canvas.width, H = canvas.height;
    const T = Math.max(320, Math.min(640, Math.round(Math.min(W, H) / 2))), S = Math.round(T * 0.75);
    const tile = document.createElement('canvas'); tile.width = T; tile.height = T;
    const ctx = tile.getContext('2d');
    const achados = []; let n = 0;
    const total = Math.ceil(Math.max(1, W - T) / S + 1) * Math.ceil(Math.max(1, H - T) / S + 1);
    for (let y = 0; ; y += S) {
      for (let x = 0; ; x += S) {
        const tx = Math.min(x, Math.max(0, W - T)), ty = Math.min(y, Math.max(0, H - T));
        ctx.fillStyle = '#000'; ctx.fillRect(0, 0, T, T);
        ctx.drawImage(canvas, tx, ty, T, T, 0, 0, T, T);
        const r = await f.detectAllFaces(tile, new f.SsdMobilenetv1Options({ minConfidence: 0.5 })).withFaceLandmarks().withFaceDescriptors();
        r.forEach((a) => { const b = a.detection.box; achados.push({ box: { x: b.x + tx, y: b.y + ty, width: b.width, height: b.height }, score: a.detection.score, descritor: a.descriptor }); });
        aoProgredir && aoProgredir(`Procurando rostos… ${Math.min(99, Math.round(++n / total * 100))}%`);
        if (x + T >= W) break;
      }
      if (y + T >= H) break;
    }
    // remove o mesmo rosto achado em dois pedaços (fica o de maior confiança)
    const sobre = (a, b) => { const x1 = Math.max(a.x, b.x), y1 = Math.max(a.y, b.y), x2 = Math.min(a.x + a.width, b.x + b.width), y2 = Math.min(a.y + a.height, b.y + b.height); const i = Math.max(0, x2 - x1) * Math.max(0, y2 - y1); return i / Math.min(a.width * a.height, b.width * b.height); };
    achados.sort((a, b) => b.score - a.score);
    const unicos = [];
    achados.forEach((a) => { if (!unicos.some((u) => sobre(u.box, a.box) > 0.4)) unicos.push(a); });
    return unicos.sort((a, b) => (Math.abs(a.box.y - b.box.y) > a.box.height ? a.box.y - b.box.y : a.box.x - b.box.x));
  }

  // cada pessoa no máximo 1 vez: pareia rosto↔pessoa pela menor distância.
  // Parecido, mas sem certeza (perto do limite ou quase igual a outra pessoa) → vira pergunta: "É o Fulano?"
  function reconhecer(f, rostos) {
    const permitidos = Alunos.real() ? new Set([PROFESSOR, ...Alunos.lista().map((a) => a.nome)]) : null;
    const pessoas = Object.entries(base()).filter(([nome]) => !permitidos || permitidos.has(nome));
    const pares = [];
    rostos.forEach((r, i) => {
      const ds = pessoas.map(([nome, lista]) => ({ i, nome, d: Math.min(...lista.map((x) => f.euclideanDistance(r.descritor, x))) })).sort((a, b) => a.d - b.d);
      ds.filter((p) => p.d < LIMIAR).forEach((p) => {
        const rival = ds.find((q) => q.nome !== p.nome);
        pares.push({ ...p, certeza: p.d < CERTEZA && (!rival || rival.d - p.d > MARGEM) });
      });
    });
    pares.sort((a, b) => a.d - b.d);
    const usadoR = new Set(), usadoN = new Set();
    rostos.forEach((r, i) => Object.assign(r, { i, nome: null, sugestao: null, conf: 0, tipo: null, presente: true, aprendido: null }));
    pares.forEach((p) => {
      if (usadoR.has(p.i) || usadoN.has(p.nome)) return;
      usadoR.add(p.i); usadoN.add(p.nome);
      rostos[p.i][p.certeza ? 'nome' : 'sugestao'] = p.nome; rostos[p.i].conf = 1 - p.d;
    });
    return rostos;
  }

  /* opcoes: { agendados: [nomes], aoConfirmar(presentes, faltas, extras, extra), arquivo } */
  function fotoDaTurma(opcoes = {}) {
    const { agendados = [], aoConfirmar, arquivo } = opcoes;
    const real = Alunos.real();
    const unidades = DB.unidades.filter((u) => u.status !== 'em-breve');
    let unidade = store.get('foto-unidade', 'vp');
    if (!unidades.some((u) => u.id === unidade)) unidade = unidades[0].id;
    modal(`
      <h3>${ic('camera')} Foto da turma → presença</h3>
      <p class="a-muted" style="margin-top:0">Cada rosto ganha um quadrado. Na 1ª vez, diga <b>quem é</b>. Nas próximas fotos o sistema já sugere ou reconhece a pessoa.</p>
      ${real ? `<label for="ft-unidade">Onde foi a aula?</label><select id="ft-unidade">${unidades.map((u) => `<option value="${u.id}" ${u.id === unidade ? 'selected' : ''}>${esc(u.nome)}</option>`).join('')}</select>`
        : `<p class="ft-aviso">Você está usando <b>alunos fictícios</b>. Para usar os nomes reais, feche e vá em <b>Alunos › Importar planilha</b>.</p>`}
      <div class="a-row ft-entrada" style="gap:8px">
        <label class="btn btn-primary" style="flex:1;padding:12px 10px">${ic('camera', 18)} Tirar agora<input type="file" accept="image/*" capture="environment" class="ft-file" hidden></label>
        <label class="btn btn-ghost" style="flex:1;padding:12px 10px">🖼️ Galeria / WhatsApp<input type="file" accept="image/*" class="ft-file" hidden></label>
      </div>
      <p class="a-muted ft-entrada" style="font-size:12px;margin:8px 0 0">Dica: no WhatsApp, envie a foto em <b>HD</b>, porque rostos pequenos são mais difíceis de reconhecer. No Android, com o app instalado, dá para <b>compartilhar a foto do WhatsApp direto para o app The Way</b>.</p>
      <div id="ft-status" class="a-muted" style="text-align:center;margin:10px 0;font-size:14px">${agendados.length ? `${agendados.length} agendado(s) nesta aula · ` : ''}${cadastrados().length} pessoa(s) com rosto cadastrado</div>
      <div id="ft-resultado"></div>
      <button class="btn btn-ghost btn-block" data-close id="ft-fechar" style="margin-top:8px">Fechar</button>
    `, (m, fechar) => {
      const status = $('#ft-status', m), res = $('#ft-resultado', m);
      let temResultado = false;
      // tocar fora da janela não pode jogar fora a identificação
      m.parentElement.addEventListener('click', (e) => { if (temResultado && e.target === m.parentElement) e.stopImmediatePropagation(); }, true);
      const su = $('#ft-unidade', m); if (su) su.onchange = () => { unidade = su.value; store.set('foto-unidade', unidade); };
      async function processar(arq) {
        try {
          const f = await carregar((t) => status.textContent = t);
          const canvas = await arquivoParaImagem(arq, 2400);
          const rostos = reconhecer(f, await detectarTurma(f, canvas, (t) => status.textContent = t));
          temResultado = rostos.length > 0;
          if (temResultado) { $$('.ft-entrada', m).forEach((e) => e.remove()); $('#ft-fechar', m).textContent = 'Fechar sem marcar presença'; }
          mostrar(res, status, canvas, rostos, { agendados, unidade: () => unidade, fechar, aoConfirmar });
        } catch (err) { status.textContent = 'Erro: ' + err.message; App.registrar('erro', 'Foto da turma: ' + err.message); }
      }
      $$('.ft-file', m).forEach((inp) => inp.onchange = (e) => { const a = e.target.files[0]; e.target.value = ''; if (a) processar(a); });
      if (arquivo) processar(arquivo);
    });
  }

  const COR = { nome: '#2FA36B', prof: '#214A68', sugestao: '#D97706', falta: '#E0A526', fora: '#7B8794' };
  const corDe = (x) => x.nome === PROFESSOR ? COR.prof : x.nome ? COR.nome : x.tipo ? COR.fora : x.sugestao ? COR.sugestao : COR.falta;
  const rotuloDe = (x) => x.nome === PROFESSOR ? 'Prof.' : x.nome ? x.nome.split(' ')[0] : x.tipo === 'visitante' ? 'Visit.' : x.tipo === 'ignorar' ? '–' : `${x.i + 1}?`;

  // desenha os quadrados numa CÓPIA (a foto original fica limpa para os recortes dos rostos)
  function comMarcacoes(original, lista, max) {
    const e = Math.min(1, max / Math.max(original.width, original.height));
    const c = document.createElement('canvas'); c.width = Math.round(original.width * e); c.height = Math.round(original.height * e);
    const ctx = c.getContext('2d'); ctx.drawImage(original, 0, 0, c.width, c.height);
    lista.filter((x) => x.tipo !== 'ignorar').forEach((x) => {
      const X = x.box.x * e, Y = x.box.y * e, W = x.box.width * e, H = x.box.height * e;
      ctx.lineWidth = Math.max(2, c.width / 400); ctx.strokeStyle = ctx.fillStyle = corDe(x); ctx.strokeRect(X, Y, W, H);
      const t = rotuloDe(x), fs = Math.max(11, Math.min(W * 0.45, 22));
      ctx.font = `bold ${fs}px Inter, sans-serif`;
      ctx.fillRect(X, Y - fs - 6, ctx.measureText(t).width + 8, fs + 6);
      ctx.fillStyle = '#fff'; ctx.fillText(t, X + 4, Y - 5);
    });
    return c;
  }

  // recorte do rosto com um pouco de volta, para o professor reconhecer a pessoa
  function recorte(original, box, tam) {
    const lado = Math.max(box.width, box.height) * 1.9;
    const c = document.createElement('canvas'); c.width = c.height = tam;
    const ctx = c.getContext('2d'); ctx.fillStyle = '#0d141a'; ctx.fillRect(0, 0, tam, tam); ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(original, box.x + box.width / 2 - lado / 2, box.y + box.height / 2 - lado / 2, lado, lado, 0, 0, tam, tam);
    return c;
  }

  function mostrar(res, status, original, lista, { agendados, unidade, fechar, aoConfirmar }) {
    const semResposta = (x) => !x.nome && !x.tipo;
    const estavam = new Set(); // agendados que o professor disse que estavam (saíram da foto)
    let zoom = 1;
    res.innerHTML = '';
    if (!lista.length) { status.textContent = 'Nenhum rosto encontrado. Tente uma foto com mais luz, mais perto e em HD.'; return; }
    const foto = document.createElement('div');
    foto.innerHTML = `<div class="ft-zoom"><span class="a-muted">Toque num quadrado para dizer quem é ou corrigir</span><button type="button" data-z="-1" aria-label="Diminuir a foto">−</button><button type="button" data-z="1" aria-label="Ampliar a foto">+</button></div>
      <div class="ft-rolar"><div class="ft-foto"></div></div>`;
    const area = $('.ft-foto', foto);
    const img = comMarcacoes(original, [], 2400); area.appendChild(img);
    const camada = document.createElement('div'); area.appendChild(camada);
    $$('[data-z]', foto).forEach((b) => b.onclick = () => { zoom = Math.max(1, Math.min(4, zoom + +b.dataset.z)); area.style.width = zoom * 100 + '%'; });
    const box = document.createElement('div');
    const bt = document.createElement('button'); bt.className = 'btn btn-primary btn-block'; bt.id = 'ft-confirmar'; bt.style.marginTop = '12px'; bt.textContent = 'Confirmar presença';
    res.append(foto, box, bt);

    // troca a resposta de um rosto, desfazendo o que tinha sido aprendido com a resposta anterior
    function responder(x, { nome = null, tipo = null, memorizar = false, autorizouAgora = false }) {
      try {
        if (x.aprendido) { esquecer(x.aprendido); x.aprendido = null; }
        if (x.autorizouAgora && x.nome !== nome) Alunos.desautorizar(x.nome); // autorização dada por engano à pessoa errada
      } catch (e) { toast('⚠️ ' + e.message, 4000); }
      Object.assign(x, { autorizouAgora: autorizouAgora || (x.autorizouAgora && x.nome === nome), nome, tipo, presente: true, manual: true });
      if (nome && memorizar) {
        try { x.aprendido = salvarRosto(nome, x.descritor); } catch (e) { toast('⚠️ ' + e.message, 4000); }
      }
      pintar();
    }
    const abrir = (x, seguir) => quemE({ x, lista, original, unidade: unidade(), responder, proximo: seguir ? () => { const p = lista.find((y) => semResposta(y) && y.i > x.i) || lista.find((y) => semResposta(y) && y !== x); if (p) abrir(p, true); else toast('✅ Todos os rostos foram respondidos. Agora confirme a presença.', 3500); } : null });

    function pintar() {
      camada.innerHTML = lista.map((x) => `<button type="button" class="ft-quadro" data-rosto-foto="${x.i}" aria-label="Rosto ${x.i + 1}: ${esc(x.nome || (x.tipo ? x.tipo : 'quem é?'))}"
        style="left:${x.box.x / original.width * 100}%;top:${x.box.y / original.height * 100}%;width:${x.box.width / original.width * 100}%;height:${x.box.height / original.height * 100}%;border-color:${corDe(x)}"><span style="background:${corDe(x)}">${esc(rotuloDe(x))}</span></button>`).join('');
      $$('.ft-quadro', camada).forEach((b) => b.onclick = () => { const x = lista[+b.dataset.rostoFoto]; abrir(x, semResposta(x)); });

      const presentes = lista.filter((x) => x.nome && x.nome !== PROFESSOR), falta = lista.filter(semResposta);
      const fora = lista.filter((x) => x.tipo || x.nome === PROFESSOR);
      const ausentes = agendados.filter((n) => !lista.some((x) => x.nome === n));
      status.innerHTML = `<b>${lista.length}</b> rosto(s) · <b style="color:#1d7a4c">${lista.filter((x) => x.nome).length}</b> identificado(s) · <b style="color:#9a6b00">${falta.length}</b> para responder`;
      const item = (x, txt, acao) => `<div class="ft-item"><span class="ft-rosto" data-recorte="${x.i}" style="border-color:${corDe(x)}"></span><div style="flex:1;min-width:0">${txt}</div>${acao}</div>`;
      const trocar = (x) => `<button type="button" class="btn btn-ghost btn-sm" data-trocar="${x.i}">Trocar</button>`;
      box.innerHTML = `
        ${falta.length ? `<div class="a-section-title">❓ Quem é? (${falta.length})</div>
          <button type="button" class="btn btn-blue btn-block" id="ft-comecar">Identificar um por um</button>` + falta.map((x) => item(x,
            x.sugestao ? `<b>É ${esc(x.sugestao)}?</b><div class="a-muted" style="font-size:12px">parecido, confirme antes de contar</div>` : `<b>Rosto ${x.i + 1}</b>`,
            `<button type="button" class="btn btn-blue btn-sm" data-quem="${x.i}">${x.sugestao ? 'Responder' : 'Quem é?'}</button>`)).join('') : ''}
        ${presentes.length ? `<div class="a-section-title">✅ Presença (${presentes.filter((x) => x.presente).length})</div>` + presentes.map((x) => item(x,
            `<b>${esc(x.nome)}</b><div class="a-muted" style="font-size:12px">${x.manual ? (Alunos.autorizado(x.nome) && x.aprendido ? 'você identificou · rosto guardado' : 'você identificou · rosto não guardado') : 'reconhecido pela foto'}${agendados.length ? (agendados.includes(x.nome) ? ' · agendou e veio' : ' · <span style="color:#9a6b00;font-weight:700">veio sem agendar</span>') : ''}</div>`,
            `${trocar(x)}<input type="checkbox" aria-label="Contar presença de ${esc(x.nome)}" ${x.presente ? 'checked' : ''} data-conta="${x.i}" style="width:22px;height:22px;margin:0">`)).join('') : ''}
        ${fora.length ? `<div class="a-section-title">👊 Não contam presença (${fora.length})</div>` + fora.map((x) => item(x, `<b>${x.nome === PROFESSOR ? 'Professor' : x.tipo === 'visitante' ? 'Visitante / aula experimental' : 'Ignorado'}</b>`, trocar(x))).join('') : ''}
        ${ausentes.length ? `<div class="a-section-title">⚠️ Agendou e não está na foto (${ausentes.length})</div>` + ausentes.map((n) => `<div class="ft-item"><div class="av" style="background:#B42323;color:#fff">${iniciais(n)}</div><div style="flex:1"><b>${esc(n)}</b><div class="a-muted" style="font-size:12px">fica como falta · marque se ele estava (saiu da foto)</div></div><input type="checkbox" data-aus="${esc(n)}" ${estavam.has(n) ? 'checked' : ''} style="width:22px;height:22px;margin:0"></div>`).join('') : ''}`;
      $$('[data-recorte]', box).forEach((e) => e.appendChild(recorte(original, lista[+e.dataset.recorte].box, 96)));
      $$('[data-quem]', box).forEach((b) => b.onclick = () => abrir(lista[+b.dataset.quem], true));
      $$('[data-trocar]', box).forEach((b) => b.onclick = () => abrir(lista[+b.dataset.trocar], false));
      $$('[data-conta]', box).forEach((c) => c.onchange = () => { lista[+c.dataset.conta].presente = c.checked; pintar(); });
      $$('[data-aus]', box).forEach((c) => c.onchange = () => { if (c.checked) estavam.add(c.dataset.aus); else estavam.delete(c.dataset.aus); });
      const ini = $('#ft-comecar', box); if (ini) ini.onclick = () => abrir(falta[0], true);
    }
    pintar();

    bt.onclick = async () => {
      const falta = lista.filter(semResposta).length;
      if (falta && !(await App.confirmar(`Ainda há ${falta} rosto(s) sem resposta. Eles ficam sem presença. Confirmar assim mesmo?`, 'Confirmar presença'))) return;
      bt.disabled = true;
      const presentes = lista.filter((x) => x.nome && x.nome !== PROFESSOR && x.presente).map((x) => x.nome);
      agendados.forEach((n) => { if (estavam.has(n) && !lista.some((x) => x.nome === n)) presentes.push(n); });
      const faltas = agendados.filter((n) => !presentes.includes(n));
      const extras = lista.filter((x) => x.tipo === 'visitante').map(() => VISITANTE);
      const jpg = await new Promise((ok) => comMarcacoes(original, lista, 1280).toBlob(ok, 'image/jpeg', 0.78));
      fechar();
      toast(`✅ ${presentes.length} presença(s)${agendados.length ? ` · ${faltas.length} falta(s)` : ''}${extras.length ? ` · ${extras.length} visitante(s)` : ''}`, 4000);
      if (aoConfirmar) await aoConfirmar(presentes, faltas, extras, { foto: jpg, rostos: lista.filter((x) => x.tipo !== 'ignorar').length, reconhecidos: lista.filter((x) => x.nome).length, unidade: unidade() });
    };
  }

  // janela "Quem é?": recorte ampliado, sugestão, busca por nome e filtro por unidade
  function quemE({ x, lista, original, unidade, responder, proximo }) {
    const real = Alunos.real();
    const usados = new Set(lista.filter((y) => y !== x && y.nome).map((y) => y.nome));
    const pessoas = real ? Alunos.lista() : [{ nome: DB.eu.nome, faixa: DB.eu.faixa, grau: DB.eu.grau, unidade: DB.eu.unidade }, ...DB.eu.dependentes.map((d) => ({ ...d, unidade: DB.eu.unidade })), ...DB.alunos];
    let filtro = real ? unidade : 'todas';
    modal(`<div class="qe-topo"><span class="qe-rosto"></span><div style="flex:1;min-width:0"><h3 style="margin:0">Quem é?</h3><div class="a-muted">Rosto ${x.i + 1} de ${lista.length}</div></div><button type="button" class="qe-x" data-close aria-label="Fechar">✕</button></div>
      <div id="qe-corpo"></div>`, (m, fechar) => {
      $('.qe-rosto', m).appendChild(recorte(original, x.box, 240));
      const corpo = $('#qe-corpo', m);
      const pronto = (resposta) => { fechar(); responder(x, resposta); if (proximo) proximo(); };

      function escolher(nome) {
        if (Alunos.autorizado(nome)) return pronto({ nome, memorizar: true });
        const a = Alunos.achar(nome);
        const crianca = a && (a.publico === 'infantil' || Planilha.ehFaixaInfantil(a.faixa));
        corpo.innerHTML = `<h3 style="font-size:18px;margin-top:14px">${esc(nome)}</h3>
          <p>${crianca ? 'O <b>responsável</b> autorizou' : 'Esta pessoa autorizou (ou o <b>responsável</b>, se for menor de idade)'} guardar a biometria do rosto para marcar presença?</p>
          <button type="button" class="btn btn-primary btn-block" id="qe-sim">Sim, autorizou: reconhecer nas próximas</button>
          <button type="button" class="btn btn-ghost btn-block" id="qe-nao" style="margin-top:8px">Ainda não: só marcar presença hoje</button>
          <button type="button" class="btn btn-ghost btn-block" id="qe-volta" style="margin-top:8px;border-color:transparent">← Escolher outra pessoa</button>`;
        $('#qe-sim', corpo).onclick = () => { try { Alunos.autorizar(nome); } catch (e) { return toast('⚠️ ' + e.message, 4000); } pronto({ nome, memorizar: true, autorizouAgora: true }); };
        $('#qe-nao', corpo).onclick = () => pronto({ nome });
        $('#qe-volta', corpo).onclick = telaLista;
      }

      function telaLista() {
        const sug = x.sugestao && !usados.has(x.sugestao) ? x.sugestao : null;
        corpo.innerHTML = `
          ${sug ? `<button type="button" class="btn btn-ok btn-block" id="qe-sug">É ${esc(sug)}</button>` : ''}
          <input id="qe-busca" placeholder="🔍 Digite o nome" autocomplete="off" aria-label="Buscar pelo nome">
          ${real ? `<div class="qe-filtros">${[...DB.unidades.filter((u) => u.status !== 'em-breve').map((u) => [u.id, u.nome.replace(' Fight Club', '')]), ['todas', 'Todas']].map(([id, n]) => `<button type="button" data-qe-un="${id}" class="${id === filtro ? 'on' : ''}">${esc(n)}</button>`).join('')}</div>` : ''}
          <div class="qe-lista" id="qe-lista"></div>
          <div class="qe-outros"><button type="button" class="btn btn-ghost btn-sm" id="qe-prof" ${usados.has(PROFESSOR) ? 'disabled' : ''}>👊 Professor</button><button type="button" class="btn btn-ghost btn-sm" id="qe-vis">🙋 Visitante</button><button type="button" class="btn btn-ghost btn-sm" id="qe-ign">Não é aluno / ignorar</button>${proximo ? '<button type="button" class="btn btn-ghost btn-sm" id="qe-pular">Pular →</button>' : ''}</div>`;
        const busca = $('#qe-busca', corpo);
        const listar = () => {
          const b = Planilha.semAcento(busca.value);
          const l = pessoas.filter((p) => !usados.has(p.nome) && (filtro === 'todas' || p.unidade === filtro) && Planilha.semAcento(p.nome).includes(b))
            .sort((p, q) => p.nome.localeCompare(q.nome, 'pt-BR'));
          $('#qe-lista', corpo).innerHTML = l.map((p) => { const fx = App.faixa(p.faixa); return `<button type="button" data-nome="${esc(p.nome)}"><span class="belt-dot" style="background:${fx.cor}"></span><span style="flex:1"><b>${esc(p.nome)}</b><small>${esc(fx.nome)}${p.grau ? ` · ${p.grau}º grau` : ''}${real ? ` · ${p.publico === 'infantil' ? 'Kids' : 'Adulto'} · ${esc(App.unidade(p.unidade).nome)}` : ''}</small></span></button>`; }).join('')
            || '<p class="a-muted" style="padding:10px">Ninguém com esse nome nesta unidade. Toque em “Todas” ou cadastre em Alunos › Novo aluno.</p>';
          $$('[data-nome]', corpo).forEach((e) => e.onclick = () => escolher(e.dataset.nome));
        };
        busca.oninput = listar; listar();
        $$('[data-qe-un]', corpo).forEach((e) => e.onclick = () => { filtro = e.dataset.qeUn; $$('[data-qe-un]', corpo).forEach((o) => o.classList.toggle('on', o === e)); listar(); });
        const s = $('#qe-sug', corpo); if (s) s.onclick = () => escolher(sug);
        $('#qe-prof', corpo).onclick = () => escolher(PROFESSOR);
        $('#qe-vis', corpo).onclick = () => pronto({ tipo: 'visitante' }); // visitante nunca é memorizado
        $('#qe-ign', corpo).onclick = () => pronto({ tipo: 'ignorar' });
        const pu = $('#qe-pular', corpo); if (pu) pu.onclick = () => { fechar(); const p = lista.find((y) => !y.nome && !y.tipo && y.i > x.i); if (p) proximo(); };
      }
      telaLista();
    });
  }

  return { carregar, cadastrar, fotoDaTurma, cadastrados, apagar, base, PROFESSOR };
})();
