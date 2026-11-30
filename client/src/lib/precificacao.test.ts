import { describe, expect, it } from 'vitest';
import {
  custoItem,
  custoPorUnidadeBase,
  montarCatalogo,
  origemDoItem,
  precificar,
  precificarReceita,
  type EntradaItem,
} from './precificacao';
import type { Gasto, Ingrediente, ItemReceita, Medida, Receita, Unidade } from './types';

// ---------- Dados de exemplo ----------

function ingrediente(id: number, nome: string, quantidade_padrao: number, unidade: Unidade, preco: number, medida_id: number | null = null): Ingrediente {
  return { id, nome, unidade, medida_id, quantidade_padrao, preco, usado_em: 0, atualizado_em: '', preco_alterado_em: null, custo_base_anterior: null };
}

const CAIXA: Medida = { id: 1, nome: 'Caixa', sigla: 'cx', quantidade: 240, unidade: 'ml', usado_em: 0 };
const medidas = new Map([[CAIXA.id, CAIXA]]);
const semMedidas = new Map<number, Medida>();

const farinha = ingrediente(1, 'Farinha', 1, 'kg', 6); // R$ 0,006 / g
const chocolate = ingrediente(2, 'Chocolate', 1000, 'g', 40); // R$ 0,04 / g
const leiteCondensado = ingrediente(3, 'Leite condensado', 395, 'g', 7.9); // R$ 0,02 / g
const creme = ingrediente(4, 'Creme de leite', 1, 'un', 4.8, CAIXA.id); // 1 cx (240 ml) = R$ 0,02 / ml
const leite = ingrediente(5, 'Leite', 1, 'l', 5); // R$ 0,005 / ml
const ovo = ingrediente(6, 'Ovo', 12, 'un', 9); // R$ 0,75 / un

function item(origem: { ingrediente_id?: number; preparo_id?: number }, quantidade: number, unidade: Unidade, medida_id: number | null = null): ItemReceita {
  return { ingrediente_id: origem.ingrediente_id ?? null, preparo_id: origem.preparo_id ?? null, quantidade, unidade, medida_id };
}

function receita(id: number, nome: string, dados: Partial<Receita> & Pick<Receita, 'itens'>): Receita {
  return {
    id,
    nome,
    categoria: 'bolo',
    modo_preparo: '',
    rendimento: 1,
    unidade_rendimento: 'unidades',
    margem_lucro: null,
    atualizado_em: '',
    ...dados,
  };
}

function gasto(id: number, nome: string, tipo: Gasto['tipo'], valor: number, ativo = true): Gasto {
  return { id, nome, tipo, valor, ativo };
}

const entrada = (origem: EntradaItem['origem'], quantidade: number, unidade: Unidade, medida_id: number | null = null): EntradaItem => ({
  origem,
  quantidade,
  unidade,
  medida_id,
});

// ---------- Testes ----------

describe('custo por unidade base (R$ por g, ml ou un)', () => {
  it('ingrediente comprado em kg vira preço por grama', () => {
    expect(custoPorUnidadeBase(farinha, semMedidas)).toBeCloseTo(0.006, 10);
  });

  it('ingrediente comprado em g', () => {
    expect(custoPorUnidadeBase(leiteCondensado, semMedidas)).toBeCloseTo(0.02, 10);
  });

  it('ingrediente comprado em litro vira preço por ml', () => {
    expect(custoPorUnidadeBase(leite, semMedidas)).toBeCloseTo(0.005, 10);
  });

  it('ingrediente comprado por unidade', () => {
    expect(custoPorUnidadeBase(ovo, semMedidas)).toBeCloseTo(0.75, 10);
  });

  it('ingrediente comprado numa medida personalizada (1 caixa de 240 ml por R$ 4,80)', () => {
    expect(custoPorUnidadeBase({ ...creme, unidade: 'ml' }, medidas)).toBeCloseTo(0.02, 10);
  });

  it('quantidade padrão zero não gera divisão por zero', () => {
    expect(custoPorUnidadeBase({ ...farinha, quantidade_padrao: 0 }, semMedidas)).toBe(0);
  });
});

describe('custo de um item da receita', () => {
  it('converte g/kg: 500 g ou 0,5 kg de farinha custam o mesmo (R$ 3,00)', () => {
    expect(custoItem(farinha, 500, { unidade: 'g', medida_id: null }, semMedidas)).toBeCloseTo(3, 10);
    expect(custoItem(farinha, 0.5, { unidade: 'kg', medida_id: null }, semMedidas)).toBeCloseTo(3, 10);
  });

  it('converte ml/l: 200 ml de leite = R$ 1,00', () => {
    expect(custoItem(leite, 200, { unidade: 'ml', medida_id: null }, semMedidas)).toBeCloseTo(1, 10);
  });

  it('usa medida personalizada na receita: 2 caixas de creme (480 ml) = R$ 9,60', () => {
    const cremeEmMl = { ...creme, unidade: 'ml' as Unidade };
    expect(custoItem(cremeEmMl, 2, { unidade: 'ml', medida_id: CAIXA.id }, medidas)).toBeCloseTo(9.6, 10);
  });

  it('meia dúzia de ovos = R$ 4,50', () => {
    expect(custoItem(ovo, 6, { unidade: 'un', medida_id: null }, semMedidas)).toBeCloseTo(4.5, 10);
  });
});

describe('precificação da receita', () => {
  // 500 g de farinha (R$ 3) + 175 g de chocolate (R$ 7) = R$ 10 de ingredientes
  const itens = [entrada(farinha, 500, 'g'), entrada(chocolate, 175, 'g')];

  it('sem gastos: preço = custo × (1 + margem)', () => {
    const p = precificar(itens, [], 30, 1, semMedidas);
    expect(p.custoIngredientes).toBeCloseTo(10, 10);
    expect(p.custoGastos).toBe(0);
    expect(p.custoTotal).toBeCloseTo(10, 10);
    expect(p.lucro).toBeCloseTo(3, 10);
    expect(p.precoVenda).toBeCloseTo(13, 10);
  });

  it('gastos fixos somam em R$ e percentuais incidem sobre o custo dos ingredientes', () => {
    const gastos = [gasto(1, 'Gás', 'fixo', 2.5), gasto(2, 'Luz', 'percentual', 10)];
    const p = precificar(itens, gastos, 30, 1, semMedidas);
    expect(p.gastos.map((g) => g.valor)).toEqual([2.5, 1]);
    expect(p.custoGastos).toBeCloseTo(3.5, 10);
    expect(p.custoTotal).toBeCloseTo(13.5, 10);
    expect(p.lucro).toBeCloseTo(4.05, 10);
    expect(p.precoVenda).toBeCloseTo(17.55, 10);
  });

  it('gastos desativados não entram na conta', () => {
    const p = precificar(itens, [gasto(1, 'Gás', 'fixo', 2.5, false)], 30, 1, semMedidas);
    expect(p.gastos).toHaveLength(0);
    expect(p.custoTotal).toBeCloseTo(10, 10);
  });

  it('divide preço e custo pelo rendimento (10 fatias)', () => {
    const p = precificar(itens, [], 30, 10, semMedidas);
    expect(p.precoUnitario).toBeCloseTo(1.3, 10);
    expect(p.custoUnitario).toBeCloseTo(1, 10);
  });

  it('rendimento inválido (zero) não divide por zero: considera 1', () => {
    const p = precificar(itens, [], 30, 0, semMedidas);
    expect(p.precoUnitario).toBeCloseTo(13, 10);
  });

  it('margem zero: vende pelo custo', () => {
    const p = precificar(itens, [], 0, 1, semMedidas);
    expect(p.precoVenda).toBeCloseTo(p.custoTotal, 10);
    expect(p.lucro).toBe(0);
  });

  it('ignora linhas sem ingrediente ou com quantidade vazia/inválida', () => {
    const p = precificar(
      [...itens, entrada(undefined, 100, 'g'), entrada(farinha, 0, 'g'), entrada(farinha, NaN, 'g')],
      [],
      30,
      1,
      semMedidas,
    );
    expect(p.custoIngredientes).toBeCloseTo(10, 10);
  });

  it('receita sem itens custa zero', () => {
    const p = precificar([], [], 30, 1, semMedidas);
    expect(p.custoTotal).toBe(0);
    expect(p.precoVenda).toBe(0);
  });
});

describe('preparos (massas, recheios)', () => {
  // Massa: 1 kg de farinha (R$ 6) + 450 g de chocolate (R$ 18) = R$ 24, rende 1.200 g → R$ 0,02/g
  const massa = receita(10, 'Massa de chocolate', {
    categoria: 'preparo',
    rendimento: 1200,
    unidade_rendimento: 'g',
    itens: [item({ ingrediente_id: farinha.id }, 1, 'kg'), item({ ingrediente_id: chocolate.id }, 450, 'g')],
  });
  // Bolo: 500 g de massa (R$ 10) + 100 g de chocolate (R$ 4) = R$ 14
  const bolo = receita(20, 'Bolo de chocolate', {
    itens: [item({ preparo_id: massa.id }, 500, 'g'), item({ ingrediente_id: chocolate.id }, 100, 'g')],
  });
  const ingredientes = [farinha, chocolate];

  it('o catálogo calcula o custo da fornada e o custo por grama do preparo', () => {
    const catalogo = montarCatalogo(ingredientes, [massa, bolo], semMedidas);
    const p = catalogo.preparos.get(massa.id)!;
    expect(p.preco).toBeCloseTo(24, 10);
    expect(p.quantidade_padrao).toBe(1200);
    expect(custoPorUnidadeBase(p, semMedidas)).toBeCloseTo(0.02, 10);
  });

  it('só receitas da categoria "preparo" entram como preparo', () => {
    const catalogo = montarCatalogo(ingredientes, [massa, bolo], semMedidas);
    expect([...catalogo.preparos.keys()]).toEqual([massa.id]);
  });

  it('o bolo paga só a parte da massa que usa', () => {
    const catalogo = montarCatalogo(ingredientes, [massa, bolo], semMedidas);
    const p = precificarReceita(bolo, catalogo, [], 30);
    expect(p.custoIngredientes).toBeCloseTo(14, 10);
    expect(p.precoVenda).toBeCloseTo(18.2, 10);
  });

  it('rendimento em kg dá o mesmo custo por grama que em g', () => {
    const emKg = { ...massa, rendimento: 1.2, unidade_rendimento: 'kg' };
    const catalogo = montarCatalogo(ingredientes, [emKg], semMedidas);
    expect(custoPorUnidadeBase(catalogo.preparos.get(massa.id)!, semMedidas)).toBeCloseTo(0.02, 10);
  });

  it('a receita pode usar o preparo em outra unidade do mesmo tipo (0,5 kg de massa)', () => {
    const boloKg = { ...bolo, itens: [item({ preparo_id: massa.id }, 0.5, 'kg')] };
    const catalogo = montarCatalogo(ingredientes, [massa, boloKg], semMedidas);
    expect(precificarReceita(boloKg, catalogo, [], 30).custoIngredientes).toBeCloseTo(10, 10);
  });

  it('mudar o preço de um ingrediente da massa muda o preço do bolo', () => {
    const farinhaMaisCara = { ...farinha, preco: 18 }; // massa passa a custar 36 → R$ 0,03/g
    const catalogo = montarCatalogo([farinhaMaisCara, chocolate], [massa, bolo], semMedidas);
    expect(precificarReceita(bolo, catalogo, [], 30).custoIngredientes).toBeCloseTo(19, 10); // 15 + 4
  });

  it('preparos não levam gastos gerais nem margem: eles só entram no bolo final', () => {
    const gastos = [gasto(1, 'Gás', 'fixo', 2)];
    const catalogo = montarCatalogo(ingredientes, [massa, bolo], semMedidas);
    expect(catalogo.preparos.get(massa.id)!.preco).toBeCloseTo(24, 10); // sem o gás
    const p = precificarReceita(bolo, catalogo, gastos, 30);
    expect(p.custoTotal).toBeCloseTo(16, 10); // 14 + 2, cobrado uma vez só
  });

  it('gasto percentual incide sobre ingredientes e preparos do bolo', () => {
    const catalogo = montarCatalogo(ingredientes, [massa, bolo], semMedidas);
    const p = precificarReceita(bolo, catalogo, [gasto(1, 'Luz', 'percentual', 10)], 0);
    expect(p.custoGastos).toBeCloseTo(1.4, 10);
  });

  it('preparo ou ingrediente excluído é ignorado na conta', () => {
    const catalogo = montarCatalogo(ingredientes, [bolo], semMedidas); // massa não existe mais
    expect(origemDoItem(bolo.itens[0], catalogo)).toBeUndefined();
    expect(precificarReceita(bolo, catalogo, [], 30).custoIngredientes).toBeCloseTo(4, 10);
  });
});

describe('margem da receita', () => {
  const catalogo = montarCatalogo([farinha], [], semMedidas);
  const base = receita(1, 'Bolacha', { itens: [item({ ingrediente_id: farinha.id }, 1, 'kg')] }); // R$ 6

  it('sem margem própria, usa a margem padrão', () => {
    expect(precificarReceita(base, catalogo, [], 30).precoVenda).toBeCloseTo(7.8, 10);
  });

  it('margem própria tem prioridade sobre a padrão', () => {
    expect(precificarReceita({ ...base, margem_lucro: 50 }, catalogo, [], 30).precoVenda).toBeCloseTo(9, 10);
  });

  it('margem própria de 0% é respeitada (não cai para a padrão)', () => {
    expect(precificarReceita({ ...base, margem_lucro: 0 }, catalogo, [], 30).precoVenda).toBeCloseTo(6, 10);
  });
});
