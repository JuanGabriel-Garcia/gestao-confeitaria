import type { PoolClient } from 'pg';

/**
 * Histórico de preços dos ingredientes.
 *
 * Registra o preço atual de um ou mais ingredientes, mas só quando algo mudou em relação ao
 * último registro (preço, quantidade, unidade, medida ou o custo por g/ml/un). Assim, editar
 * só o nome não cria linha nova, e mudar o tamanho de uma medida personalizada (ex.: caixa de
 * 240 ml para 200 ml) cria, porque o custo por ml mudou.
 */
const CUSTO_BASE = `(i.preco / (i.quantidade_padrao * COALESCE(m.quantidade, 1)
                     * CASE COALESCE(m.unidade, i.unidade) WHEN 'kg' THEN 1000 WHEN 'l' THEN 1000 ELSE 1 END))::NUMERIC(18,8)`;

async function registrar(db: Pick<PoolClient, 'query'>, filtro: string, valor: number) {
  await db.query(
    `INSERT INTO ingrediente_precos (ingrediente_id, preco, quantidade_padrao, unidade, medida_id, custo_base)
     SELECT i.id, i.preco, i.quantidade_padrao, i.unidade, i.medida_id, ${CUSTO_BASE}
       FROM ingredientes i
       LEFT JOIN medidas m ON m.id = i.medida_id
      WHERE ${filtro} = $1
        AND (SELECT ROW(p.preco, p.quantidade_padrao, p.unidade, p.medida_id, p.custo_base)
               FROM ingrediente_precos p
              WHERE p.ingrediente_id = i.id
              ORDER BY p.registrado_em DESC, p.id DESC
              LIMIT 1)
            IS DISTINCT FROM ROW(i.preco, i.quantidade_padrao, i.unidade, i.medida_id, ${CUSTO_BASE})`,
    [valor],
  );
}

/** Registra o preço do ingrediente (se mudou). */
export const registrarPrecoIngrediente = (db: Pick<PoolClient, 'query'>, ingredienteId: number) =>
  registrar(db, 'i.id', ingredienteId);

/** Registra o preço de todos os ingredientes comprados numa medida (ex.: depois de mudar o tamanho da caixa). */
export const registrarPrecosDaMedida = (db: Pick<PoolClient, 'query'>, medidaId: number) =>
  registrar(db, 'i.medida_id', medidaId);
