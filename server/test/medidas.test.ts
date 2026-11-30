import { describe, expect, it } from 'vitest';
import { api, criar, dadosReceita, ingrediente, linhaIngrediente } from './ajuda.js';

const caixa = (extra: object = {}) => criar('/medidas', { nome: 'Caixa', sigla: 'cx', quantidade: 240, unidade: 'ml', ...extra });

describe('medidas personalizadas', () => {
  it('cria e lista', async () => {
    const m = await caixa();
    expect(m).toMatchObject({ nome: 'Caixa', sigla: 'cx', quantidade: 240, unidade: 'ml', usado_em: 0 });
    expect((await api.get('/api/medidas')).body).toHaveLength(1);
  });

  it('pode haver medidas com o mesmo nome e tamanhos diferentes', async () => {
    await caixa();
    await caixa({ quantidade: 500 });
    expect((await api.get('/api/medidas')).body).toHaveLength(2);
  });

  it('não aceita a mesma sigla com o mesmo tamanho', async () => {
    await caixa();
    const res = await api.post('/api/medidas').send({ nome: 'Caixinha', sigla: 'cx', quantidade: 240, unidade: 'ml' });
    expect(res.status).toBe(409);
    expect(res.body.erro).toMatch(/essa sigla e esse tamanho/);
  });

  it.each([
    [{ nome: '' }, /Nome/],
    [{ sigla: '' }, /Sigla/],
    [{ quantidade: 0 }, /Quantidade/],
    [{ unidade: 'xícara' }, /Unidade/],
  ])('valida os dados: %o', async (mudanca, erro) => {
    const res = await api.post('/api/medidas').send({ nome: 'Caixa', sigla: 'cx', quantidade: 240, unidade: 'ml', ...mudanca });
    expect(res.status).toBe(400);
    expect(res.body.erro).toMatch(erro);
  });

  it('conta onde está em uso (ingredientes e receitas)', async () => {
    const m = await caixa();
    const creme = await ingrediente('Creme', 1, 'un', 4.8, { medida_id: m.id });
    await criar('/receitas', dadosReceita('Mousse', [linhaIngrediente(creme.id, 2, 'un', m.id)]));
    const lista = await api.get('/api/medidas');
    expect(lista.body[0].usado_em).toBe(2);
  });

  it('em uso, pode mudar para unidade do mesmo tipo e os usos acompanham (ml → l)', async () => {
    const m = await caixa();
    const creme = await ingrediente('Creme', 1, 'un', 4.8, { medida_id: m.id });
    const res = await api.put(`/api/medidas/${m.id}`).send({ nome: 'Caixa', sigla: 'cx', quantidade: 0.24, unidade: 'l' });
    expect(res.status).toBe(200);
    expect((await api.get(`/api/ingredientes/${creme.id}`)).body.unidade).toBe('l');
  });

  it('em uso, não pode mudar para unidade de outro tipo (ml → g)', async () => {
    const m = await caixa();
    await ingrediente('Creme', 1, 'un', 4.8, { medida_id: m.id });
    const res = await api.put(`/api/medidas/${m.id}`).send({ nome: 'Caixa', sigla: 'cx', quantidade: 240, unidade: 'g' });
    expect(res.status).toBe(409);
  });

  it('em uso, não pode ser excluída', async () => {
    const m = await caixa();
    await ingrediente('Creme', 1, 'un', 4.8, { medida_id: m.id });
    const res = await api.delete(`/api/medidas/${m.id}`);
    expect(res.status).toBe(409);
    expect(res.body.erro).toMatch(/"Creme"/);
  });

  it('sem uso, pode ser excluída', async () => {
    const m = await caixa();
    expect((await api.delete(`/api/medidas/${m.id}`)).status).toBe(204);
  });
});
