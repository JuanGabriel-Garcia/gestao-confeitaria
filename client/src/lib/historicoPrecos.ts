import { custoItem, montarCatalogo, origemDoItem, precificarReceita, type Catalogo } from './precificacao';
import type { Ingrediente, ItemReceita, Receita, RegistroPreco } from './types';
import { unidadeBase, type MapaMedidas } from './unidades';

/**
 * Como os ingredientes custavam numa data passada, a partir do histórico de preços.
 * Usa o último preço registrado até a data. Se o ingrediente ainda não tinha preço registrado
 * naquela data, usa o mais antigo conhecido. Sem histórico, fica com o preço atual.
 *
 * O preço antigo entra como "custo por g/ml/un" (custo_base), que já guarda a conversão de
 * kg, l ou medida personalizada daquele momento.
 */
export function ingredientesNaData(ingredientes: Ingrediente[], historico: RegistroPreco[], data: Date): Ingrediente[] {
  const porIngrediente = new Map<number, RegistroPreco[]>();
  for (const r of historico) {
    const lista = porIngrediente.get(r.ingrediente_id) ?? [];
    lista.push(r);
    porIngrediente.set(r.ingrediente_id, lista);
  }
  const limite = data.getTime();

  return ingredientes.map((ing) => {
    const registros = (porIngrediente.get(ing.id) ?? []).sort(
      (a, b) => new Date(a.registrado_em).getTime() - new Date(b.registrado_em).getTime() || a.id - b.id,
    );
    if (registros.length === 0) return ing;
    const anteriores = registros.filter((r) => new Date(r.registrado_em).getTime() <= limite);
    const registro = anteriores.at(-1) ?? registros[0];
    return { ...ing, unidade: unidadeBase(ing.unidade), medida_id: null, quantidade_padrao: 1, preco: registro.custo_base };
  });
}

/** Variação percentual de "antes" para "agora" (null se não dá para calcular). */
export function variacaoPercentual(antes: number, agora: number): number | null {
  if (!(antes > 0) || !Number.isFinite(agora)) return null;
  return ((agora - antes) / antes) * 100;
}

export interface LinhaVariacao {
  item: ItemReceita;
  nome: string;
  antes: number;
  agora: number;
}

export interface VariacaoReceita {
  /** Custo dos ingredientes e preparos na data */
  antes: number;
  /** Custo dos ingredientes e preparos hoje */
  agora: number;
  variacao: number | null;
  /** Itens cujo custo mudou, do que mais subiu para o que mais caiu */
  linhas: LinhaVariacao[];
}

/** Quanto o custo dos ingredientes (e preparos) de uma receita mudou desde uma data. */
export function variacaoDaReceita(
  receita: Receita,
  ingredientes: Ingrediente[],
  receitas: Receita[],
  historico: RegistroPreco[],
  medidas: MapaMedidas,
  data: Date,
): VariacaoReceita {
  const catalogoAgora = montarCatalogo(ingredientes, receitas, medidas);
  const catalogoAntes = montarCatalogo(ingredientesNaData(ingredientes, historico, data), receitas, medidas);
  const custo = (catalogo: Catalogo) => precificarReceita(receita, catalogo, [], 0).custoIngredientes;
  const custoDoItem = (item: ItemReceita, catalogo: Catalogo) => {
    const origem = origemDoItem(item, catalogo);
    return origem ? custoItem(origem, item.quantidade, item, medidas) : 0;
  };

  const antes = custo(catalogoAntes);
  const agora = custo(catalogoAgora);
  const linhas = receita.itens
    .map((item) => ({
      item,
      nome: origemDoItem(item, catalogoAgora)?.nome ?? 'Item removido',
      antes: custoDoItem(item, catalogoAntes),
      agora: custoDoItem(item, catalogoAgora),
    }))
    .filter((l) => Math.abs(l.agora - l.antes) >= 0.005)
    .sort((a, b) => b.agora - b.antes - (a.agora - a.antes));

  return { antes, agora, variacao: variacaoPercentual(antes, agora), linhas };
}

/** Data do registro mais antigo do histórico (null se vazio). */
export function inicioDoHistorico(historico: RegistroPreco[]): Date | null {
  if (historico.length === 0) return null;
  return new Date(Math.min(...historico.map((r) => new Date(r.registrado_em).getTime())));
}
