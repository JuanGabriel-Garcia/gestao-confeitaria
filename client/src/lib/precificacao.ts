import type { Gasto, Ingrediente, ItemReceita, Receita, Unidade, UnidadeRef } from './types';
import { quantidadeBase, type MapaMedidas } from './unidades';

/** O que é preciso para saber o custo de algo usado numa receita: quanto custa uma certa quantidade. */
export type DadosPreco = Pick<Ingrediente, 'unidade' | 'medida_id' | 'quantidade_padrao' | 'preco'>;

/** Custo de 1 unidade base (1 g, 1 ml ou 1 un) do ingrediente ou preparo. */
export function custoPorUnidadeBase(ing: DadosPreco, medidas: MapaMedidas): number {
  const base = quantidadeBase(ing.quantidade_padrao, ing, medidas);
  return base > 0 ? ing.preco / base : 0;
}

/** Custo de uma quantidade de ingrediente (ou preparo) usada na receita. */
export function custoItem(ing: DadosPreco, quantidade: number, ref: UnidadeRef, medidas: MapaMedidas): number {
  return quantidadeBase(quantidade, ref, medidas) * custoPorUnidadeBase(ing, medidas);
}

// ---------- Preparos (massas, recheios...) ----------

/** Preparo visto como um "ingrediente": custa `preco` (soma dos ingredientes) por `quantidade_padrao` (rendimento). */
export interface PreparoCusto extends DadosPreco {
  receita: Receita;
  nome: string;
}

/** Ingredientes e preparos disponíveis para montar receitas, já com os custos calculados. */
export interface Catalogo {
  ingredientes: Map<number, Ingrediente>;
  preparos: Map<number, PreparoCusto>;
  medidas: MapaMedidas;
}

export function montarCatalogo(ingredientes: Ingrediente[], receitas: Receita[], medidas: MapaMedidas): Catalogo {
  const porId = new Map(ingredientes.map((i) => [i.id, i]));
  const vazio: Catalogo = { ingredientes: porId, preparos: new Map(), medidas };
  const preparos = new Map<number, PreparoCusto>();
  for (const receita of receitas) {
    if (receita.categoria !== 'preparo') continue;
    preparos.set(receita.id, {
      receita,
      nome: receita.nome,
      unidade: receita.unidade_rendimento as Unidade,
      medida_id: null,
      quantidade_padrao: receita.rendimento,
      // Preparos só usam ingredientes, então o catálogo sem preparos basta
      preco: custoDosItens(receita.itens, vazio),
    });
  }
  return { ingredientes: porId, preparos, medidas };
}

/** O ingrediente ou preparo de uma linha da receita (undefined se foi removido). */
export function origemDoItem(item: Pick<ItemReceita, 'ingrediente_id' | 'preparo_id'>, catalogo: Catalogo) {
  if (item.preparo_id !== null) return catalogo.preparos.get(item.preparo_id);
  if (item.ingrediente_id !== null) return catalogo.ingredientes.get(item.ingrediente_id);
  return undefined;
}

function custoDosItens(itens: ItemReceita[], catalogo: Catalogo): number {
  return somarCustos(
    itens.map((item) => ({ ...item, origem: origemDoItem(item, catalogo) })),
    catalogo.medidas,
  );
}

// ---------- Precificação ----------

export interface LinhaGasto {
  gasto: Gasto;
  valor: number;
}

export interface Precificacao {
  custoIngredientes: number;
  gastos: LinhaGasto[];
  custoGastos: number;
  custoTotal: number;
  margem: number;
  lucro: number;
  precoVenda: number;
  precoUnitario: number;
  custoUnitario: number;
}

export interface EntradaItem extends UnidadeRef {
  /** Ingrediente ou preparo usado na linha */
  origem: DadosPreco | undefined;
  quantidade: number;
}

function somarCustos(itens: EntradaItem[], medidas: MapaMedidas): number {
  return itens.reduce((soma, item) => {
    if (!item.origem || !(item.quantidade > 0)) return soma;
    return soma + custoItem(item.origem, item.quantidade, item, medidas);
  }, 0);
}

/**
 * Calcula o preço de uma receita:
 *   custo total = ingredientes e preparos + gastos gerais
 *   preço de venda = custo total × (1 + margem%)
 */
export function precificar(
  itens: EntradaItem[],
  gastos: Gasto[],
  margem: number,
  rendimento: number,
  medidas: MapaMedidas,
): Precificacao {
  const custoIngredientes = somarCustos(itens, medidas);

  const linhas: LinhaGasto[] = gastos
    .filter((g) => g.ativo)
    .map((gasto) => ({
      gasto,
      valor: gasto.tipo === 'fixo' ? gasto.valor : (custoIngredientes * gasto.valor) / 100,
    }));
  const custoGastos = linhas.reduce((s, l) => s + l.valor, 0);

  const custoTotal = custoIngredientes + custoGastos;
  const lucro = (custoTotal * margem) / 100;
  const precoVenda = custoTotal + lucro;
  const div = rendimento > 0 ? rendimento : 1;

  return {
    custoIngredientes,
    gastos: linhas,
    custoGastos,
    custoTotal,
    margem,
    lucro,
    precoVenda,
    precoUnitario: precoVenda / div,
    custoUnitario: custoTotal / div,
  };
}

/** Atalho para precificar uma receita já salva. */
export function precificarReceita(
  receita: Receita,
  catalogo: Catalogo,
  gastos: Gasto[],
  margemPadrao: number,
): Precificacao {
  return precificar(
    receita.itens.map((item) => ({ ...item, origem: origemDoItem(item, catalogo) })),
    gastos,
    receita.margem_lucro ?? margemPadrao,
    receita.rendimento,
    catalogo.medidas,
  );
}
