// Painel dos funcionários do cais. Depende de comum.js (api, esc, renderCais, avisar, confirmar).

const $ = (id) => document.getElementById(id);

let eu = null;               // funcionário logado
let cadastro = [];           // cadastro completo de embarcações
let funcionarios = [];       // lista de funcionários (somente admin)
let capacidade = 200;
let paginaHist = 1;
let totalPaginasHist = 1;

// Quando a sessão expira, volta para o login
function tratarErro(err) {
    if (err.status === 401) { location.href = 'login.html'; return; }
    avisar(err.message, 'erro');
}

function preencherTipos(select) {
    select.innerHTML = '<option value="">Selecione...</option>' + TIPOS.map(t => '<option>' + esc(t) + '</option>').join('');
}

// ==================== CAIS AGORA ====================

async function carregarCais() {
    try {
        const d = await api('atracacoes/atuais');
        capacidade = d.capacidadeM;
        $('atTamanho').max = capacidade;
        for (const alvo of ['Agora', 'Atracar']) {
            renderCais($('regua' + alvo), d);
            $('resumo' + alvo).innerHTML = textoResumo(d);
        }
        const busca = $('buscaAgora').value.trim();
        const lista = busca ? await api('atracacoes/buscar?nome=' + encodeURIComponent(busca)) : d.atracadas;
        renderTabelaAgora(lista, busca);
    } catch (err) { tratarErro(err); }
}

function renderTabelaAgora(lista, busca) {
    $('tabelaAgora').innerHTML = lista.map(a =>
        '<tr><td>' + a.posicao + 'º</td>' +
        '<td><strong>' + esc(a.nome) + '</strong>' + (a.prioridade ? '<span class="selo selo-emergencia">Emergência</span>' : '') +
        '<div class="sub">' + esc(a.tipo) + (a.responsavel ? ' &middot; ' + esc(a.responsavel) : '') + '</div></td>' +
        '<td>' + a.tamanhoM + ' m</td><td>' + esc(a.dataEntrada) + '</td>' +
        '<td class="text-end"><button class="btn btn-sm btn-outline-danger" type="button" data-desembarcar="' + a.id + '" data-nome="' + esc(a.nome) + '">' +
        '<i class="fas fa-right-from-bracket me-1"></i>Desembarcar</button></td></tr>').join('');
    const vazio = $('vazioAgora');
    vazio.hidden = lista.length > 0;
    vazio.innerHTML = busca
        ? '<i class="fas fa-magnifying-glass"></i>Nenhuma embarcação atracada com "' + esc(busca) + '".'
        : '<i class="fas fa-water"></i>Nenhuma embarcação atracada. Use a aba Atracar para registrar a primeira.';
}

$('tabelaAgora').addEventListener('click', async (e) => {
    const botao = e.target.closest('[data-desembarcar]');
    if (!botao) return;
    const ok = await confirmar({
        titulo: 'Desembarcar embarcação',
        mensagem: 'Registrar a saída de "' + botao.dataset.nome + '" do cais agora?',
        botao: 'Desembarcar', perigo: true
    });
    if (!ok) return;
    try {
        const r = await api('atracacoes/' + botao.dataset.desembarcar + '/desembarque', 'PUT');
        avisar('"' + r.nome + '" desembarcou. ' + r.livreM + ' m livres.');
        carregarCais();
    } catch (err) { tratarErro(err); carregarCais(); }
});

let temporizadorBusca;
$('buscaAgora').addEventListener('input', () => {
    clearTimeout(temporizadorBusca);
    temporizadorBusca = setTimeout(carregarCais, 250);
});

// ==================== ATRACAR ====================

function embarcacaoPeloNome(nome) {
    const n = nome.trim().toLowerCase();
    return cadastro.find(e => e.nome.toLowerCase() === n);
}

// Ao digitar o nome de uma embarcação cadastrada, preenche e trava tipo/tamanho/responsável
function sincronizarAtracar() {
    const barco = embarcacaoPeloNome($('atNome').value);
    const travar = !!barco;
    if (barco) {
        $('atTipo').value = barco.tipo;
        $('atTamanho').value = barco.tamanhoM;
        $('atResponsavel').value = barco.responsavel || '';
    }
    for (const id of ['atTipo', 'atTamanho', 'atResponsavel']) $(id).disabled = travar;
    $('atDica').textContent = !barco
        ? 'Escolha uma embarcação já cadastrada ou digite um nome novo.'
        : barco.atracada
            ? '"' + barco.nome + '" já está atracada no momento.'
            : 'Embarcação cadastrada: tipo e tamanho preenchidos.';
}
$('atNome').addEventListener('input', sincronizarAtracar);

async function enviarAtracacao(liberarEspaco) {
    const barco = embarcacaoPeloNome($('atNome').value);
    const corpo = {
        prioridade: $('atEmergencia').checked,
        observacao: $('atObs').value.trim(),
        liberarEspaco
    };
    if (barco) corpo.embarcacaoId = barco.id;
    else {
        corpo.nome = $('atNome').value.trim();
        corpo.tipo = $('atTipo').value;
        corpo.tamanhoM = Number($('atTamanho').value);
        corpo.responsavel = $('atResponsavel').value.trim();
    }
    return api('atracacoes', 'POST', corpo);
}

$('formAtracar').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!$('atNome').value.trim()) { avisar('Informe o nome da embarcação.', 'erro'); return; }
    if (!embarcacaoPeloNome($('atNome').value) && (!$('atTipo').value || !$('atTamanho').value)) {
        avisar('Informe o tipo e o tamanho da embarcação.', 'erro');
        return;
    }
    try {
        let r;
        try {
            r = await enviarAtracacao(false);
        } catch (err) {
            // Emergência sem vaga: oferece liberar espaço desembarcando as mais antigas
            if (err.status === 409 && err.dados.podeLiberar) {
                const ok = await confirmar({
                    titulo: 'Liberar vaga para a emergência',
                    mensagem: 'Faltam ' + (err.dados.necessarioM - err.dados.livreM) + ' m. As embarcações atracadas há mais tempo (comuns primeiro) serão desembarcadas até caber. Continuar?',
                    botao: 'Liberar e atracar', perigo: true
                });
                if (!ok) return;
                r = await enviarAtracacao(true);
            } else throw err;
        }
        let msg = '"' + r.nome + '" atracou na posição ' + r.posicao + 'º. ' + r.livreM + ' m livres.';
        if (r.desembarcadasAuto.length) msg += ' Desembarcaram: ' + r.desembarcadasAuto.join(', ') + '.';
        avisar(msg);
        $('formAtracar').reset();
        sincronizarAtracar();
        await Promise.all([carregarCais(), carregarEmbarcacoes()]);
    } catch (err) { tratarErro(err); }
});

// ==================== HISTÓRICO ====================

async function carregarHistorico() {
    const params = new URLSearchParams({
        pagina: paginaHist, limite: 15,
        busca: $('hBusca').value.trim(), situacao: $('hSituacao').value,
        de: $('hDe').value, ate: $('hAte').value
    });
    try {
        const d = await api('atracacoes/historico?' + params);
        totalPaginasHist = Math.max(1, Math.ceil(d.total / d.limite));
        $('tabelaHist').innerHTML = d.itens.map(h =>
            '<tr><td><strong>' + esc(h.nome) + '</strong>' + (h.prioridade ? '<span class="selo selo-emergencia">Emergência</span>' : '') +
            '<div class="sub">' + esc(h.tipo) + (h.observacao ? ' &middot; ' + esc(h.observacao) : '') + '</div></td>' +
            '<td>' + h.tamanhoM + ' m</td><td>' + esc(h.dataEntrada) + '</td>' +
            '<td>' + (h.dataSaida ? esc(h.dataSaida) : '<span class="selo selo-atracada">Atracada</span>') + '</td>' +
            '<td>' + duracao(h.permanenciaMin) + '</td>' +
            '<td>' + esc(h.atracadaPor) + (h.desembarcadaPor ? '<div class="sub">Saída: ' + esc(h.desembarcadaPor) + '</div>' : '') + '</td></tr>').join('');
        $('vazioHist').hidden = d.itens.length > 0;
        $('infoHist').textContent = d.total + (d.total === 1 ? ' registro' : ' registros') + ' · página ' + d.pagina + ' de ' + totalPaginasHist;
        $('histAnterior').disabled = d.pagina <= 1;
        $('histProxima').disabled = d.pagina >= totalPaginasHist;
    } catch (err) { tratarErro(err); }
}

$('filtrosHist').addEventListener('submit', (e) => { e.preventDefault(); paginaHist = 1; carregarHistorico(); });
$('histAnterior').addEventListener('click', () => { paginaHist--; carregarHistorico(); });
$('histProxima').addEventListener('click', () => { paginaHist++; carregarHistorico(); });

// Gera o PDF com TODO o histórico (todas as páginas), respeitando os filtros da tela
async function baixarPdfHistorico() {
    if (!window.jspdf) { avisar('A biblioteca de PDF não carregou. Verifique a internet e recarregue a página.', 'erro'); return; }
    const botao = $('btnPdfHist');
    botao.disabled = true;
    try {
        const filtros = { busca: $('hBusca').value.trim(), situacao: $('hSituacao').value, de: $('hDe').value, ate: $('hAte').value };
        let itens = [], pagina = 1, total = 0, d;
        do {
            d = await api('atracacoes/historico?' + new URLSearchParams({ ...filtros, pagina, limite: 100 }));
            itens = itens.concat(d.itens);
            total = d.total;
            pagina++;
        } while (d.itens.length > 0 && itens.length < total);

        if (itens.length === 0) { avisar('Não há registros para gerar o PDF com esses filtros.', 'erro'); return; }

        const doc = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
        const largura = doc.internal.pageSize.getWidth();
        const altura = doc.internal.pageSize.getHeight();
        const agora = new Date().toLocaleString('pt-BR', { timeZone: 'America/Manaus', dateStyle: 'short', timeStyle: 'short' });

        const partes = [];
        if (filtros.busca) partes.push('nome com "' + filtros.busca + '"');
        if (filtros.situacao === 'atracada') partes.push('somente atracadas');
        if (filtros.situacao === 'desembarcada') partes.push('somente as que já saíram');
        if (filtros.de) partes.push('a partir de ' + filtros.de.split('-').reverse().join('/'));
        if (filtros.ate) partes.push('até ' + filtros.ate.split('-').reverse().join('/'));

        doc.setFontSize(16);
        doc.text('Histórico de atracações - Cais de Itacoatiara', 14, 16);
        doc.setFontSize(10);
        doc.setTextColor(90);
        doc.text('Gerado em ' + agora + ' por ' + eu.nome + ' | ' + itens.length + (itens.length === 1 ? ' registro' : ' registros'), 14, 23);
        doc.text('Filtros: ' + (partes.length ? partes.join(', ') : 'nenhum (todos os registros)'), 14, 28);

        doc.autoTable({
            startY: 33,
            head: [['Embarcação', 'Tipo', 'Tam. (m)', 'Entrada', 'Saída', 'Permanência', 'Registrado por', 'Observação']],
            body: itens.map(h => [
                h.nome + (h.prioridade ? ' (emergência)' : ''),
                h.tipo,
                h.tamanhoM,
                h.dataEntrada,
                h.dataSaida || 'Atracada',
                duracao(h.permanenciaMin),
                h.atracadaPor + (h.desembarcadaPor ? ' / saída: ' + h.desembarcadaPor : ''),
                h.observacao || ''
            ]),
            styles: { fontSize: 8.5, cellPadding: 2 },
            headStyles: { fillColor: [14, 51, 64] },
            alternateRowStyles: { fillColor: [244, 246, 244] },
            columnStyles: {
                0: { cellWidth: 48 }, 1: { cellWidth: 28 }, 2: { cellWidth: 18, halign: 'right' },
                3: { cellWidth: 32 }, 4: { cellWidth: 32 }, 5: { cellWidth: 24 }, 6: { cellWidth: 40 }
            }
        });

        const paginas = doc.internal.getNumberOfPages();
        for (let i = 1; i <= paginas; i++) {
            doc.setPage(i);
            doc.setFontSize(9);
            doc.setTextColor(120);
            doc.text('Página ' + i + ' de ' + paginas, largura - 14, altura - 8, { align: 'right' });
        }
        doc.save('historico-atracacoes-' + new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Manaus' }) + '.pdf');
        avisar('PDF gerado com ' + itens.length + (itens.length === 1 ? ' registro.' : ' registros.'));
    } catch (err) {
        tratarErro(err);
    } finally {
        botao.disabled = false;
    }
}
$('btnPdfHist').addEventListener('click', baixarPdfHistorico);

// ==================== EMBARCAÇÕES (CRUD) ====================

async function carregarEmbarcacoes() {
    try {
        cadastro = await api('embarcacoes');
        // sugestões do formulário de atracar
        $('listaEmbarcacoes').innerHTML = cadastro.map(e => '<option value="' + esc(e.nome) + '"></option>').join('');
        renderEmbarcacoes();
        sincronizarAtracar();
    } catch (err) { tratarErro(err); }
}

// Lista exibida na tabela: o cadastro filtrado pela caixa de busca
function embarcacoesFiltradas() {
    const termo = $('embBusca').value.trim().toLowerCase();
    if (!termo) return cadastro;
    return cadastro.filter(e => e.nome.toLowerCase().includes(termo) || (e.responsavel || '').toLowerCase().includes(termo));
}

function renderEmbarcacoes() {
    const lista = embarcacoesFiltradas();
    $('tabelaEmb').innerHTML = lista.map(e =>
        '<tr><td><strong>' + esc(e.nome) + '</strong>' + (e.atracada ? '<span class="selo selo-atracada">Atracada</span>' : '') + '</td>' +
        '<td>' + esc(e.tipo) + '</td><td>' + e.tamanhoM + ' m</td><td>' + esc(e.responsavel || '—') + '</td>' +
        '<td class="text-end"><div class="btn-group btn-group-sm">' +
        '<button class="btn btn-outline-secondary" type="button" data-editar="' + e.id + '" title="Editar ' + esc(e.nome) + '"><i class="fas fa-pen"></i></button>' +
        '<button class="btn btn-outline-danger" type="button" data-excluir="' + e.id + '" title="Excluir ' + esc(e.nome) + '"><i class="fas fa-trash"></i></button>' +
        '</div></td></tr>').join('');
    const vazio = $('vazioEmb');
    vazio.hidden = lista.length > 0;
    vazio.innerHTML = $('embBusca').value.trim()
        ? '<i class="fas fa-magnifying-glass"></i>Nenhuma embarcação encontrada nessa busca.'
        : '<i class="fas fa-ship"></i>Nenhuma embarcação cadastrada. Preencha o formulário acima.';
}

function limparFormEmb() {
    $('formEmb').reset();
    $('embId').value = '';
    $('embTitulo').textContent = 'Cadastrar embarcação';
    $('embSalvar').textContent = 'Cadastrar';
    $('embCancelar').hidden = true;
}

$('formEmb').addEventListener('submit', async (e) => {
    e.preventDefault();
    const dados = {
        nome: $('embNome').value.trim(), tipo: $('embTipo').value,
        tamanhoM: Number($('embTamanho').value), responsavel: $('embResp').value.trim()
    };
    if (!dados.nome || !dados.tipo || !dados.tamanhoM) { avisar('Preencha nome, tipo e tamanho.', 'erro'); return; }
    const id = $('embId').value;
    try {
        if (id) await api('embarcacoes/' + id, 'PUT', dados);
        else await api('embarcacoes', 'POST', dados);
        avisar(id ? 'Embarcação atualizada.' : 'Embarcação cadastrada.');
        limparFormEmb();
        await Promise.all([carregarEmbarcacoes(), carregarCais()]);
    } catch (err) { tratarErro(err); }
});
$('embCancelar').addEventListener('click', limparFormEmb);

$('tabelaEmb').addEventListener('click', async (e) => {
    const editar = e.target.closest('[data-editar]');
    const excluir = e.target.closest('[data-excluir]');
    if (editar) {
        const b = cadastro.find(x => x.id === Number(editar.dataset.editar));
        if (!b) return;
        $('embId').value = b.id;
        $('embNome').value = b.nome;
        $('embTipo').value = b.tipo;
        $('embTamanho').value = b.tamanhoM;
        $('embResp').value = b.responsavel || '';
        $('embTitulo').textContent = 'Editar embarcação';
        $('embSalvar').textContent = 'Salvar alterações';
        $('embCancelar').hidden = false;
        $('formEmb').scrollIntoView({ behavior: 'smooth', block: 'center' });
        $('embNome').focus();
    }
    if (excluir) {
        const b = cadastro.find(x => x.id === Number(excluir.dataset.excluir));
        if (!b) return;
        const ok = await confirmar({ titulo: 'Excluir embarcação', mensagem: 'Excluir "' + b.nome + '" do cadastro?', botao: 'Excluir', perigo: true });
        if (!ok) return;
        try {
            await api('embarcacoes/' + b.id, 'DELETE');
            avisar('Embarcação excluída.');
            await carregarEmbarcacoes();
        } catch (err) { tratarErro(err); }
    }
});

$('embBusca').addEventListener('input', renderEmbarcacoes);

// ==================== FUNCIONÁRIOS (CRUD, só admin) ====================

async function carregarFuncionarios() {
    if (eu.perfil !== 'admin') return;
    try {
        funcionarios = await api('funcionarios');
        $('tabelaFun').innerHTML = funcionarios.map(f =>
            '<tr><td><strong>' + esc(f.nome) + '</strong>' + (f.ativo ? '' : '<span class="selo selo-inativo">Inativo</span>') + '</td>' +
            '<td>' + esc(f.usuario) + '</td>' +
            '<td>' + (f.perfil === 'admin' ? '<span class="selo selo-admin ms-0">Administrador</span>' : 'Funcionário') + '</td>' +
            '<td>' + esc(f.dataCadastro) + '</td>' +
            '<td class="text-end"><div class="btn-group btn-group-sm">' +
            '<button class="btn btn-outline-secondary" type="button" data-editar="' + f.id + '" title="Editar ' + esc(f.nome) + '"><i class="fas fa-pen"></i></button>' +
            '<button class="btn btn-outline-danger" type="button" data-excluir="' + f.id + '" title="Excluir ' + esc(f.nome) + '"><i class="fas fa-trash"></i></button>' +
            '</div></td></tr>').join('');
    } catch (err) { tratarErro(err); }
}

function limparFormFun() {
    $('formFun').reset();
    $('funId').value = '';
    $('funTitulo').textContent = 'Cadastrar funcionário';
    $('funSalvar').textContent = 'Cadastrar';
    $('funCancelar').hidden = true;
    $('funSenhaDica').textContent = 'Mínimo de 6 caracteres.';
}

$('formFun').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = $('funId').value;
    const dados = {
        nome: $('funNome').value.trim(), usuario: $('funUsuario').value.trim(),
        senha: $('funSenha').value, perfil: $('funPerfil').value, ativo: $('funAtivo').checked
    };
    if (!dados.nome || !dados.usuario) { avisar('Preencha o nome e o usuário.', 'erro'); return; }
    if (!id && !dados.senha) { avisar('Defina uma senha para o novo funcionário.', 'erro'); return; }
    try {
        if (id) await api('funcionarios/' + id, 'PUT', dados);
        else await api('funcionarios', 'POST', dados);
        avisar(id ? 'Funcionário atualizado.' : 'Funcionário cadastrado.');
        limparFormFun();
        carregarFuncionarios();
    } catch (err) { tratarErro(err); }
});
$('funCancelar').addEventListener('click', limparFormFun);

$('tabelaFun').addEventListener('click', async (e) => {
    const editar = e.target.closest('[data-editar]');
    const excluir = e.target.closest('[data-excluir]');
    if (editar) {
        const f = funcionarios.find(x => x.id === Number(editar.dataset.editar));
        if (!f) return;
        $('funId').value = f.id;
        $('funNome').value = f.nome;
        $('funUsuario').value = f.usuario;
        $('funSenha').value = '';
        $('funPerfil').value = f.perfil;
        $('funAtivo').checked = f.ativo;
        $('funTitulo').textContent = 'Editar funcionário';
        $('funSalvar').textContent = 'Salvar alterações';
        $('funCancelar').hidden = false;
        $('funSenhaDica').textContent = 'Deixe em branco para manter a senha atual.';
        $('formFun').scrollIntoView({ behavior: 'smooth', block: 'center' });
        $('funNome').focus();
    }
    if (excluir) {
        const f = funcionarios.find(x => x.id === Number(excluir.dataset.excluir));
        if (!f) return;
        const ok = await confirmar({ titulo: 'Excluir funcionário', mensagem: 'Excluir a conta de "' + f.nome + '"? Quem já registrou atracações só pode ser desativado.', botao: 'Excluir', perigo: true });
        if (!ok) return;
        try {
            await api('funcionarios/' + f.id, 'DELETE');
            avisar('Funcionário excluído.');
            carregarFuncionarios();
        } catch (err) { tratarErro(err); }
    }
});

// ==================== SESSÃO E INICIALIZAÇÃO ====================

$('btnSair').addEventListener('click', async () => {
    try { await api('auth/logout', 'POST'); } catch (e) { /* já saiu */ }
    location.href = 'login.html';
});

// Carrega a aba histórico/funcionários só quando ela é aberta
document.querySelectorAll('#abas [data-bs-toggle="tab"]').forEach(botao => {
    botao.addEventListener('shown.bs.tab', () => {
        const alvo = botao.dataset.bsTarget;
        if (alvo === '#aba-historico') { paginaHist = 1; carregarHistorico(); }
        if (alvo === '#aba-funcionarios') carregarFuncionarios();
        if (alvo === '#aba-agora' || alvo === '#aba-atracar') carregarCais();
    });
});

(async function iniciar() {
    try {
        eu = await api('auth/me');
    } catch (err) {
        location.href = 'login.html';
        return;
    }
    $('quemNome').textContent = eu.nome + (eu.perfil === 'admin' ? ' (administrador)' : '');
    if (eu.perfil === 'admin') $('abaFuncionarios').hidden = false;
    preencherTipos($('atTipo'));
    preencherTipos($('embTipo'));
    await Promise.all([carregarCais(), carregarEmbarcacoes()]);
    setInterval(() => { if (!document.hidden) carregarCais(); }, 30000);
})();
