# Guia: criar o banco de dados e conectar ao sistema

O sistema guarda tudo num banco **PostgreSQL**. São três passos:

1. Ter um PostgreSQL rodando, com um banco vazio e um usuário para ele.
2. Informar o endereço desse banco no arquivo `server/.env`.
3. Iniciar o sistema. As tabelas são criadas automaticamente.

Existem dois jeitos de ter o PostgreSQL:

- **Docker:** mais simples. Se você tem o Docker Desktop, siga a [Opção A](#opção-a-docker).
- **PostgreSQL instalado:** siga a [Opção B](#opção-b-postgresql-instalado-no-computador).

---

## Opção A: Docker

O projeto já traz um `docker-compose.yml` que cria o PostgreSQL com usuário `confeitaria`, senha `confeitaria` e banco `confeitaria`.
Ele usa a porta **5433** para não conflitar com um PostgreSQL que já esteja instalado no computador (que usa a 5432).

1. Instale e abra o **Docker Desktop**: https://www.docker.com/products/docker-desktop
2. Na pasta do projeto, suba o banco:

   ```bash
   docker compose up -d
   ```

3. Crie o arquivo de configuração:

   ```bash
   # Windows (PowerShell)
   Copy-Item server\.env.example server\.env
   # Mac / Linux
   cp server/.env.example server/.env
   ```

4. Abra `server/.env` e deixe assim:

   ```env
   DATABASE_URL=postgresql://confeitaria:confeitaria@localhost:5433/confeitaria
   PORT=3001
   ```

5. Rode `npm run dev` e abra **http://localhost:5173**.

O banco continua guardado no Docker mesmo depois de desligar o computador. Para usar o sistema, o Docker Desktop precisa estar aberto.

---

## Opção B: PostgreSQL instalado no computador

### 1. Instalar o PostgreSQL

Baixe em https://www.postgresql.org/download e escolha o seu sistema.

- **Windows:** use o instalador. Durante a instalação:
  - **Anote a senha** que você definir para o usuário `postgres`. Ela será pedida no próximo passo.
  - Mantenha a porta padrão **5432**.
  - Deixe marcado o **pgAdmin 4** se quiser uma interface gráfica (veja a [Opção B2](#opção-b2-usar-o-pgadmin-interface-gráfica)).
- **Mac:** o jeito mais fácil é o [Postgres.app](https://postgresapp.com) ou `brew install postgresql@17 && brew services start postgresql@17`.
- **Linux (Ubuntu/Debian):** `sudo apt install postgresql`.

> Se já existe um PostgreSQL instalado no seu computador, pule para o passo 2.

### 2. Abrir o terminal do PostgreSQL (psql)

- **Windows:** no **Menu Iniciar**, procure **"SQL Shell (psql)"**. Aperte Enter nas perguntas de servidor, banco, porta e usuário (aceita os valores padrão) e digite a senha do `postgres`.
  Ou pelo PowerShell (troque `17` pela versão instalada):

  ```powershell
  & "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres
  ```

- **Mac (Homebrew / Postgres.app):** `psql postgres`
- **Linux:** `sudo -u postgres psql`

### 3. Criar o usuário e o banco

Dentro do psql (o prompt fica `postgres=#`), cole os comandos abaixo. **Troque a senha** por uma sua:

```sql
CREATE USER confeitaria WITH PASSWORD 'MinhaSenhaForte123';
CREATE DATABASE confeitaria OWNER confeitaria ENCODING 'UTF8';
```

Para sair do psql, digite `\q`.

### 4. Configurar o sistema

Na pasta do projeto, copie o arquivo de exemplo:

```bash
# Windows (PowerShell)
Copy-Item server\.env.example server\.env
# Mac / Linux
cp server/.env.example server/.env
```

Abra `server/.env` e ajuste a linha `DATABASE_URL` com o usuário, a senha e o banco que você criou:

```env
DATABASE_URL=postgresql://confeitaria:MinhaSenhaForte123@localhost:5432/confeitaria
PORT=3001
```

O formato é `postgresql://USUARIO:SENHA@SERVIDOR:PORTA/BANCO`.

> **Senha com caracteres especiais?** Se a senha tiver `@ : / ? # %`, substitua-os no endereço:
> `@` → `%40`, `:` → `%3A`, `/` → `%2F`, `?` → `%3F`, `#` → `%23`, `%` → `%25`.
> É mais simples usar só letras e números.

O arquivo `server/.env` fica só no seu computador: ele está no `.gitignore` e não vai para o GitHub.

### 5. Criar as tabelas e iniciar

Na pasta do projeto:

```bash
npm install          # só na primeira vez
npm run db:init      # cria as tabelas (opcional: o sistema também cria ao iniciar)
npm run dev          # inicia a API e o site
```

Se aparecer `Tabelas criadas/verificadas com sucesso.`, a conexão está funcionando.
Abra **http://localhost:5173** no navegador.

---

## Opção B2: usar o pgAdmin (interface gráfica)

Em vez dos passos 2 e 3 da Opção B, dá para criar o usuário e o banco pelo **pgAdmin 4**, que normalmente vem junto com o PostgreSQL no Windows.

1. Abra o **pgAdmin 4** e conecte no servidor PostgreSQL com a senha do `postgres`.
2. Clique com o botão direito em **Login/Group Roles** → **Create** → **Login/Group Role...**
   - Aba *General*: Name = `confeitaria`
   - Aba *Definition*: Password = sua senha
   - Aba *Privileges*: marque **Can login?**
3. Clique com o botão direito em **Databases** → **Create** → **Database...**
   - Database = `confeitaria`, Owner = `confeitaria`
4. Continue a partir do **passo 4 da Opção B**.

---

## Estrutura das tabelas

O arquivo [server/db/schema.sql](server/db/schema.sql) contém a estrutura completa. Resumo:

| Tabela                 | Para que serve                                                                 |
| ---------------------- | ------------------------------------------------------------------------------ |
| `medidas`              | Medidas personalizadas (caixa, lata, xícara...) e quanto cada uma equivale.     |
| `ingredientes`         | Nome, unidade (g, kg, ml, l, un), quantidade padrão e preço pago por ela.       |
| `receitas`             | Nome, categoria (bolacha, bolo, docinho ou **preparo**), modo de preparo, rendimento, margem. Preparos são massas, recheios etc.; o rendimento deles é em g, ml ou un. |
| `receita_ingredientes` | Quais ingredientes **ou preparos** cada receita usa e em que quantidade.       |
| `gastos_gerais`        | Água, luz, gás etc. Valor fixo (R$) por receita ou percentual (%).             |
| `configuracoes`        | Margem de lucro padrão (começa em 30%).                                        |
| `ingrediente_precos`   | Histórico de preços: uma linha a cada mudança de preço ou embalagem de um ingrediente, com o custo por g/ml/un da época. |

O banco começa **vazio**: ingredientes, receitas e gastos são cadastrados pelo próprio site.
Rodar `npm run db:init` de novo é seguro: ele só cria o que falta e nunca apaga dados.

---

## Problemas comuns

| Mensagem                                                  | O que fazer                                                                                  |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `A variável DATABASE_URL não foi definida`                | O arquivo `server/.env` não existe. Crie-o a partir do `server/.env.example`.                 |
| `password authentication failed for user ...`             | Usuário ou senha errados no `DATABASE_URL`.                                                   |
| `database "confeitaria" does not exist`                   | O banco não foi criado. Refaça o passo 3 da Opção B.                                          |
| `connect ECONNREFUSED 127.0.0.1:5432` (ou `:5433`)        | O banco está parado. **Docker:** abra o Docker Desktop e rode `docker compose up -d`. **Windows:** abra *Serviços* e inicie o serviço `postgresql-x64-<versão>`. **Mac:** `brew services start postgresql@17`. **Linux:** `sudo systemctl start postgresql`. |
| `permission denied for schema public`                     | O banco não pertence ao usuário. No psql: `ALTER DATABASE confeitaria OWNER TO confeitaria;`  |
| `'docker' não é reconhecido` / `command not found: docker` | O Docker Desktop não está instalado ou não está aberto.                                      |
| `Port 5433 is already allocated`                          | Outro programa usa a porta 5433. Troque `'5433:5432'` no `docker-compose.yml` por outra porta (ex.: `'5434:5432'`) e use a mesma no `DATABASE_URL`. |
| Faixa vermelha "Sem conexão com o banco de dados" no site | A API não conseguiu conectar. Veja a mensagem no terminal onde rodou `npm run dev`.           |

**Esqueci a senha do usuário `postgres` (Windows).** Abra como administrador o arquivo
`C:\Program Files\PostgreSQL\<versão>\data\pg_hba.conf`, troque `scram-sha-256` por `trust` nas linhas de `127.0.0.1` e `::1`,
reinicie o serviço `postgresql-x64-<versão>` e entre no psql sem senha. Rode `ALTER USER postgres PASSWORD 'nova_senha';`,
volte o arquivo para `scram-sha-256` e reinicie o serviço novamente.

---

## Backup dos dados

Para salvar uma cópia de tudo o que foi cadastrado (PostgreSQL instalado; no Windows, use o caminho completo `C:\Program Files\PostgreSQL\<versão>\bin\pg_dump.exe`):

```bash
pg_dump -U confeitaria -d confeitaria -F c -f backup_confeitaria.dump
```

Para restaurar:

```bash
pg_restore -U confeitaria -d confeitaria --clean backup_confeitaria.dump
```

Com Docker:

```bash
docker compose exec banco pg_dump -U confeitaria -d confeitaria -F c -f /tmp/backup.dump
docker compose cp banco:/tmp/backup.dump ./backup_confeitaria.dump
```
