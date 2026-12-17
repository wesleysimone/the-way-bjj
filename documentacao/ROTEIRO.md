# Roteiro do projeto

## Decisões tomadas

- **PWA própria** (não app de loja, não continuar no BJJ Control). Motivos: sem taxa de loja, uma base de código, atualização instantânea, marca própria.
- **Cores do logo prevalecem:** azul-petróleo `#224B66`, creme `#F4F0E4`, preto `#0B0F13`.
- Site, app do aluno e painel do professor são **um único sistema**.
- **Valores (17/12/2026):** o site mostra só o plano anual **R$ 157,90/mês**, filho de aluno **R$ 100/mês** e plano família (a definir). Mensal, trimestral e semestral existem, mas são explicados no atendimento (o site só cita). Antes: adulto R$ 150 (regra exata do desconto a confirmar). Pagamento: **Pix** por enquanto. Outras formas (cartão, boleto, recorrência) **a definir**.
- **Presença:** agendamento + **foto da turma com reconhecimento facial** (ver [RECONHECIMENTO-FACIAL.md](RECONHECIMENTO-FACIAL.md)), com QR/toque manual como alternativa.

## Fases

| Fase | Entrega | Status |
|---|---|---|
| 0 | Protótipo navegável para o professor aprovar | ✅ publicado (v0.1.0) |
| 0.2 | Valores 150/100, “Como chegar” no Maps, sugestões com marcação na tela, reconhecimento facial | ✅ publicado (v0.2.0) |
| 0.3 | Presença pela foto independente de agendamento (faltas, “veio sem agendar”, professor, visitante), detecção em pedaços (24/24 na foto real), foto vinda do WhatsApp/galeria, mostrar/esconder valores no site, mensagem com decisões para o professor | ✅ publicado (v0.3.0) |
| 0.4 | Logo oficial em alta (ícones e site com as cores exatas), listas de sugestões (salvar, finalizar e enviar, histórico), histórico de fotos da turma e presenças, painel 🧪 Testes com registro de erros | ✅ publicado (v0.4.0) |
| 0.5 | Central de sugestões colaborativa (nº, solicitante, situação, apoio contra duplicidade, envio, aprovação, travas) + base compartilhada Supabase pronta (falta criar o projeto) + teste automático (28–30 casos, visual, sem alterar dados) + teste manual acompanhado com relatório | ✅ publicado (v0.5.0) |
| 0.5.1 | Base compartilhada trocada para **MySQL + PHP** (sem mensalidade extra; roda em HostGator/Hostinger). API testada (39/39) e site ligado a ela | ✅ publicado (v0.5.1) |
| 0.5.2 | Correções achadas na verificação: janelas da central de sugestões ficavam atrás dela (Enviar e Administrador não respondiam); confirmações agora são do próprio app (a do navegador some no app instalado); WhatsApp abre no toque; instruções de instalar no computador; teste automático do Enviar (29/29) | ✅ publicado (v0.5.2) |
| 0.6.0 | Hammer retirada. Importação da planilha de alunos no aparelho (sem publicar nomes), por unidade e turma, com faixas infantis mistas. Foto da turma com quadrados e “Quem é?”, autorização por aluno e confirmação quando há dúvida. Cópia de segurança e carga para MySQL | ✅ publicado (v0.6.0) |
| 0.7.0 | Sugestões da equipe de testes: grade real de Vicente Pires e Gladius (aberto/fechado, turma feminina), Vicente Pires na Rua 3, planos anual/mensal/família/filho, seção Modalidades com Muay Thai | ✅ publicado (v0.7.0) |
| 0.8.0 | Retorno da equipe: só o plano anual com valor (mensal, trimestral e semestral citados), treino das 12:00 como “Só convidados” (marrom e preta, o agente não marca experimental), Gladius fora do site e da grade, grade só com os dias que têm aula | ✅ publicado (v0.8.0) |
| 0.8.1 | Equipe real no site (2 professores faixa preta e 2 instrutoras faixa roxa, com grau e função; fotos a receber) e dúvida “criança a partir de 6 anos” | ✅ publicado (v0.8.1) |
| 0.9.0 | Assistente de agendamento refeito: pergunta o dia (atalhos + calendário), depois o horário, o WhatsApp e pede confirmação antes de agendar; não aceita resposta que não entendeu; explica treino só para convidados; criança a partir de 6 anos; pula feriados; responde dúvidas no meio do agendamento | ✅ publicado (v0.9.0) |
| 1 | Ajustes do protótipo com as sugestões do professor | ⏳ aguardando feedback |
| 2 | MVP real: login, grade/agenda, check-in QR, graduação, painel, Pix com baixa manual no painel | — |
| 3 | Pix automático (gateway + webhook) + lembretes | — |
| 4 | Agente de IA: chat do site → WhatsApp oficial → Instagram | — |
| 5 | Ranking, galeria, loja, migração dos dados do BJJ Control | — |

## Stack sugerida para o sistema real

- **Next.js** (site + PWA) hospedado na Vercel (plano pago para uso comercial) ou na Cloudflare.
- **Hospedagem com PHP + MySQL** (HostGator ou Hostinger): site, API em PHP e banco MySQL, sem mensalidade extra além do plano. Decisão do Wesley de 17/11/2026: nada de Supabase.
- **Gateway Pix:** Asaas / Mercado Pago / Efí (comparar taxas).
- **WhatsApp Business Platform** (oficial) + **Claude (Anthropic)** para o agente.

## Pendente com o Wesley

- [ ] Conferir a linha 18 da planilha (faixa diferente das vizinhas) e completar os nomes que só têm o primeiro nome
- [ ] Testar o reconhecimento com fotos de aulas diferentes e ajustar `CERTEZA`, `MARGEM` e `LIMIAR` em `prototipo/js/rosto.js`
- [ ] Grade real de segunda, quarta e sábado (os horários de exemplo eram todos da Hammer)
- [ ] Contratar a hospedagem (HostGator ou Hostinger), criar o banco MySQL e subir a pasta `servidor/` (documentacao/BASE-MYSQL.md) para a lista de sugestões ficar compartilhada
- [ ] Definir os códigos da equipe e do administrador

## A confirmar com o professor

- [ ] Número da Rua 3 em Vicente Pires
- [ ] Plano família (valor e regra), horários do Muay Thai, Samambaia já funciona?
- [ ] Fotos de medalhas e competidores (#004); nome, foto e currículo de professores e instrutores (#006)
- [ ] Grade real de cada unidade (a do protótipo é exemplo)
- [ ] Preços: confirmar regra do filho (R$ 100) e definir infantil sem responsável, matrícula, avulsa
- [ ] Formas de pagamento além do Pix
- [x] Foto real de fim de aula testada (24/24 rostos)
- [ ] Consentimento LGPD para biometria (texto final) e uso de fotos de menores
- [ ] Regras de graduação (aulas por grau em cada faixa, tempo mínimo)
- [ ] Nomes, fotos e textos dos professores; história da escola
- [ ] Número de WhatsApp que será da escola (para a API oficial)
- [ ] Quantos alunos tem hoje e quanto paga no BJJ Control
- [ ] Se dá para exportar os dados do BJJ Control
- [ ] Idade mínima no infantil
- [x] Logo em alta resolução recebido (Logo Azul.jpeg, 1196×1600). Se houver vetor (PDF/AI/SVG), melhor ainda para impressão
- [ ] Domínio (ex.: thewaybjj.com.br)
