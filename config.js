module.exports = {
    port: parseInt(process.env.PORT || '3000', 10),
    sessaoHoras: parseInt(process.env.SESSAO_HORAS || '8', 10),
    cookieSeguro: process.env.NODE_ENV === 'production'
};
