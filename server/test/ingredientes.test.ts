import { describe, expect, it } from 'vitest';
import { api, criar, dadosReceita, ingrediente, linhaIngrediente } from './ajuda.js';

describe('ingredientes', () => {
  it('cria e lista', async () => {
    const ing = await ingrediente('Leite condensado', 395, 'g', 7.9);
    expect(ing).toMatchObject({ nome: 'Leite condensado', quantidade_padrao: 395, unidade: 'g', preco: 7.9, medida_id: null, usado_em: 0 });
    const lista = await api.get('/api/ingredientes');
    expect(lista.body).toHaveLength(1);
  });

  it.each([
    [{ nome: '' }, /Nome/],
    [{ quantidade_padrao: 0 }, /Quantidade padrão/],
    [{ preco: -1 }, /Preço/],
    [{ preco: 'abc' }, /Preço/],
    [{ unidade: 'xícara' }, /Unidade/],
  ])('valida os dados: %o', async (mudanca, erro) => {
    const res = await api.post('/api/ingredientes').send({ nome: 'Farinha', quantidade_padrao: 1, unidade: 'kg', preco: 6, ...mudanca });
    expect(res.status).toBe(400);
    expect(res.body.erro).toMatch(erro);
  });

  it('não aceita dois ingredientes com o mesmo nome', async () => {
    await ingrediente('Farinha', 1, 'kg', 6);
    const res = await api.post('/api/ingredientes').send({ nome: 'Farinha', quantidade_padrao: 5, unidade: 'kg', preco: 25 });
    expect(res.status).toBe(409);
    expect(res.body.erro).toMatch(/Já existe/);
  });

  it('com medida personalizada, a unidade vem da medida', async () => {
    const caixa = await criar('/medidas', { nome: 'Caixa', sigla: 'cx', quantidade: 200, unidade: 'g' });
    const ing = await ingrediente('Creme de leite', 1, 'un', 3.9, { medida_id: caixa.id });
    expect(ing).toMatchObject({ unidade: 'g', medida_id: caixa.id });
  });

  it('recusa medida que não existe', async () => {
    const res = await api.post('/api/ingredientes').send({ nome: 'Creme', quantidade_padrao: 1, unidade: 'un', preco: 3, medida_id: 999 });
    expect(res.status).toBe(400);
    expect(res.body.erro).toMatch(/medida #999 não existe/);
  });

  it('mudar o preço é permitido mesmo em uso', async () => {
    const ing = await ingrediente('Farinha', 1, 'kg', 6);
    await criar('/receitas', dadosReceita('Bolo', [linhaIngrediente(ing.id, 500, 'g')]));
    const res = await api.put(`/api/ingredientes/${ing.id}`).send({ nome: 'Farinha', quantidade_padrao: 1, unidade: 'kg', preco: 7.5 });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ preco: 7.5, usado_em: 1 });
  });

  it('em uso, não troca para unidade de outro tipo (kg → un)', async () => {
    const ing = await ingrediente('Farinha', 1, 'kg', 6);
    await criar('/receitas', dadosReceita('Bolo', [linhaIngrediente(ing.id, 500, 'g')]));
    const res = await api.put(`/api/ingredientes/${ing.id}`).send({ nome: 'Farinha', quantidade_padrao: 1, unidade: 'un', preco: 6 });
    expect(res.status).toBe(409);
  });

  it('em uso, pode trocar para unidade do mesmo tipo (kg → g)', async () => {
    const ing = await ingrediente('Farinha', 1, 'kg', 6);
    await criar('/receitas', dadosReceita('Bolo', [linhaIngrediente(ing.id, 500, 'g')]));
    const res = await api.put(`/api/ingredientes/${ing.id}`).send({ nome: 'Farinha', quantidade_padrao: 1000, unidade: 'g', preco: 6 });
    expect(res.status).toBe(200);
  });

  it('em uso, não pode ser excluído (e diz em quais receitas)', async () => {
    const ing = await ingrediente('Farinha', 1, 'kg', 6);
    await criar('/receitas', dadosReceita('Bolo de cenoura', [linhaIngrediente(ing.id, 500, 'g')]));
    const res = await api.delete(`/api/ingredientes/${ing.id}`);
    expect(res.status).toBe(409);
    expect(res.body.erro).toMatch(/"Bolo de cenoura"/);
  });

  it('sem uso, pode ser excluído', async () => {
    const ing = await ingrediente('Farinha', 1, 'kg', 6);
    expect((await api.delete(`/api/ingredientes/${ing.id}`)).status).toBe(204);
    expect((await api.get(`/api/ingredientes/${ing.id}`)).status).toBe(404);
  });

  it('identificador inválido dá 400', async () => {
    expect((await api.get('/api/ingredientes/abc')).status).toBe(400);
  });
});
