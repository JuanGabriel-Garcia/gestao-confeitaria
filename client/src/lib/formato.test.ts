import { describe, expect, it } from 'vitest';
import { formatarMoeda, formatarMoedaPrecisa, formatarNumero, lerDecimal, paraCampo } from './formato';

// O Intl usa espaço não separável entre "R$" e o número
const semEspacoEspecial = (texto: string) => texto.replace(/ /g, ' ');

describe('leitura de números digitados', () => {
  it.each([
    ['7,90', 7.9],
    ['12,5', 12.5],
    ['12.5', 12.5],
    ['1.234,56', 1234.56],
    ['R$ 7,90', 7.9],
    ['  10  ', 10],
    ['0', 0],
    [',5', 0.5],
    ['-3', -3],
  ])('"%s" vira %s', (texto, esperado) => {
    expect(lerDecimal(texto)).toBe(esperado);
  });

  describe('ponto sem vírgula', () => {
    it.each([
      ['1.200', 1200],
      ['12.000', 12000],
      ['100.000', 100000],
      ['1.234.567', 1234567],
      ['-1.200', -1200],
      ['R$ 1.500', 1500],
    ])('separando milhar: "%s" vira %s', (texto, esperado) => {
      expect(lerDecimal(texto)).toBe(esperado);
    });

    it.each([
      ['12.5', 12.5],
      ['1.5', 1.5],
      ['1.25', 1.25],
      ['1.2345', 1.2345],
      ['0.250', 0.25],
      ['0.5', 0.5],
    ])('como decimal: "%s" vira %s', (texto, esperado) => {
      expect(lerDecimal(texto)).toBe(esperado);
    });
  });

  it.each(['', '   ', 'abc', '1,2,3', '12a', 'R$', '1.2.3'])('"%s" é inválido', (texto) => {
    expect(lerDecimal(texto)).toBeNaN();
  });
});

describe('número para campo de edição', () => {
  it('usa vírgula', () => {
    expect(paraCampo(12.5)).toBe('12,5');
    expect(paraCampo(1200)).toBe('1200');
  });
  it('vazio quando não há valor', () => {
    expect(paraCampo(null)).toBe('');
    expect(paraCampo(undefined)).toBe('');
    expect(paraCampo(NaN)).toBe('');
  });
  it('o que paraCampo escreve, lerDecimal lê de volta', () => {
    for (const n of [0, 0.02, 7.9, 12.5, 395, 1234.56]) expect(lerDecimal(paraCampo(n))).toBe(n);
  });
});

describe('formatação de valores', () => {
  it('moeda com 2 casas', () => {
    expect(semEspacoEspecial(formatarMoeda(18.2))).toBe('R$ 18,20');
    expect(semEspacoEspecial(formatarMoeda(1234.5))).toBe('R$ 1.234,50');
  });
  it('valor inválido aparece como R$ 0,00', () => {
    expect(semEspacoEspecial(formatarMoeda(NaN))).toBe('R$ 0,00');
    expect(semEspacoEspecial(formatarMoeda(Infinity))).toBe('R$ 0,00');
  });
  it('custo por grama mostra 4 casas para não virar R$ 0,00', () => {
    expect(semEspacoEspecial(formatarMoedaPrecisa(0.02))).toBe('R$ 0,0200');
    expect(semEspacoEspecial(formatarMoedaPrecisa(0.0073))).toBe('R$ 0,0073');
  });
  it('valores maiores mostram 2 casas', () => {
    expect(semEspacoEspecial(formatarMoedaPrecisa(20))).toBe('R$ 20,00');
  });
  it('números com separador de milhar brasileiro', () => {
    expect(formatarNumero(1200)).toBe('1.200');
    expect(formatarNumero(1.5)).toBe('1,5');
  });
});
