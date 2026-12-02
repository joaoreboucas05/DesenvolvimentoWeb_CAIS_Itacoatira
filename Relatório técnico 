# Relatório Técnico — Cais de Itacoatiara

**Universidade Federal do Amazonas — UFAM**
**Instituto de Ciências Exatas e Tecnologia — ICET**
Curso de Sistemas de Informação · Disciplina: Programação Web
Docente: Antônio Alberto
Discente: João Paulo Nascimento Rebouças — Matrícula 22351500

---

## Sumário

1. [Introdução e justificativa](#1-introdução-e-justificativa)
2. [Levantamento de requisitos](#2-levantamento-de-requisitos)
3. [Arquitetura e tecnologias](#3-arquitetura-e-tecnologias)
4. [Banco de dados](#4-banco-de-dados)
5. [Rotas da API](#5-rotas-da-api)
6. [Descrição técnica do código](#6-descrição-técnica-do-código)
7. [Manual de instalação e execução](#7-manual-de-instalação-e-execução)
8. [Testes realizados e considerações finais](#8-testes-realizados-e-considerações-finais)

---

## 1. Introdução e justificativa

O sistema substitui o controle em papel das embarcações do Cais de Itacoatiara por uma aplicação web, com registro de quem está atracado, de quem saiu e do espaço que ainda resta no cais.

No controle em papel, saber o que está atracado agora, em que ordem e há quanto tempo exige folhear anotações, e o histórico fica espalhado em folhas. A aplicação guarda tudo em um banco de dados e responde a essas perguntas na hora.

A ideia nasceu de um programa em C feito em uma disciplina anterior. Ele simulava o cais como uma fila de barcos, com capacidade de 200 metros, e oferecia atracar, atracar com prioridade (emergência), desancorar, listar, baixar a lista e buscar por nome. Esses requisitos foram mantidos e levados para uma arquitetura web full stack: API em Node.js com Express, banco PostgreSQL e interface em HTML, CSS e JavaScript.

**Objetivo geral:** permitir que os funcionários do cais controlem as atracações com segurança e rapidez, e que qualquer pessoa consulte, sem senha, quais embarcações estão atracadas.

**Objetivos específicos:**

- Registrar atracação e desembarque, respeitando a capacidade de 200 m do cais.
- Dar prioridade a embarcações de emergência na fila.
- Manter o histórico completo de passagens, sem apagar registros.
- Separar o acesso público (somente consulta) do acesso dos funcionários (login e senha).

---

## 2. Levantamento de requisitos

O sistema atende três perfis, tem 14 requisitos funcionais e 7 não funcionais, e todos foram implementados e testados.

### 2.1 Perfis de usuário

| Perfil | Acesso | O que pode fazer |
|---|---|---|
| Público | Sem senha | Ver as embarcações atracadas agora e o espaço livre |
| Funcionário do cais | Login e senha | Atracar, desembarcar, consultar histórico, buscar, baixar a lista e cadastrar embarcações |
| Administrador | Login e senha (perfil admin) | Tudo do funcionário, mais o cadastro de funcionários |

### 2.2 Requisitos funcionais

| Código | Requisito | Perfil |
|---|---|---|
| RF01 | Exibir as embarcações atracadas agora, o espaço ocupado e o espaço livre, com atualização automática | Público |
| RF02 | Autenticar funcionários por usuário e senha e encerrar a sessão ao sair | Funcionário |
| RF03 | Atracar uma embarcação já cadastrada ou nova, respeitando a capacidade do cais | Funcionário |
| RF04 | Atracar embarcação de emergência, que passa na frente da fila | Funcionário |
| RF05 | Em emergência sem espaço, liberar vaga desembarcando as embarcações mais antigas, mediante confirmação | Funcionário |
| RF06 | Registrar o desembarque de uma embarcação atracada | Funcionário |
| RF07 | Listar as embarcações atracadas na ordem da fila, com a posição de cada uma | Funcionário |
| RF08 | Buscar embarcação atracada pelo nome e informar sua posição | Funcionário |
| RF09 | Baixar a lista de atracadas em arquivo CSV | Funcionário |
| RF10 | Consultar o histórico de atracações com filtros por nome, situação e período, com paginação | Funcionário |
| RF11 | Cadastrar, editar, listar e excluir embarcações | Funcionário |
| RF12 | Cadastrar, editar, listar e excluir funcionários, e ativar ou desativar contas | Administrador |
| RF13 | Registrar quem fez cada atracação e cada desembarque | Sistema |
| RF14 | Corrigir a observação de um registro de atracação | Funcionário |

### 2.3 Requisitos não funcionais

| Código | Requisito |
|---|---|
| RNF01 | Senhas guardadas com hash scrypt e sal aleatório, nunca em texto puro |
| RNF02 | Sessão por cookie HttpOnly e SameSite estrito, com validade de 8 horas |
| RNF03 | Bloqueio de 15 minutos após 5 tentativas de login erradas pelo mesmo IP |
| RNF04 | Rotas de funcionários protegidas no servidor, não só escondidas na interface |
| RNF05 | Interface responsiva, com leitura correta em tela de celular |
| RNF06 | Dados vindos do banco escapados antes de entrar no HTML, contra XSS |
| RNF07 | Datas exibidas no horário de Manaus (America/Manaus) |

### 2.4 Regras de negócio

- **RN01:** o cais tem capacidade total de 200 m; uma embarcação só atraca se o comprimento dela couber no espaço livre.
- **RN02:** a fila segue a ordem de chegada; emergências ficam à frente das comuns e atrás de outras emergências.
- **RN03:** uma embarcação não pode estar atracada duas vezes ao mesmo tempo.
- **RN04:** o desembarque não apaga nada; apenas preenche a data de saída, formando o histórico.
- **RN05:** embarcação ou funcionário com histórico não pode ser excluído; o funcionário só pode ser desativado.
- **RN06:** sempre deve existir ao menos um administrador ativo, e ninguém desativa ou exclui a própria conta.
- **RN07:** ao liberar vaga para uma emergência, saem primeiro as embarcações comuns mais antigas e só depois as emergências.

### 2.5 Casos de uso principais

| Caso de uso | Ator | Fluxo principal |
|---|---|---|
| Consultar o cais | Público | Abre a página inicial, vê a régua do cais e a lista de atracadas |
| Atracar embarcação | Funcionário | Entra no painel, abre a aba Atracar, informa a embarcação, o sistema confere o espaço e registra |
| Atracar emergência sem vaga | Funcionário | Marca emergência, o sistema avisa que falta espaço, o funcionário confirma e as mais antigas saem |
| Desembarcar | Funcionário | Na aba Cais agora, clica em Desembarcar e confirma |
| Consultar histórico | Funcionário | Na aba Histórico, aplica filtros e navega pelas páginas |
| Gerenciar funcionários | Administrador | Na aba Funcionários, cria, edita, desativa ou exclui contas |

---

## 3. Arquitetura e tecnologias

O sistema tem três camadas: navegador (HTML, CSS e JavaScript), API em Node.js com Express e banco PostgreSQL, ligadas por requisições HTTP em JSON.

### 3.1 Tecnologias

| Camada | Tecnologia | Uso |
|---|---|---|
| Front-end | HTML5, CSS3, JavaScript, Bootstrap 5.3 | Páginas, estilo responsivo, abas, janelas de confirmação |
| Comunicação | Fetch API | Chamadas à API em JSON, com cookie de sessão |
| Back-end | Node.js e Express 5 | Rotas, regras de negócio, autenticação |
| Banco de dados | PostgreSQL, biblioteca `pg` | Persistência, transações, restrições de integridade |
| Segurança | Módulo `crypto` do Node (scrypt) | Hash de senha e tokens de sessão |
| Versionamento | Git e GitHub | Histórico de commits do grupo |

As únicas dependências instaladas pelo npm são `express` e `pg`.

### 3.2 Camadas e responsabilidades

- **Rotas públicas** (`/api/publico`, `/api/auth`): não exigem login.
- **Rotas de funcionário** (`/api/atracacoes`, `/api/embarcacoes`): passam pelo middleware `exigirLogin`.
- **Rotas de administrador** (`/api/funcionarios`): passam por `exigirLogin` e `exigirAdmin`.
- **Regras de negócio:** ficam nas rotas de atracação, dentro de uma transação que trava a linha do cais (`SELECT ... FOR UPDATE`), para que duas atracações simultâneas não estourem os 200 m.
- **Arquivos estáticos:** o Express serve a pasta `public/` (página pública, login e painel).

### 3.3 Estrutura de pastas

```text
cais-itacoatiara/
├── server.js           entrada: middlewares, rotas e listen
├── config.js           porta, duração da sessão, cookie seguro
├── db.js               pool de conexões do PostgreSQL
├── db/
│   ├── schema.sql      script SQL das tabelas
│   └── init.js         aplica o schema e cria o administrador
├── middleware/
│   └── auth.js         sessões, exigirLogin, exigirAdmin
├── routes/
│   ├── publico.js      consulta sem senha
│   ├── auth.js         login, logout, me
│   ├── atracacoes.js   atracar, desembarcar, histórico, busca, CSV
│   ├── embarcacoes.js  CRUD de embarcações
│   └── funcionarios.js CRUD de funcionários
├── utils/
│   ├── cais.js         fila e cálculo de espaço
│   ├── senha.js        hash scrypt
│   └── date.js         datas no fuso de Manaus
└── public/
    ├── index.html      página pública
    ├── login.html      entrada de funcionários
    ├── painel.html     painel com cinco abas
    ├── style.css
    └── js/
        ├── comum.js    api(), renderCais(), avisar(), confirmar()
        └── painel.js   lógica do painel
```

---

## 4. Banco de dados

O banco tem quatro tabelas: `cais`, `funcionarios`, `embarcacoes` e `atracacoes`, e cada linha de `atracacoes` registra uma passagem de uma embarcação pelo cais.

### 4.1 Modelo conceitual (DER)

- Uma embarcação tem muitas atracações; cada atracação é de uma embarcação (1:N).
- Um funcionário registra muitas atracações e muitos desembarques; cada atracação tem um funcionário de entrada e, depois, um de saída (1:N duas vezes).
- `cais` tem uma única linha, com o nome e a capacidade total em metros.

**DER · 4 entidades, 3 relacionamentos** — cada atracação liga uma embarcação a dois funcionários.

```mermaid
erDiagram
    embarcacoes ||--o{ atracacoes : "1:N"
    funcionarios ||--o{ atracacoes : "entrada, N:1"
    funcionarios ||--o{ atracacoes : "saída, N:1"

    embarcacoes {
        int id PK
        string nome "único"
        string tipo
        int tamanho_m
        string responsavel
        timestamptz data_cadastro
    }
    atracacoes {
        int id PK
        int embarcacao_id FK
        int tamanho_m
        boolean prioridade "emergência"
        timestamptz data_entrada
        timestamptz data_saida "nula = atracada"
        int funcionario_entrada_id FK
        int funcionario_saida_id FK
        string observacao
    }
    funcionarios {
        int id PK
        string nome
        string usuario "único"
        text senha_hash
        string perfil
        boolean ativo
        timestamptz data_cadastro
    }
    cais {
        smallint id PK
        string nome
        int capacidade_m "200"
    }
```

A tabela `cais` (uma linha, 200 m) não tem chave estrangeira: o limite é conferido na hora de atracar. As duas ligações com `funcionarios` registram quem fez a entrada e quem fez a saída.

### 4.2 Modelo lógico relacional

#### `cais`

| Coluna | Tipo | Restrição |
|---|---|---|
| id | SMALLINT | PK, fixo em 1 (CHECK id = 1) |
| nome | VARCHAR(120) | NOT NULL |
| capacidade_m | INTEGER | NOT NULL, maior que 0 |

#### `funcionarios`

| Coluna | Tipo | Restrição |
|---|---|---|
| id | SERIAL | PK |
| nome | VARCHAR(120) | NOT NULL |
| usuario | VARCHAR(40) | NOT NULL, UNIQUE |
| senha_hash | TEXT | NOT NULL (formato `salt:hash`) |
| perfil | VARCHAR(12) | NOT NULL, `admin` ou `funcionario` |
| ativo | BOOLEAN | NOT NULL, padrão TRUE |
| data_cadastro | TIMESTAMPTZ | NOT NULL, padrão NOW() |

#### `embarcacoes`

| Coluna | Tipo | Restrição |
|---|---|---|
| id | SERIAL | PK |
| nome | VARCHAR(100) | NOT NULL, único sem diferenciar maiúsculas |
| tipo | VARCHAR(30) | NOT NULL |
| tamanho_m | INTEGER | NOT NULL, maior que 0 |
| responsavel | VARCHAR(100) | opcional |
| data_cadastro | TIMESTAMPTZ | NOT NULL, padrão NOW() |

#### `atracacoes`

| Coluna | Tipo | Restrição |
|---|---|---|
| id | SERIAL | PK |
| embarcacao_id | INTEGER | FK para `embarcacoes`, ON DELETE RESTRICT |
| tamanho_m | INTEGER | NOT NULL, comprimento no momento da atracação |
| prioridade | BOOLEAN | NOT NULL, TRUE = emergência |
| data_entrada | TIMESTAMPTZ | NOT NULL, padrão NOW() |
| data_saida | TIMESTAMPTZ | NULL enquanto atracada; não pode ser anterior à entrada |
| funcionario_entrada_id | INTEGER | FK para `funcionarios`, NOT NULL |
| funcionario_saida_id | INTEGER | FK para `funcionarios`, preenchida no desembarque |
| observacao | VARCHAR(255) | opcional |

### 4.3 Decisões de modelagem

- `data_saida` nula indica embarcação atracada agora; assim atual e histórico ficam na mesma tabela e nada é apagado.
- Um índice único parcial (`ux_atracacao_aberta`, onde `data_saida IS NULL`) impede a mesma embarcação de ter duas atracações abertas.
- `tamanho_m` é copiado para `atracacoes`, para que editar o cadastro depois não altere o espaço contado de um registro passado.
- As chaves estrangeiras usam `RESTRICT`, o que protege o histórico contra exclusões.
- O script completo está em `db/schema.sql`.

---

## 5. Rotas da API

A API tem 19 rotas em quatro grupos; todas respondem em JSON (exceto o CSV) e os erros vêm como `{ "erro": "mensagem" }` com código 400, 401, 403, 404, 409 ou 429.

### 5.1 Acesso público e autenticação

| Método | URL | Corpo enviado | Resposta |
|---|---|---|---|
| GET | `/api/publico/cais` | — | 200 `{ nome, capacidadeM, ocupadoM, livreM, atracadas[] }` |
| POST | `/api/auth/login` | `{ usuario, senha }` | 200 `{ id, nome, usuario, perfil }` e cookie de sessão; 401 credenciais erradas; 429 bloqueio |
| POST | `/api/auth/logout` | — | 200 `{ ok: true }` |
| GET | `/api/auth/me` | — | 200 dados do usuário logado; 401 sem sessão |

### 5.2 Atracações (exigem login)

| Método | URL | Corpo ou parâmetros | Resposta |
|---|---|---|---|
| GET | `/api/atracacoes/atuais` | — | 200 resumo do cais com `atracadas[]` em ordem de fila |
| GET | `/api/atracacoes/buscar` | `?nome=` (busca parcial) | 200 lista com a posição de cada uma |
| GET | `/api/atracacoes/exportar` | — | 200 arquivo CSV com as atracadas |
| GET | `/api/atracacoes/historico` | `?busca=&situacao=&de=&ate=&pagina=&limite=` | 200 `{ total, pagina, limite, itens[] }` |
| POST | `/api/atracacoes` | `{ embarcacaoId }` ou `{ nome, tipo, tamanhoM, responsavel }`, mais `{ prioridade, liberarEspaco, observacao }` | 201 `{ id, nome, posicao, livreM, desembarcadasAuto[] }`; 409 sem espaço ou já atracada |
| PUT | `/api/atracacoes/:id/desembarque` | — | 200 `{ ok, nome, livreM }`; 404 se não existe ou já saiu |
| PUT | `/api/atracacoes/:id/observacao` | `{ observacao }` | 200 `{ ok: true }` |

No histórico, `situacao` aceita `todas`, `atracada` ou `desembarcada`; `de` e `ate` usam o formato `AAAA-MM-DD`. Quando o 409 de falta de espaço vem de uma emergência, a resposta traz `podeLiberar: true`, e o cliente reenvia o mesmo POST com `liberarEspaco: true`.

### 5.3 Embarcações (exigem login)

| Método | URL | Corpo | Resposta |
|---|---|---|---|
| GET | `/api/embarcacoes` | opcional `?busca=` | 200 lista com o campo `atracada` |
| POST | `/api/embarcacoes` | `{ nome, tipo, tamanhoM, responsavel }` | 201 embarcação criada; 400 dados inválidos; 409 nome repetido |
| PUT | `/api/embarcacoes/:id` | mesmo corpo do POST | 200 embarcação atualizada; 404; 409 |
| DELETE | `/api/embarcacoes/:id` | — | 200 `{ ok: true }`; 409 se tem histórico |

**Tipos aceitos:** Lancha, Voadeira, Barco regional, Balsa, Catraia, Navio e Outro.

### 5.4 Funcionários (exigem login de administrador)

| Método | URL | Corpo | Resposta |
|---|---|---|---|
| GET | `/api/funcionarios` | — | 200 lista de funcionários, sem o hash da senha |
| POST | `/api/funcionarios` | `{ nome, usuario, senha, perfil, ativo }` | 201 funcionário criado; 409 usuário repetido |
| PUT | `/api/funcionarios/:id` | mesmo corpo; senha em branco mantém a atual | 200 atualizado; 409 se deixaria o sistema sem administrador |
| DELETE | `/api/funcionarios/:id` | — | 200 `{ ok: true }`; 409 se tem histórico ou é a própria conta |

### 5.5 Exemplo completo: atracar emergência sem espaço

```http
POST /api/atracacoes
{ "nome": "Ambulancha", "tipo": "Lancha", "tamanhoM": 20, "prioridade": true }
```

```http
409 Conflict
{ "erro": "Essa embarcação excede o espaço livre (10 m livres, 20 m necessários).",
  "livreM": 10, "necessarioM": 20, "podeLiberar": true }
```

```http
POST /api/atracacoes   (mesmo corpo, com "liberarEspaco": true)
```

```http
201 Created
{ "id": 4, "nome": "Ambulancha", "livreM": 70, "posicao": 1,
  "desembarcadasAuto": ["Rio Madeira"] }
```

---

## 6. Descrição técnica do código

O código separa servidor, middlewares, rotas (que fazem o papel de controllers), utilitários e front-end, e a lógica mais delicada — a atracação com controle de capacidade — roda dentro de uma transação.

### 6.1 Servidor e configuração

- `server.js` cria o app Express, ativa `express.json()` e `express.static('public')`, e monta as rotas em três níveis de proteção: abertas, com `exigirLogin` e com `exigirLogin` + `exigirAdmin`. Uma rota `/api` inexistente devolve 404 em JSON.
- `config.js` lê `PORT`, `SESSAO_HORAS` e o uso de cookie seguro a partir de variáveis de ambiente, com valores padrão.
- `db.js` cria o `Pool` do `pg` com `PG_USER`, `PG_HOST`, `PG_DATABASE`, `PG_PASSWORD` e `PG_PORT`, e testa a conexão ao iniciar.
- `db/init.js` executa `db/schema.sql` e, se não houver funcionários, cria o administrador inicial.

### 6.2 Middlewares (`middleware/auth.js`)

| Função | O que faz |
|---|---|
| `criarSessao` | Gera um token aleatório de 32 bytes, guarda os dados do funcionário em um `Map` na memória e grava o token em cookie HttpOnly, SameSite estrito |
| `sessaoDaRequisicao` | Lê o cookie, confere se a sessão existe e não expirou |
| `exigirLogin` | Responde 401 sem sessão válida; com sessão, coloca o funcionário em `req.funcionario` |
| `exigirAdmin` | Responde 403 se `req.funcionario.perfil` não for `admin` |
| `encerrarSessao` e `encerrarSessoesDoFuncionario` | Fazem o logout e derrubam as sessões de quem teve senha, perfil ou situação alterados |

As sessões ficam na memória do processo; reiniciar o servidor desloga todos, o que é suficiente para este projeto.

### 6.3 Rotas e regras de negócio (`routes/`)

- **`auth.js`:** confere a senha com `conferirSenha` e conta falhas por IP em um `Map`; na quinta falha seguida bloqueia por 15 minutos.
- **`publico.js`:** devolve apenas nome, tipo, tamanho, posição, emergência e horário de chegada, sem dados de funcionários.
- **`embarcacoes.js`:** a função `validar` normaliza e checa nome, tipo, tamanho e responsável; erros do PostgreSQL viram respostas claras (`23505` nome repetido, `23503` registro com histórico).
- **`funcionarios.js`:** a função `restaAdmin` garante que sempre sobre um administrador ativo.
- **`atracacoes.js`:** concentra as regras de fila e capacidade.

**Fluxo do `POST /api/atracacoes`, tudo em uma transação:**

1. `BEGIN` e `SELECT ... FOR UPDATE` na linha do cais, que faz atracações simultâneas esperarem uma pela outra.
2. Identifica a embarcação pelo `embarcacaoId` ou pelo nome; se for nova, cadastra.
3. Rejeita se já estiver atracada ou se for maior que o cais inteiro.
4. Calcula o espaço livre; se a embarcação não couber e não for emergência confirmada, responde 409.
5. Em emergência com `liberarEspaco`, desembarca as mais antigas (comuns primeiro) até caber, anotando o motivo na observação de cada uma.
6. Insere a atracação e faz `COMMIT`; qualquer erro faz `ROLLBACK`.

A ordem da fila vem de uma única cláusula SQL, `ORDER BY prioridade DESC, data_entrada ASC, id ASC`, definida em `utils/cais.js`; a posição de cada embarcação é o seu índice nessa lista.

### 6.4 Utilitários (`utils/`)

- **`cais.js`:** `listarAtuais` e `obterResumo`, usados pela rota pública e pelas rotas de funcionário, para os dois acessos mostrarem sempre o mesmo cálculo.
- **`senha.js`:** `gerarHash` e `conferirSenha` com `crypto.scrypt`, sal aleatório e `timingSafeEqual`.
- **`date.js`:** `dataHoraBR` formata datas como `dd/mm/aaaa hh:mm` no fuso `America/Manaus`.

### 6.5 Front-end (`public/`)

| Arquivo | Funções principais |
|---|---|
| `js/comum.js` | `api()` envolve o Fetch, converte erros HTTP em `Error` com status e mensagem; `esc()` escapa texto antes do `innerHTML`; `renderCais()` desenha a régua; `avisar()` mostra avisos; `confirmar()` abre uma janela de confirmação e devolve uma Promise |
| `index.html` | Chama `GET /api/publico/cais` ao abrir e a cada 30 segundos, e monta a régua e a tabela |
| `login.html` | Valida os campos, envia o login e redireciona; quem já está logado vai direto ao painel |
| `js/painel.js` | Controla as cinco abas: `carregarCais`, o formulário de atracar (`sincronizarAtracar`, `enviarAtracacao`), `carregarHistorico` com paginação, e os CRUDs de embarcações e funcionários |

**Pontos de manipulação do DOM e integração com a API:**

- A régua do cais é gerada por `renderCais`: cada embarcação vira um bloco com `flex` proporcional ao seu comprimento, e o espaço livre aparece tracejado.
- Ao digitar o nome de uma embarcação cadastrada, `sincronizarAtracar` preenche e trava tipo, tamanho e responsável.
- Se o POST de atracar volta 409 com `podeLiberar`, o painel abre a confirmação e reenvia com `liberarEspaco: true`.
- Se qualquer chamada volta 401, `tratarErro` redireciona para a tela de login.
- Os botões das tabelas usam atributos `data-` e delegação de eventos, e o texto vindo do banco passa por `esc()` antes de entrar no HTML.

---

## 7. Manual de instalação e execução

São quatro comandos depois de ter o PostgreSQL rodando: instalar, criar as tabelas, iniciar e abrir o endereço local.

### 7.1 Pré-requisitos

- Node.js 18 ou superior.
- PostgreSQL em execução na máquina.
- Git, para clonar o repositório.

### 7.2 Passo a passo

1. Clone o repositório e entre na pasta do projeto.
2. Instale as dependências:

   ```bash
   npm install
   ```

3. Se o seu PostgreSQL não usa os valores padrão, defina as variáveis de ambiente (veja a tabela abaixo).
4. Crie as tabelas e o administrador inicial:

   ```bash
   npm run db:init
   ```

5. Inicie o servidor:

   ```bash
   npm start
   ```

6. Abra <http://localhost:3000> no navegador. A entrada dos funcionários fica em `/login.html`.

### 7.3 Variáveis de ambiente

| Variável | Padrão | Para que serve |
|---|---|---|
| `PG_USER` | postgres | Usuário do PostgreSQL |
| `PG_PASSWORD` | 123456 | Senha do PostgreSQL |
| `PG_HOST` | localhost | Servidor do banco |
| `PG_DATABASE` | postgres | Nome do banco |
| `PG_PORT` | 5432 | Porta do banco |
| `PORT` | 3000 | Porta do sistema |
| `SESSAO_HORAS` | 8 | Duração da sessão de login |
| `ADMIN_USUARIO` | admin | Usuário do administrador criado no `db:init` |
| `ADMIN_SENHA` | admin123 | Senha do administrador criado no `db:init` |

No Windows (PowerShell), por exemplo:

```powershell
$env:PG_PASSWORD="sua_senha"; $env:PG_DATABASE="nome_do_banco"
npm run db:init
npm start
```

### 7.4 Primeiro acesso

O `db:init` cria o usuário `admin` com a senha `admin123`. Entre com ele, abra a aba Funcionários, troque essa senha e cadastre os funcionários do cais.

### 7.5 Problemas comuns

| Sintoma | Causa provável | O que fazer |
|---|---|---|
| Erro ao conectar ao PostgreSQL | Serviço parado ou senha diferente | Inicie o serviço e confira `PG_PASSWORD` e `PG_DATABASE` |
| `db:init` falha com autenticação | Variáveis não definidas no mesmo terminal | Defina as variáveis e rode o comando de novo |
| Porta 3000 ocupada | Outro programa usa a porta | Defina `PORT` com outro número |
| Login bloqueado | 5 tentativas erradas | Aguarde 15 minutos ou reinicie o servidor |

---

## 8. Testes realizados e considerações finais

Os testes foram manuais, contra um PostgreSQL 16 real e Node.js 22, e cobriram a API pelo `curl` e a interface pelo navegador; não há suíte de testes automatizados.

### 8.1 Testes da API

| Teste | Resultado esperado | Resultado |
|---|---|---|
| Rota de funcionário sem login | 401 | Passou |
| Login com senha errada | 401 e mensagem clara | Passou |
| Atracar três embarcações (80, 70 e 40 m) | 201, 10 m livres | Passou |
| Atracar 20 m com 10 m livres | 409 com o espaço que falta | Passou |
| Atracar de novo uma embarcação já atracada (nome em outra caixa) | 409 | Passou |
| Emergência sem espaço, sem confirmar | 409 com `podeLiberar: true` | Passou |
| Emergência com `liberarEspaco` | 201, posição 1, mais antiga desembarcada | Passou |
| Desembarcar duas vezes o mesmo registro | 200 e depois 404 | Passou |
| Histórico com filtro de datas e paginação | Total e página corretos | Passou |
| Exportar CSV | Arquivo com a lista na ordem da fila | Passou |
| Excluir embarcação com histórico | 409 | Passou |
| Funcionário comum acessa `/api/funcionarios` | 403 | Passou |
| Remover o perfil admin do único administrador | 409 | Passou |
| Logout e nova consulta ao `/api/auth/me` | 401 | Passou |

### 8.2 Testes da interface

A interface foi percorrida no navegador, em tela de computador e de celular: página pública, login com erro e com sucesso, atracar embarcação nova, preenchimento automático de embarcação cadastrada, janela de confirmação da emergência, desembarque, histórico, embarcações e funcionários. Na versão de celular não há rolagem horizontal da página.

### 8.3 Limitações conhecidas

- As sessões e o contador de tentativas de login ficam na memória do servidor; reiniciar o sistema desloga todos e zera o bloqueio.
- O sistema controla um único cais, com capacidade medida em metros lineares.
- Não há recuperação de senha; o administrador redefine a senha de um funcionário pela aba Funcionários.

### 8.4 Trabalhos futuros

- Guardar as sessões no PostgreSQL para sobreviverem a reinicializações.
- Testes automatizados da API.
- Relatórios de movimento por período.

### 8.5 Considerações finais

O projeto levou para a web as regras do programa em C do cais e as completou com banco de dados, histórico, controle de acesso e uma consulta pública. O controle em papel passa a ser um registro único, consultável na hora, que mostra quem está atracado, em que ordem e quanto espaço resta.

### 8.6 Participação dos integrantes

| Integrante | Matrícula | Contribuição |
|---|---|---|
| João Paulo Nascimento Rebouças | 22351500 | Planejamento, organização e Desenvolvimento Full Stack |
