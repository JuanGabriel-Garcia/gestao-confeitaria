import { describe, expect, it } from 'vitest';
import { formDaReceita, formVazio, paraEnvio, validarForm, type FormReceita } from './formReceita';
import { montarCatalogo } from './precificacao';
import type { Ingrediente, Medida, Receita } from './types';

const farinha: Ingrediente = {
  id: 1, nome: 'Farinha', unidade: 'kg', medida_id: null, quantidade_padrao: 1, preco: 6,
  usado_em: 0, atualizado_em: '', preco_alterado_em: null, custo_base_anterior: null,
};
const caixa: Medida = { id: 3, nome: 'Caixa', sigla: 'cx', quantidade: 240, unidade: 'ml', usado_em: 0 };
const medidas = new Map([[caixa.id, caixa]]);
const catalogo = montarCatalogo([farinha], [], medidas);

const preenchido = (mudanca: Partial<FormReceita> = {}): FormReceita => ({
  ...formVazio(false),
  nome: 'Bolo',
  linhas: [{ chave: 'a', origem: 'i1', quantidade: '500', unidade: 'g' }],
  ...mudanca,
});

describe('validação do formulário', () => {
  it('formulário completo passa', () => {
    expect(validarForm(preenchido(), false, catalogo)).toBeNull();
  });

  it.each([
    [{ nome: '  ' }, 'Informe o nome da receita.'],
    [{ rendimento: '0' }, 'O rendimento deve ser maior que zero.'],
    [{ rendimento: 'abc' }, 'O rendimento deve ser maior que zero.'],
    [{ margemPersonalizada: true, margem: '-5' }, 'Informe uma margem de lucro válida.'],
    [{ linhas: [] }, 'Adicione pelo menos um ingrediente.'],
    [{ linhas: [{ chave: 'a', origem: '', quantidade: '', unidade: 'g' }] }, 'Adicione pelo menos um ingrediente.'],
    [{ linhas: [{ chave: 'a', origem: '', quantidade: '10', unidade: 'g' }] }, 'Escolha o ingrediente da linha 1.'],
    [{ linhas: [{ chave: 'a', origem: 'i1', quantidade: '', unidade: 'g' }] }, 'Informe a quantidade de "Farinha".'],
  ])('aponta o problema: %o', (mudanca, mensagem) => {
    expect(validarForm(preenchido(mudanca), false, catalogo)).toBe(mensagem);
  });

  it('no preparo, a mensagem fala de preparo e a margem não importa', () => {
    expect(validarForm(preenchido({ nome: '' }), true, catalogo)).toBe('Informe o nome do preparo.');
    expect(validarForm(preenchido({ margemPersonalizada: true, margem: 'x' }), true, catalogo)).toBeNull();
  });

  it('ignora linhas que ficaram totalmente vazias', () => {
    const form = preenchido({
      linhas: [
        { chave: 'a', origem: 'i1', quantidade: '500', unidade: 'g' },
        { chave: 'b', origem: '', quantidade: '', unidade: 'g' },
      ],
    });
    expect(validarForm(form, false, catalogo)).toBeNull();
    expect(paraEnvio(form, false, medidas).itens).toHaveLength(1);
  });
});

describe('dados enviados para a API', () => {
  it('converte texto em números e as linhas em ingrediente/preparo', () => {
    const form = preenchido({
      rendimento: '1.200',
      linhas: [
        { chave: 'a', origem: 'i1', quantidade: '0,5', unidade: 'kg' },
        { chave: 'b', origem: 'p9', quantidade: '300', unidade: 'g' },
        { chave: 'c', origem: 'i2', quantidade: '2', unidade: 'm3' },
      ],
    });
    expect(paraEnvio(form, false, medidas)).toEqual({
      nome: 'Bolo',
      categoria: 'bolo',
      modo_preparo: '',
      rendimento: 1200,
      unidade_rendimento: 'unidades',
      margem_lucro: null,
      itens: [
        { ingrediente_id: 1, preparo_id: null, quantidade: 0.5, unidade: 'kg', medida_id: null },
        { ingrediente_id: null, preparo_id: 9, quantidade: 300, unidade: 'g', medida_id: null },
        { ingrediente_id: 2, preparo_id: null, quantidade: 2, unidade: 'ml', medida_id: 3 },
      ],
    });
  });

  it('margem personalizada vai como número; sem ela, null (usa a padrão)', () => {
    expect(paraEnvio(preenchido({ margemPersonalizada: true, margem: '45,5' }), false, medidas).margem_lucro).toBe(45.5);
    expect(paraEnvio(preenchido({ margem: '45' }), false, medidas).margem_lucro).toBeNull();
  });

  it('preparo: categoria "preparo", rendimento na unidade escolhida e sem margem', () => {
    const dados = paraEnvio(preenchido({ unidadePreparo: 'kg', margemPersonalizada: true, margem: '50' }), true, medidas);
    expect(dados).toMatchObject({ categoria: 'preparo', unidade_rendimento: 'kg', margem_lucro: null });
  });

  it('unidade do rendimento vazia vira "unidades"', () => {
    expect(paraEnvio(preenchido({ unidadeRendimento: '  ' }), false, medidas).unidade_rendimento).toBe('unidades');
  });
});

describe('editar uma receita salva', () => {
  it('preenche o formulário com os dados e as linhas', () => {
    const receita: Receita = {
      id: 5, nome: 'Massa', categoria: 'preparo', modo_preparo: 'Misture', rendimento: 1200, unidade_rendimento: 'g',
      margem_lucro: null, atualizado_em: '',
      itens: [{ id: 7, ingrediente_id: 1, preparo_id: null, quantidade: 1.5, unidade: 'kg', medida_id: null }],
    };
    const form = formDaReceita(receita);
    expect(form).toMatchObject({ nome: 'Massa', rendimento: '1200', unidadePreparo: 'g', modoPreparo: 'Misture' });
    expect(form.linhas).toEqual([{ chave: 'item-7', origem: 'i1', quantidade: '1,5', unidade: 'kg' }]);
  });

  it('salvar sem mexer envia de volta os mesmos dados', () => {
    const receita: Receita = {
      id: 6, nome: 'Bolo', categoria: 'bolo', modo_preparo: '', rendimento: 10, unidade_rendimento: 'fatias',
      margem_lucro: 40, atualizado_em: '',
      itens: [{ id: 8, ingrediente_id: null, preparo_id: 5, quantidade: 500, unidade: 'g', medida_id: null }],
    };
    const { id: _id, atualizado_em: _a, ...esperado } = receita;
    const enviado = paraEnvio(formDaReceita(receita), false, medidas);
    expect(enviado).toEqual({ ...esperado, itens: [{ ingrediente_id: null, preparo_id: 5, quantidade: 500, unidade: 'g', medida_id: null }] });
  });
});
