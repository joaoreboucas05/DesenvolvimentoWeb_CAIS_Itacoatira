const crypto = require('crypto');
const { promisify } = require('util');
const scrypt = promisify(crypto.scrypt);

// Formato armazenado: salt:hash (hex). Usa scrypt, nativo do Node (sem dependências extras).
async function gerarHash(senha) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = (await scrypt(senha, salt, 64)).toString('hex');
    return salt + ':' + hash;
}

async function conferirSenha(senha, armazenado) {
    const [salt, hash] = String(armazenado).split(':');
    if (!salt || !hash) return false;
    const esperado = Buffer.from(hash, 'hex');
    const calculado = await scrypt(senha, salt, esperado.length);
    return crypto.timingSafeEqual(esperado, calculado);
}

module.exports = { gerarHash, conferirSenha };
