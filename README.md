# Cais de Itacoatiara — controle de embarcações

Sistema web que substitui o controle em papel do cais de Itacoatiara. Projeto da disciplina de
Programação Web (UFAM/ICET). Evolução do programa em C da fila de barcos (capacidade de 200 m,
atracar, atracar com prioridade, desancorar, listar, baixar lista e buscar).

## Dois tipos de acesso

| Acesso | Como entra | O que faz |
|---|---|---|
| Público | `/index.html`, sem senha | Vê as embarcações atracadas agora e o espaço livre (atualiza a cada 30 s) |
| Funcionário | `/login.html`, com usuário e senha | Painel completo: cais agora, atracar, desembarcar, histórico, buscar, baixar lista (CSV) e cadastro de embarcações |
| Administrador | Mesmo login, perfil `admin` | Tudo do funcionário + cadastro de funcionários |

## Regras de negócio (vindas do código em C)

- O cais tem 200 m. Uma embarcação só atraca se o comprimento dela couber no espaço livre.
- A fila é por ordem de chegada; **embarcações de emergência passam na frente** (e ficam atrás de outras emergências).
- Emergência sem espaço: o funcionário pode confirmar e o sistema desembarca as mais antigas (comuns primeiro) até caber, tudo em uma transação.
- Uma embarcação não pode estar atracada duas vezes ao mesmo tempo.
- Nada é apagado: o desembarque só preenche `data_saida`, e isso forma o histórico.

## Stack

Node.js + Express 5, PostgreSQL (`pg`), HTML/CSS/JS puro com Bootstrap 5 e Fetch API.
Senhas com `scrypt` (módulo `crypto` do Node) e sessão por cookie `HttpOnly`. Sem dependências além de `express` e `pg`.

## Como rodar

Pré-requisitos: Node.js 18+ e PostgreSQL.

```bash
npm install
# Variáveis opcionais (valores padrão entre parênteses):
# PG_USER (postgres) PG_PASSWORD (123456) PG_HOST (localhost) PG_DATABASE (postgres) PG_PORT (5432) PORT (3000)
npm run db:init     # cria as tabelas (db/schema.sql) e o administrador inicial
npm start           # http://localhost:3000
```

O `db:init` cria o usuário `admin` com senha `admin123` (ou `ADMIN_USUARIO` / `ADMIN_SENHA`).
**Troque essa senha** na aba Funcionários. Também dá para criar as tabelas só com `psql -f db/schema.sql`.

## Estrutura de pastas

```
server.js              entrada: middlewares, rotas, listen
config.js  db.js       porta/sessão e pool do PostgreSQL
db/schema.sql          script SQL (DER abaixo)   db/init.js  aplica o schema + admin
middleware/auth.js     sessões, exigirLogin, exigirAdmin
routes/                publico, auth, embarcacoes, atracacoes, funcionarios
utils/                 cais.js (fila e espaço), senha.js (scrypt), date.js (fuso America/Manaus)
public/                index.html, login.html, painel.html, style.css, js/comum.js, js/painel.js
```

## Modelo de dados

`cais (1) — (N) ...` é único (capacidade 200 m). `embarcacoes (1) — (N) atracacoes`;
`funcionarios (1) — (N) atracacoes` (quem atracou e quem desembarcou).

- `embarcacoes`: nome (único, sem diferenciar maiúsculas), tipo, tamanho_m, responsavel
- `atracacoes`: embarcacao_id, tamanho_m, prioridade, data_entrada, data_saida (NULL = atracada), funcionario_entrada_id, funcionario_saida_id, observacao
- `funcionarios`: nome, usuario (único), senha_hash, perfil (`admin`/`funcionario`), ativo

## Rotas da API

Públicas
- `GET /api/publico/cais` → `{ nome, capacidadeM, ocupadoM, livreM, atracadas[] }`
- `POST /api/auth/login` `{ usuario, senha }` · `POST /api/auth/logout` · `GET /api/auth/me`

Funcionários (exigem login)
- `GET /api/atracacoes/atuais` · `GET /api/atracacoes/buscar?nome=` · `GET /api/atracacoes/exportar` (CSV)
- `GET /api/atracacoes/historico?busca=&situacao=&de=&ate=&pagina=&limite=`
- `POST /api/atracacoes` `{ embarcacaoId | nome, tipo, tamanhoM, responsavel, prioridade, liberarEspaco, observacao }` → 201 / 409 sem espaço
- `PUT /api/atracacoes/:id/desembarque` · `PUT /api/atracacoes/:id/observacao`
- `GET | POST /api/embarcacoes` · `PUT | DELETE /api/embarcacoes/:id`

Somente administrador
- `GET | POST /api/funcionarios` · `PUT | DELETE /api/funcionarios/:id`

Erros voltam como `{ "erro": "mensagem" }` com 400, 401, 403, 404, 409 ou 429 (5 logins errados por IP = 15 min de bloqueio).
