// Cria as tabelas e o primeiro usuário administrador.
// Uso: npm run db:init   (variáveis opcionais: ADMIN_USUARIO, ADMIN_SENHA)
const fs = require('fs');
const path = require('path');
const pool = require('../db');
const { gerarHash } = require('../utils/senha');

(async () => {
    try {
        const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
        await pool.query(sql);
        console.log('Tabelas criadas/verificadas.');

        const { rows } = await pool.query('SELECT COUNT(*)::int AS total FROM funcionarios');
        if (rows[0].total === 0) {
            const usuario = process.env.ADMIN_USUARIO || 'admin';
            const senha = process.env.ADMIN_SENHA || 'admin123';
            await pool.query(
                `INSERT INTO funcionarios (nome, usuario, senha_hash, perfil) VALUES ($1, $2, $3, 'admin')`,
                ['Administrador', usuario, await gerarHash(senha)]
            );
            console.log(`Administrador criado -> usuário: ${usuario} | senha: ${senha}`);
            console.log('Troque essa senha no painel (aba Funcionários) antes de usar de verdade.');
        }
    } catch (err) {
        console.error('Falha ao inicializar o banco:', err.message);
        process.exitCode = 1;
    } finally {
        await pool.end();
    }
})();
