const { Pool } = require('pg');

const pool = new Pool({
    user: process.env.PG_USER || 'postgres',
    host: process.env.PG_HOST || 'localhost',
    database: process.env.PG_DATABASE || 'postgres',
    password: process.env.PG_PASSWORD || '123456',
    port: parseInt(process.env.PG_PORT || '5432', 10)
});

// Testa a conexão ao iniciar o servidor
async function testarConexao() {
    try {
        const client = await pool.connect();
        console.log('Conexão com o PostgreSQL estabelecida com sucesso!');
        client.release();
    } catch (error) {
        console.error('Erro ao conectar ao PostgreSQL:', error.message);
    }
}

module.exports = pool;
module.exports.testarConexao = testarConexao;
