-- Cais de Itacoatiara — esquema do banco (PostgreSQL)
-- Executar com: npm run db:init   (ou psql -f db/schema.sql)

CREATE TABLE IF NOT EXISTS cais (
    id            SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),   -- existe um único cais
    nome          VARCHAR(120) NOT NULL,
    capacidade_m  INTEGER      NOT NULL CHECK (capacidade_m > 0)
);

INSERT INTO cais (id, nome, capacidade_m)
VALUES (1, 'Cais de Itacoatiara', 200)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS funcionarios (
    id             SERIAL PRIMARY KEY,
    nome           VARCHAR(120) NOT NULL,
    usuario        VARCHAR(40)  NOT NULL UNIQUE,
    senha_hash     TEXT         NOT NULL,
    perfil         VARCHAR(12)  NOT NULL DEFAULT 'funcionario'
                   CHECK (perfil IN ('admin', 'funcionario')),
    ativo          BOOLEAN      NOT NULL DEFAULT TRUE,
    data_cadastro  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS embarcacoes (
    id             SERIAL PRIMARY KEY,
    nome           VARCHAR(100) NOT NULL,
    tipo           VARCHAR(30)  NOT NULL,
    tamanho_m      INTEGER      NOT NULL CHECK (tamanho_m > 0),
    responsavel    VARCHAR(100),
    data_cadastro  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_embarcacoes_nome ON embarcacoes (LOWER(nome));

-- Cada linha é uma passagem da embarcação pelo cais.
-- data_saida NULL = está atracada agora; preenchida = já desembarcou (histórico).
CREATE TABLE IF NOT EXISTS atracacoes (
    id                      SERIAL PRIMARY KEY,
    embarcacao_id           INTEGER     NOT NULL REFERENCES embarcacoes(id) ON DELETE RESTRICT,
    tamanho_m               INTEGER     NOT NULL CHECK (tamanho_m > 0),   -- comprimento no momento da atracação
    prioridade              BOOLEAN     NOT NULL DEFAULT FALSE,           -- embarcação de emergência
    data_entrada            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    data_saida              TIMESTAMPTZ,
    funcionario_entrada_id  INTEGER     NOT NULL REFERENCES funcionarios(id),
    funcionario_saida_id    INTEGER     REFERENCES funcionarios(id),
    observacao              VARCHAR(255),
    CHECK (data_saida IS NULL OR data_saida >= data_entrada)
);
-- Uma embarcação só pode ter uma atracação em aberto por vez
CREATE UNIQUE INDEX IF NOT EXISTS ux_atracacao_aberta ON atracacoes (embarcacao_id) WHERE data_saida IS NULL;
CREATE INDEX IF NOT EXISTS ix_atracacoes_entrada ON atracacoes (data_entrada DESC);
