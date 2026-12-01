/* Leitor da planilha de alunos (.xlsx), sem biblioteca externa e sem enviar nada para a internet.
 * Funciona no navegador e no Node (servidor/gerar-sql-alunos.mjs usa este mesmo arquivo).
 *
 * Formato esperado (1ª aba): coluna B = nome, C = faixa, D = grau. As linhas de título separam as turmas:
 *   ADULTO / KIDS                 → Vicente Pires
 *   ADULTO GLADIUS / KIDS GLADIUS → Gladius
 */
globalThis.Planilha = (function () {
  const limpar = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
  const semAcento = (s) => limpar(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();

  // ---------- .xlsx = um .zip com arquivos XML ----------
  async function abrirZip(buffer) {
    const v = new DataView(buffer), bytes = new Uint8Array(buffer), txt = new TextDecoder();
    let fim = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--) if (v.getUint32(i, true) === 0x06054b50) { fim = i; break; }
    if (fim < 0) throw new Error('Este arquivo não é uma planilha .xlsx');
    const arquivos = {}; let p = v.getUint32(fim + 16, true);
    for (let n = v.getUint16(fim + 10, true); n > 0; n--) {
      const nomeTam = v.getUint16(p + 28, true);
      arquivos[txt.decode(bytes.subarray(p + 46, p + 46 + nomeTam))] = { metodo: v.getUint16(p + 10, true), tam: v.getUint32(p + 20, true), pos: v.getUint32(p + 42, true) };
      p += 46 + nomeTam + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    return async (nome) => {
      const a = arquivos[nome]; if (!a) return '';
      const ini = a.pos + 30 + v.getUint16(a.pos + 26, true) + v.getUint16(a.pos + 28, true);
      const dados = bytes.slice(ini, ini + a.tam);
      if (a.metodo === 0) return txt.decode(dados);
      if (typeof DecompressionStream === 'undefined') throw new Error('Atualize o navegador para ler a planilha (Chrome, Edge ou iPhone com iOS 16.4 ou mais novo)');
      return new Response(new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    };
  }

  const xml = (s) => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
  const textos = (s) => [...s.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => xml(m[1])).join('');
  const coluna = (ref) => [...ref.replace(/\d/g, '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

  // devolve [{ linha: nº no Excel, celulas: [A, B, C, D…] }] da 1ª aba
  async function lerXlsx(buffer) {
    if (buffer.byteLength > 5e6) throw new Error('Planilha grande demais (máximo 5 MB)');
    const ler = await abrirZip(buffer);
    const livro = await ler('xl/workbook.xml'), rels = await ler('xl/_rels/workbook.xml.rels');
    const idAba = (livro.match(/<sheet\b[^>]*\br:id="([^"]+)"/) || [])[1];
    const rel = [...rels.matchAll(/<Relationship\b[^>]*>/g)].map((m) => m[0]).find((r) => r.includes(`Id="${idAba}"`)) || '';
    const alvo = ((rel.match(/Target="([^"]+)"/) || [])[1] || 'worksheets/sheet1.xml').replace(/^\/?(xl\/)?/, 'xl/');
    const comuns = [...(await ler('xl/sharedStrings.xml')).matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map((m) => textos(m[1]));
    const aba = await ler(alvo);
    if (!aba) throw new Error('Não achei a primeira aba da planilha');
    return [...aba.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)].map((r) => {
      const celulas = [];
      for (const c of (r[2] || '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = (c[1].match(/\br="([A-Z]+\d+)"/) || [])[1]; if (!ref || !c[2]) continue;
        const tipo = (c[1].match(/\bt="([^"]+)"/) || [])[1];
        const valor = (c[2].match(/<v[^>]*>([\s\S]*?)<\/v>/) || [])[1];
        celulas[coluna(ref)] = tipo === 's' ? comuns[+valor] : tipo === 'inlineStr' ? textos(c[2]) : xml(valor || '');
      }
      return { linha: +((r[1].match(/\br="(\d+)"/) || [])[1] || 0), celulas };
    });
  }

  // ---------- regras da planilha da The Way ----------
  const PEQUENAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'di']);
  const nomeBonito = (s) => limpar(s).toLocaleLowerCase('pt-BR').split(' ').map((p, i) => i && PEQUENAS.has(p) ? p : p.charAt(0).toLocaleUpperCase('pt-BR') + p.slice(1)).join(' ');

  const ADULTO = ['branca', 'azul', 'roxa', 'marrom', 'preta'], INFANTIL = ['cinza', 'amarela', 'laranja', 'verde'];
  const NOMES = { BRANC: 'branca', PRET: 'preta', AZUL: 'azul', ROX: 'roxa', MARROM: 'marrom', CINZA: 'cinza', AMAREL: 'amarela', LARANJ: 'laranja', VERDE: 'verde' };
  // "FAIXA AZUL" → azul · "AMARELA/ PRETO" → amarela-preta · desconhecida → null
  function lerFaixa(t) {
    const cores = semAcento(t).replace(/\bFAIXA\b/, '').split(/[/-]/).map((p) => p.trim()).filter(Boolean)
      .map((p) => (Object.entries(NOMES).find(([k]) => p.startsWith(k)) || [])[1]);
    if (cores.length === 1) return cores[0] || null;
    return cores.length === 2 && INFANTIL.includes(cores[0]) && ['branca', 'preta'].includes(cores[1]) ? cores.join('-') : null;
  }
  const ehFaixaInfantil = (f) => INFANTIL.includes(String(f || '').split('-')[0]);

  function interpretar(linhas) {
    const alunos = [], avisos = [], vistos = {}; let secao = null;
    for (const { linha, celulas } of linhas) {
      const bruto = limpar(celulas[1]); if (!bruto) continue;
      const titulo = semAcento(bruto), faixaTxt = limpar(celulas[2]);
      if (/^(ADULTOS?|KIDS|INFANTIL)( GLADIUS)?$/.test(titulo) && (!faixaTxt || /^GRADUA/.test(semAcento(faixaTxt)))) {
        secao = { publico: titulo.startsWith('ADULTO') ? 'adulto' : 'infantil', unidade: titulo.includes('GLADIUS') ? 'gladius' : 'vp' };
        continue;
      }
      if (!secao) { avisos.push({ linha, texto: 'linha antes do primeiro título (ADULTO/KIDS): não importada' }); continue; }
      const obs = [...bruto.matchAll(/\(([^)]*)\)/g)].map((m) => limpar(m[1])).join('; ');
      const nome = nomeBonito(bruto.replace(/\([^)]*\)/g, ''));
      if (!nome) continue;
      const faixa = lerFaixa(faixaTxt), g = limpar(celulas[3]).match(/\d+/);
      const grau = g && +g[0] <= 10 ? +g[0] : null;
      if (!faixa) avisos.push({ linha, texto: `${nome}: faixa “${faixaTxt || 'vazia'}” não reconhecida` });
      if (grau === null) avisos.push({ linha, texto: `${nome}: grau vazio ou inválido` });
      // chave = identidade de origem: reimportar a planilha atualiza em vez de duplicar
      const base = `${secao.unidade}|${secao.publico}|${semAcento(nome)}`;
      vistos[base] = (vistos[base] || 0) + 1;
      if (vistos[base] > 1) avisos.push({ linha, texto: `${nome}: nome repetido na mesma turma, confira se é a mesma pessoa` });
      alunos.push({ chave: base + (vistos[base] > 1 ? '#' + vistos[base] : ''), nome, obs, faixa, grau, ...secao, linha });
    }
    // faixa adulta diferente das vizinhas (iguais entre si): pode ser erro de digitação
    alunos.forEach((a, i) => {
      const x = alunos[i - 1], y = alunos[i + 1];
      if (x && y && a.unidade === x.unidade && a.publico === x.publico && a.unidade === y.unidade && a.publico === y.publico
        && x.faixa === y.faixa && a.faixa !== x.faixa && ADULTO.includes(a.faixa) && ADULTO.includes(x.faixa)) {
        avisos.push({ linha: a.linha, texto: `${a.nome}: faixa ${a.faixa} no meio de faixas ${x.faixa}, confira` });
      }
    });
    return { alunos, avisos };
  }

  return { lerXlsx, interpretar, lerFaixa, ehFaixaInfantil, semAcento, limpar };
})();
