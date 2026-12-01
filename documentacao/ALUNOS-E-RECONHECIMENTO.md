# Alunos reais e reconhecimento pela foto: passo a passo

## Onde ficam os dados
O site e o repositório são **públicos**. Por isso, **nomes e rostos reais não são publicados**:
- A planilha é lida no próprio aparelho e não vai para a internet.
- Alunos, autorizações e rostos ficam salvos **só no aparelho** que importou a planilha.
- Quem abre o link sem importar continua vendo os alunos fictícios.
- Nas sugestões e nos relatórios de teste, os nomes cadastrados viram **[aluno]**. O texto que a pessoa digita não é alterado.

**Importante:** o painel do protótipo ainda não tem senha. Use um celular com bloqueio de tela, de preferência só o do professor.

## 1. Preparar o celular do professor (uma vez)
1. Abra https://wesleysimone.github.io/the-way-bjj/ e instale: **App do aluno › Instalar**. **No iPhone, instale antes de importar**: o app instalado e o Safari não dividem os dados.
2. Mande a planilha só para o professor, em particular, e salve no celular. **Não mande em grupos.**
3. Abra o **app instalado** › **Painel do professor › Alunos › Importar planilha**.
4. Confira os totais e os avisos e toque em **Importar neste aparelho**.

No iPhone é preciso ter o iOS 16.4 ou mais novo. No Android e no computador, use o Chrome ou o Edge atualizado.

### Formato da planilha (1ª aba)
| Coluna | O que tem |
|---|---|
| B | Nome |
| C | Faixa (`FAIXA AZUL`, `CINZA`, `AMARELA/ PRETO`…) |
| D | Grau (`2 GRAU`) |

As linhas de título separam as turmas: `ADULTO` e `KIDS` são de **Vicente Pires**; `ADULTO GLADIUS` e `KIDS GLADIUS` são da **Gladius**. A coluna A não é usada.

Importar de novo **atualiza a faixa e o grau, inclusive os corrigidos à mão no painel**, então corrija também na planilha. Nomes corrigidos, rostos e autorizações são mantidos. Quem não está na nova planilha **não** é apagado.

## 2. Pedir a autorização
O rosto usado para identificar alguém é um dado pessoal sensível (LGPD). Peça a autorização antes e guarde a resposta. **De menor de idade, quem autoriza é o responsável.** O texto final precisa ser revisado pela escola, de preferência com orientação jurídica. Sugestão:

> Oi! A THE WAY vai testar a presença pela foto da turma. Para isso, o sistema guarda números que representam o rosto, usados **só para marcar presença**. Participar é opcional: sem autorização, a presença é marcada à mão. Você pode pedir para apagar quando quiser.
> Responda com o nome completo do aluno e **"autorizo"** ou **"não autorizo"**. Se o aluno for menor, quem responde é o responsável, informando também o próprio nome.

Faça isso em conversa particular, não no grupo.

## 3. Primeira foto: ensinar quem é quem
1. **Painel › Hoje › Foto da turma**. Escolha **onde foi a aula**.
2. Toque em **Tirar agora** ou **Galeria / WhatsApp**. A foto em **HD** funciona melhor.
3. Cada rosto ganha um quadrado numerado. Toque num quadrado ou em **Identificar um por um**.
4. Veja o rosto ampliado, busque o nome e toque nele. A lista já vem filtrada pela unidade; se a pessoa treina em outra, toque em **Todas**.
5. Responda sobre a autorização:
   - **Sim, autorizou:** o rosto é guardado e pode ser reconhecido nas próximas fotos.
   - **Ainda não:** marca só a presença de hoje e não guarda o rosto.
6. O sistema passa para o próximo rosto. Também dá para escolher **Professor**, **Visitante**, **ignorar** ou **Pular**.
7. Errou? Toque no quadrado ou em **Trocar**. Antes de fechar a foto, isso também apaga o rosto e a autorização gravados por engano.
8. Toque em **Confirmar presença**. A foto e os nomes ficam em **Presenças & fotos**.

Cada rosto ensinado é salvo na hora. Se fechar antes de confirmar, os rostos continuam salvos, mas a **presença não é marcada**. Percebeu um erro depois de fechar? Em **Alunos**, toque no nome e use **Apagar rosto e autorização**.

## 4. Próximas fotos
| Cor | Significado | O que fazer |
|---|---|---|
| 🟩 Verde | Reconhecido | Conferir |
| 🟧 Laranja | Parecido, mas sem certeza ("É o Fulano?") | Confirmar ou escolher outra pessoa. Não conta sozinho |
| 🟨 Amarelo | Não reconhecido | Dizer quem é |
| 🟦 Azul | Professor | Não conta presença |
| ⬜ Cinza | Visitante ou ignorado | Não conta presença |

**Uma foto pode não bastar.** Luz, ângulo e rosto pequeno mudam o resultado. Ensine de novo quem aparecer em amarelo ou laranja: o sistema guarda até 8 exemplos por pessoa. **Sempre confira antes de confirmar**, inclusive os verdes, com atenção a crianças e parentes parecidos. Os limites de certeza são iniciais e precisam ser ajustados com fotos de aulas diferentes.

Para reforçar alguém, vá em **Alunos**, toque no nome e use **Cadastrar rosto pela câmera** (3 poses).

## 5. Cópia de segurança e outro aparelho
- Depois de ensinar os rostos, use **Alunos › Salvar cópia**. Limpar os dados do navegador ou remover o app pode apagar tudo.
- No outro aparelho, use **Restaurar cópia**. Ela **substitui** o cadastro que estiver lá; os dois aparelhos **não ficam sincronizados**. Use um só como principal.
- A cópia tem nomes e biometria, **sem senha**. Guarde em local protegido e nunca mande em grupos.
- A cópia **não inclui** as fotos nem o histórico de presenças.

## 6. E o app dos alunos?
**Por enquanto, o aluno não precisa cadastrar o rosto no app.** O cadastro feito no celular dele ficaria só lá e não chegaria ao professor.

Para o aluno se cadastrar sozinho e o professor receber, falta:
1. a hospedagem com PHP + MySQL;
2. login do professor, do aluno e do responsável;
3. uma API protegida para alunos, rostos e presenças, com autorização e exclusão;
4. convite para cada aluno entrar no próprio cadastro.

O código da equipe de testes **não** serve como login para esses dados.

## 7. Banco MySQL
- `servidor/alunos-tabelas.sql`: estrutura das tabelas, sem dados pessoais.
- `dados-privados/alunos-dados.sql`: a carga dos alunos. Fica só no computador do Wesley.

No Workbench, selecione o banco e rode **primeiro** as tabelas e **depois** os dados. No final aparece a contagem por unidade e turma. Para gerar de novo:
```bash
node servidor/gerar-sql-alunos.mjs "C:/caminho/planilha.xlsx"
```
Rodar a carga de novo atualiza faixa e grau sem duplicar. **O site ainda não lê essas tabelas**; hoje ele usa o cadastro salvo no aparelho. Os scripts ainda não foram testados num MySQL de verdade.

## Limites desta versão
- As presenças ficam no histórico do aparelho e **ainda não contam aulas para a graduação**. A planilha não informa quantas aulas cada aluno já fez.
- O Financeiro fica vazio com alunos reais, para não mostrar mensalidade inventada.
- Quem não aparece na foto não vira falta, porque ainda não há agendamento real. Se alguém treinou e não saiu na foto, ainda não dá para marcar a presença dessa pessoa à mão.
