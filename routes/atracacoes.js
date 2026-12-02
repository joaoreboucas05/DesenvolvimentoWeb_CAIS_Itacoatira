const express = require('express');
const router = express.Router();
const pool = require('../db');
const { dataHoraBR } = require('../utils/date');
const { TIPOS } = require('./embarcacoes');
const { ORDEM_FILA, listarAtuais, obterResumo } = require('../utils/cais');

class ErroNegocio extends Error {
    constructor(status, mensagem, extra = {}) { super(mensagem); this.status = status; this.extra = extra; }
}

// GET /api/atracacoes/atuais — embarcações atracadas agora + espaço livre
router.get('/atuais', async (req, res) => {
    try {
        const { atuais, ...resto } = await obterResumo();
        res.json({ ...resto, atracadas: atuais });
    } catch (err) {
        res.status(500).json({ erro: err.message });
    }
});

// GET /api/atracacoes/buscar?nome=  — posição na fila (busca parcial, sem diferenciar maiúsculas)
router.get('/buscar', async (req, res) => {
    try {
        const nome = String(req.query.nome || '').trim().toLowerCase();
        const atuais = await listarAtuais();
        res.json(nome ? atuais.filter(a => a.nome.toLowerCase().includes(nome)) : atuais);
    } catch (err) {
        res.status(500).json({ erro: err.message });
    }
});

// GET /api/atracacoes/exportar — baixa a lista atual em CSV
router.get('/exportar', async (req, res) => {
    try {
        const atuais = await listarAtuais();
        const aspas = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
        const linhas = [['Posição', 'Embarcação', 'Tipo', 'Tamanho (m)', 'Emergência', 'Atracou em'].join(';')];
        for (const a of atuais) {
            linhas.push([a.posicao, aspas(a.nome), aspas(a.tipo), a.tamanhoM, a.prioridade ? 'Sim' : 'Não', aspas(a.dataEntrada)].join(';'));
        }
        res.set('Content-Type', 'text/csv; charset=utf-8');
        res.set('Content-Disposition', 'attachment; filename="embarcacoes-atracadas.csv"');
        res.send('﻿' + linhas.join('\r\n'));
    } catch (err) {
        res.status(500).json({ erro: err.message });
    }
});

// GET /api/atracacoes/historico?busca=&situacao=&de=&ate=&pagina=&limite=
router.get('/historico', async (req, res) => {
    try {
        const { busca = '', situacao = 'todas', de = '', ate = '' } = req.query;
        const limite = Math.min(Math.max(parseInt(req.query.limite, 10) || 20, 1), 100);
        const pagina = Math.max(parseInt(req.query.pagina, 10) || 1, 1);
        const formatoData = /^\d{4}-\d{2}-\d{2}$/;

        const filtros = [];
        const params = [];
        if (String(busca).trim()) {
            params.push('%' + String(busca).trim() + '%');
            filtros.push(`e.nome ILIKE $${params.length}`);
        }
        if (situacao === 'atracada') filtros.push('a.data_saida IS NULL');
        if (situacao === 'desembarcada') filtros.push('a.data_saida IS NOT NULL');
        if (de) {
            if (!formatoData.test(de)) return res.status(400).json({ erro: 'Data inicial inválida.' });
            params.push(de);
            filtros.push(`a.data_entrada >= ($${params.length}::date)::timestamp AT TIME ZONE 'America/Manaus'`);
        }
        if (ate) {
            if (!formatoData.test(ate)) return res.status(400).json({ erro: 'Data final inválida.' });
            params.push(ate);
            filtros.push(`a.data_entrada < (($${params.length}::date + 1))::timestamp AT TIME ZONE 'America/Manaus'`);
        }
        const where = filtros.length ? 'WHERE ' + filtros.join(' AND ') : '';

        const total = (await pool.query(
            `SELECT COUNT(*)::int AS total FROM atracacoes a JOIN embarcacoes e ON e.id = a.embarcacao_id ${where}`, params
        )).rows[0].total;

        const { rows } = await pool.query(
            `SELECT a.id, a.tamanho_m, a.prioridade, a.data_entrada, a.data_saida, a.observacao,
                    e.nome, e.tipo, fe.nome AS entrada_por, fs.nome AS saida_por,
                    (EXTRACT(EPOCH FROM (COALESCE(a.data_saida, NOW()) - a.data_entrada)) / 60)::int AS permanencia_min
               FROM atracacoes a
               JOIN embarcacoes e ON e.id = a.embarcacao_id
               JOIN funcionarios fe ON fe.id = a.funcionario_entrada_id
               LEFT JOIN funcionarios fs ON fs.id = a.funcionario_saida_id
               ${where}
              ORDER BY a.data_entrada DESC, a.id DESC
              LIMIT ${limite} OFFSET ${(pagina - 1) * limite}`, params
        );
        res.json({
            total, pagina, limite,
            itens: rows.map(r => ({
                id: r.id, nome: r.nome, tipo: r.tipo, tamanhoM: r.tamanho_m, prioridade: r.prioridade,
                dataEntrada: dataHoraBR(r.data_entrada), dataSaida: r.data_saida ? dataHoraBR(r.data_saida) : null,
                permanenciaMin: r.permanencia_min, atracadaPor: r.entrada_por, desembarcadaPor: r.saida_por,
                observacao: r.observacao
            }))
        });
    } catch (err) {
        res.status(500).json({ erro: err.message });
    }
});

// POST /api/atracacoes — atraca uma embarcação (já cadastrada ou nova)
// body: { embarcacaoId } ou { nome, tipo, tamanhoM, responsavel }, mais { prioridade, liberarEspaco, observacao }
router.post('/', async (req, res) => {
    const client = await pool.connect();
    try {
        const prioridade = req.body.prioridade === true;
        const liberarEspaco = req.body.liberarEspaco === true;
        const observacao = String(req.body.observacao || '').trim().slice(0, 255) || null;
        const funcionarioId = req.funcionario.id;

        await client.query('BEGIN');
        // Trava o cais para que duas atracações simultâneas não estourem a capacidade
        const cais = (await client.query('SELECT capacidade_m FROM cais WHERE id = 1 FOR UPDATE')).rows[0];

        // 1) Identifica a embarcação
        let barco;
        if (req.body.embarcacaoId) {
            barco = (await client.query('SELECT * FROM embarcacoes WHERE id = $1', [req.body.embarcacaoId])).rows[0];
            if (!barco) throw new ErroNegocio(404, 'Embarcação não encontrada.');
        } else {
            const nome = String(req.body.nome || '').trim();
            const tipo = String(req.body.tipo || '').trim();
            const tamanhoM = Number(req.body.tamanhoM);
            if (!nome || !tipo || !req.body.tamanhoM) throw new ErroNegocio(400, 'Informe nome, tipo e tamanho da embarcação.');
            if (nome.length > 100) throw new ErroNegocio(400, 'O nome pode ter no máximo 100 caracteres.');
            if (!TIPOS.includes(tipo)) throw new ErroNegocio(400, 'Tipo de embarcação inválido.');
            if (!Number.isInteger(tamanhoM) || tamanhoM < 1) throw new ErroNegocio(400, 'O tamanho deve ser um número inteiro de metros.');
            barco = (await client.query('SELECT * FROM embarcacoes WHERE LOWER(nome) = LOWER($1)', [nome])).rows[0];
            if (!barco) {
                barco = (await client.query(
                    'INSERT INTO embarcacoes (nome, tipo, tamanho_m, responsavel) VALUES ($1, $2, $3, $4) RETURNING *',
                    [nome, tipo, tamanhoM, String(req.body.responsavel || '').trim() || null]
                )).rows[0];
            }
        }

        // 2) Regras de negócio
        const jaAtracada = await client.query(
            'SELECT 1 FROM atracacoes WHERE embarcacao_id = $1 AND data_saida IS NULL', [barco.id]);
        if (jaAtracada.rowCount > 0) throw new ErroNegocio(409, `"${barco.nome}" já está atracada.`);
        if (barco.tamanho_m > cais.capacidade_m) {
            throw new ErroNegocio(409, `"${barco.nome}" (${barco.tamanho_m} m) é maior que o cais inteiro (${cais.capacidade_m} m).`);
        }

        const calcularLivre = async () => cais.capacidade_m - (await client.query(
            'SELECT COALESCE(SUM(tamanho_m), 0)::int AS s FROM atracacoes WHERE data_saida IS NULL')).rows[0].s;
        let livre = await calcularLivre();

        // 3) Sem espaço: embarcação comum é recusada; emergência pode liberar vaga se o funcionário confirmar
        const desembarcadasAuto = [];
        if (barco.tamanho_m > livre) {
            if (!(prioridade && liberarEspaco)) {
                throw new ErroNegocio(409,
                    `Essa embarcação excede o espaço livre (${livre} m livres, ${barco.tamanho_m} m necessários).`,
                    { livreM: livre, necessarioM: barco.tamanho_m, podeLiberar: prioridade });
            }
            // Libera vaga desembarcando as mais antigas, comuns primeiro e emergências por último
            while (barco.tamanho_m > livre) {
                const alvo = (await client.query(
                    `SELECT a.id, e.nome FROM atracacoes a JOIN embarcacoes e ON e.id = a.embarcacao_id
                      WHERE a.data_saida IS NULL ORDER BY a.prioridade ASC, a.data_entrada ASC, a.id ASC LIMIT 1`)).rows[0];
                if (!alvo) break;
                await client.query(
                    `UPDATE atracacoes SET data_saida = NOW(), funcionario_saida_id = $1,
                            observacao = COALESCE(observacao || ' | ', '') || $2 WHERE id = $3`,
                    [funcionarioId, `Desembarque automático para vaga de emergência (${barco.nome})`.slice(0, 120), alvo.id]);
                desembarcadasAuto.push(alvo.nome);
                livre = await calcularLivre();
            }
        }

        // 4) Registra a atracação
        const nova = (await client.query(
            `INSERT INTO atracacoes (embarcacao_id, tamanho_m, prioridade, funcionario_entrada_id, observacao)
             VALUES ($1, $2, $3, $4, $5) RETURNING id`,
            [barco.id, barco.tamanho_m, prioridade, funcionarioId, observacao])).rows[0];
        await client.query('COMMIT');

        const resumo = await obterResumo();
        res.status(201).json({
            id: nova.id, nome: barco.nome, livreM: resumo.livreM,
            posicao: resumo.atuais.find(a => a.id === nova.id).posicao,
            desembarcadasAuto
        });
    } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        if (err instanceof ErroNegocio) return res.status(err.status).json({ erro: err.message, ...err.extra });
        if (err.code === '23505') return res.status(409).json({ erro: 'Essa embarcação já está atracada.' });
        if (err.code === '22P02') return res.status(400).json({ erro: 'Identificador inválido.' });
        res.status(500).json({ erro: err.message });
    } finally {
        client.release();
    }
});

// PUT /api/atracacoes/:id/desembarque — registra a saída
router.put('/:id/desembarque', async (req, res) => {
    try {
        const { rows } = await pool.query(
            `UPDATE atracacoes SET data_saida = NOW(), funcionario_saida_id = $1
              WHERE id = $2 AND data_saida IS NULL RETURNING id, embarcacao_id`,
            [req.funcionario.id, req.params.id]);
        if (rows.length === 0) {
            return res.status(404).json({ erro: 'Atracação não encontrada ou embarcação já desembarcou.' });
        }
        const nome = (await pool.query('SELECT nome FROM embarcacoes WHERE id = $1', [rows[0].embarcacao_id])).rows[0].nome;
        const resumo = await obterResumo();
        res.json({ ok: true, nome, livreM: resumo.livreM });
    } catch (err) {
        if (err.code === '22P02') return res.status(400).json({ erro: 'Identificador inválido.' });
        res.status(500).json({ erro: err.message });
    }
});

// PUT /api/atracacoes/:id/observacao — corrige a observação do registro
router.put('/:id/observacao', async (req, res) => {
    try {
        const observacao = String(req.body.observacao || '').trim().slice(0, 255) || null;
        const { rowCount } = await pool.query('UPDATE atracacoes SET observacao = $1 WHERE id = $2', [observacao, req.params.id]);
        if (rowCount === 0) return res.status(404).json({ erro: 'Registro não encontrado.' });
        res.json({ ok: true });
    } catch (err) {
        if (err.code === '22P02') return res.status(400).json({ erro: 'Identificador inválido.' });
        res.status(500).json({ erro: err.message });
    }
});

module.exports = router;
