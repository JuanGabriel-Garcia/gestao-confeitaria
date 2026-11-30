import { describe, expect, it } from 'vitest';
import { ingredientesNaData, inicioDoHistorico, variacaoDaReceita, variacaoPercentual } from './historicoPrecos';
import { custoPorUnidadeBase } from './precificacao';
import type { Ingrediente, Receita, RegistroPreco, Unidade } from './types';

const semMedidas = new Map();

function ingrediente(id: number, nome: string, quantidade_padrao: number, unidade: Unidade, preco: number): Ingrediente {
  return {
    id, nome, unidade, medida_id: null, quantidade_padrao, preco,
    usado_em: 0, atualizado_em: '', preco_alterado_em: null, custo_base_anterior: null,
  };
}

let proximoId = 1;
function registro(ingrediente_id: number, data: string, custo_base: number): RegistroPreco {
  return {
    id: proximoId++, ingrediente_id, preco: 0, quantidade_padrao: 1, unidade: 'g', medida_id: null, custo_base,
    registrado_em: `${data}T12:00:00Z`,
  };
}

// Hoje: farinha R$ 7,50/kg e chocolate R$ 50/kg
const farinha = ingrediente(1, 'Farinha', 1, 'kg', 7.5);
const chocolate = ingrediente(2, 'Chocolate', 1000, 'g', 50);
const historico = [
  registro(farinha.id, '2026-01-10', 0.006), // R$ 6/kg
  registro(farinha.id, '2026-06-01', 0.0075), // reajuste para R$ 7,50/kg
  registro(chocolate.id, '2026-01-10', 0.04), // R$ 40/kg
  registro(chocolate.id, '2026-09-01', 0.05), // reajuste para R$ 50/kg
];

const receita = (dados: Partial<Receita> & Pick<Receita, 'id' | 'itens'>): Receita => ({
  nome: 'Receita', categoria: 'bolo', modo_preparo: '', rendimento: 1, unidade_rendimento: 'un', margem_lucro: null,
  atualizado_em: '', ...dados,
});

describe('preço dos ingredientes numa data passada', () => {
  it('usa o último preço registrado até a data', () => {
    const [f, c] = ingredientesNaData([farinha, chocolate], historico, new Date('2026-07-01'));
    expect(custoPorUnidadeBase(f, semMedidas)).toBeCloseTo(0.0075, 10);
    expect(custoPorUnidadeBase(c, semMedidas)).toBeCloseTo(0.04, 10);
  });

  it('antes do primeiro registro, usa o mais antigo conhecido', () => {
    const [f] = ingredientesNaData([farinha], historico, new Date('2025-01-01'));
    expect(custoPorUnidadeBase(f, semMedidas)).toBeCloseTo(0.006, 10);
  });

  it('sem histórico, fica com o preço atual', () => {
    const [f] = ingredientesNaData([farinha], [], new Date('2026-01-01'));
    expect(f).toBe(farinha);
  });

  it('o preço antigo vira custo por grama, mesmo se o ingrediente é comprado em kg', () => {
    const [f] = ingredientesNaData([farinha], historico, new Date('2026-02-01'));
    expect(f).toMatchObject({ unidade: 'g', quantidade_padrao: 1, preco: 0.006, medida_id: null });
  });

  it('registros no mesmo dia: vale o último', () => {
    const h = [registro(farinha.id, '2026-03-01', 0.006), registro(farinha.id, '2026-03-01', 0.007)];
    const [f] = ingredientesNaData([farinha], h, new Date('2026-03-02'));
    expect(f.preco).toBe(0.007);
  });
});

describe('variação do custo de uma receita', () => {
  // 500 g de farinha + 100 g de chocolate
  const bolo = receita({
    id: 10,
    itens: [
      { ingrediente_id: farinha.id, preparo_id: null, quantidade: 500, unidade: 'g', medida_id: null },
      { ingrediente_id: chocolate.id, preparo_id: null, quantidade: 100, unidade: 'g', medida_id: null },
    ],
  });

  it('compara o custo na data com o de hoje', () => {
    // Em fevereiro: 500 × 0,006 + 100 × 0,04 = 3 + 4 = 7. Hoje: 3,75 + 5 = 8,75 (+25%)
    const v = variacaoDaReceita(bolo, [farinha, chocolate], [bolo], historico, semMedidas, new Date('2026-02-01'));
    expect(v.antes).toBeCloseTo(7, 10);
    expect(v.agora).toBeCloseTo(8.75, 10);
    expect(v.variacao).toBeCloseTo(25, 10);
  });

  it('lista os itens que mudaram, do que mais subiu para o que menos subiu', () => {
    const v = variacaoDaReceita(bolo, [farinha, chocolate], [bolo], historico, semMedidas, new Date('2026-02-01'));
    expect(v.linhas.map((l) => [l.nome, +l.antes.toFixed(2), +l.agora.toFixed(2)])).toEqual([
      ['Chocolate', 4, 5],
      ['Farinha', 3, 3.75],
    ]);
  });

  it('desde uma data recente, só o que mudou depois dela aparece', () => {
    const v = variacaoDaReceita(bolo, [farinha, chocolate], [bolo], historico, semMedidas, new Date('2026-07-01'));
    expect(v.linhas.map((l) => l.nome)).toEqual(['Chocolate']);
    expect(v.antes).toBeCloseTo(7.75, 10);
  });

  it('sem nenhum reajuste no período, variação zero e nenhuma linha', () => {
    const v = variacaoDaReceita(bolo, [farinha, chocolate], [bolo], historico, semMedidas, new Date('2026-10-01'));
    expect(v.variacao).toBe(0);
    expect(v.linhas).toEqual([]);
  });

  it('a variação passa pelos preparos: o preço antigo da farinha muda o custo antigo da massa', () => {
    // Massa: 1 kg de farinha, rende 1.000 g. Bolo usa 500 g de massa.
    const massa = receita({
      id: 20, categoria: 'preparo', rendimento: 1000, unidade_rendimento: 'g',
      itens: [{ ingrediente_id: farinha.id, preparo_id: null, quantidade: 1, unidade: 'kg', medida_id: null }],
    });
    const boloComMassa = receita({
      id: 21,
      itens: [{ ingrediente_id: null, preparo_id: massa.id, quantidade: 500, unidade: 'g', medida_id: null }],
    });
    const v = variacaoDaReceita(boloComMassa, [farinha], [massa, boloComMassa], historico, semMedidas, new Date('2026-02-01'));
    expect(v.antes).toBeCloseTo(3, 10); // metade de R$ 6
    expect(v.agora).toBeCloseTo(3.75, 10); // metade de R$ 7,50
    expect(v.linhas[0].nome).toBe('Receita');
  });
});

describe('auxiliares', () => {
  it('variação percentual', () => {
    expect(variacaoPercentual(10, 12.5)).toBeCloseTo(25, 10);
    expect(variacaoPercentual(10, 8)).toBeCloseTo(-20, 10);
    expect(variacaoPercentual(0, 5)).toBeNull();
  });

  it('início do histórico', () => {
    expect(inicioDoHistorico(historico)?.toISOString()).toBe('2026-01-10T12:00:00.000Z');
    expect(inicioDoHistorico([])).toBeNull();
  });
});
