// Funções compartilhadas entre a página pública, o login e o painel.

const TIPOS = ['Lancha', 'Voadeira', 'Barco regional', 'Balsa', 'Catraia', 'Navio', 'Outro'];

// Escapa texto vindo do banco antes de colocar em innerHTML (evita XSS)
function esc(valor) {
    return String(valor ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ==================== CLIENTE API (Fetch) ====================
async function api(rota, metodo = 'GET', dados) {
    const opcoes = { method: metodo, headers: {} };
    if (dados !== undefined) {
        opcoes.headers['Content-Type'] = 'application/json';
        opcoes.body = JSON.stringify(dados);
    }
    const resposta = await fetch('/api/' + rota, opcoes);
    const corpo = await resposta.json().catch(() => ({}));
    if (!resposta.ok) {
        const erro = new Error(corpo.erro || 'Não foi possível concluir a operação.');
        erro.status = resposta.status;
        erro.dados = corpo;
        throw erro;
    }
    return corpo;
}

// "95" -> "1 h 35 min"
function duracao(min) {
    if (min == null) return '';
    if (min < 60) return min + ' min';
    const h = Math.floor(min / 60);
    if (h < 24) return h + ' h ' + (min % 60) + ' min';
    return Math.floor(h / 24) + ' d ' + (h % 24) + ' h';
}

// ==================== RÉGUA DO CAIS ====================
// Cada embarcação vira um bloco com largura proporcional ao seu comprimento;
// o espaço que sobra aparece tracejado.
function renderCais(el, d) {
    const cap = d.capacidadeM;
    const blocos = d.atracadas.map(a => {
        const dica = a.posicao + 'º · ' + a.nome + ' · ' + a.tamanhoM + ' m' + (a.prioridade ? ' · emergência' : '');
        return '<div class="barco' + (a.prioridade ? ' emergencia' : '') + '" role="button" tabindex="0" style="flex:' + a.tamanhoM + ' 0 0" title="' + esc(dica) + '">' +
            '<span class="barco-pos">' + a.posicao + '</span>' +
            '<span><span class="barco-nome d-block">' + esc(a.nome) + '</span><span class="barco-m">' + a.tamanhoM + ' m</span></span>' +
            '</div>';
    }).join('');
    const vaga = d.livreM > 0 ? '<div class="vaga" style="flex:' + d.livreM + ' 0 0"><span>' + d.livreM + ' m livres</span></div>' : '';

    let marcas = '';
    for (let i = 0; i <= 4; i++) {
        marcas += '<span style="left:' + (i * 25) + '%">' + Math.round(cap * i / 4) + ' m</span>';
    }
    const descricao = d.atracadas.length + ' embarcações atracadas, ' + d.ocupadoM + ' de ' + cap + ' metros ocupados';
    el.innerHTML = '<div class="cais-regua" role="group" aria-label="' + esc(descricao) + '">' +
        '<div class="cais-trilha">' + blocos + vaga + '</div>' +
        '<div class="cais-escala" aria-hidden="true">' + marcas + '</div></div>';

    // clique (ou Enter/espaço) em uma embarcação abre o modal com os detalhes
    el.querySelectorAll('.barco').forEach((bloco, i) => {
        const abrir = () => abrirDetalheBarco(d.atracadas[i]);
        bloco.addEventListener('click', abrir);
        bloco.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); }
        });
    });
}

// Foto de cada tipo de embarcação (arquivos em public/img/tipos/)
const FOTOS_TIPO = {
    'Lancha': 'img/tipos/lancha.jpg',
    'Voadeira': 'img/tipos/voadeira.jpg',
    'Barco regional': 'img/tipos/barco-regional.jpg',
    'Balsa': 'img/tipos/balsa.jpg',
    'Catraia': 'img/tipos/catraia.jpg',
    'Navio': 'img/tipos/navio.jpg',
    'Outro': 'img/tipos/outro.jpg'
};

// Modal com os detalhes da embarcação (usa o <dialog> nativo do navegador)
function abrirDetalheBarco(a) {
    let janela = document.getElementById('detalheBarco');
    if (!janela) {
        janela = document.createElement('dialog');
        janela.id = 'detalheBarco';
        janela.className = 'detalhe-barco';
        document.body.appendChild(janela);
        // clicar fora da janela também fecha
        janela.addEventListener('click', (e) => { if (e.target === janela) janela.close(); });
    }
    const foto = FOTOS_TIPO[a.tipo] || FOTOS_TIPO['Outro'];
    janela.innerHTML =
        '<img class="detalhe-foto" src="' + esc(foto) + '" alt="Foto ilustrativa de ' + esc(a.tipo) + '">' +
        '<div class="detalhe-corpo">' +
            '<h2>' + esc(a.nome) + '</h2>' +
            (a.prioridade ? '<span class="selo selo-emergencia ms-0">Emerg\u00eancia</span>' : '') +
            '<dl>' +
                '<dt>Respons\u00e1vel</dt><dd>' + esc(a.responsavel || 'N\u00e3o informado') + '</dd>' +
                '<dt>Atracou em</dt><dd>' + esc(a.dataEntrada) + '</dd>' +
                '<dt>Tipo</dt><dd>' + esc(a.tipo) + ' &middot; ' + a.tamanhoM + ' m</dd>' +
                '<dt>Posi\u00e7\u00e3o</dt><dd>' + a.posicao + '\u00ba na fila</dd>' +
            '</dl>' +
            '<p class="ajuda mb-3">A foto \u00e9 ilustrativa do tipo de embarca\u00e7\u00e3o.</p>' +
            '<button type="button" class="btn btn-rio" data-fechar>Fechar</button>' +
        '</div>';
    janela.querySelector('[data-fechar]').addEventListener('click', () => janela.close());
    janela.showModal();
}

function textoResumo(d) {
    return '<strong>' + d.livreM + ' m livres</strong> de ' + d.capacidadeM + ' m' +
        ' &middot; ' + d.atracadas.length + (d.atracadas.length === 1 ? ' embarcação atracada' : ' embarcações atracadas');
}

function horaAgora() {
    return new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Manaus' });
}

// ==================== AVISOS E CONFIRMAÇÃO ====================
function avisar(mensagem, tipo = 'ok') {
    let caixa = document.getElementById('avisos');
    if (!caixa) {
        caixa = document.createElement('div');
        caixa.id = 'avisos';
        caixa.setAttribute('role', 'status');
        caixa.setAttribute('aria-live', 'polite');
        document.body.appendChild(caixa);
    }
    const item = document.createElement('div');
    item.className = 'aviso' + (tipo === 'erro' ? ' erro' : '');
    item.textContent = mensagem;
    caixa.appendChild(item);
    setTimeout(() => item.remove(), tipo === 'erro' ? 7000 : 4500);
}

// Janela de confirmação (Bootstrap modal); devolve uma Promise<boolean>
function confirmar({ titulo, mensagem, botao = 'Confirmar', perigo = false }) {
    return new Promise(resolver => {
        const el = document.createElement('div');
        el.className = 'modal fade';
        el.tabIndex = -1;
        el.innerHTML =
            '<div class="modal-dialog modal-dialog-centered"><div class="modal-content">' +
            '<div class="modal-header"><h2 class="modal-title fs-4">' + esc(titulo) + '</h2>' +
            '<button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Fechar"></button></div>' +
            '<div class="modal-body">' + esc(mensagem) + '</div>' +
            '<div class="modal-footer"><button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button>' +
            '<button type="button" class="btn ' + (perigo ? 'btn-danger' : 'btn-rio') + '" data-ok>' + esc(botao) + '</button></div>' +
            '</div></div>';
        document.body.appendChild(el);
        const modal = new bootstrap.Modal(el);
        let confirmado = false;
        el.querySelector('[data-ok]').addEventListener('click', () => { confirmado = true; modal.hide(); });
        el.addEventListener('hidden.bs.modal', () => { el.remove(); resolver(confirmado); });
        modal.show();
    });
}
