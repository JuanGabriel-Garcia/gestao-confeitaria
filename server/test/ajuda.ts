import request from 'supertest';
import { app } from '../src/app.js';

export const api = request(app);

/** Cria um registro pela API e devolve o corpo da resposta (falha o teste se não for 201). */
export async function criar<T = Record<string, any>>(rota: string, dados: object): Promise<T> {
  const res = await api.post(`/api${rota}`).send(dados);
  if (res.status !== 201) throw new Error(`POST ${rota} esperava 201, veio ${res.status}: ${JSON.stringify(res.body)}`);
  return res.body as T;
}

export const ingrediente = (nome: string, quantidade_padrao: number, unidade: string, preco: number, extra: object = {}) =>
  criar('/ingredientes', { nome, quantidade_padrao, unidade, preco, ...extra });

export const linhaIngrediente = (ingrediente_id: number, quantidade: number, unidade: string, medida_id: number | null = null) => ({
  ingrediente_id,
  quantidade,
  unidade,
  medida_id,
});

export const linhaPreparo = (preparo_id: number, quantidade: number, unidade: string) => ({ preparo_id, quantidade, unidade });

export const dadosReceita = (nome: string, itens: object[], extra: object = {}) => ({
  nome,
  categoria: 'bolo',
  rendimento: 1,
  unidade_rendimento: 'bolos',
  itens,
  ...extra,
});

export const dadosPreparo = (nome: string, rendimento: number, unidade_rendimento: string, itens: object[], extra: object = {}) => ({
  nome,
  categoria: 'preparo',
  rendimento,
  unidade_rendimento,
  itens,
  ...extra,
});
