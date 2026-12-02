const express = require('express');
const router = express.Router();
const pool = require('../db');
const { dataHoraBR } = require('../utils/date');

const TIPOS = ['Lancha', 'Voadeira', 'Barco regional', 'Balsa', 'Catraia', 'Navio', 'Outro'];

function formatar(r) {
    return {
        id: r.id, nome: r.nome, tipo: r.tipo, tamanhoM: r.tamanho_m,
        responsavel: r.responsavel, dataCadastro: dataHoraBR(r.data_cadastro),
        atracada: r.atracada === true
    };
}

// Valida e normaliza o corpo; devolve { erro } ou { dados }
function validar(body) {
    const nome = String(body.nome || '').trim();
    const tipo = String(body.tipo || '').trim();
    const tamanhoM = Number(body.tamanhoM);
    const responsavel = String(body.responsavel || '').trim() || null;
    if (!nome || !tipo || !body.tamanhoM) return { erro: 'Nome, tipo e tamanho são obrigatórios.' };
    if (nome.length > 100) return { erro: 'O nome pode ter no máximo 100 caracteres.' };
    if (!TIPOS.includes(tipo)) return { erro: 'Tipo de embarcação inválido.' };
    if (!Number.isInteger(tamanhoM) || tamanhoM < 1) return { erro: 'O tamanho deve ser um número inteiro de metros (mínimo 1).' };
    if (responsavel && responsavel.length > 100) return { erro: 'O responsável pode ter no máximo 100 caracteres.' };
    return { dados: { nome, tipo, tamanhoM, responsavel } };
}

const SELECT = `SELECT e.*, EXISTS (SELECT 1 FROM atracacoes a WHERE a.embarcacao_id = e.id AND a.data_saida IS NULL) AS atracada
                  FROM embarcacoes e`;

// GET /api/embarcacoes?busca=
router.get('/', async (req, res) => {
    try {
        const busca = String(req.query.busca || '').trim();
        const { rows } = busca
            ? await pool.query(`${SELECT} WHERE e.nome ILIKE $1 OR e.responsavel ILIKE $1 ORDER BY e.nome`, ['%' + busca + '%'])
            : await pool.query(`${SELECT} ORDER BY e.nome`);
        res.json(rows.map(formatar));
    } catch (err) {
        res.status(500).json({ erro: err.message });
    }
});

// POST /api/embarcacoes
router.post('/', async (req, res) => {
    try {
        const { erro, dados } = validar(req.body);
        if (erro) return res.status(400).json({ erro });
        const { rows } = await pool.query(
            `INSERT INTO embarcacoes (nome, tipo, tamanho_m, responsavel) VALUES ($1, $2, $3, $4) RETURNING *`,
            [dados.nome, dados.tipo, dados.tamanhoM, dados.responsavel]
        );
        res.status(201).json(formatar(rows[0]));
    } catch (err) {
        if (err.code === '23505') return res.status(409).json({ erro: 'Já existe uma embarcação com esse nome.' });
        res.status(500).json({ erro: err.message });
    }
});

// PUT /api/embarcacoes/:id
router.put('/:id', async (req, res) => {
    try {
        const { erro, dados } = validar(req.body);
        if (erro) return res.status(400).json({ erro });
        const { rows } = await pool.query(
            `UPDATE embarcacoes SET nome = $1, tipo = $2, tamanho_m = $3, responsavel = $4 WHERE id = $5 RETURNING *`,
            [dados.nome, dados.tipo, dados.tamanhoM, dados.responsavel, req.params.id]
        );
        if (rows.length === 0) return res.status(404).json({ erro: 'Embarcação não encontrada.' });
        res.json(formatar(rows[0]));
    } catch (err) {
        if (err.code === '23505') return res.status(409).json({ erro: 'Já existe uma embarcação com esse nome.' });
        if (err.code === '22P02') return res.status(400).json({ erro: 'Identificador inválido.' });
        res.status(500).json({ erro: err.message });
    }
});

// DELETE /api/embarcacoes/:id (só se nunca atracou; o histórico é preservado)
router.delete('/:id', async (req, res) => {
    try {
        const { rowCount } = await pool.query('DELETE FROM embarcacoes WHERE id = $1', [req.params.id]);
        if (rowCount === 0) return res.status(404).json({ erro: 'Embarcação não encontrada.' });
        res.json({ ok: true });
    } catch (err) {
        if (err.code === '23503') {
            return res.status(409).json({ erro: 'Esta embarcação tem registros no histórico e não pode ser excluída.' });
        }
        if (err.code === '22P02') return res.status(400).json({ erro: 'Identificador inválido.' });
        res.status(500).json({ erro: err.message });
    }
});

module.exports = router;
module.exports.TIPOS = TIPOS;
