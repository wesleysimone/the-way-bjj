-- THE WAY: tabelas de alunos, rostos e presenças (só a ESTRUTURA, sem dados pessoais).
-- 1) Selecione o banco (no PC: USE theway;) e rode este arquivo no Workbench ou phpMyAdmin.
-- 2) Depois rode dados-privados/alunos-dados.sql (gerado por servidor/gerar-sql-alunos.mjs; NÃO vai para o GitHub).
-- Ainda não existe API para estas tabelas: ela precisa de login de verdade do professor.
-- O código da equipe de testes NÃO pode dar acesso a alunos e biometria.

CREATE TABLE IF NOT EXISTS tw_alunos (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  chave        VARCHAR(190) NOT NULL,               -- identidade na planilha (reimportar atualiza, não duplica)
  nome         VARCHAR(120) NOT NULL,
  unidade      VARCHAR(20)  NOT NULL,               -- 'vp' ou 'gladius'
  publico      VARCHAR(10)  NOT NULL,               -- 'adulto' ou 'infantil'
  faixa        VARCHAR(20)  NULL,                   -- ex.: 'azul', 'amarela-preta'
  grau         TINYINT UNSIGNED NULL,
  observacao   VARCHAR(255) NOT NULL DEFAULT '',
  rosto_autorizado_em DATETIME NULL,                -- LGPD: sem data, não guardar rosto
  ativo        TINYINT(1)   NOT NULL DEFAULT 1,
  UNIQUE KEY uk_tw_alunos_chave (chave)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tw_rostos (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  aluno_id    BIGINT UNSIGNED NOT NULL,
  descritor   TEXT     NOT NULL,                    -- JSON com 128 números (não é a foto)
  criado_em   DATETIME NOT NULL,
  CONSTRAINT fk_tw_rostos_aluno FOREIGN KEY (aluno_id) REFERENCES tw_alunos (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tw_presencas (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  aluno_id    BIGINT UNSIGNED NOT NULL,
  unidade     VARCHAR(20) NOT NULL,
  aula_em     DATETIME    NOT NULL,
  origem      VARCHAR(20) NOT NULL,                 -- 'foto', 'manual' ou 'qr'
  UNIQUE KEY uk_tw_presenca (aluno_id, unidade, aula_em),
  CONSTRAINT fk_tw_presencas_aluno FOREIGN KEY (aluno_id) REFERENCES tw_alunos (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
