import { afterAll, beforeAll, beforeEach } from 'vitest';
import { ESQUEMA_TESTE, urlDoBancoDeTeste } from './esquema.js';

// Precisa vir antes de carregar a API: o pool de conexões lê DATABASE_URL ao ser criado
process.env.DATABASE_URL = urlDoBancoDeTeste();
const { inicializarBanco, pool } = await import('../src/db.js');

beforeAll(async () => {
  // Trava de segurança: nunca roda testes fora do esquema de testes
  const { rows } = await pool.query<{ esquema: string | null }>('SELECT current_schema() AS esquema');
  if (rows[0].esquema !== ESQUEMA_TESTE) {
    throw new Error(`Os testes deveriam rodar no esquema "${ESQUEMA_TESTE}", mas estão em "${rows[0].esquema}". Abortado.`);
  }
  await inicializarBanco();
});

// Cada teste começa com o banco vazio (só a margem padrão de 30%)
beforeEach(async () => {
  await pool.query(
    `TRUNCATE ${ESQUEMA_TESTE}.receita_ingredientes, ${ESQUEMA_TESTE}.receitas, ${ESQUEMA_TESTE}.ingredientes,
              ${ESQUEMA_TESTE}.medidas, ${ESQUEMA_TESTE}.gastos_gerais, ${ESQUEMA_TESTE}.configuracoes,
              ${ESQUEMA_TESTE}.ingrediente_precos
     RESTART IDENTITY CASCADE`,
  );
  await pool.query(`INSERT INTO ${ESQUEMA_TESTE}.configuracoes (chave, valor) VALUES ('margem_lucro', '30')`);
});

afterAll(async () => {
  await pool.end();
});
