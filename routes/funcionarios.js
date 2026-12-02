const express = require('express');
const router = express.Router();
const pool = require('../db');
const { gerarHash } = require('../utils/senha');
const { dataHoraBR } = require('../utils/date');
const { encerrarSessoesDoFuncionario } = require('../middleware/auth');

// Todas as rotas daqui exigem login + perfil admin (ver server.js)

function formatar(r) {
    return { id: r.id, nome: r.nome, usuario: r.usuario, perfil: r.perfil, ativo: r.ativo, dataCadastro: dataHoraBR(r.data_cadastro) };
}

function validar(body, criando) {
    const nome = String(body.nome || '').trim();
    const usuario = String(body.usuario || '').trim().toLowerCase();
    const senha = String(body.senha || '');
    const perfil = body.perfil === 'admin' ? 'admin' : 'funcionario';
    const ativo = body.ativo !== false;
    if (!nome || !usuario) return { erro: 'Nome e usuário são obrigatórios.' };
    if (!/^[a-z0-9._-]{3,40}$/.test(usuario)) return { erro: 'O usuário deve ter de 3 a 40 caracteres: letras minúsculas, números, ponto, hífen ou sublinhado.' };
    if (criando && !senha) return { erro: 'Defina uma senha.' };
    if (senha && senha.length < 6) return { erro: 'A senha deve ter pelo menos 6 caracteres.' };
    return { dados: { nome, usuario, senha, perfil, ativo } };
}

// Garante que sempre sobre ao menos um administrador ativo
async function restaAdmin(idIgnorado) {
    const { rows } = await pool.query(
        `SELECT COUNT(*)::int AS n FROM funcionarios WHERE perfil = 'admin' AND ativo = TRUE AND id <> $1`, [idIgnorado]);
    return rows[0].n > 0;
}

// GET /api/funcionarios
router.get('/', async (req, res) => {
    try {
        const { rows } = await pool.query('SELECT * FROM funcionarios ORDER BY nome');
        res.json(rows.map(formatar));
    } catch (err) {
        res.status(500).json({ erro: err.message });
    }
});

// POST /api/funcionarios
router.post('/', async (req, res) => {
    try {
        const { erro, dados } = validar(req.body, true);
        if (erro) return res.status(400).json({ erro });
        const { rows } = await pool.query(
            `INSERT INTO funcionarios (nome, usuario, senha_hash, perfil, ativo) VALUES ($1, $2, $3, $4, $5) RETURNING *`,
            [dados.nome, dados.usuario, await gerarHash(dados.senha), dados.perfil, dados.ativo]);
        res.status(201).json(formatar(rows[0]));
    } catch (err) {
        if (err.code === '23505') return res.status(409).json({ erro: 'Esse nome de usuário já está em uso.' });
        res.status(500).json({ erro: err.message });
    }
});

// PUT /api/funcionarios/:id (senha em branco = mantém a atual)
router.put('/:id', async (req, res) => {
    try {
        const { erro, dados } = validar(req.body, false);
        if (erro) return res.status(400).json({ erro });
        const id = Number(req.params.id);
        const atual = (await pool.query('SELECT * FROM funcionarios WHERE id = $1', [id])).rows[0];
        if (!atual) return res.status(404).json({ erro: 'Funcionário não encontrado.' });

        const deixaDeSerAdminAtivo = atual.perfil === 'admin' && atual.ativo && (dados.perfil !== 'admin' || !dados.ativo);
        if (deixaDeSerAdminAtivo && !(await restaAdmin(id))) {
            return res.status(409).json({ erro: 'Deve existir pelo menos um administrador ativo.' });
        }
        if (id === req.funcionario.id && !dados.ativo) {
            return res.status(409).json({ erro: 'Você não pode desativar a própria conta.' });
        }

        const senhaHash = dados.senha ? await gerarHash(dados.senha) : atual.senha_hash;
        const { rows } = await pool.query(
            `UPDATE funcionarios SET nome = $1, usuario = $2, senha_hash = $3, perfil = $4, ativo = $5 WHERE id = $6 RETURNING *`,
            [dados.nome, dados.usuario, senhaHash, dados.perfil, dados.ativo, id]);
        // Senha, perfil ou situação mudou: derruba as sessões abertas dessa pessoa
        if (dados.senha || !dados.ativo || dados.perfil !== atual.perfil) encerrarSessoesDoFuncionario(id);
        res.json(formatar(rows[0]));
    } catch (err) {
        if (err.code === '23505') return res.status(409).json({ erro: 'Esse nome de usuário já está em uso.' });
        if (err.code === '22P02') return res.status(400).json({ erro: 'Identificador inválido.' });
        res.status(500).json({ erro: err.message });
    }
});

// DELETE /api/funcionarios/:id (quem já registrou atracações só pode ser desativado)
router.delete('/:id', async (req, res) => {
    try {
        const id = Number(req.params.id);
        if (id === req.funcionario.id) return res.status(409).json({ erro: 'Você não pode excluir a própria conta.' });
        const atual = (await pool.query('SELECT perfil, ativo FROM funcionarios WHERE id = $1', [id])).rows[0];
        if (!atual) return res.status(404).json({ erro: 'Funcionário não encontrado.' });
        if (atual.perfil === 'admin' && atual.ativo && !(await restaAdmin(id))) {
            return res.status(409).json({ erro: 'Deve existir pelo menos um administrador ativo.' });
        }
        await pool.query('DELETE FROM funcionarios WHERE id = $1', [id]);
        encerrarSessoesDoFuncionario(id);
        res.json({ ok: true });
    } catch (err) {
        if (err.code === '23503') return res.status(409).json({ erro: 'Este funcionário tem registros no histórico. Desative a conta em vez de excluir.' });
        if (err.code === '22P02') return res.status(400).json({ erro: 'Identificador inválido.' });
        res.status(500).json({ erro: err.message });
    }
});

module.exports = router;
