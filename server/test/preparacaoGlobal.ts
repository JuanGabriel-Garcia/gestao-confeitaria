import pg from 'pg';
import { ESQUEMA_TESTE } from './esquema.js';

/** Antes de todos os testes: recria o esquema de testes vazio. Depois: apaga o esquema. */
export default async function preparar() {
  if (!process.env.DATABASE_URL) return; // o erro com explicação aparece em preparacao.ts
  const cliente = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await cliente.connect();
  await cliente.query(`DROP SCHEMA IF EXISTS ${ESQUEMA_TESTE} CASCADE`);
  await cliente.query(`CREATE SCHEMA ${ESQUEMA_TESTE}`);
  await cliente.end();

  return async () => {
    const fim = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await fim.connect();
    await fim.query(`DROP SCHEMA IF EXISTS ${ESQUEMA_TESTE} CASCADE`);
    await fim.end();
  };
}
