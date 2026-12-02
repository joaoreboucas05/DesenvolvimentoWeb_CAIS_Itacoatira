const crypto = require('crypto');
const config = require('../config');

// Sessões guardadas em memória: token -> dados do funcionário.
// (Reiniciar o servidor encerra as sessões; suficiente para este projeto.)
const sessoes = new Map();
const COOKIE = 'sid';

function lerCookie(req, nome) {
    const cabecalho = req.headers.cookie;
    if (!cabecalho) return null;
    for (const parte of cabecalho.split(';')) {
        const [k, ...v] = parte.trim().split('=');
        if (k === nome) return decodeURIComponent(v.join('='));
    }
    return null;
}

function criarSessao(res, funcionario) {
    const token = crypto.randomBytes(32).toString('hex');
    const duracao = config.sessaoHoras * 3600 * 1000;
    sessoes.set(token, {
        id: funcionario.id, nome: funcionario.nome,
        usuario: funcionario.usuario, perfil: funcionario.perfil,
        expira: Date.now() + duracao
    });
    res.cookie(COOKIE, token, {
        httpOnly: true, sameSite: 'strict', secure: config.cookieSeguro, maxAge: duracao
    });
}

function encerrarSessao(req, res) {
    const token = lerCookie(req, COOKIE);
    if (token) sessoes.delete(token);
    res.clearCookie(COOKIE);
}

function encerrarSessoesDoFuncionario(id) {
    for (const [token, s] of sessoes) if (s.id === Number(id)) sessoes.delete(token);
}

function sessaoDaRequisicao(req) {
    const token = lerCookie(req, COOKIE);
    const s = token && sessoes.get(token);
    if (!s) return null;
    if (s.expira < Date.now()) { sessoes.delete(token); return null; }
    return s;
}

// Bloqueia rotas de funcionários sem login
function exigirLogin(req, res, next) {
    const s = sessaoDaRequisicao(req);
    if (!s) return res.status(401).json({ erro: 'Faça login para continuar.' });
    req.funcionario = s;
    next();
}

function exigirAdmin(req, res, next) {
    if (req.funcionario.perfil !== 'admin') {
        return res.status(403).json({ erro: 'Apenas administradores podem fazer isso.' });
    }
    next();
}

setInterval(() => {
    const agora = Date.now();
    for (const [t, s] of sessoes) if (s.expira < agora) sessoes.delete(t);
}, 10 * 60 * 1000).unref();

module.exports = { criarSessao, encerrarSessao, encerrarSessoesDoFuncionario, sessaoDaRequisicao, exigirLogin, exigirAdmin };
