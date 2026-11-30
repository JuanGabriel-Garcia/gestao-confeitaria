# Confeitaria · Gestão e Precificação

Sistema web para precificar receitas de bolachas, bolos e docinhos (incluindo massas e recheios feitos em fornadas), garantindo uma margem de lucro sobre o custo.

## Como funciona o preço

```
custo dos ingredientes = soma de (quantidade usada ÷ quantidade padrão × preço) de cada ingrediente
                         + soma de (quantidade usada × custo por grama) de cada preparo
gastos gerais          = valores fixos (R$) + percentuais (%) sobre o custo dos ingredientes
custo total            = custo dos ingredientes + gastos gerais
preço de venda         = custo total × (1 + margem)      → margem padrão de 30%
preço por unidade      = preço de venda ÷ rendimento
```

As unidades são convertidas automaticamente. Um ingrediente comprado em **kg** pode ser usado em **g** na receita, e um comprado em **l** pode ser usado em **ml**.
Também é possível cadastrar **medidas próprias**, como Caixa (cx) = 240 ml ou Dúzia (dz) = 12 un, e usá-las nos ingredientes e nas receitas.
Quando o preço de um ingrediente, um gasto geral ou a margem muda, **todas as receitas são recalculadas** na hora.

### Preparos (massas, recheios, coberturas)

A massa e o recheio costumam ser feitos em fornadas e usados aos poucos em vários pedidos. Por isso eles são cadastrados como **preparos**:

```
custo do preparo   = soma dos ingredientes de uma fornada
custo por grama    = custo do preparo ÷ rendimento        → ex.: R$ 24,00 ÷ 1.200 g = R$ 0,02/g
na receita final   = 500 g de massa × R$ 0,02 = R$ 10,00
```

- O rendimento é informado em **g, kg, ml, l ou un**. Se parte da fornada se perde, informe o rendimento que sobra de verdade.
- Preparos **não têm margem nem gastos gerais**: eles entram pelo custo na receita final, e a margem é aplicada lá.
- Um preparo usa só ingredientes, não outros preparos.
- Se o preço de um ingrediente da massa muda, o custo da massa e de todos os bolos que a usam é recalculado.

## Funcionalidades

- **Ingredientes:** listar, buscar, cadastrar, editar preço e medida, excluir (bloqueado se estiver em uso numa receita).
- **Receitas:** listar por categoria, ver detalhes com custo de cada ingrediente e preparo, criar e editar com cálculo de preço em tempo real.
- **Preparos:** massas, recheios e coberturas com rendimento e custo por grama, usados em parte nas receitas. Mostra em quais receitas cada preparo é usado; excluir é bloqueado se estiver em uso.
- **Medidas:** cadastro de medidas personalizadas (caixa, lata, xícara...) com quanto cada uma equivale. Podem existir várias com o mesmo nome e tamanhos diferentes.
- **Gastos gerais:** água, luz, gás etc., como valor fixo por receita ou percentual. Podem ser ativados e desativados.
- **Margem de lucro:** padrão global (30%) editável, com opção de margem personalizada por receita.
- **Histórico de preços:** cada mudança de preço de um ingrediente fica registrada. A lista de ingredientes mostra o último reajuste (em %), a edição do ingrediente mostra o histórico completo, e cada receita mostra quanto o custo dos ingredientes mudou em 30 dias, 90 dias, 6 meses ou 1 ano, e o que mais pesou.
- **Uso só pelo teclado:** **Enter** passa para o próximo campo (Shift+Enter volta) em vez de salvar; numa lista, Enter abre a lista, as setas escolhem e Enter confirma e avança. **Setas ← / →** voltam e avançam um campo (num texto, quando o cursor está na ponta). O último passo é o botão de salvar: com ele em foco, Enter salva.
- **Menu pelo teclado:** **↑ / ↓** percorrem o menu lateral e **Enter** abre a tela escolhida com o cursor já no primeiro campo. **Esc** (ou **←** no primeiro campo) volta para o menu. Depois de clicar na tela, **↑ / ↓** rolam a página.
- **Rascunhos:** o que é digitado nos formulários fica guardado no navegador. Trocar de tela ou recarregar a página não apaga nada. Nas telas de cadastro há o botão **Limpar campos** (com confirmação), e na edição aparece um aviso de alterações não salvas com a opção de descartá-las.

## Tecnologias

| Parte         | Tecnologia                                    |
| ------------- | --------------------------------------------- |
| Site          | React 18 + TypeScript + Vite + React Router   |
| API           | Node.js + Express 5 + TypeScript              |
| Banco         | PostgreSQL                                    |

## Como rodar

Passo a passo para rodar o sistema num computador novo, do zero.

### 1. Instale os programas necessários

| Programa        | Para quê                                  | Onde baixar                                    |
| --------------- | ----------------------------------------- | ---------------------------------------------- |
| **Git**         | Baixar o projeto                          | https://git-scm.com/downloads                  |
| **Node.js 18+** | Rodar a API e o site                      | https://nodejs.org (escolha a versão **LTS**)  |

E, para o banco de dados, **um** destes dois:

| Programa           | Como funciona                                          | Onde baixar                                     |
| ------------------ | ------------------------------------------------------ | ----------------------------------------------- |
| **Docker Desktop** | PostgreSQL pronto num contêiner, sem configurar nada   | https://www.docker.com/products/docker-desktop  |
| **PostgreSQL**     | Instalado direto no computador                         | https://www.postgresql.org/download             |

Para conferir se deu certo, abra um terminal novo e rode:

```bash
git --version
node -v      # deve mostrar v18 ou maior
```

### 2. Baixe o projeto

```bash
git clone https://github.com/JuanGabriel-Garcia/gestao-confeitaria.git
cd gestao-confeitaria
npm install
```

### 3. Prepare o banco de dados

Escolha **um** dos caminhos.

**Opção A: Docker (recomendado se você tem o Docker Desktop)**

Com o Docker Desktop aberto, na pasta do projeto:

```bash
docker compose up -d
```

Isso cria um PostgreSQL já com usuário, senha e banco `confeitaria`, na porta **5433**.
Depois crie o arquivo de configuração copiando o modelo:

```bash
# Windows (PowerShell)
Copy-Item server\.env.example server\.env
# Mac / Linux
cp server/.env.example server/.env
```

Abra `server/.env` e deixe a linha do banco assim:

```env
DATABASE_URL=postgresql://confeitaria:confeitaria@localhost:5433/confeitaria
```

**Opção B: PostgreSQL instalado no computador**

Instale o PostgreSQL, crie um usuário e um banco e configure o `server/.env`.
O passo a passo completo está em [GUIA_BANCO_DE_DADOS.md](GUIA_BANCO_DE_DADOS.md).

### 4. Rode o sistema

Na pasta do projeto:

```bash
npm run dev
```

Abra **http://localhost:5173** no navegador.

As tabelas são criadas automaticamente na primeira vez. O banco começa **vazio**: ingredientes, receitas e gastos são cadastrados pelo próprio site.
Para parar o sistema, aperte `Ctrl + C` no terminal. Para rodar de novo outro dia, basta `npm run dev` (e, na Opção A, o Docker Desktop aberto).

#### Tamanho da tela (zoom)

Em monitores grandes, o sistema pode parecer pequeno e sobrar um espaço vazio à direita. O tamanho pode ser ajustado pelo zoom do navegador:

| Como                          | Windows / Linux              | Mac                       |
| ----------------------------- | ---------------------------- | ------------------------- |
| Mouse                         | `Ctrl` + rolar a roda        | (use os atalhos abaixo)   |
| Aumentar                      | `Ctrl` + `+`                 | `Cmd` + `+`               |
| Diminuir                      | `Ctrl` + `-`                 | `Cmd` + `-`               |
| Voltar ao tamanho normal      | `Ctrl` + `0`                 | `Cmd` + `0`               |

Também dá para ajustar pelo menu do navegador (no Chrome e no Edge, os três pontinhos no canto superior → **Zoom**).
O navegador lembra o zoom escolhido para o endereço do sistema, então o ajuste só precisa ser feito uma vez. Em monitores Full HD (1920 px), **125%** costuma deixar a tela bem aproveitada.

Se algo der errado, veja a seção **Problemas comuns** do [GUIA_BANCO_DE_DADOS.md](GUIA_BANCO_DE_DADOS.md#problemas-comuns).

### Comandos

| Comando           | O que faz                                           |
| ----------------- | --------------------------------------------------- |
| `npm run dev`     | Inicia API (porta 3001) e site (porta 5173)         |
| `npm run db:init` | Cria as tabelas no banco (também é feito ao iniciar) |
| `npm run build`   | Gera a versão de produção                           |
| `npm test`        | Roda os testes automatizados (cálculos e API)       |

## Testes

```bash
npm test
```

São dois conjuntos:

- **Cálculos** (`client/src/lib/*.test.ts`): custo dos ingredientes, conversão de unidades e medidas, preparos, gastos gerais, margem e leitura de valores digitados ("7,90", "1.234,56"). Não precisam de banco.
- **API** (`server/test/`): as regras de cada cadastro (validações, bloqueios de exclusão, preparos, unidades compatíveis) contra o PostgreSQL de verdade.

Os testes da API usam o mesmo banco do `server/.env`, mas num **esquema separado** (`teste_automatizado`), criado no início e apagado no final. Os seus dados não são lidos nem alterados, e há uma trava que interrompe os testes se eles não estiverem nesse esquema.

## Estrutura

```
├── GUIA_BANCO_DE_DADOS.md     guia de criação e conexão do banco
├── docker-compose.yml         alternativa: PostgreSQL via Docker
├── server/                    API (Express + PostgreSQL)
│   ├── db/schema.sql          estrutura das tabelas
│   ├── .env.example           modelo de configuração
│   └── src/
│       ├── index.ts           servidor e tratamento de erros
│       ├── db.ts              conexão com o banco
│       ├── validacao.ts       validação dos dados recebidos
│       └── routes/            ingredientes, receitas, medidas, gastos, configuracoes
└── client/                    site (React + TypeScript)
    └── src/
        ├── lib/               API, tipos, unidades, cálculo de preço, formatação
        ├── components/        layout, resumo de preço, componentes visuais
        └── pages/             telas do sistema
```

## Rotas da API

| Método                 | Rota                         | Descrição                    |
| ---------------------- | ---------------------------- | ---------------------------- |
| GET / POST             | `/api/ingredientes`          | Listar / criar ingrediente   |
| GET / PUT / DELETE     | `/api/ingredientes/:id`      | Ver / editar / excluir       |
| GET / POST             | `/api/receitas`              | Listar / criar receita       |
| GET / PUT / DELETE     | `/api/receitas/:id`          | Ver / editar / excluir (preparos são receitas com categoria `preparo`) |
| GET / POST             | `/api/medidas`               | Listar / criar medida        |
| PUT / DELETE           | `/api/medidas/:id`           | Editar / excluir medida      |
| GET / POST             | `/api/gastos`                | Listar / criar gasto geral   |
| PUT / DELETE           | `/api/gastos/:id`            | Editar / excluir gasto       |
| GET / PUT              | `/api/configuracoes`         | Ver / alterar margem padrão  |
| GET                    | `/api/ingredientes/:id/precos` | Histórico de preços de um ingrediente |
| GET                    | `/api/ingredientes/precos`   | Histórico de preços de todos |
| GET                    | `/api/health`                | Verifica conexão com o banco |
