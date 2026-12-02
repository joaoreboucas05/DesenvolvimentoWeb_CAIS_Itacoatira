const pool = require('../db');
const { dataHoraBR } = require('./date');

// Fila do cais: emergências primeiro, depois por ordem de chegada.
const ORDEM_FILA = 'a.prioridade DESC, a.data_entrada ASC, a.id ASC';

function formatarAtracacao(r, posicao) {
    return {
        id: r.id,
        posicao,
        embarcacaoId: r.embarcacao_id,
        nome: r.nome,
        tipo: r.tipo,
        responsavel: r.responsavel,
        tamanhoM: r.tamanho_m,
        prioridade: r.prioridade,
        dataEntrada: dataHoraBR(r.data_entrada),
        observacao: r.observacao
    };
}

// Embarcações atracadas agora, já na ordem da fila
async function listarAtuais(db = pool) {
    const { rows } = await db.query(
        `SELECT a.id, a.embarcacao_id, a.tamanho_m, a.prioridade, a.data_entrada, a.observacao,
                e.nome, e.tipo, e.responsavel
           FROM atracacoes a
           JOIN embarcacoes e ON e.id = a.embarcacao_id
          WHERE a.data_saida IS NULL
          ORDER BY ${ORDEM_FILA}`
    );
    return rows.map((r, i) => formatarAtracacao(r, i + 1));
}

async function obterResumo(db = pool) {
    const { rows } = await db.query('SELECT nome, capacidade_m FROM cais WHERE id = 1');
    const atuais = await listarAtuais(db);
    const ocupadoM = atuais.reduce((soma, a) => soma + a.tamanhoM, 0);
    return {
        nome: rows[0].nome,
        capacidadeM: rows[0].capacidade_m,
        ocupadoM,
        livreM: rows[0].capacidade_m - ocupadoM,
        atuais
    };
}

module.exports = { ORDEM_FILA, formatarAtracacao, listarAtuais, obterResumo };
