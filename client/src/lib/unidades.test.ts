import { describe, expect, it } from 'vitest';
import type { Medida } from './types';
import {
  chaveUnidade,
  formatarQuantidade,
  lerChaveUnidade,
  opcoesUnidade,
  quantidadeBase,
  siglaUnidade,
  unidadeBase,
  unidadeSugerida,
} from './unidades';

const caixa: Medida = { id: 7, nome: 'Caixa', sigla: 'cx', quantidade: 240, unidade: 'ml', usado_em: 0 };
const lata: Medida = { id: 8, nome: 'Lata', sigla: 'lt', quantidade: 395, unidade: 'g', usado_em: 0 };
const medidas = new Map([
  [caixa.id, caixa],
  [lata.id, lata],
]);

describe('conversão para a unidade base', () => {
  it.each([
    [1.5, 'kg', 1500],
    [250, 'g', 250],
    [2, 'l', 2000],
    [300, 'ml', 300],
    [12, 'un', 12],
  ] as const)('%s %s = %s na unidade base', (qtd, unidade, esperado) => {
    expect(quantidadeBase(qtd, { unidade, medida_id: null }, medidas)).toBe(esperado);
  });

  it('medida personalizada: 2 caixas de 240 ml = 480 ml', () => {
    expect(quantidadeBase(2, { unidade: 'ml', medida_id: caixa.id }, medidas)).toBe(480);
  });

  it('medida personalizada cadastrada em kg ou l também converte', () => {
    const saco: Medida = { id: 9, nome: 'Saco', sigla: 'sc', quantidade: 5, unidade: 'kg', usado_em: 0 };
    expect(quantidadeBase(1, { unidade: 'kg', medida_id: saco.id }, new Map([[saco.id, saco]]))).toBe(5000);
  });

  it('unidade base de cada tipo', () => {
    expect([unidadeBase('kg'), unidadeBase('g'), unidadeBase('l'), unidadeBase('ml'), unidadeBase('un')]).toEqual([
      'g',
      'g',
      'ml',
      'ml',
      'un',
    ]);
  });
});

describe('unidade sugerida ao usar um ingrediente na receita', () => {
  it('comprado em kg: sugere g', () => {
    expect(unidadeSugerida({ unidade: 'kg', medida_id: null })).toEqual({ unidade: 'g', medida_id: null });
  });
  it('comprado em l: sugere ml', () => {
    expect(unidadeSugerida({ unidade: 'l', medida_id: null })).toEqual({ unidade: 'ml', medida_id: null });
  });
  it('comprado numa medida personalizada: sugere a própria medida', () => {
    expect(unidadeSugerida({ unidade: 'ml', medida_id: caixa.id })).toEqual({ unidade: 'ml', medida_id: caixa.id });
  });
});

describe('opções de unidade nos formulários', () => {
  it('para um ingrediente em g, só mostra unidades de peso (e medidas de peso)', () => {
    const chaves = opcoesUnidade([caixa, lata], 'g').map((o) => o.chave);
    expect(chaves).toEqual(['g', 'kg', `m${lata.id}`]);
  });

  it('para um ingrediente em ml, só mostra unidades de volume', () => {
    const chaves = opcoesUnidade([caixa, lata], 'l').map((o) => o.chave);
    expect(chaves).toEqual(['ml', 'l', `m${caixa.id}`]);
  });

  it('sem filtro, mostra todas', () => {
    expect(opcoesUnidade([caixa, lata])).toHaveLength(7);
  });

  it('a chave da opção volta para a mesma unidade', () => {
    const ref = { unidade: 'ml' as const, medida_id: caixa.id };
    expect(lerChaveUnidade(chaveUnidade(ref), medidas)).toEqual(ref);
    expect(lerChaveUnidade(chaveUnidade({ unidade: 'kg', medida_id: null }), medidas)).toEqual({ unidade: 'kg', medida_id: null });
  });

  it('chave de uma medida que não existe mais não quebra', () => {
    expect(lerChaveUnidade('m999', medidas).medida_id).toBeNull();
  });
});

describe('texto da quantidade', () => {
  it('mostra a medida personalizada com o tamanho', () => {
    expect(formatarQuantidade(2, { unidade: 'ml', medida_id: caixa.id }, medidas)).toBe('2 cx (240 ml)');
  });
  it('litro aparece como "L" maiúsculo; as outras unidades não mudam', () => {
    expect(['g', 'kg', 'ml', 'l', 'un'].map(siglaUnidade)).toEqual(['g', 'kg', 'ml', 'L', 'un']);
    expect(formatarQuantidade(2, { unidade: 'l', medida_id: null }, medidas)).toBe('2 L');
    const galao: Medida = { id: 11, nome: 'Galão', sigla: 'gl', quantidade: 5, unidade: 'l', usado_em: 0 };
    expect(formatarQuantidade(1, { unidade: 'l', medida_id: galao.id }, new Map([[galao.id, galao]]))).toBe('1 gl (5 L)');
  });

  it('nas opções de unidade, o litro também aparece como "L"', () => {
    expect(opcoesUnidade([], 'ml').map((o) => o.rotulo)).toEqual(['ml', 'L']);
    expect(opcoesUnidade([]).find((o) => o.chave === 'l')?.rotulo).toBe('litros (L)');
  });

  it('mostra unidade básica', () => {
    expect(formatarQuantidade(1.5, { unidade: 'kg', medida_id: null }, medidas)).toBe('1,5 kg');
  });
});
