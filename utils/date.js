const FUSO = 'America/Manaus';

// "27/11/2026 15:58"
function dataHoraBR(data) {
    if (!data) return '';
    const d = new Date(data);
    if (isNaN(d.getTime())) return String(data);
    return new Intl.DateTimeFormat('pt-BR', {
        timeZone: FUSO, day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit', hour12: false
    }).format(d).replace(',', '');
}

module.exports = { dataHoraBR };
