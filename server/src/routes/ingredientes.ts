import { Router } from 'express';
import { pool, transacao } from '../db.js';
import { registrarPrecoIngrediente } from '../historicoPrecos.js';
import {
  carregarMedidas,
  corpo,
  HttpError,
  id,
  idOpcional,
  numero,
  opcao,
  texto,
  UNIDADES,
  unidadesCompativeis,
  type Unidade,
} from '../validacao.js';

export const ingredientesRouter = Router();

const SELECT = `
  SELECT i.*,
         (SELECT COUNT(DISTINCT ri.receita_id)::int
            FROM receita_ingredientes ri
           WHERE ri.ingrediente_id = i.id) AS usado_em,
         -- Último reajuste: quando foi e qual era o custo por g/ml/un antes dele
         (SELECT p.registrado_em FROM ingrediente_precos p
           WHERE p.ingrediente_id = i.id ORDER BY p.registrado_em DESC, p.id DESC LIMIT 1) AS preco_alterado_em,
         (SELECT p.custo_base FROM ingrediente_precos p
           WHERE p.ingrediente_id = i.id ORDER BY p.registrado_em DESC, p.id DESC OFFSET 1 LIMIT 1) AS custo_base_anterior
    FROM ingredientes i`;

const SELECT_PRECOS = `
  SELECT id, ingrediente_id, preco, quantidade_padrao, unidade, medida_id, custo_base, registrado_em
    FROM ingrediente_precos`;

async function lerIngrediente(body: unknown) {
  const b = corpo(body);
  const medida_id = idOpcional(b.medida_id);
  // Com medida personalizada, a unidade básica vem da própria medida
  const medida = (await carregarMedidas(pool, [medida_id])).get(medida_id ?? 0);
  return {
    nome: texto(b, 'nome', 'Nome', { max: 120 }),
    unidade: medida ? medida.unidade : opcao(b, 'unidade', 'Unidade', UNIDADES),
    medida_id,
    quantidade_padrao: numero(b, 'quantidade_padrao', 'Quantidade padrão', { maiorQueZero: true }),
    preco: numero(b, 'preco', 'Preço', { min: 0 }),
  };
}

async function buscar(ingredienteId: number) {
  const { rows } = await pool.query(`${SELECT} WHERE i.id = $1`, [ingredienteId]);
  return rows[0];
}

ingredientesRouter.get('/', async (_req, res) => {
  const { rows } = await pool.query(`${SELECT} ORDER BY i.nome`);
  res.json(rows);
});

/** Histórico de preços de todos os ingredientes (usado para calcular quanto o custo das receitas mudou). */
ingredientesRouter.get('/precos', async (_req, res) => {
  const { rows } = await pool.query(`${SELECT_PRECOS} ORDER BY ingrediente_id, registrado_em, id`);
  res.json(rows);
});

/** Histórico de preços de um ingrediente, do mais recente para o mais antigo. */
ingredientesRouter.get('/:id/precos', async (req, res) => {
  const ingredienteId = id(req.params.id);
  if (!(await buscar(ingredienteId))) throw new HttpError(404, 'Ingrediente não encontrado.');
  const { rows } = await pool.query(`${SELECT_PRECOS} WHERE ingrediente_id = $1 ORDER BY registrado_em DESC, id DESC`, [
    ingredienteId,
  ]);
  res.json(rows);
});

ingredientesRouter.get('/:id', async (req, res) => {
  const ingrediente = await buscar(id(req.params.id));
  if (!ingrediente) throw new HttpError(404, 'Ingrediente não encontrado.');
  res.json(ingrediente);
});

ingredientesRouter.post('/', async (req, res) => {
  const ing = await lerIngrediente(req.body);
  const novoId = await transacao(async (client) => {
    const { rows } = await client.query<{ id: number }>(
      `INSERT INTO ingredientes (nome, unidade, medida_id, quantidade_padrao, preco)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [ing.nome, ing.unidade, ing.medida_id, ing.quantidade_padrao, ing.preco],
    );
    await registrarPrecoIngrediente(client, rows[0].id);
    return rows[0].id;
  });
  res.status(201).json(await buscar(novoId));
});

ingredientesRouter.put('/:id', async (req, res) => {
  const ingredienteId = id(req.params.id);
  const ing = await lerIngrediente(req.body);

  // Impede trocar para uma unidade de outro tipo (ex.: kg -> un) se o ingrediente já estiver em receitas.
  const usos = await pool.query<{ unidade: Unidade }>(
    'SELECT DISTINCT unidade FROM receita_ingredientes WHERE ingrediente_id = $1',
    [ingredienteId],
  );
  if (usos.rows.some((u) => !unidadesCompativeis(u.unidade, ing.unidade))) {
    throw new HttpError(
      409,
      'Este ingrediente já é usado em receitas com uma unidade de outro tipo. ' +
        'Escolha uma unidade compatível (g/kg, ml/l ou un) ou ajuste as receitas antes.',
    );
  }

  await transacao(async (client) => {
    const { rowCount } = await client.query(
      `UPDATE ingredientes
          SET nome = $1, unidade = $2, medida_id = $3, quantidade_padrao = $4, preco = $5, atualizado_em = now()
        WHERE id = $6`,
      [ing.nome, ing.unidade, ing.medida_id, ing.quantidade_padrao, ing.preco, ingredienteId],
    );
    if (!rowCount) throw new HttpError(404, 'Ingrediente não encontrado.');
    // Só cria linha no histórico se o preço (ou a medida) mudou
    await registrarPrecoIngrediente(client, ingredienteId);
  });
  res.json(await buscar(ingredienteId));
});

ingredientesRouter.delete('/:id', async (req, res) => {
  const ingredienteId = id(req.params.id);
  const usos = await pool.query<{ nome: string }>(
    `SELECT DISTINCT r.nome
       FROM receita_ingredientes ri
       JOIN receitas r ON r.id = ri.receita_id
      WHERE ri.ingrediente_id = $1
      ORDER BY r.nome`,
    [ingredienteId],
  );
  if (usos.rows.length > 0) {
    throw new HttpError(
      409,
      `Não é possível excluir: o ingrediente é usado nas receitas ${usos.rows.map((r) => `"${r.nome}"`).join(', ')}.`,
    );
  }
  const { rowCount } = await pool.query('DELETE FROM ingredientes WHERE id = $1', [ingredienteId]);
  if (!rowCount) throw new HttpError(404, 'Ingrediente não encontrado.');
  res.status(204).end();
});
