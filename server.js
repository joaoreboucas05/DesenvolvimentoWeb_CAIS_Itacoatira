// importando bibliotecas
const express = require('express');
const path = require('path');
const config = require('./config');
const { testarConexao } = require('./db');
const { exigirLogin, exigirAdmin } = require('./middleware/auth');

const app = express();

// camada de rede
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// rotas abertas (sem senha)
app.use('/api/publico', require('./routes/publico'));
app.use('/api/auth', require('./routes/auth'));

// rotas dos funcionários do cais (exigem login)
app.use('/api/embarcacoes', exigirLogin, require('./routes/embarcacoes'));
app.use('/api/atracacoes', exigirLogin, require('./routes/atracacoes'));
app.use('/api/funcionarios', exigirLogin, exigirAdmin, require('./routes/funcionarios'));

// rota de API inexistente
app.use('/api', (req, res) => res.status(404).json({ erro: 'Rota não encontrada.' }));

app.listen(config.port, () => {
    console.log('Sistema rodando em http://localhost:' + config.port);
    testarConexao();
});
