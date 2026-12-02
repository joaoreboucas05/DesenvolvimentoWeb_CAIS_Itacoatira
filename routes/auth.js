const express = require('express');
const router = express.Router();
const pool = require('../db');
const { conferirSenha } = require('../utils/senha');
const { criarSessao, encerrarSessao, sessaoDaRequisicao } = require('../middleware/auth');

// Limite simples de tentativas por IP (5 falhas em 15 minutos)
const tentativas = new Map();
const JANELA_MS = 15 * 60 * 1000;
function bloqueado(ip) {
    const t = tentativas.get(ip);
    if (!t || t.expira < Date.now()) { tentativas.delete(ip); return false; }
    return t.falhas >= 5;
}
function registrarFalha(ip) {
    const t = tentativas.get(ip);
    if (!t || t.expira < Date.now()) tentativas.set(ip, { falhas: 1, expira: Date.now() + JANELA_MS });
    else t.falhas++;
}

// POST /api/auth/login
router.post('/login', async (req, res) => {
    try {
        if (bloqueado(req.ip)) {
            return res.status(429).json({ erro: 'Muitas tentativas. Aguarde 15 minutos e tente de novo.' });
        }
        const usuario = String(req.body.usuario || '').trim();
        const senha = String(req.body.senha || '');
        if (!usuario || !senha) return res.status(400).json({ erro: 'Informe usuário e senha.' });

        const { rows } = await pool.query(
            'SELECT id, nome, usuario, senha_hash, perfil FROM funcionarios WHERE usuario = $1 AND ativo = TRUE',
            [usuario]
        );
        const ok = rows.length > 0 && await conferirSenha(senha, rows[0].senha_hash);
        if (!ok) {
            registrarFalha(req.ip);
            return res.status(401).json({ erro: 'Usuário ou senha incorretos.' });
        }
        tentativas.delete(req.ip);
        criarSessao(res, rows[0]);
        res.json({ id: rows[0].id, nome: rows[0].nome, usuario: rows[0].usuario, perfil: rows[0].perfil });
    } catch (err) {
        res.status(500).json({ erro: err.message });
    }
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
    encerrarSessao(req, res);
    res.json({ ok: true });
});

// GET /api/auth/me  (diz se há alguém logado)
router.get('/me', (req, res) => {
    const s = sessaoDaRequisicao(req);
    if (!s) return res.status(401).json({ erro: 'Não autenticado.' });
    res.json({ id: s.id, nome: s.nome, usuario: s.usuario, perfil: s.perfil });
});

module.exports = router;
