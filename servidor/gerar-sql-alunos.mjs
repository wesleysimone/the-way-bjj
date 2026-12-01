/* Transforma a planilha de alunos no SQL de carga do MySQL.
 * O resultado tem dados pessoais: fica em dados-privados/ (fora do GitHub e fora do site).
 *
 *   node servidor/gerar-sql-alunos.mjs "C:/caminho/planilha.xlsx"
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import '../prototipo/js/planilha.js'; // mesmo leitor usado no painel

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const origem = process.argv[2];
if (!origem) { console.error('Informe o caminho da planilha .xlsx'); process.exit(1); }

const b = readFileSync(origem);
const { alunos, avisos } = globalThis.Planilha.interpretar(await globalThis.Planilha.lerXlsx(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)));
if (!alunos.length) { console.error('Nenhum aluno encontrado na planilha'); process.exit(1); }

const t = (v) => (v === null || v === undefined ? 'NULL' : `'${String(v).replace(/\\/g, '\\\\').replace(/'/g, "''")}'`);
const linhas = alunos.map((a) => `  (${t(a.chave)}, ${t(a.nome)}, ${t(a.unidade)}, ${t(a.publico)}, ${t(a.faixa)}, ${a.grau ?? 'NULL'}, ${t(a.obs)})`);
const sql = `-- DADOS PESSOAIS: não publicar nem enviar em grupos. ${alunos.length} alunos.
-- Rode depois de servidor/alunos-tabelas.sql, com o banco selecionado.
-- Pode rodar de novo: atualiza faixa e grau, sem duplicar e sem mexer em nome ou autorização.
SET NAMES utf8mb4;
START TRANSACTION;
INSERT INTO tw_alunos (chave, nome, unidade, publico, faixa, grau, observacao) VALUES
${linhas.join(',\n')}
ON DUPLICATE KEY UPDATE faixa = VALUES(faixa), grau = VALUES(grau);
COMMIT;

-- Conferência:
SELECT unidade, publico, COUNT(*) AS alunos FROM tw_alunos GROUP BY unidade, publico;
`;
mkdirSync(join(raiz, 'dados-privados'), { recursive: true });
writeFileSync(join(raiz, 'dados-privados', 'alunos-dados.sql'), sql, 'utf8');
console.log(`${alunos.length} alunos → dados-privados/alunos-dados.sql · ${avisos.length} aviso(s)`);
avisos.forEach((a) => console.log(`  linha ${a.linha}: ${a.texto}`));
