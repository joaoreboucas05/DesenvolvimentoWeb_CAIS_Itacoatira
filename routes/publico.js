const express = require('express');
const router = express.Router();
const { obterResumo } = require('../utils/cais');

// GET /api/publico/cais — acesso sem senha: só o que está atracado agora
router.get('/cais', async (req, res) => {
    try {
        const r = await obterResumo();
        res.json({
            nome: r.nome,
            capacidadeM: r.capacidadeM,
            ocupadoM: r.ocupadoM,
            livreM: r.livreM,
            atracadas: r.atuais.map(a => ({
                posicao: a.posicao, nome: a.nome, tipo: a.tipo, responsavel: a.responsavel,
                tamanhoM: a.tamanhoM, prioridade: a.prioridade, dataEntrada: a.dataEntrada
            }))
        });
    } catch (err) {
        res.status(500).json({ erro: err.message });
    }
});

module.exports = router;
