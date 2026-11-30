import 'dotenv/config';

/** Esquema separado do banco onde os testes rodam. Os dados reais (esquema "public") não são tocados. */
export const ESQUEMA_TESTE = 'teste_automatizado';

/** DATABASE_URL do server/.env, apontando para o esquema de testes. */
export function urlDoBancoDeTeste(): string {
  const original = process.env.DATABASE_URL;
  if (!original) {
    throw new Error(
      'DATABASE_URL não definida. Os testes da API usam o mesmo banco do sistema (server/.env), ' +
        `num esquema separado ("${ESQUEMA_TESTE}"). Veja o GUIA_BANCO_DE_DADOS.md.`,
    );
  }
  const url = new URL(original);
  url.searchParams.set('options', `-c search_path=${ESQUEMA_TESTE}`);
  return url.toString();
}
