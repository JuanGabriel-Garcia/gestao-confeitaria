import { Router } from 'express';
import type { PoolClient } from 'pg';
import { pool, transacao } from '../db.js';
import {
  carregarMedidas,
  corpo,
  HttpError,
  id,
  idOpcional,
  numero,
  opcao,
  siglaUnidade,
  texto,
  UNIDADES,
  unidadesCompativeis,
  type Unidade,
} from '../validacao.js';

export const receitasRouter = Router();

const CATEGORIAS = ['bolacha', 'bolo', 'docinho', 'preparo'] as const;
type Categoria = (typeof CATEGORIAS)[number];

const SELECT = `
  SELECT r.*,
         COALESCE(
           json_agg(
             json_build_object(
               'id', ri.id,
               'ingrediente_id', ri.ingrediente_id,
               'preparo_id', ri.preparo_id,
               'quantidade', ri.quantidade,
               'unidade', ri.unidade,
               'medida_id', ri.medida_id
             ) ORDER BY ri.id
           ) FILTER (WHERE ri.id IS NOT NULL),
           '[]'
         ) AS itens
    FROM receitas r
    LEFT JOIN receita_ingredientes ri ON ri.receita_id = r.id`;

/** Uma linha da receita: usa um ingrediente OU um preparo. */
interface Item {
  ingrediente_id: number | null;
  preparo_id: number | null;
  quantidade: number;
  unidade: Unidade;
  medida_id: number | null;
}

function lerReceita(body: unknown) {
  const b = corpo(body);
  const categoria = opcao(b, 'categoria', 'Categoria', CATEGORIAS);
  const preparo = categoria === 'preparo';
  const margemBruta = b.margem_lucro;
  // Preparos não têm margem: entram pelo custo nas receitas finais
  const margem_lucro =
    preparo || margemBruta === null || margemBruta === undefined || margemBruta === ''
      ? null
      : numero(b, 'margem_lucro', 'Margem de lucro', { min: 0 });

  if (!Array.isArray(b.itens) || b.itens.length === 0) {
    throw new HttpError(400, 'A receita precisa ter pelo menos um ingrediente.');
  }
  const itens: Item[] = b.itens.map((bruto: unknown, i: number) => {
    const item = corpo(bruto);
    const pos = `Item ${i + 1}`;
    const ingrediente_id = idOpcional(item.ingrediente_id);
    const preparo_id = idOpcional(item.preparo_id);
    if ((ingrediente_id === null) === (preparo_id === null)) {
      throw new HttpError(400, `${pos}: escolha um ingrediente ou um preparo.`);
    }
    return {
      ingrediente_id,
      preparo_id,
      quantidade: numero(item, 'quantidade', `${pos}: quantidade`, { maiorQueZero: true }),
      // Se for medida personalizada, a unidade é corrigida em salvarItens
      unidade: item.medida_id ? 'un' : opcao(item, 'unidade', `${pos}: unidade`, UNIDADES),
      medida_id: idOpcional(item.medida_id),
    };
  });

  return {
    nome: texto(b, 'nome', 'Nome', { max: 150 }),
    categoria,
    modo_preparo: texto(b, 'modo_preparo', 'Modo de preparo', { obrigatorio: false }),
    rendimento: numero(b, 'rendimento', 'Rendimento', { maiorQueZero: true }),
    // No preparo, o rendimento é uma quantidade de verdade (g, ml, un...) para calcular o custo por grama
    unidade_rendimento: preparo
      ? opcao(b, 'unidade_rendimento', 'Unidade do rendimento', UNIDADES)
      : texto(b, 'unidade_rendimento', 'Unidade do rendimento', { obrigatorio: false, max: 30 }) || 'unidades',
    margem_lucro,
    itens,
  };
}

async function salvarItens(client: PoolClient, receitaId: number, categoria: Categoria, itens: Item[]) {
  const idsIngredientes = [...new Set(itens.flatMap((i) => (i.ingrediente_id ? [i.ingrediente_id] : [])))];
  const idsPreparos = [...new Set(itens.flatMap((i) => (i.preparo_id ? [i.preparo_id] : [])))];

  if (categoria === 'preparo' && idsPreparos.length > 0) {
    throw new HttpError(400, 'Um preparo só pode usar ingredientes, não outros preparos.');
  }

  const ingredientes = await client.query<{ id: number; nome: string; unidade: Unidade }>(
    'SELECT id, nome, unidade FROM ingredientes WHERE id = ANY($1)',
    [idsIngredientes],
  );
  const preparos = await client.query<{ id: number; nome: string; categoria: string; unidade_rendimento: Unidade }>(
    'SELECT id, nome, categoria, unidade_rendimento FROM receitas WHERE id = ANY($1)',
    [idsPreparos],
  );
  const ingPorId = new Map(ingredientes.rows.map((r) => [r.id, r]));
  const prepPorId = new Map(preparos.rows.map((r) => [r.id, r]));
  const medidas = await carregarMedidas(client, itens.map((i) => i.medida_id));

  for (const item of itens) {
    const medida = item.medida_id ? medidas.get(item.medida_id) : undefined;
    if (medida) item.unidade = medida.unidade;

    let nome: string;
    let unidadeOrigem: Unidade;
    if (item.preparo_id) {
      const prep = prepPorId.get(item.preparo_id);
      if (!prep || prep.categoria !== 'preparo') throw new HttpError(400, `O preparo #${item.preparo_id} não existe.`);
      if (prep.id === receitaId) throw new HttpError(400, 'Uma receita não pode usar a si mesma.');
      nome = prep.nome;
      unidadeOrigem = prep.unidade_rendimento;
    } else {
      const ing = ingPorId.get(item.ingrediente_id!);
      if (!ing) throw new HttpError(400, `O ingrediente #${item.ingrediente_id} não existe.`);
      nome = ing.nome;
      unidadeOrigem = ing.unidade;
    }
    if (!unidadesCompativeis(unidadeOrigem, item.unidade)) {
      throw new HttpError(
        400,
        `A unidade "${medida ? medida.sigla : siglaUnidade(item.unidade)}" não é compatível com "${nome}" (medido em ${siglaUnidade(unidadeOrigem)}).`,
      );
    }
    await client.query(
      `INSERT INTO receita_ingredientes (receita_id, ingrediente_id, preparo_id, quantidade, unidade, medida_id)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [receitaId, item.ingrediente_id, item.preparo_id, item.quantidade, item.unidade, item.medida_id],
    );
  }
}

/** Receitas que usam o preparo (com a unidade usada em cada linha). */
async function receitasQueUsam(db: Pick<PoolClient, 'query'>, preparoId: number) {
  const { rows } = await db.query<{ nome: string; unidade: Unidade }>(
    `SELECT r.nome, ri.unidade
       FROM receita_ingredientes ri
       JOIN receitas r ON r.id = ri.receita_id
      WHERE ri.preparo_id = $1
      ORDER BY r.nome`,
    [preparoId],
  );
  return rows;
}

const listaNomes = (rows: { nome: string }[]) => [...new Set(rows.map((r) => `"${r.nome}"`))].join(', ');

async function buscar(receitaId: number) {
  const { rows } = await pool.query(`${SELECT} WHERE r.id = $1 GROUP BY r.id`, [receitaId]);
  return rows[0];
}

receitasRouter.get('/', async (_req, res) => {
  const { rows } = await pool.query(`${SELECT} GROUP BY r.id ORDER BY r.nome`);
  res.json(rows);
});

receitasRouter.get('/:id', async (req, res) => {
  const receita = await buscar(id(req.params.id));
  if (!receita) throw new HttpError(404, 'Receita não encontrada.');
  res.json(receita);
});

receitasRouter.post('/', async (req, res) => {
  const r = lerReceita(req.body);
  const novoId = await transacao(async (client) => {
    const { rows } = await client.query<{ id: number }>(
      `INSERT INTO receitas (nome, categoria, modo_preparo, rendimento, unidade_rendimento, margem_lucro)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [r.nome, r.categoria, r.modo_preparo, r.rendimento, r.unidade_rendimento, r.margem_lucro],
    );
    await salvarItens(client, rows[0].id, r.categoria, r.itens);
    return rows[0].id;
  });
  res.status(201).json(await buscar(novoId));
});

receitasRouter.put('/:id', async (req, res) => {
  const receitaId = id(req.params.id);
  const r = lerReceita(req.body);
  await transacao(async (client) => {
    const atual = await client.query<{ categoria: Categoria }>('SELECT categoria FROM receitas WHERE id = $1 FOR UPDATE', [
      receitaId,
    ]);
    if (!atual.rows[0]) throw new HttpError(404, 'Receita não encontrada.');

    // Preparo em uso: não pode deixar de ser preparo nem mudar o tipo de unidade do rendimento
    if (atual.rows[0].categoria === 'preparo') {
      const usos = await receitasQueUsam(client, receitaId);
      if (usos.length > 0 && r.categoria !== 'preparo') {
        throw new HttpError(
          409,
          `Este preparo é usado nas receitas ${listaNomes(usos)}. Remova-o delas antes de mudar a categoria.`,
        );
      }
      if (usos.some((u) => !unidadesCompativeis(u.unidade, r.unidade_rendimento as Unidade))) {
        throw new HttpError(
          409,
          `Este preparo é usado nas receitas ${listaNomes(usos)} com uma unidade de outro tipo. ` +
            'Escolha um rendimento compatível (g/kg, ml/L ou un) ou ajuste as receitas antes.',
        );
      }
    }

    await client.query(
      `UPDATE receitas
          SET nome = $1, categoria = $2, modo_preparo = $3, rendimento = $4,
              unidade_rendimento = $5, margem_lucro = $6, atualizado_em = now()
        WHERE id = $7`,
      [r.nome, r.categoria, r.modo_preparo, r.rendimento, r.unidade_rendimento, r.margem_lucro, receitaId],
    );
    await client.query('DELETE FROM receita_ingredientes WHERE receita_id = $1', [receitaId]);
    await salvarItens(client, receitaId, r.categoria, r.itens);
  });
  res.json(await buscar(receitaId));
});

receitasRouter.delete('/:id', async (req, res) => {
  const receitaId = id(req.params.id);
  const usos = await receitasQueUsam(pool, receitaId);
  if (usos.length > 0) {
    throw new HttpError(409, `Não é possível excluir: o preparo é usado nas receitas ${listaNomes(usos)}.`);
  }
  const { rowCount } = await pool.query('DELETE FROM receitas WHERE id = $1', [receitaId]);
  if (!rowCount) throw new HttpError(404, 'Receita não encontrada.');
  res.status(204).end();
});
